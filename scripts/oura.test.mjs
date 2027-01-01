import test from "node:test";
import assert from "node:assert/strict";
import { rotate, collectChunk, range } from "./sync-oura.mjs";
test("rotate saves the replacement before returning access", async () => {
  const events = [];
  const token = await rotate(
    "old",
    async (t) => events.push(t),
    async (url, options) => {
      assert.match(url, /oauth\/token$/);
      assert.ok(options.headers["User-Agent"]);
      assert.equal(options.body.get("refresh_token"), "old");
      return Response.json({ access_token: "access", refresh_token: "new" });
    },
    { OURA_CLIENT_ID: "id", OURA_CLIENT_SECRET: "secret" },
  );
  assert.deepEqual(events, ["new"]);
  assert.equal(token, "access");
  await assert.rejects(
    rotate(
      "old",
      async () => {
        throw Error("storage failed");
      },
      async () =>
        Response.json({ access_token: "access", refresh_token: "next" }),
    ),
    /storage failed/,
  );
});
test("partial endpoint failure leaves old values intact and retries idempotently", async () => {
  const day = "2026-01-10",
    saved = { day, readiness_score: 84, hrv: 42, tags: ["old"] },
    work = new Map();
  async function read(k) {
    if (k === "daily_readiness") throw Error("HTTP 429");
    if (k === "enhanced_tag") throw Error("upstream private details");
    if (k === "daily_sleep") return [{ day, score: 81 }];
    if (k === "workout")
      return [
        {
          id: "walk",
          day,
          activity: "walking",
          start_datetime: day + "T10:00:00Z",
          end_datetime: day + "T10:30:00Z",
        },
      ];
    if (k === "sleep")
      return [
        {
          id: "night",
          day,
          type: "long_sleep",
          average_hrv: null,
          total_sleep_duration: 27000,
        },
      ];
    return [];
  }
  for (let i = 0; i < 2; i++) {
    const status = await collectChunk(day, day, read, async (ds, ws) => {
      Object.assign(saved, ds.get(day));
      for (const w of ws) work.set(w.id, w);
    });
    assert.equal(status.statuses.daily_readiness, "error");
    assert.equal(status.statuses.workout, "ok");
    assert.ok(!status.errors.join("").includes("private details"));
  }
  assert.equal(saved.readiness_score, 84);
  assert.equal(saved.hrv, 42);
  assert.equal(saved.sleep_score, 81);
  assert.deepEqual(saved.tags, ["old"]);
  assert.equal(saved.workouts.length, 1);
  assert.equal(work.get("walk").duration_sec, 1800);
});
test("date backfill validation", () => {
  assert.deepEqual(range(["--days=4", "--end=2025-03-01"]), {
    start: "2025-02-26",
    end: "2025-03-01",
  });
  assert.throws(() => range(["--start=2025-02-30"]));
});
