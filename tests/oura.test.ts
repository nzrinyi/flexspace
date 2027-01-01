import test from "node:test";
import assert from "node:assert/strict";
import { baseline, habitDays, type Day } from "../src/oura/analytics";
test("baselines exclude the focal day and respect calendar gaps", () => {
  const rows: Day[] = [
    { day: "2025-01-01", hrv: 200 },
    { day: "2025-01-31", hrv: 30 },
    { day: "2025-02-01", hrv: 50 },
    { day: "2025-02-02", hrv: 60 },
  ];
  const index = new Map(rows.map((d) => [d.day, d]));
  const b = baseline(index, "2025-02-02", "hrv");
  assert.equal(b?.mean, 40);
  assert.equal(b?.n, 2);
  assert.equal(b?.sd, Math.sqrt(200));
});
test("with/without uses the following calendar day and excludes unknown exposure", () => {
  const rows: Day[] = [
    { day: "2025-01-01", tags: ["walk"] },
    { day: "2025-01-02", hrv: 40, tags: [] },
    { day: "2025-01-03", hrv: 30 },
    { day: "2025-01-04", hrv: 90 },
  ];
  const r = habitDays(
    rows,
    new Map(rows.map((d) => [d.day, d])),
    "Tag:walk",
    "hrv",
  );
  assert.equal(r.withHabit?.mean, 40);
  assert.equal(r.without?.mean, 30);
  assert.equal(r.without?.n, 1);
});
