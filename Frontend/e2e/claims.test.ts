import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { startApp, type App } from "./harness.ts";

let app: App;
before(async () => {
  app = await startApp();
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

/** Opens a screen from scratch: the page may be showing what it fetched before others acted */
async function reopen(page: Page, hash: string) {
  await page.goto("about:blank");
  await page.goto(`${app.url}/#${hash}`);
}

async function claimViaUi(page: Page, itemId: string, answer: string) {
  await page.goto(`${app.url}/#item?id=${itemId}`);
  await page.getByRole("button", { name: /Claim This Item/ }).click();
  await page.getByRole("heading", { name: "Claim This Item" }).waitFor();
  await page.getByLabel("Your answer").fill(answer);
  await page.getByTestId("file-input").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: PNG });
  await page.getByLabel("Distinguishing features").fill("Scratch on the zip and a blue lining.");
  await page.getByLabel("Additional notes (optional)").fill("I have the receipt at home.");
  await page.getByRole("button", { name: /Submit Claim/ }).click();
  await page.getByRole("heading", { name: "Your claim has been submitted!" }).waitFor();
  return (await page.locator(".confirmation-item b").innerText()).trim();
}

test("claim, review, approve, contact details and handover, end to end in the browser", async () => {
  const finder = await app.student("Kwame Finder");
  const owner = await app.student("Akosua Owner");
  const stranger = await app.student("Yaw Stranger");
  const item = await postItem(finder.token, "Grey backpack");

  const o = await app.newPage();
  await app.signIn(o.page, owner.email, owner.password);
  await o.page.goto(`${app.url}/#claim?id=${item._id}`);
  assert.equal(await o.page.locator(".question-box b").innerText(), "Which brand is it?");
  const ref = await claimViaUi(o.page, item._id, "adidas");
  assert.match(ref, /^CLM-\d+$/);

  // The claimant sees progress but is never told whether the answer matched
  await o.page.getByRole("button", { name: "View Claim" }).click();
  await o.page.getByRole("heading", { name: "Claim Details" }).waitFor();
  await o.page.getByText("Awaiting finder review.").first().waitFor();
  assert.doesNotMatch(await o.page.locator("main").innerText(), /Answer matches|Answer doesn’t match/);
  assert.equal(await o.page.getByText("Finder’s contact details").count(), 0);
  // ...and can't claim the same item twice
  await o.page.goto(`${app.url}/#item?id=${item._id}`);
  await o.page.getByRole("button", { name: /You claimed this item/ }).waitFor();
  await o.page.goto(`${app.url}/#claim?id=${item._id}`);
  await o.page.getByText("You've already claimed this item").waitFor();

  // Someone uninvolved can't open it
  const s = await app.newPage();
  await app.signIn(s.page, stranger.email, stranger.password);
  await s.page.goto(`${app.url}/#claim-detail?ref=${ref}`);
  await s.page.getByText("doesn't exist, or it isn't yours").waitFor();

  // The finder reviews it
  const f = await app.newPage();
  await app.signIn(f.page, finder.email, finder.password);
  await f.page.goto(`${app.url}/#received`);
  await f.page.locator("tbody tr", { hasText: "Akosua Owner" }).getByRole("button", { name: /View/ }).click();
  await f.page.getByRole("heading", { name: "Review Claim" }).waitFor();
  await f.page.getByText("Answer matches").waitFor();
  assert.equal(await f.page.locator(".answer-box p").first().innerText(), "adidas");
  assert.match(await f.page.locator("main").innerText(), /Scratch on the zip/);
  // the extra notes come back as their own box, separate from the details
  assert.equal(await f.page.locator(".answer-box", { hasText: "Additional note" }).locator("p").innerText(), "I have the receipt at home.");
  assert.doesNotMatch(await f.page.locator(".claim-text").innerText(), /Additional notes/);
  await f.page.waitForFunction(() => {
    const img = document.querySelector<HTMLImageElement>(".evidence img");
    return Boolean(img && img.complete && img.naturalWidth > 0);
  });
  // opening it moved it to Under Review
  await f.page.getByText("Under Review", { exact: true }).first().waitFor();
  // The claim screen for claimants sends the finder here, and vice versa
  await f.page.goto(`${app.url}/#claim-detail?ref=${ref}`);
  await f.page.waitForURL(/#review\?ref=/);
  await o.page.goto(`${app.url}/#review?ref=${ref}`);
  await o.page.waitForURL(/#claim-detail\?ref=/);

  await f.page.getByLabel("Review note (optional)").fill("Come to Balme at 2pm");
  await f.page.getByRole("button", { name: "Approve Claim" }).click();
  await f.page.getByRole("button", { name: "Confirm Approval" }).click();
  await f.page.getByRole("heading", { name: "Claim Approved" }).waitFor();

  // The owner now sees the finder's contact details
  await reopen(o.page, `claim-detail?ref=${ref}`);
  await o.page.getByText("Finder’s contact details").waitFor();
  assert.match(await o.page.locator(".contact-card").innerText(), new RegExp(finder.email));
  assert.match(await o.page.locator(".timeline").innerText(), /Come to Balme at 2pm/);

  // The finder hands it over from the listing page
  await reopen(f.page, `manage?id=${item._id}`);
  await f.page.getByText("Approved", { exact: true }).first().waitFor();
  assert.equal(await f.page.getByRole("button", { name: /Close listing/ }).isDisabled(), true);
  await f.page.getByRole("button", { name: /Mark as returned/ }).click();
  await f.page.locator(".modal").getByRole("button", { name: "Mark as Returned" }).click();
  await f.page.getByText("Item marked as returned").waitFor();
  assert.equal((await app.api<{ item: any }>("GET", `/items/${item._id}`)).item.status, "returned");
  await reopen(o.page, `claim-detail?ref=${ref}`);
  await o.page.getByText("Item returned.").first().waitFor();

  for (const p of [o, s, f]) assert.deepEqual(p.errors, []);
});

test("rejecting with a reason, then disputing it", async () => {
  const finder = await app.student("Efua Finder");
  const claimant = await app.student("Kojo Claimant");
  const item = await postItem(finder.token, "Black duffel");

  const c = await app.newPage();
  await app.signIn(c.page, claimant.email, claimant.password);
  const ref = await claimViaUi(c.page, item._id, "Nike");

  const f = await app.newPage();
  await app.signIn(f.page, finder.email, finder.password);
  await f.page.goto(`${app.url}/#review?ref=${ref}`);
  await f.page.getByText("Answer doesn’t match").waitFor();
  await f.page.getByLabel("Review note (optional)").fill("Wrong brand");
  await f.page.getByRole("button", { name: "Reject Claim" }).click();
  await f.page.getByRole("button", { name: "Confirm Rejection" }).click();
  await f.page.getByRole("heading", { name: "Claim Rejected" }).waitFor();

  await reopen(c.page, `claim-detail?ref=${ref}`);
  await c.page.getByText("Claim rejected.").first().waitFor();
  assert.match(await c.page.locator(".timeline").innerText(), /Wrong brand/);

  await c.page.getByRole("button", { name: "Open a dispute" }).click();
  const open = c.page.locator(".modal").getByRole("button", { name: "Open dispute" });
  await c.page.locator(".modal textarea").fill("too short");
  assert.equal(await open.isDisabled(), true);
  await c.page.locator(".modal textarea").fill("The brand on the bag is Adidas, I can show the receipt.");
  await open.click();
  await c.page.getByText("Claim under dispute review.").first().waitFor();
  await c.page.getByRole("heading", { name: "Dispute" }).waitFor();
  assert.match(await c.page.locator("main").innerText(), /I can show the receipt/);

  // The finder sees the dispute too, and an admin is notified
  await reopen(f.page, `review?ref=${ref}`);
  await f.page.getByRole("heading", { name: "Dispute" }).waitFor();
  assert.equal(await f.page.getByRole("button", { name: "Approve Claim" }).count(), 0);
  for (const p of [c, f]) assert.deepEqual(p.errors, []);
});

test("the claim form reports problems the server finds, and blocks your own item", async () => {
  const finder = await app.student("Nana Finder");
  const user = await app.student("Esi Claimant");
  const item = await postItem(finder.token, "Red umbrella");

  const own = await app.newPage();
  await app.signIn(own.page, finder.email, finder.password);
  await own.page.goto(`${app.url}/#claim?id=${item._id}`);
  await own.page.getByText("You can't claim an item you posted.").waitFor();

  const { page } = await app.newPage();
  await app.signIn(page, user.email, user.password);
  await page.goto(`${app.url}/#claim?id=${item._id}`);
  await page.getByLabel("Your answer").fill("   ");
  await page.getByLabel("Distinguishing features").fill("Has a wooden handle.");
  await page.getByRole("button", { name: /Submit Claim/ }).click();
  await page.getByRole("alert").filter({ hasText: /answer/i }).waitFor();

  // An item that was closed meanwhile
  await app.api("DELETE", `/items/${item._id}`, { token: finder.token, body: {} });
  await reopen(page, `claim?id=${item._id}`);
  await page.getByText("Item unavailable").waitFor();
});
