import { visit } from "../browser.js";
import { parse } from "./index.js";
export const blocked = "Blocked by ottawa.ca (HTTP 403) from runner IP";
export async function recreation(page, facility, today) {
  await visit(page, "https://ottawa.ca/en/recreation-and-parks").catch(
    () => null,
  );
  const res = await visit(page, facility.sourceUrl);
  await page
    .locator('table, :is(h2,h3,h4):has-text("schedule")')
    .first()
    .waitFor({ state: "attached", timeout: 5000 })
    .catch(() => {});
  if (
    res?.status() === 403 ||
    /access denied|request blocked/i.test(await page.title())
  )
    throw Error(blocked);
  if (!res?.ok()) throw Error("HTTP " + res?.status());
  return parse(
    await page.content(),
    { ...facility, sourceUrl: page.url() },
    today,
  );
}
// Accept a copied tab-separated table or rows of ISO date, title and time range.
// Never navigate to links or execute markup from a pasted schedule.
export function quickImport(input, facility, today) {
  if (facility.category !== "swim" || input.length > 40000)
    throw Error("Invalid schedule input");
  if (/<table\b/i.test(input)) return parse(input, facility, today);
  const esc = (s) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  let html = "",
    rows = "";
  for (const line of input.trim().split(/\r?\n/)) {
    const dated = line.match(
      /^(\d{4}-\d\d-\d\d)\s+(.+?)\s+(\d{1,2}(?::\d\d)?\s*(?:[ap]\.?m\.?)?\s*(?:to|[-–—]).+)$/i,
    );
    if (dated) {
      const date = today.constructor.fromISO(dated[1], {
        zone: today.zoneName,
      });
      if (!date.isValid) throw Error("Invalid import date");
      html +=
        "<table><caption>" +
        date.toFormat("MMMM d, yyyy") +
        "</caption><tr><td>" +
        esc(dated[2]) +
        "</td><td>" +
        esc(dated[3]) +
        "</td></tr></table>";
    } else if (line.includes("\t"))
      rows +=
        "<tr>" +
        line
          .split("\t")
          .map((x) => "<td>" + esc(x) + "</td>")
          .join("") +
        "</tr>";
    else if (line.trim()) {
      if (rows) html += "<table>" + rows + "</table>";
      rows = "";
      html += "<h2>" + esc(line) + "</h2>";
    }
  }
  return parse(html + "<table>" + rows + "</table>", facility, today);
}
