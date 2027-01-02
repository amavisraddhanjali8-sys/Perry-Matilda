import test from "node:test";
import assert from "node:assert/strict";
import {
  CALENDAR_BOARDS,
  GLOBAL_CALENDAR_MOTIONS,
  filterGlobalCalendarMotions,
  getGlobalCalendarMotionById,
} from "./globalCalendarMotions.ts";

test("GLOBAL_CALENDAR_MOTIONS contains all 100 unique numbered days across 4 boards", () => {
  assert.equal(GLOBAL_CALENDAR_MOTIONS.length, 100);
  assert.equal(CALENDAR_BOARDS.length, 4);

  const ids = new Set(GLOBAL_CALENDAR_MOTIONS.map((m) => m.id));
  assert.equal(ids.size, 100);

  for (let i = 1; i <= 100; i++) {
    const item = GLOBAL_CALENDAR_MOTIONS[i - 1];
    assert.equal(item.index, i);
    assert.equal(item.code, String(i).padStart(2, "0"));
    assert.ok(item.name.length > 0);
    assert.ok(item.shapeName.length > 0);
    assert.ok(item.dateLabel.length > 0);
  }
});

test("each of the 4 boards contains exactly 25 calendar motion designs", () => {
  assert.equal(filterGlobalCalendarMotions({ board: 1 }).length, 25);
  assert.equal(filterGlobalCalendarMotions({ board: 2 }).length, 25);
  assert.equal(filterGlobalCalendarMotions({ board: 3 }).length, 25);
  assert.equal(filterGlobalCalendarMotions({ board: 4 }).length, 25);
});

test("lookup and search resolve specific Poya, Cultural, Social, and Animal days cleanly", () => {
  const duruthu = getGlobalCalendarMotionById("cal-01-duruthu-poya");
  assert.equal(duruthu?.name, "Duruthu Poya");
  assert.equal(duruthu?.shapeName, "Sacred Stupa");

  const chess = getGlobalCalendarMotionById("cal-100-intl-chess-day");
  assert.equal(chess?.name, "International Chess Day");
  assert.equal(chess?.shapeName, "Chess Knight");

  const poyaResults = filterGlobalCalendarMotions({ board: 1, query: "poya" });
  assert.equal(poyaResults.length, 12);

  const sakura = filterGlobalCalendarMotions({ query: "sakura" });
  assert.equal(sakura.length, 1);
  assert.equal(sakura[0].index, 42);
});
