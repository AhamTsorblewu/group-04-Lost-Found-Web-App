import assert from "node:assert/strict";
import { test } from "node:test";
import { describeNotification, notificationTarget } from "../src/lib/notifications.ts";

test("links the server creates map to screens of this app", () => {
  assert.deepEqual(notificationTarget("/claims/CLM-10001"), { route: "claim-detail", params: { ref: "CLM-10001" } });
  assert.deepEqual(notificationTarget("/admin/claims/clm-10002"), { route: "dispute", params: { ref: "CLM-10002" } });
  assert.deepEqual(notificationTarget("/my-items"), { route: "posted", params: {} });
  assert.deepEqual(notificationTarget("/profile"), { route: "profile", params: {} });
});

test("unknown or missing links give no target", () => {
  for (const link of [undefined, "", "/somewhere", "https://evil.example/claims/CLM-1", "/claims/../x"]) {
    assert.equal(notificationTarget(link), null, String(link));
  }
});

test("every notification type has a title, and unknown ones still render", () => {
  assert.equal(describeNotification("claim_approved").title, "Claim approved");
  assert.equal(describeNotification("something_new").title, "Update");
});
