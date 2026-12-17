import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startApp, type App } from "./harness.ts";

let app: App;
before(async () => {
  app = await startApp();
});
after(() => app?.stop());

async function postItem(token: string, title: string) {
  const form = new FormData();
  for (const [k, v] of Object.entries({
    type: "found", title, category: "Keys", location: "Main gate", date: "2026-01-10",
    description: `${title}.`, verificationQuestion: "Q?", verificationAnswer: "A",
  })) form.append(k, v);
  return (await app.api<{ item: any }>("POST", "/items", { token, body: form })).item;
}

async function claim(token: string, itemId: string) {
  const form = new FormData();
  form.append("answer", "A");
  form.append("details", "These are my keys, I can describe them.");
  return (await app.api<{ claim: any }>("POST", `/items/${itemId}/claims`, { token, body: form })).claim;
}

test("notifications: unread dot, tabs, opening one, mark all, and paging", async () => {
  const finder = await app.student("Kwame Notified");
  const item = await postItem(finder.token, "Keys on a lanyard");
  const first = await app.student("First Claimant");
  const firstClaim = await claim(first.token, item._id);

  const { page, errors } = await app.newPage();
  await app.signIn(page, finder.email, finder.password);
  await page.getByRole("button", { name: "Notifications, 1 unread" }).waitFor();

  await page.getByRole("button", { name: "Notifications, 1 unread" }).click();
  await page.getByRole("heading", { name: "New claim received" }).waitFor();
  assert.match(await page.locator(".notification-list").innerText(), new RegExp(firstClaim.ref));
  assert.equal(await page.getByRole("tab", { name: /Unread/ }).locator("span").innerText(), "1");

  // Opening it marks it read and goes to the review screen (finders are sent there)
  await page.getByRole("button", { name: "View" }).click();
  await page.waitForURL(/#review\?ref=/);
  await page.getByRole("button", { name: "Notifications", exact: true }).waitFor(); // no "n unread" any more
  await page.goBack();
  await page.getByRole("tab", { name: "Unread" }).click();
  await page.getByText("You're all caught up").waitFor();

  // Page two: 21 more notifications
  for (let i = 0; i < 21; i++) {
    const other = await app.student(`Claimant ${i}`);
    await claim(other.token, item._id);
  }
  await page.reload();
  await page.getByRole("tab", { name: "All" }).click();
  await page.locator(".notification-list article").first().waitFor();
  assert.equal(await page.locator(".notification-list article").count(), 20);
  await page.getByRole("button", { name: "2", exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll(".notification-list article").length > 0 && document.querySelectorAll(".notification-list article").length < 20);

  // Mark everything read
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await page.getByRole("button", { name: "Notifications", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Mark all as read" }).isDisabled(), true);
  assert.deepEqual(errors, []);
});

test("profile: edit, see the server's validation, persist, and sign out", async () => {
  const user = await app.student("Ama Profile");
  const { page, errors } = await app.newPage();
  await app.signIn(page, user.email, user.password);
  await page.goto(`${app.url}/#profile`);
  await page.getByRole("heading", { name: "Ama Profile" }).waitFor();
  assert.equal(await page.getByLabel("University email").isDisabled(), true);
  assert.equal(await page.getByLabel("Student ID").isDisabled(), true);
  assert.equal(await page.getByLabel("Student ID").inputValue(), user.studentId);

  await page.getByLabel("Phone number").fill("not a phone");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("alert").filter({ hasText: /phone/i }).waitFor();

  await page.getByLabel("Full name").fill("Ama Mensah-Profile");
  await page.getByLabel("Programme").fill("BA. Linguistics");
  await page.getByLabel("Phone number").fill("+233 24 555 6666");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByText("Your profile has been updated.").waitFor();
  await page.getByRole("heading", { name: "Ama Mensah-Profile" }).waitFor();

  await page.reload();
  assert.equal(await page.getByLabel("Programme").inputValue(), "BA. Linguistics");
  assert.equal(await page.getByLabel("Phone number").inputValue(), "+233 24 555 6666");
  const me = await app.api<{ user: any }>("GET", "/auth/me", { token: (await app.login(user.email, user.password)).token });
  assert.equal(me.user.name, "Ama Mensah-Profile");

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.locator(".main-header").getByRole("button", { name: "Sign in" }).waitFor();
  assert.deepEqual(errors, []);
});
