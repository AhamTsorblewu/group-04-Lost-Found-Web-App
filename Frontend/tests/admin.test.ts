import assert from "node:assert/strict";
import { test } from "node:test";
import { actionLabel, chartScale, weekday } from "../src/lib/admin.ts";

const day = (posted: number, returned: number) => ({ date: "2026-01-05", posted, returned });

test("known audit actions get readable names and unknown ones are tidied", () => {
  assert.equal(actionLabel("claim.approved"), "Claim approved");
  assert.equal(actionLabel("dispute.resolved.dismiss"), "Dispute dismissed");
  assert.equal(actionLabel("listing.pinned_by_admin"), "Listing pinned by admin");
});

test("the chart axis fits the data and never collapses when there is none", () => {
  assert.deepEqual(chartScale([day(0, 0)]), { top: 3, ticks: [3, 2, 1, 0], empty: true });
  assert.deepEqual(chartScale([day(7, 2)]), { top: 9, ticks: [9, 6, 3, 0], empty: false });
  assert.equal(chartScale([day(3, 0), day(0, 3)]).top, 3);
});

test("weekday names come from the UTC date", () => {
  assert.equal(weekday("2026-01-05"), "Mon");
  assert.equal(weekday("2026-01-11"), "Sun");
});

test("truncate cuts at a word and marks the cut", async () => {
  const { truncate } = await import("../src/lib/format.ts");
  assert.equal(truncate("short", 70), "short");
  assert.equal(truncate("Lighting in the listing photo changed the colour of the item", 30), "Lighting in the listing photo…");
  assert.equal(truncate("x".repeat(100), 10), "xxxxxxxxxx…");
});
