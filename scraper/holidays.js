export function holiday(d) {
  const { year: y, weekday: w, day: n, month: m } = d;
  const fixed = {
    "01-01": "New Year's Day",
    "07-01": "Canada Day",
    "09-30": "National Day for Truth and Reconciliation",
    "11-11": "Remembrance Day",
    "12-25": "Christmas Day",
    "12-26": "Boxing Day",
  };
  if (w === 1) {
    if (m === 2 && n >= 15 && n <= 21) return "Family Day";
    if (m === 5 && n >= 18 && n <= 24) return "Victoria Day";
    if (m === 8 && n <= 7) return "Civic Holiday";
    if (m === 9 && n <= 7) return "Labour Day";
    if (m === 10 && n >= 8 && n <= 14) return "Thanksgiving";
  }
  // Gregorian Easter (Meeus)
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    h =
      (19 * a +
        b -
        (b >> 2) -
        Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) +
        15) %
      30;
  const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7;
  const t = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  const easter = d.set({ month: Math.floor(t / 31), day: (t % 31) + 1 });
  if (easter.minus({ days: 2 }).hasSame(d, "day")) return "Good Friday";
  if (easter.plus({ days: 1 }).hasSame(d, "day")) return "Easter Monday";
  return fixed[d.toFormat("MM-dd")];
}
