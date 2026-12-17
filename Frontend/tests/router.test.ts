import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNext } from "../src/lib/router.ts";

test("safeNext keeps in-app destinations", () => {
  assert.equal(safeNext("claim?id=abc123"), "claim?id=abc123");
  assert.equal(safeNext("claim-detail?ref=CLM-1"), "claim-detail?ref=CLM-1");
  assert.equal(safeNext("post"), "post");
});

test("safeNext falls back to home for anything else", () => {
  for (const next of [null, "", "login", "register?next=post", "https://evil.example", "//evil", "#home"]) {
    assert.equal(safeNext(next), "home", String(next));
  }
});
