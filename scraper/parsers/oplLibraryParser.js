import { DateTime } from "luxon";
import { facilities } from "../../src/facilities.ts";
import { slots } from "./dates.js";
import { visit } from "../browser.js";
const branches = facilities.filter((f) => f.category === "library");
const program =
  /baby\s*time|toddler\s*time|family story\s*time|contes en famille|b[eé]b[eé]s à la biblio|stay\s*(?:and|&)\s*play/i;
const older =
  /\b(?:[4-9]|1[0-8])\s*(?:\+|[-–]\s*\d+|to \d+|years and up)|ages?\s+[4-9]\b/i;
export function parseProgram({ id, title, text }, today) {
  const f = branches.find((x) =>
    text.replace(/\s+/g, " ").includes("@ " + x.facilityName.slice(6, -7)),
  );
  if (
    !f ||
    !program.test(title) ||
    older.test(title + " " + text.split(/Ontario/i).pop())
  )
    return;
  const instance = id.match(/-(\d{14})$/)?.[1];
  if (!instance) return;
  const start = DateTime.fromFormat(instance, "yyyyMMddHHmmss", {
    zone: "America/Toronto",
  });
  if (!start.isValid || start < today || start >= today.plus({ days: 21 }))
    return;
  const date = start.toISODate(),
    startTime = start.toFormat("HH:mm");
  const endTime = slots(text, false).find(([t]) => t === startTime)?.[1];
  if (!endTime) return;
  const end = start.set({
    hour: +endTime.slice(0, 2),
    minute: +endTime.slice(3),
  });
  const isCancelled = /cancelled|canceled|annulé/i.test(text);
  const registration = /drop.in|no registration/i.test(text)
    ? "Drop-in"
    : /registration|register|waitlist|rsvp/i.test(text)
      ? "Registration required"
      : "Check registration";
  const extra = text
    .split("\n")
    .filter((x) => /stay\s*(?:and|&)\s*play/i.test(x) && x.trim() !== title);
  return {
    ...f,
    title,
    date,
    startTime,
    endTime,
    startIso: start.toISO({ suppressMilliseconds: true }),
    endIso: end.toISO({ suppressMilliseconds: true }),
    registration,
    isCancelled,
    isPlayFree: true,
    holidayWarning: null,
    holidayScheduleVerified: false,
    notes: [registration, ...extra].join(" · "),
  };
}
export async function library(page, today) {
  const result = new Map(branches.map((x) => [x.facilityId, new Map()]));
  const cards = page.locator(".timely-modern-list-event");
  const seen = new Set();
  let offset = 0;
  for (let i = 0; i < 10; i++) {
    if (!offset) {
      const response = await visit(
        page,
        branches[0].sourceUrl + "?page=0%2C" + i,
      );
      if (!response?.ok()) throw Error("HTTP " + response?.status());
      await cards.first().waitFor({ timeout: 15000 });
    }
    const rows = await cards.evaluateAll(
      (els, n) =>
        els
          .slice(n)
          .map((el) => ({
            id: el.id,
            title: el.querySelector("h1")?.innerText.trim() || "",
            text: el.innerText,
          })),
      offset,
    );
    if (!rows.length || rows.every((row) => seen.has(row.id))) break;
    for (const row of rows) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      const event = parseProgram(row, today);
      if (!event) continue;
      const instance = row.id.split("-").pop();
      const card = page.locator('[id="' + row.id + '"]');
      await card.click({ timeout: 5000 });
      await page.waitForURL(
        (url) =>
          url.hostname.endsWith(".biblioottawalibrary.ca") &&
          url.protocol === "https:" &&
          url.href.includes(";event=") &&
          url.href.includes(";instance=" + instance),
        { timeout: 7000 },
      );
      event.sourceUrl = page.url();
      const details = await page.locator("body").innerText();
      const extra = details
        .split("\n")
        .find((line) => /stay\s*(and|&)\s*play/i.test(line) && /\d/.test(line));
      if (extra && !event.notes.includes(extra)) event.notes += " · " + extra;
      const key = [
        event.facilityId,
        event.date,
        event.startTime.replace(":", ""),
        event.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/-$/, ""),
      ].join("_");
      result.get(event.facilityId).set(key, event);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      if (page.url() === event.sourceUrl)
        await page.goBack({ waitUntil: "domcontentloaded" });
      await cards.first().waitFor({ timeout: 7000 });
    }
    if (
      i === 9 ||
      rows.at(-1).id.split("-").pop().slice(0, 8) >=
        today.plus({ days: 21 }).toFormat("yyyyMMdd")
    )
      break;
    const more = page.getByRole("button", { name: "load more", exact: true });
    if (!(await more.count())) {
      offset = 0;
      continue;
    }
    offset = await cards.count();
    await more.click({ timeout: 5000 });
    await cards.nth(offset).waitFor({ timeout: 10000 });
  }
  console.log("::notice::Library listings reviewed " + seen.size);
  return result;
}
