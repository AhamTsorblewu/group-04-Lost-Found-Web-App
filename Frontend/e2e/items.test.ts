import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Page } from "playwright-core";
import { startApp, type App } from "./harness.ts";

let app: App;
before(async () => {
  app = await startApp();
});
after(() => app?.stop());

// A real 1x1 PNG: the server checks file contents, not just names
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const photo = (name: string) => ({ name, mimeType: "image/png", buffer: PNG });

async function fillForm(page: Page, f: { title: string; location: string; category?: string; question?: string; answer?: string }) {
  await page.getByLabel("Item name").fill(f.title);
  await page.getByLabel("Category").selectOption(f.category ?? "Electronics");
  await page.getByLabel(/^Date (found|lost)/).fill("2026-01-15");
  await page.getByLabel(/^Location found|^Where you last saw it/).fill(f.location);
  await page.getByLabel("Public description").fill(`${f.title}, described for the public.`);
  if (f.question) {
    await page.getByLabel("Secret question").fill(f.question);
    await page.getByLabel("Expected answer").fill(f.answer ?? "");
  }
}

test("posting a found item: validation, preview, publish, and the answer stays private", async () => {
  const finder = await app.student("Kwame Finder");
  const { page, errors } = await app.newPage();
  await app.signIn(page, finder.email, finder.password);
  await page.goto(`${app.url}/#post`);

  // Files are checked in the browser before anything is sent
  const input = page.getByTestId("file-input").first();
  await input.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await page.getByRole("alert").filter({ hasText: "only JPG, PNG or WebP" }).waitFor();
  await input.setInputFiles(Array.from({ length: 6 }, (_, i) => photo(`p${i}.png`)));
  await page.getByRole("alert").filter({ hasText: "p5.png wasn't added" }).waitFor();
  assert.equal(await page.locator(".upload-file").count(), 5);
  await page.getByRole("button", { name: "Remove p4.png" }).click();
  await page.getByRole("button", { name: "Remove p3.png" }).click();
  assert.equal(await page.locator(".upload-file").count(), 3);

  await fillForm(page, {
    title: "Silver Casio watch",
    location: "Commonwealth Hall gate",
    category: "Accessories",
    question: "What is engraved on the back?",
    answer: "KOFI 2019",
  });
  await page.getByRole("button", { name: /Preview Listing/ }).click();
  await page.getByRole("heading", { name: "Preview your listing" }).waitFor();
  assert.equal(await page.locator(".detail-copy h1").innerText(), "Silver Casio watch");
  assert.doesNotMatch(await page.locator("main").innerText(), /KOFI 2019/);
  // The chosen photos are really shown, not a broken image
  await page.waitForFunction(() => {
    const img = document.querySelector<HTMLImageElement>(".main-photo img");
    return Boolean(img && img.complete && img.naturalWidth > 0 && img.src.startsWith("blob:"));
  });
  assert.equal(await page.locator(".thumbs img").count(), 3);

  // Back to the form keeps what was typed
  await page.getByRole("button", { name: "Edit Details" }).click();
  assert.equal(await page.getByLabel("Item name").inputValue(), "Silver Casio watch");
  assert.equal(await page.locator(".upload-file").count(), 3);
  await page.getByRole("button", { name: /Preview Listing/ }).click();
  await page.getByRole("button", { name: "Publish Item" }).click();

  await page.getByRole("heading", { name: "Your item has been posted!" }).waitFor();
  const ref = await page.locator(".confirmation-item b").innerText();
  assert.match(ref, /^FND-\d+$/);
  await page.getByRole("button", { name: "View My Listing" }).click();
  await page.getByRole("heading", { name: "Silver Casio watch" }).waitFor();

  // What the public API serves: real photos, never the answer
  const { items } = await app.api<{ items: any[] }>("GET", "/items?q=casio");
  assert.equal(items.length, 1);
  assert.equal(items[0].images.length, 3);
  assert.doesNotMatch(JSON.stringify(items[0]), /KOFI|verificationAnswer/);
  assert.deepEqual(errors, []);
});

test("posting a lost item has no verification question", async () => {
  const owner = await app.student("Ama Owner");
  const { page } = await app.newPage();
  await app.signIn(page, owner.email, owner.password);
  await page.goto(`${app.url}/#post?type=lost`);
  await page.getByRole("heading", { name: "Report a Lost Item" }).waitFor();
  assert.equal(await page.getByText("Claim verification setup").count(), 0);
  await fillForm(page, { title: "Blue umbrella", location: "Night market", category: "Other" });
  await page.getByRole("button", { name: /Preview Listing/ }).click();
  await page.getByRole("button", { name: "Publish Item" }).click();
  await page.getByText("Your item has been posted!").waitFor();
  const { items } = await app.api<{ items: any[] }>("GET", "/items?q=umbrella");
  assert.equal(items[0].type, "lost");
  assert.match(items[0].ref, /^LST-/);
});

test("the server's validation messages appear next to the field", async () => {
  const user = await app.student("Yaw Typo");
  const { page } = await app.newPage();
  await app.signIn(page, user.email, user.password);
  await page.goto(`${app.url}/#post`);
  // Only whitespace passes the browser's own `required` check but not the server's
  await fillForm(page, { title: "   ", location: "Library", question: "Q?", answer: "A" });
  await page.getByRole("button", { name: /Preview Listing/ }).click();
  await page.getByRole("button", { name: "Publish Item" }).click();
  await page.getByRole("alert").filter({ hasText: /title/i }).waitFor();
});

test("your own item can be managed, edited without touching the answer, and closed", async () => {
  const finder = await app.student("Efua Finder");
  const claimant = await app.student("Kojo Claimant");
  const form = new FormData();
  for (const [k, v] of Object.entries({
    type: "found", title: "Grey backpack", category: "Bags", location: "Balme Library",
    date: "2026-01-10", description: "A grey backpack.", verificationQuestion: "Which brand?", verificationAnswer: "Adidas",
  })) form.append(k, v);
  form.append("photos", new Blob([PNG], { type: "image/png" }), "a.png");
  const { item } = await app.api<{ item: any }>("POST", "/items", { token: finder.token, body: form });

  const { page, context, errors } = await app.newPage();
  await app.signIn(page, finder.email, finder.password);

  // Own listing: manage instead of claim
  await page.goto(`${app.url}/#item?id=${item._id}`);
  await page.getByRole("button", { name: /Manage your listing/ }).waitFor();
  assert.equal(await page.getByRole("button", { name: /Claim This Item/ }).count(), 0);
  await page.goto(`${app.url}/#browse`);
  const own = page.locator(".item-card", { hasText: "Grey backpack" });
  await own.waitFor();
  assert.equal(await own.getByRole("button", { name: "Claim Item" }).count(), 0);

  // Edit: the secret answer is never loaded, and blank means unchanged
  await page.goto(`${app.url}/#edit?id=${item._id}`);
  await page.getByLabel("Item name").waitFor();
  assert.equal(await page.getByLabel("Item name").inputValue(), "Grey backpack");
  assert.equal(await page.getByLabel("Secret question").inputValue(), "Which brand?");
  assert.equal(await page.getByLabel("Expected answer").inputValue(), "");
  assert.doesNotMatch(await page.content(), /Adidas/);
  await page.getByLabel("Item name").fill("Grey Nike backpack");
  await page.getByLabel("Secret question").fill("Which brand is it?");
  await page.getByTestId("file-input").setInputFiles(photo("b.png"));
  await page.getByRole("button", { name: "Save Changes" }).click();
  await page.getByRole("heading", { name: "Grey Nike backpack" }).waitFor();

  const claimForm = new FormData();
  claimForm.append("answer", "adidas");
  claimForm.append("details", "It is mine, I can describe the contents in detail.");
  const { claim } = await app.api<{ claim: any }>("POST", `/items/${item._id}/claims`, { token: claimant.token, body: claimForm });
  const seen = await app.api<{ claim: any }>("GET", `/claims/${claim.ref}`, { token: finder.token });
  assert.equal(seen.claim.answerMatches, true, "the original answer must still be the expected one");
  assert.equal((await app.api<{ item: any }>("GET", `/items/${item._id}`)).item.images.length, 2);

  // Close it from the manage page
  await page.goto(`${app.url}/#manage?id=${item._id}`);
  await page.getByRole("button", { name: /Close listing/ }).click();
  await page.getByRole("dialog").or(page.locator(".modal")).getByRole("button", { name: "Close listing" }).click();
  await page.waitForURL(/#posted$/);
  await page.locator("tr", { hasText: "Grey Nike backpack" }).getByText("Removed").waitFor();
  await assert.rejects(app.api("GET", `/items/${item._id}`), /404/);
  assert.equal((await context.cookies()).length > 0, true);
  assert.deepEqual(errors, []);
});

test("My Posted Items shows real numbers and filters", async () => {
  const user = await app.student("Nana Lister");
  for (const [title, type] of [["Red scarf", "lost"], ["Blue folder", "found"], ["Green pen", "found"]]) {
    const form = new FormData();
    for (const [k, v] of Object.entries({
      type, title, category: "Other", location: "Main gate", date: "2026-01-12", description: `${title}.`,
      ...(type === "found" ? { verificationQuestion: "Q?", verificationAnswer: "A" } : {}),
    })) form.append(k, v);
    await app.api("POST", "/items", { token: user.token, body: form });
  }
  const { page } = await app.newPage();
  await app.signIn(page, user.email, user.password);
  await page.goto(`${app.url}/#posted`);
  await page.locator("tbody tr").first().waitFor();
  assert.equal(await page.locator("tbody tr").count(), 3);
  assert.match(await page.locator(".stat-card").first().innerText(), /3/);
  await page.getByLabel("Search your listings").fill("scarf");
  assert.equal(await page.locator("tbody tr").count(), 1);
  await page.getByLabel("Search your listings").fill("");
  await page.getByLabel("Filter by status").selectOption("returned");
  await page.getByText("No listings match").waitFor();
});

test("an expired session sends you to sign in and explains why", async () => {
  const user = await app.student("Esi Expired");
  const { page, context } = await app.newPage();
  await app.signIn(page, user.email, user.password);
  await page.waitForLoadState("networkidle");
  await context.clearCookies(); // what the browser does when the 12 hour cookie runs out
  await page.getByRole("button", { name: "My Posted Items", exact: true }).first().click();
  await page.waitForURL(/#login\?next=posted$/);
  await page.getByText("Your session has ended").waitFor();
});

test("a new listing form never starts with another listing's values", async () => {
  const user = await app.student("Fresh Start");
  const form = new FormData();
  for (const [k, v] of Object.entries({
    type: "found", title: "Old listing", category: "Books", location: "Somewhere", date: "2026-01-10",
    description: "Old.", verificationQuestion: "Q?", verificationAnswer: "A",
  })) form.append(k, v);
  const { item } = await app.api<{ item: any }>("POST", "/items", { token: user.token, body: form });
  const { page } = await app.newPage();
  await app.signIn(page, user.email, user.password);
  await page.goto(`${app.url}/#edit?id=${item._id}`);
  await page.getByLabel("Item name").fill("Edited but not saved");
  await page.evaluate(() => (window.location.hash = "post"));
  await page.getByRole("heading", { name: "Report a Found Item" }).waitFor();
  assert.equal(await page.getByLabel("Item name").inputValue(), "");
  assert.equal(await page.locator(".existing-image").count(), 0);
  await page.evaluate(() => (window.location.hash = "post?type=lost"));
  await page.getByRole("heading", { name: "Report a Lost Item" }).waitFor();
});
