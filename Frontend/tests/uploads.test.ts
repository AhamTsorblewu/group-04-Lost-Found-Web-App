import assert from "node:assert/strict";
import { test } from "node:test";
import { addFiles, PHOTO_TYPES, PROOF_TYPES } from "../src/lib/uploads.ts";

const photos = { types: PHOTO_TYPES, label: "JPG, PNG or WebP", max: 3 };
const file = (name: string, type: string, size = 1000) =>
  new File([new Uint8Array(size)], name, { type });

test("accepts images and keeps the order they were chosen in", () => {
  const { files, problems } = addFiles([], [file("a.jpg", "image/jpeg"), file("b.png", "image/png")], photos);
  assert.deepEqual(files.map((f) => f.name), ["a.jpg", "b.png"]);
  assert.deepEqual(problems, []);
});

test("rejects other types, with the reason", () => {
  const { files, problems } = addFiles([], [file("notes.pdf", "application/pdf"), file("x.gif", "image/gif")], photos);
  assert.equal(files.length, 0);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /only JPG, PNG or WebP/);
});

test("allows a PDF where proof files are accepted", () => {
  const rules = { types: PROOF_TYPES, label: "JPG, PNG, WebP or PDF", max: 5 };
  assert.equal(addFiles([], [file("id.pdf", "application/pdf")], rules).files.length, 1);
});

test("falls back to the extension when the browser gives no type", () => {
  assert.equal(addFiles([], [file("photo.JPG", "")], photos).files.length, 1);
  assert.equal(addFiles([], [file("photo.exe", "")], photos).files.length, 0);
});

test("rejects files over 10 MB and empty files", () => {
  const { files, problems } = addFiles([], [file("big.jpg", "image/jpeg", 10 * 1024 * 1024 + 1), file("e.jpg", "image/jpeg", 0)], photos);
  assert.equal(files.length, 0);
  assert.match(problems.join(" "), /larger than 10 MB/);
  assert.match(problems.join(" "), /empty/);
});

test("stops at the limit and counts files already chosen", () => {
  const first = addFiles([], [file("1.jpg", "image/jpeg"), file("2.jpg", "image/jpeg")], photos).files;
  const { files, problems } = addFiles(first, [file("3.jpg", "image/jpeg"), file("4.jpg", "image/jpeg")], photos);
  assert.equal(files.length, 3);
  assert.match(problems[0], /4\.jpg wasn't added/);
});

test("ignores the same file chosen twice", () => {
  const same = file("a.jpg", "image/jpeg");
  const { files, problems } = addFiles([same], [file("a.jpg", "image/jpeg")], photos);
  assert.equal(files.length, 1);
  assert.deepEqual(problems, []);
});
