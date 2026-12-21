import test from "node:test";
import assert from "node:assert/strict";
import { message, timing, trustedEndpoint } from "./briefing.js";
test("7 AM follows Ottawa clocks and cannot repeat on the same day", () => {
  const device = { time: "07:00", enabledAt: { toMillis: () => 0 } };
  for (const iso of [
    "2026-12-03T12:00Z",
    "2026-03-08T11:00Z",
    "2026-11-01T12:00Z",
  ]) {
    const now = new Date(iso);
    assert.equal(timing(device, null, now).delta, 0);
    assert.equal(timing(device, iso.slice(0, 10), now).delta, 1440);
    assert.equal(timing(device, null, new Date(+now - 60000)).delta, 1);
    assert.equal(
      timing(
        { ...device, enabledAt: { toMillis: () => +now + 60000 } },
        null,
        new Date(+now + 60000),
      ).delta,
      1439,
    );
  }
});
test("only selected readings are included and dry days omit precipitation", () => {
  const w = { feels: -8.2, temp: -4, amount: 0, chance: 0, snow: 0 };
  assert.equal(
    message(w, ["feels", "chance", "amount", "snow"]),
    "Feels like -8°C",
  );
  assert.equal(
    message({ ...w, chance: 80, snow: 2.5 }, ["chance", "snow"]),
    "80% chance of precipitation · 2.5 cm snow",
  );
  assert.equal(message(w, ["temp"]), "Now -4°C");
});
test("only browser push gateway URLs are allowed", () => {
  assert(trustedEndpoint("https://fcm.googleapis.com/fcm/send/abc:xyz"));
  assert(trustedEndpoint("https://web.push.apple.com/123"));
  assert(!trustedEndpoint("https://push.apple.com.example.org/abc"));
  assert(!trustedEndpoint("https://fcm.googleapis.com@other.test/"));
});
