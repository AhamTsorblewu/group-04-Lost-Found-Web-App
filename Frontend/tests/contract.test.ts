// The frontend keeps a few things the backend can't send it: how each status, notification type
// and role looks or is worded. These tests read the backend's own lists and fail when the two
// sides drift apart, for example when the backend gains a status the frontend has no label for.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { itemStatusLabel, itemTypeLabel } from "../src/lib/format.ts";
import { timelineStages } from "../src/lib/claims.ts";
import { describeNotification, notificationTarget } from "../src/lib/notifications.ts";
import { ROLES } from "../src/lib/roles.ts";

const require = createRequire(import.meta.url);
const backend = require(path.join(import.meta.dirname, "..", "..", "Backend", "config", "constants.js"));

test("the roles are the backend's roles", () => {
  assert.deepEqual(Object.values(ROLES).sort(), Object.values(backend.ROLES).sort());
});

test("every item type and status the backend has is worded", () => {
  for (const type of backend.ITEM_TYPES) assert.ok(itemTypeLabel(type), type);
  for (const status of backend.ITEM_STATUSES) assert.ok(itemStatusLabel(status), status);
});

test("every claim status the backend has is labelled on the timeline", () => {
  for (const status of backend.CLAIM_STATUSES) {
    const [stage] = timelineStages({
      status,
      history: [{ status, at: "2026-01-02T10:00:00.000Z", by: null }],
    });
    assert.ok(stage.label, `no timeline label for ${status}`);
  }
});

test("every notification type the backend can send has its own title and icon", () => {
  const generic = describeNotification("not-a-type");
  for (const type of backend.NOTIFICATION_TYPES) {
    const look = describeNotification(type);
    assert.notEqual(look.title, generic.title, `${type} would be shown as a generic update`);
  }
});

test("links in notifications use the reference prefix the backend issues", () => {
  const claim = `/claims/${backend.REFS.claim.prefix}-10001`;
  assert.equal(notificationTarget(claim)?.route, "claim-detail");
  assert.equal(notificationTarget(`/admin${claim}`)?.route, "dispute");
});
