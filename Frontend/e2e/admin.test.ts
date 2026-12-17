import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { ADMIN, startApp, type App } from "./harness.ts";

let app: App;
let adminToken: string;
before(async () => {
  app = await startApp();
  adminToken = (await app.login(ADMIN.email, ADMIN.password)).token;
});
after(() => app?.stop());

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function postItem(token: string, title: string) {
  const form = new FormData();
  for (const [k, v] of Object.entries({
    type: "found", title, category: "Bags", location: "Balme Library", date: "2026-01-10",
    description: `${title}, found near the entrance.`, verificationQuestion: "Which brand is it?", verificationAnswer: "Adidas",
  })) form.append(k, v);
  form.append("photos", new Blob([PNG], { type: "image/png" }), "a.png");
  return (await app.api<{ item: any }>("POST", "/items", { token, body: form })).item;
}

async function claim(token: string, itemId: string, answer: string) {
  const form = new FormData();
  form.append("answer", answer);
  form.append("details", "Scratch on the zip and a blue lining.");
  form.append("proof", new Blob([PNG], { type: "image/png" }), "receipt.png");
  return (await app.api<{ claim: any }>("POST", `/items/${itemId}/claims`, { token, body: form })).claim;
}

async function adminPage(width = 1440) {
  const p = await app.newPage(width);
  await app.signIn(p.page, ADMIN.email, ADMIN.password);
  return p;
}

const open = (page: Page, route: string) => page.goto(`${app.url}/#${route}`);

test("the overview shows only numbers the server reports", async () => {
  const finder = await app.student("Overview Finder");
  const buyer = await app.student("Overview Claimant");
  const item = await postItem(finder.token, "Overview backpack");
  await claim(buyer.token, item._id, "Adidas");

  const stats = await app.api<any>("GET", "/admin/stats", { token: adminToken });
  const total = stats.items.byType.lost + stats.items.byType.found;
  const awaiting = stats.claims.byStatus.Pending + stats.claims.byStatus["Under Review"];

  const { page, errors } = await adminPage();
  await open(page, "admin");
  const tile = (label: string) =>
    page.locator(".admin-stats > *", { hasText: label }).first().innerText();
  await page.getByText("Total Items").waitFor();
  assert.match(await tile("Total Items"), new RegExp(`\\b${total}\\b`));
  assert.match(await tile("Active Listings"), new RegExp(`\\b${stats.items.byStatus.active}\\b`));
  assert.match(await tile("Claims Awaiting Review"), new RegExp(`\\b${awaiting}\\b`));
  assert.ok(awaiting >= 1);
  // the chart has a bar for each of the last 7 days and today's posting shows up
  assert.equal(await page.locator(".bars > div").count(), 7);
  const today = stats.daily.at(-1);
  assert.ok(today.posted >= 1);
  assert.ok((await page.locator(".bars > div").last().locator(".bar-a").evaluate((el) => el.clientHeight)) > 0);
  // recent listings come from the API
  await page.locator("tbody").getByText("Overview backpack").waitFor();
  await page.getByText("System operational").waitFor();
  assert.deepEqual(errors, []);
});

test("search routes to the right list, and the item list filters and removes with a reason", async () => {
  const owner = await app.student("Remove Owner");
  const item = await postItem(owner.token, "Zebra umbrella");
  await postItem(owner.token, "Kept calculator");

  const { page, errors } = await adminPage();
  await open(page, "admin");
  const search = page.getByLabel("Search items, claims or users");
  await search.fill("Zebra");
  await search.press("Enter");
  await page.waitForURL(/#admin-items\?q=Zebra/);
  await page.locator("tbody tr").first().waitFor();
  assert.equal(await page.locator("tbody tr").count(), 1);
  assert.equal(await page.getByLabel("Search items", { exact: true }).inputValue(), "Zebra");

  await page.getByRole("button", { name: `Remove ${item.ref}` }).click();
  await page.getByLabel("Reason (shared with the owner)").fill("Posted in the wrong place");
  await page.locator(".modal").getByRole("button", { name: "Remove listing" }).click();
  await page.getByText(`${item.ref} was removed`).waitFor();
  await page.locator("tbody tr", { hasText: "Zebra umbrella" }).getByText("Removed").waitFor();
  assert.equal(await page.getByRole("button", { name: `Remove ${item.ref}` }).count(), 0);

  // public listing is gone, the owner was told, and the audit log has the entry with the reason
  const res = await fetch(`${app.apiUrl}/api/items/${item._id}`);
  assert.equal(res.status, 404);
  const notes = await app.api<{ notifications: any[] }>("GET", "/notifications", { token: owner.token });
  assert.ok(notes.notifications.some((n) => n.type === "listing_removed" && /wrong place/.test(n.message)));
  await open(page, "audit");
  await page.locator("tbody tr", { hasText: item.ref }).first().waitFor();
  assert.match(await page.locator("tbody tr", { hasText: item.ref }).first().innerText(), /wrong place/);

  // an email goes to users, a claim reference goes to claims
  await open(page, "admin");
  await search.fill("CLM-1");
  await search.press("Enter");
  await page.waitForURL(/#admin-claims\?q=CLM-1/);
  await search.fill(`${owner.email}`);
  await search.press("Enter");
  await page.waitForURL(/#admin-users\?q=/);
  await page.locator("tbody tr", { hasText: owner.email }).waitFor();
  assert.deepEqual(errors, []);
});

test("an administrator resolves a dispute and both people hear about it", async () => {
  const finder = await app.student("Dispute Finder");
  const claimant = await app.student("Dispute Claimant");
  const item = await postItem(finder.token, "Disputed duffel");
  const made = await claim(claimant.token, item._id, "Nike");
  await app.api("PATCH", `/claims/${made.ref}/review`, { token: finder.token, body: { decision: "reject", note: "Wrong brand" } });
  await app.api("POST", `/claims/${made.ref}/dispute`, { token: claimant.token, body: { reason: "I bought it second-hand and the brand label is gone" } });

  const { page, errors } = await adminPage();
  await open(page, "dispute");
  await page.locator("tbody tr", { hasText: made.ref }).getByRole("button", { name: "Review" }).click();
  await page.getByText(`Escalated claim · ${made.ref}`).waitFor();
  assert.match(await page.locator("main").innerText(), /I bought it second-hand/);
  assert.match(await page.locator("main").innerText(), /Wrong brand/);
  await page.getByText("Answer doesn’t match").waitFor();
  await page.waitForFunction(() => {
    const img = document.querySelector<HTMLImageElement>(".evidence img");
    return Boolean(img && img.complete && img.naturalWidth > 0);
  });

  // the admin must read the package and explain the decision first
  const record = page.getByRole("button", { name: "Record Decision" });
  assert.equal(await record.isDisabled(), true);
  await page.getByLabel(/Decision note/).fill("ok");
  await page.getByLabel(/I have reviewed/).check();
  assert.equal(await record.isDisabled(), true);
  await page.getByLabel(/Decision note/).fill("Receipt matches the serial number described");
  await page.locator(".decision-panel select").selectOption("approve");
  await record.click();
  await page.locator(".modal").getByRole("button", { name: "Confirm Decision" }).click();
  await page.getByText(`${made.ref} is now approved`).waitFor();

  const after = await app.api<{ claim: any }>("GET", `/claims/${made.ref}`, { token: claimant.token });
  assert.equal(after.claim.status, "Approved");
  for (const who of [finder, claimant]) {
    const { notifications } = await app.api<{ notifications: any[] }>("GET", "/notifications", { token: who.token });
    assert.ok(notifications.some((n) => n.type === "dispute_resolved"), who.name);
  }
  // it leaves the open queue
  await open(page, "dispute");
  await page.getByText("Dispute Finder").waitFor({ state: "detached" }).catch(() => {});
  assert.equal(await page.locator("tbody tr", { hasText: made.ref }).count(), 0);
  assert.deepEqual(errors, []);
});

test("administrators suspend and reactivate accounts, never admins", async () => {
  const user = await app.student("Suspend Me");
  const { page, errors } = await adminPage();
  await open(page, "admin-users");
  await page.getByLabel("Search users").fill(user.email);
  await page.waitForFunction(() => document.querySelectorAll("tbody tr").length === 1);
  await page.locator("tbody tr", { hasText: user.email }).waitFor();

  await page.getByRole("button", { name: `Suspend ${user.name}` }).click();
  await page.getByLabel(/Note/).fill("Repeated false claims");
  await page.locator(".modal").getByRole("button", { name: "Suspend account" }).click();
  await page.getByText(`${user.name} is suspended`).waitFor();
  await page.locator("tbody tr", { hasText: user.email }).getByText("Suspended").waitFor();
  await assert.rejects(app.login(user.email, user.password), /403/);

  await page.getByRole("button", { name: `Reactivate ${user.name}` }).click();
  await page.locator(".modal").getByRole("button", { name: "Reactivate" }).click();
  await page.getByText(`${user.name} can sign in again`).waitFor();
  await app.login(user.email, user.password);

  // the admin account is not offered, and the server refuses it anyway
  await page.getByLabel("Search users").fill(ADMIN.email);
  await page.getByText("No users match").waitFor();
  assert.deepEqual(errors, []);
});

test("verification requests are reviewed with the document open in a new tab", async () => {
  const approve = await app.student("Verify Ama");
  const reject = await app.student("Verify Kofi");
  for (const s of [approve, reject]) {
    const form = new FormData();
    form.append("document", new Blob([PNG], { type: "image/png" }), "id.png");
    await app.api("POST", "/users/me/verification", { token: s.token, body: form });
  }

  const { page, context, errors } = await adminPage();
  await open(page, "admin-verifications");
  await page.locator("tbody tr", { hasText: approve.email }).waitFor();
  // the document is fetched with the admin's cookie
  const [popup] = await Promise.all([
    context.waitForEvent("page"),
    page.locator("tbody tr", { hasText: approve.email }).getByRole("link", { name: /View document/ }).click(),
  ]);
  await popup.waitForLoadState();
  assert.match(popup.url(), /\/api\/admin\/verifications\//);
  await popup.close();

  await page.getByRole("button", { name: `Approve ${approve.name}` }).click();
  await page.locator(".modal").getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByText(/Verify Ama’s verification was approved/).waitFor();
  await page.locator("tbody tr", { hasText: approve.email }).waitFor({ state: "detached" });

  // a rejection needs a reason
  await page.getByRole("button", { name: `Reject ${reject.name}` }).click();
  const confirm = page.locator(".modal").getByRole("button", { name: "Reject", exact: true });
  assert.equal(await confirm.isDisabled(), true);
  await page.getByLabel(/Reason/).fill("The photo is cut off");
  await confirm.click();
  await page.getByText(/Verify Kofi’s verification was rejected/).waitFor();

  await page.getByRole("button", { name: "Approved", exact: true }).click();
  await page.locator("tbody tr", { hasText: approve.email }).waitFor();
  await page.getByRole("button", { name: "Rejected", exact: true }).click();
  await page.locator("tbody tr", { hasText: "The photo is cut off" }).waitFor();
  const me = await app.api<{ user: any }>("GET", "/auth/me", { token: approve.token });
  assert.equal(me.user.isVerified, true);
  assert.deepEqual(errors, []);
});

test("the audit log filters by event and record type", async () => {
  const { page, errors } = await adminPage();
  await open(page, "audit");
  await page.locator("tbody tr").first().waitFor();
  await page.getByLabel("Filter by event").selectOption("verification");
  await page.waitForFunction(() => {
    const rows = [...document.querySelectorAll("tbody tr")];
    return rows.length > 0 && rows.every((r) => /erification/i.test(r.textContent ?? ""));
  });
  await page.getByLabel("Filter by event").selectOption("");
  await page.getByLabel("Filter by record type").selectOption("claim");
  await page.waitForFunction(() => {
    const rows = [...document.querySelectorAll("tbody tr")];
    return rows.length > 0 && rows.every((r) => /CLM-/.test(r.textContent ?? ""));
  });
  assert.deepEqual(errors, []);
});

test("admin screens fit a phone", async () => {
  const { page } = await adminPage(390);
  for (const route of ["admin", "admin-items", "admin-claims", "admin-users", "admin-verifications", "dispute", "audit"]) {
    await open(page, route);
    await page.locator(".admin-page-head h1").waitFor();
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `${route} overflows by ${overflow}px`);
  }
});
