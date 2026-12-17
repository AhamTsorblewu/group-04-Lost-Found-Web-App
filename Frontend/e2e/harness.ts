// Starts a throwaway copy of the whole app for browser tests: the Express API on an
// in-memory MongoDB, Vite in front of it, and the installed Google Chrome.
// Nothing here touches a real database, .env data or a Cloudinary account.
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { chromium, type Page } from "playwright-core";
import { createServer as createVite } from "vite";

const frontend = path.join(import.meta.dirname, "..");
const backend = path.join(frontend, "..", "Backend");

export const ADMIN = { name: "Test Admin", email: "admin@st.ug.edu.gh", password: "password123" };

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

export async function startApp(env: Record<string, string> = {}) {
  const apiPort = await freePort();
  const apiUrl = `http://127.0.0.1:${apiPort}`;

  let log = "";
  const server = spawn(process.execPath, ["scripts/devMemory.js"], {
    cwd: backend,
    env: {
      ...process.env,
      NODE_ENV: "development",
      // Started through `pnpm test:e2e`, the in-memory MongoDB would look for its cached binary
      // under Frontend/ (where pnpm was run), find nothing and download 880 MB, which takes
      // longer than the start-up deadline below. Point it at the copy the backend tests use.
      MONGOMS_DOWNLOAD_DIR: path.join(backend, "node_modules", ".cache", "mongodb-memory-server"),
      PORT: String(apiPort),
      SERVER_URL: apiUrl,
      SEED: "false",
      ADMIN_NAME: ADMIN.name,
      ADMIN_EMAIL: ADMIN.email,
      ADMIN_PASSWORD: ADMIN.password,
      // Set explicitly so a developer's Backend/.env can't change what is tested
      REQUIRE_VERIFICATION: "false",
      ALLOWED_EMAIL_DOMAIN: "",
      RATE_LIMIT_MAX: "100000",
      AUTH_RATE_LIMIT_MAX: "100000",
      REGISTER_RATE_LIMIT_MAX: "100000",
      ...env,
    },
  });
  server.stdout.on("data", (chunk) => (log += chunk));
  server.stderr.on("data", (chunk) => (log += chunk));

  const deadline = Date.now() + 120_000;
  for (;;) {
    if (server.exitCode !== null || Date.now() > deadline) {
      server.kill();
      throw new Error(`The API did not start:\n${log}`);
    }
    try {
      if ((await fetch(`${apiUrl}/api/health`)).ok) break;
    } catch {
      // not listening yet
    }
    await new Promise((done) => setTimeout(done, 300));
  }

  process.env.BACKEND_URL = apiUrl;
  const vite = await createVite({
    root: frontend,
    logLevel: "silent",
    cacheDir: path.join(os.tmpdir(), "findit-e2e-vite"),
    server: { host: "127.0.0.1", port: await freePort(), strictPort: true },
  });
  await vite.listen();
  const url = vite.resolvedUrls!.local[0].replace(/\/$/, "");
  const browser = await chromium.launch({ channel: "chrome" });
  // Vite compiles on first request: do that here rather than inside a test's time limit
  const warmUp = await browser.newPage();
  await warmUp.goto(url, { timeout: 120_000 });
  await warmUp.locator(".main-header").waitFor({ timeout: 120_000 });
  await warmUp.close();

  /** A direct API call, for arranging data a test needs */
  async function api<T = any>(
    method: string,
    route: string,
    { token, body }: { token?: string; body?: object | FormData } = {},
  ): Promise<T> {
    const isForm = body instanceof FormData;
    const response = await fetch(`${apiUrl}/api${route}`, {
      method,
      headers: {
        "X-Requested-With": "findit-web",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const payload: any = await response.json();
    if (!response.ok) throw new Error(`${method} ${route}: ${response.status} ${payload.message}`);
    return payload.data as T;
  }

  // The server keeps the token out of the response body: it is only in the session cookie
  const login = async (email: string, password: string) => {
    const response = await fetch(`${apiUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const payload: any = await response.json();
    if (!response.ok) throw new Error(`POST /auth/login: ${response.status} ${payload.message}`);
    const token = /(?:^|[;\s])token=([^;]+)/.exec(response.headers.getSetCookie().join(";"))?.[1];
    if (!token) throw new Error("The login response did not set a session cookie");
    return { token, user: payload.data.user as any };
  };

  let students = 0;
  /** Registers a new student and returns their details, id and API token */
  async function student(name: string) {
    students += 1;
    const account = {
      name,
      email: `student${students}-${apiPort}@st.ug.edu.gh`,
      password: "password123",
      studentId: `1100${apiPort}${students}`,
      programme: "BSc. Computer Science",
      phone: "+233 20 000 0000",
    };
    await api("POST", "/auth/register", { body: account });
    const { token, user } = await login(account.email, account.password);
    return { ...account, token, id: user._id as string };
  }

  /** A page in its own browser profile (separate cookies) that records script errors */
  async function newPage(width = 1440) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      // Refused requests are expected in several tests; the UI's handling is what's checked
      if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
        errors.push(message.text());
      }
    });
    return { page, context, errors };
  }

  async function signIn(page: Page, email: string, password: string) {
    await page.goto(`${url}/#login`);
    await page.getByLabel("University email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
    await page.getByRole("button", { name: "Profile menu" }).waitFor();
  }

  async function stop() {
    await browser.close();
    await vite.close();
    server.kill();
  }

  return { url, apiUrl, api, login, student, newPage, signIn, stop };
}

export type App = Awaited<ReturnType<typeof startApp>>;
