import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  filterSimpleServiceList,
  getCompactServiceLabel,
  matchesCompactServiceQuery,
} from "./serviceSearchListHelpers.ts";

const sampleServices = [
  { slug: "site-measurement", title: "Home surveys & measurements" },
  { slug: "room-layout", title: "Room layout advice" },
  { slug: "re-upholstery", title: "Re-upholstery" },
  { slug: "assembly", title: "Assembly & installation" },
];

describe("serviceSearchListHelpers", () => {
  it("shortens service titles to minimal 1–2 word labels without descriptions", () => {
    assert.equal(getCompactServiceLabel("Home surveys & measurements"), "Home Surveys");
    assert.equal(getCompactServiceLabel("Room layout advice"), "Room Layout");
    assert.equal(getCompactServiceLabel("Assembly & installation"), "Assembly");
    assert.equal(getCompactServiceLabel("Re-upholstery"), "Re-upholstery");
  });

  it("shows the full list when empty or when an exact service is already selected", () => {
    assert.equal(filterSimpleServiceList(sampleServices, "").length, 4);
    assert.equal(filterSimpleServiceList(sampleServices, "Room Layout").length, 4);
    assert.equal(filterSimpleServiceList(sampleServices, "Room layout advice").length, 4);
  });

  it("filters dynamically while typing partial words", () => {
    const matched = filterSimpleServiceList(sampleServices, "assem");
    assert.equal(matched.length, 1);
    assert.equal(matched[0].slug, "assembly");
  });

  it("matches compact labels cleanly back to the underlying service", () => {
    assert.equal(matchesCompactServiceQuery(sampleServices[0], "Home Surveys"), true);
    assert.equal(matchesCompactServiceQuery(sampleServices[3], "Assembly"), true);
    assert.equal(matchesCompactServiceQuery(sampleServices[1], "Assembly"), false);
  });
});
