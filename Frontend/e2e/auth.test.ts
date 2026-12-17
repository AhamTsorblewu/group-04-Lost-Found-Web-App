import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ADMIN, startApp, type App } from "./harness.ts";

let app: App;
before(async () => {
  app = await startApp();
});
after(() => app?.stop());

test("a visitor can browse but is asked to sign in for private screens", async () => {
  const { page, errors } = await app.newPage();
  await page.goto(`${app.url}/#browse`);
  await page.locator(".results-head").waitFor();

  for (const route of ["claims", "post", "profile", "admin"]) {
    await page.goto(`${app.url}/#${route}`);
    await page.getByRole("heading", { name: "Sign in to FindIt UG." }).waitFor();
    assert.match(page.url(), new RegExp(`#login\\?next=${route}$`));
  }
  assert.equal(await page.getByRole("button", { name: "Profile menu" }).count(), 0);
  assert.deepEqual(errors, []);
});

test("registration signs in, returns to the wanted screen and survives a reload", async () => {
  const { page, context, errors } = await app.newPage();
  await page.goto(`${app.url}/#post`);
  await page.getByRole("button", { name: "New here? Create an account" }).click();
  await page.getByLabel("Full name").fill("Ama Mensah");
  await page.getByLabel("University email").fill("ama@st.ug.edu.gh");
  await page.getByLabel("Student ID").fill("10900001");
  await page.getByLabel("Programme").fill("BSc. Statistics");
  await page.getByLabel("Phone number").fill("+233 24 111 2222");
  await page.getByLabel("Password").fill("a-long-password");
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL(/#post$/);
  await page.getByRole("button", { name: "Profile menu" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Profile menu" }).innerText(), "AM");

  await page.reload();
  await page.getByRole("button", { name: "Profile menu" }).waitFor();

  // The token is only in an httpOnly cookie: nothing readable by scripts
  const readable = await page.evaluate(
    () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.cookie,
  );
  assert.doesNotMatch(readable, /token|eyJ/);
  assert.equal((await context.cookies()).find((c) => c.name === "token")?.httpOnly, true);
  assert.deepEqual(errors, []);
});

test("registration shows the server's reason when the account already exists", async () => {
  const existing = await app.student("Kofi Boateng");
  const { page } = await app.newPage();
  await page.goto(`${app.url}/#register`);
  await page.getByLabel("Full name").fill("Someone Else");
  await page.getByLabel("University email").fill(existing.email);
  await page.getByLabel("Student ID").fill("10900002");
  await page.getByLabel("Programme").fill("BA. History");
  await page.getByLabel("Phone number").fill("+233 24 333 4444");
  await page.getByLabel("Password").fill("a-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("alert").filter({ hasText: "already exists" }).waitFor();
  assert.match(page.url(), /#register/);
});

test("a wrong password is reported; signing out ends the session", async () => {
  const user = await app.student("Esi Owusu");
  const { page, context, errors } = await app.newPage();
  await page.goto(`${app.url}/#login`);
  await page.getByLabel("University email").fill(user.email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("alert").filter({ hasText: "Invalid email or password" }).waitFor();

  await app.signIn(page, user.email, user.password);
  await page.getByRole("button", { name: "Profile menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.locator(".main-header").getByRole("button", { name: "Sign in" }).waitFor();
  assert.match(page.url(), /#home$/);
  assert.equal((await context.cookies()).find((c) => c.name === "token"), undefined);

  await page.goto(`${app.url}/#profile`);
  await page.waitForURL(/#login\?next=profile$/);
  assert.deepEqual(errors, []);
});

test("only administrators get the admin screens and menu entry", async () => {
  const user = await app.student("Yaw Darko");
  const student = await app.newPage();
  await app.signIn(student.page, user.email, user.password);
  await student.page.getByRole("button", { name: "Profile menu" }).click();
  assert.equal(await student.page.getByRole("button", { name: "Admin", exact: true }).count(), 0);
  for (const route of ["admin", "admin-items", "admin-claims", "admin-users", "admin-verifications", "dispute", "audit"]) {
    await student.page.goto(`${app.url}/#${route}`);
    await student.page.getByText("Administrators only").waitFor();
    assert.equal(await student.page.locator(".admin-shell").count(), 0, route);
  }

  const admin = await app.newPage();
  await app.signIn(admin.page, ADMIN.email, ADMIN.password);
  await admin.page.getByRole("button", { name: "Profile menu" }).click();
  await admin.page.getByRole("button", { name: "Admin", exact: true }).click();
  await admin.page.locator(".admin-shell").waitFor();
  assert.equal(await admin.page.locator(".admin-user b").innerText(), ADMIN.name);
});

test("a suspended account is signed out and can't sign back in", async () => {
  const user = await app.student("Kojo Antwi");
  const { page } = await app.newPage();
  await app.signIn(page, user.email, user.password);

  const { token } = await app.login(ADMIN.email, ADMIN.password);
  await app.api("PATCH", `/admin/users/${user.id}/status`, {
    token,
    body: { status: "suspended" },
  });

  await page.goto(`${app.url}/#profile`);
  await page.reload();
  await page.waitForURL(/#login\?next=profile$/);
  await page.getByLabel("University email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("alert").filter({ hasText: "suspended" }).waitFor();
});

test("the session cookie alone can't change anything: the app's own requests carry the CSRF header", async () => {
  const user = await app.student("Csrf Student");
  const { page, errors } = await app.newPage();
  await app.signIn(page, user.email, user.password);
  const send = (headers: Record<string, string>) =>
    page.evaluate(async (headers) => {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ name: "Csrf Changed" }),
      });
      return { status: response.status, body: await response.json() };
    }, headers);

  const forged = await send({});
  assert.equal(forged.status, 403);
  assert.equal(forged.body.code, "CSRF_REJECTED");
  assert.equal((await send({ "X-Requested-With": "findit-web" })).status, 200);

  // ...and the real profile form works, so the client sends the header itself
  await page.goto(`${app.url}/#profile`);
  await page.getByLabel("Full name").fill("Csrf Via Form");
  await page.getByRole("button", { name: /Save changes/ }).click();
  await page.getByText("Your profile has been updated.").waitFor();
  assert.deepEqual(errors, []);
});
