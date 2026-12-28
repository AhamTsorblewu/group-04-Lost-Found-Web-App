import assert from "node:assert/strict";
import { test } from "node:test";
import { isCompleteConfig } from "../src/api/config.ts";

// What the backend serves today (Backend/config/publicConfig.js), cut down to its sections
const complete = () => ({
  categories: ["Other"],
  itemTypes: ["lost", "found"],
  itemStatuses: ["active"],
  claimStatuses: ["Pending"],
  claimRules: { open: ["Pending"], disputable: ["Pending"] },
  limits: { itemTitle: 120, phonePattern: "x" },
  uploads: {
    maxFileBytes: 1,
    maxPhotos: 5,
    photo: { types: ["image/png"], label: "PNG" },
    proof: { types: ["image/png"], label: "PNG" },
  },
  pagination: { adminMax: 100 },
  account: { allowedEmailDomain: null, requireVerification: false },
  campusLocations: [],
});

test("a complete config is accepted", () => {
  assert.equal(isCompleteConfig(complete()), true);
});

test("a config missing any section the screens read is refused", () => {
  for (const key of Object.keys(complete())) {
    const config: any = complete();
    delete config[key];
    assert.equal(isCompleteConfig(config), false, `without ${key}`);
  }
  const noOpen: any = complete();
  delete noOpen.claimRules.open;
  assert.equal(isCompleteConfig(noOpen), false);
  const noPhoto: any = complete();
  delete noPhoto.uploads.photo;
  assert.equal(isCompleteConfig(noPhoto), false);
});

test("anything that is not an object is refused", () => {
  for (const value of [null, undefined, "ok", 5, []]) assert.equal(isCompleteConfig(value), false);
});
