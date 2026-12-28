import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ADMIN, startApp, type App } from "./harness.ts";

let app: App;
before(async () => {
  // The server only lets verified students post and claim
  app = await startApp({ REQUIRE_VERIFICATION: "true" });
});
after(() => app?.stop());

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("unverified students are sent to verify, submit an ID, and can post once approved", async () => {
  const user = await app.student("Yaa Unverified");
  const { page, errors } = await app.newPage();
  await app.signIn(page, user.email, user.password);

  // Trying to publish is refused by the server, and the user is taken to verification
  await page.goto(`${app.url}/#post`);
  await page.getByLabel("Item name").fill("Verification test pen");
  await page.getByLabel("Category").selectOption("Other");
  await page.getByLabel("Date found").fill("2026-01-15");
  await page.getByLabel("Location found").fill("Library");
  await page.getByLabel("Public description").fill("A blue pen.");
  await page.getByLabel("Secret question").fill("Colour?");
  await page.getByLabel("Expected answer").fill("blue");
  await page.getByRole("button", { name: /Preview Listing/ }).click();
  await page.getByRole("button", { name: "Publish Item" }).click();
  await page.getByRole("heading", { name: "Verify your student access." }).waitFor();
  await page.getByText("You need to verify your student ID").waitFor();

  // The form shows the account's own details and needs a file
  assert.equal(await page.getByLabel("Student ID").inputValue(), user.studentId);
  const submit = page.getByRole("button", { name: "Submit for verification" });
  assert.equal(await submit.isDisabled(), true);
  await page.getByTestId("file-input").setInputFiles({ name: "id.png", mimeType: "image/png", buffer: PNG });
  await submit.click();
  await page.getByRole("heading", { name: "Verification pending" }).waitFor();

  // An administrator reviews it
  const admin = await app.login(ADMIN.email, ADMIN.password);
  const queue = await app.api<{ users: any[] }>("GET", "/admin/verifications?status=pending", { token: admin.token });
  assert.ok(queue.users.some((u) => u._id === user.id));
  await app.api("PATCH", `/admin/verifications/${user.id}`, { token: admin.token, body: { decision: "approve" } });

  await page.reload();
  await page.getByRole("heading", { name: "You’re verified" }).waitFor();
  await page.getByRole("button", { name: "Profile menu" }).click();
  await page.getByText("Verified student").waitFor();
  await page.getByRole("button", { name: "Notifications, 1 unread" }).click();
  await page.getByRole("heading", { name: "Verification approved" }).waitFor();

  // The draft was kept in memory only: after a reload it is gone, so post again
  await page.goto(`${app.url}/#post`);
  await page.getByLabel("Item name").fill("Verification test pen");
  await page.getByLabel("Category").selectOption("Other");
  await page.getByLabel("Date found").fill("2026-01-15");
  await page.getByLabel("Location found").fill("Library");
  await page.getByLabel("Public description").fill("A blue pen.");
  await page.getByLabel("Secret question").fill("Colour?");
  await page.getByLabel("Expected answer").fill("blue");
  await page.getByRole("button", { name: /Preview Listing/ }).click();
  await page.getByRole("button", { name: "Publish Item" }).click();
  await page.getByRole("heading", { name: "Your item has been posted!" }).waitFor();
  assert.deepEqual(errors, []);
});

test("a rejected verification shows the reason and allows another try", async () => {
  const user = await app.student("Kojo Rejected");
  const { page } = await app.newPage();
  await app.signIn(page, user.email, user.password);
  await page.goto(`${app.url}/#verify`);
  await page.getByTestId("file-input").setInputFiles({ name: "id.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Submit for verification" }).click();
  await page.getByRole("heading", { name: "Verification pending" }).waitFor();

  const admin = await app.login(ADMIN.email, ADMIN.password);
  await app.api("PATCH", `/admin/verifications/${user.id}`, {
    token: admin.token,
    body: { decision: "reject", note: "The photo is too blurry" },
  });
  await page.reload();
  await page.getByRole("heading", { name: "We couldn’t verify your access" }).waitFor();
  await page.getByText("The photo is too blurry").waitFor();
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("button", { name: "Submit for verification" }).waitFor();
});
