// The application's rules come from GET /api/config. These tests check, in a real browser against
// a real backend, that the screens show what the server says (not a copy of it), and that the app
// fails clearly and recovers when the server can't say.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ADMIN, startApp, type App } from "./harness.ts";

let app: App;
let config: any;
before(async () => {
  // A deployment unlike the default one: another campus, and sign-up limited to its own domain
  app = await startApp({
    ALLOWED_EMAIL_DOMAIN: "campus.example",
    CAMPUS_LOCATIONS: "Main Gate, Science Block",
  });
  config = (await app.api<any>("GET", "/config"));
});
after(() => app?.stop());

const attr = (page: any, label: string, name: string) =>
  page.getByLabel(label).first().getAttribute(name);

test("the registration form uses the server's limits, pattern and email domain", async () => {
  const { page } = await app.newPage();
  await page.goto(`${app.url}/#register`);
  await page.getByLabel("Full name").waitFor();
  const { limits, account } = config;

  assert.equal(await attr(page, "Full name", "maxlength"), String(limits.name));
  assert.equal(await attr(page, "Student ID", "maxlength"), String(limits.studentId));
  assert.equal(await attr(page, "Programme", "maxlength"), String(limits.programme));
  assert.equal(await attr(page, "Phone number", "maxlength"), String(limits.phone));
  assert.equal(await attr(page, "Phone number", "pattern"), limits.phonePattern);
  assert.equal(await attr(page, "Password", "minlength"), String(limits.passwordMin));
  assert.equal(await attr(page, "Password", "maxlength"), String(limits.passwordMax));
  assert.equal(account.allowedEmailDomain, "campus.example");
  assert.equal(await attr(page, "University email", "placeholder"), "name@campus.example");
  await page.goto(`${app.url}/#login`);
  await page.getByLabel("University email").waitFor();
  assert.equal(await attr(page, "University email", "placeholder"), "name@campus.example");
});

test("the server really refuses an address outside that domain", async () => {
  await assert.rejects(
    app.api("POST", "/auth/register", {
      body: {
        name: "Outsider",
        email: "outsider@elsewhere.example",
        password: "password123",
        studentId: "OUT-1",
        programme: "X",
        phone: "0240000000",
      },
    }),
    /campus\.example/,
  );
});

test("browse offers the server's categories and campus locations, in the server's order", async () => {
  const { page } = await app.newPage();
  await page.goto(`${app.url}/#browse`);
  await page.locator(".results-head").waitFor();
  const categories = await page
    .locator("aside select")
    .first()
    .evaluate((select: HTMLSelectElement) => [...select.options].map((o) => o.value));
  assert.deepEqual(categories, ["", ...config.categories]);
  const places = await page
    .locator("#campus-locations option")
    .evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value));
  assert.deepEqual(places, ["Main Gate", "Science Block"]);
});

test("the listing form uses the server's field limits, categories and photo rules", async () => {
  const { page } = await app.newPage();
  await app.signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`${app.url}/#post`);
  await page.getByLabel("Item name").waitFor();
  const { limits, uploads } = config;

  assert.equal(await attr(page, "Item name", "maxlength"), String(limits.itemTitle));
  assert.equal(await attr(page, "Public description", "maxlength"), String(limits.itemDescription));
  const options = await page
    .getByLabel("Category")
    .evaluate((select: HTMLSelectElement) => [...select.options].map((o) => o.value).filter(Boolean));
  assert.deepEqual(options, config.categories);

  const hint = await page.locator(".upload-box small").first().innerText();
  assert.match(hint, new RegExp(`${uploads.photo.label}`));
  assert.match(hint, new RegExp(`${uploads.maxFileBytes / 1024 / 1024} MB`));
  assert.match(hint, new RegExp(`${uploads.maxPhotos} more allowed`));
});

test("when the config request fails the app says so, and starts once the server answers", async () => {
  const { page, context } = await app.newPage();
  let failing = true;
  await page.route("**/api/config", (route) =>
    failing
      ? route.fulfill({ status: 500, contentType: "application/json", body: '{"message":"boom"}' })
      : route.continue(),
  );
  await page.goto(`${app.url}/#browse`);

  const alert = page.getByRole("alert");
  await alert.getByText("Something went wrong on our side").waitFor({ timeout: 20_000 });
  assert.equal(await page.locator(".main-header").count(), 0, "no half-working app behind the error");
  assert.equal(await page.getByText("boom").count(), 0, "server error text is not shown to people");

  failing = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await page.locator(".results-head").waitFor();
  assert.equal(await page.getByRole("alert").count(), 0);
  await context.close();
});

test("an unreachable server and an HTML error page each get a plain explanation", async () => {
  const { page, context } = await app.newPage();
  await page.route("**/api/config", (route) => route.abort("connectionrefused"));
  await page.goto(`${app.url}/#browse`);
  await page.getByText("Can't reach the server").waitFor({ timeout: 20_000 });
  assert.equal(await page.getByRole("button", { name: "Try again" }).count(), 1);

  await page.unroute("**/api/config");
  await page.route("**/api/config", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<html>Bad gateway page</html>" }),
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByText("The server sent an unexpected response").waitFor();

  await page.unroute("**/api/config");
  await page.getByRole("button", { name: "Try again" }).click();
  await page.locator(".results-head").waitFor();
  await context.close();
});

test("a config that is missing a section is reported, not shown as a blank page", async () => {
  // An older or different backend: the app must not start with `undefined` limits
  const { page, context } = await app.newPage();
  await page.route("**/api/config", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { categories: ["Other"] } }),
    }),
  );
  await page.goto(`${app.url}/#register`);
  await page.getByText("The server's settings are incomplete").waitFor({ timeout: 20_000 });
  assert.equal(await page.getByLabel("Full name").count(), 0);
  await context.close();
});

test("controls the backend can't support say so in plain sight and cannot be operated", async () => {
  const { page, errors } = await app.newPage();
  await app.signIn(page, ADMIN.email, ADMIN.password);

  await page.goto(`${app.url}/#profile`);
  await page.getByRole("heading", { name: "Notification preferences" }).waitFor();
  // Profile photo: a disabled button, with the reason written next to it (not in a tooltip)
  const photo = page.getByRole("button", { name: "Change photo" });
  assert.equal(await photo.isDisabled(), true);
  assert.match(await page.locator(".photo-action").innerText(), /Not available yet/);
  // Notification preferences: no switches to flip, and what the server really does is stated
  assert.equal(await page.locator("#profile-notifications input").count(), 0);
  const rows = await page.locator("#profile-notifications .switch-state").allInnerTexts();
  assert.deepEqual(rows, ["Always on", "Always on", "Always on", "Not available yet"]);
  assert.match(await page.locator("#profile-notifications .muted-note").innerText(), /isn’t available yet/);

  // Listing form: both private-note fields are disabled and say why
  await page.goto(`${app.url}/#post`);
  await page.getByLabel("Item name").waitFor();
  const notes = page.locator("textarea:disabled");
  assert.equal(await notes.count(), 2);
  assert.equal(await page.getByText("Not available yet: the system has nowhere to store private notes.").count(), 2);
  assert.deepEqual(errors, []);
});

test("the footer shows the current year", async () => {
  const { page } = await app.newPage();
  await page.goto(`${app.url}/#home`);
  const footer = page.locator(".footer-bottom");
  await footer.waitFor();
  assert.match(await footer.innerText(), new RegExp(`© ${new Date().getFullYear()} FindIt UG`));
});
