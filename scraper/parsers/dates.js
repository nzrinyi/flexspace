const month = "(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?\\s+";
const part = "(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d{2}))?";
const range = new RegExp(
  month + part + "\\s*(?:to|through|until|[-–—])\\s*(?:" + month + ")?" + part,
  "i",
);
const num = (s) =>
  "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(s.toLowerCase()) / 3 + 1;
export function windowFor(text, d) {
  const r = text.match(range);
  if (!r) return null;
  const m = num(r[1]),
    n = r[4] ? num(r[4]) : m,
    wrap = Number(n < m);
  const year = +(r[3] || +r[6] - wrap || d.year - Number(wrap && d.month <= n));
  const start = d.set({ year, month: m, day: +r[2] }),
    end = d.set({ year: +r[6] || year + wrap, month: n, day: +r[5] });
  return d >= start && d <= end ? end.diff(start, "days").days : -1;
}
export function dated(text, d) {
  const matches = [...text.matchAll(new RegExp(month + part, "gi"))];
  return matches.length
    ? matches.some(
        (x) =>
          num(x[1]) === d.month &&
          +x[2] === d.day &&
          (!x[3] || +x[3] === d.year),
      )
    : null;
}
export function slots(text, gym) {
  const clean = text
    .toLowerCase()
    .replace(/([ap])\.?\s*m\.?/g, "$1m")
    .replace(/noon/g, "12pm");
  const clock = "(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?";
  const pattern = new RegExp(
    "\\b" + clock + "(?:\\s*(?:to|[-–—])\\s*" + clock + ")?",
    "g",
  );
  const mins = (h, m, p) =>
    +h > 23 || +m > 59 || (p && +h > 12)
      ? NaN
      : 60 * (p ? (+h % 12) + (p === "pm" ? 12 : 0) : +h) + Number(m || 0);
  const fmt = (t) =>
    [Math.floor(t / 60), t % 60]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
  const result = [];
  for (const [, h, m, p, b, c, q] of clean.matchAll(pattern)) {
    if (!p && !q && !m) continue;
    const start = mins(
        h,
        m,
        p || (q === "pm" && +h > +b && +h !== 12 ? "am" : q),
      ),
      end = gym ? start + 60 : mins(b, c, q || p);
    if (end > start && end < 1440) result.push([fmt(start), fmt(end)]);
  }
  return result;
}
