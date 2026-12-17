import assert from "node:assert/strict";
import { test } from "node:test";
import { categoryIcon } from "../src/lib/categories.ts";
import { isAdmin } from "../src/lib/roles.ts";
import { formatNumber, plural } from "../src/lib/format.ts";

test("only an admin is an admin, and nobody signed out is", () => {
  assert.equal(isAdmin({ role: "admin" }), true);
  assert.equal(isAdmin({ role: "user" }), false);
  assert.equal(isAdmin(null), false);
  assert.equal(isAdmin(undefined), false);
});

test("a category the server adds later still gets an icon", () => {
  assert.equal(categoryIcon("Keys"), "lock");
  assert.equal(typeof categoryIcon("Musical Instruments"), "string");
});

test("numbers are written the same way everywhere", () => {
  assert.equal(formatNumber(12345), "12,345");
  assert.equal(plural(1, "item"), "1 item");
  assert.equal(plural(2500, "item"), "2,500 items");
});
