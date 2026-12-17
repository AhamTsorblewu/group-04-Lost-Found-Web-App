import assert from "node:assert/strict";
import { test } from "node:test";
import { joinDetails, splitDetails, timelineStages, MAX_NOTES, maxDetailsLength } from "../src/lib/claims.ts";

test("additional notes survive the trip through the single details field", () => {
  const sent = joinDetails("  A dent on the corner.  ", " Receipt available ");
  assert.equal(sent, "A dent on the corner.\n\nAdditional notes:\nReceipt available");
  assert.deepEqual(splitDetails(sent), { details: "A dent on the corner.", notes: "Receipt available" });
});

test("notes are found when the browser has changed the line breaks to CRLF", () => {
  assert.deepEqual(splitDetails("A dent.\r\n\r\nAdditional notes:\r\nHas a receipt"), {
    details: "A dent.",
    notes: "Has a receipt",
  });
});

test("details without notes are left alone", () => {
  assert.equal(joinDetails("Just details", "  "), "Just details");
  assert.deepEqual(splitDetails("Just details"), { details: "Just details", notes: "" });
});

const at = "2026-01-02T10:00:00.000Z";
const entry = (status: any, note?: string, automatic = false) => ({ status, at, by: null, note, automatic });

test("the timeline follows the real history and marks what comes next", () => {
  const stages = timelineStages({
    status: "Under Review",
    history: [entry("Pending", "Claim submitted", true), entry("Under Review", "The finder is reviewing your claim", true)],
  });
  assert.ok(stages.every((s) => !s.note.includes("·")), "system notes are not repeated on the timeline");
  assert.deepEqual(stages.map((s) => [s.label, s.state]), [
    ["Claim submitted", "done"],
    ["Under review", "current"],
    ["Finder decision", ""],
  ]);
});

test("a rejection shows the finder's reason and nothing is left to come", () => {
  const stages = timelineStages({
    status: "Rejected",
    history: [entry("Pending"), entry("Under Review"), entry("Rejected", "Wrong brand")],
  });
  assert.equal(stages.length, 3);
  assert.equal(stages[2].state, "current result-rejected");
  assert.match(stages[2].note, /Wrong brand/);
});

test("approved and returned claims finish as done", () => {
  assert.equal(
    timelineStages({ status: "Returned", history: [entry("Pending"), entry("Approved"), entry("Returned")] }).at(-1)!.state,
    "done",
  );
  const approved = timelineStages({ status: "Approved", history: [entry("Pending"), entry("Approved")] });
  assert.equal(approved.at(-1)!.label, "Handover of the item");
});

test("the main details leave room for the notes inside the API's single limit", () => {
  const apiLimit = 2000;
  const longest = "x".repeat(maxDetailsLength(apiLimit));
  const notes = "n".repeat(MAX_NOTES);
  assert.ok(joinDetails(longest, notes).length <= apiLimit);
  assert.ok(joinDetails(longest, notes).length > apiLimit - 5, "doesn't waste the limit");
});
