import {
  type Day,
  type Snapshot,
  shift,
  stats,
  weatherFormatter,
  finite,
  zone,
} from "./analysis";

export function comparisonDay(snapshot: Snapshot, date: string): Day {
  const day = snapshot.days[date] ?? {};
  if (date !== snapshot.localDate) return day;
  return Object.fromEntries(
    Object.entries(day).filter(
      ([id, f]) =>
        !f.isPartialDay &&
        finite(f.highC) &&
        (id !== "openweather" || (f.blockCount ?? 0) >= 6),
    ),
  );
}
type Notice = {
  kind: "freeze" | "snow" | "cold" | "split" | "calm" | "limited";
  text: string;
};
export function weeklyWatch(
  snapshot: Snapshot,
  today: string,
  fmt = weatherFormatter(),
) {
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = shift(today, i),
      day = comparisonDay(snapshot, date),
      models = Object.values(day);
    const name =
      i === 0
        ? "Today"
        : i === 1
          ? "Tomorrow"
          : new Date(date + "T12:00Z").toLocaleDateString("en-CA", {
              weekday: "long",
              timeZone: zone,
            });
    const high = stats(day, "highC"),
      low = stats(day, "lowC"),
      snow = stats(day, "snowCm"),
      rain = stats(day, "precipMm");
    const pop = stats(day, "precipProb").avg;
    const spread = Math.max(high.high - high.low || 0, low.high - low.low || 0);
    const wet =
      models.filter(
        (f) =>
          (f.precipMm ?? 0) > 0 || /rain|drizzle|shower/i.test(f.condition),
      ).length >=
      models.length / 2;
    return {
      name,
      i,
      models,
      hi: high.avg,
      lo: low.avg,
      snow,
      rain,
      pop,
      spread,
      wet,
    };
  }).filter((d) => d.models.length >= 2);
  const notes: Notice[] = [];
  const range = (a: number, b: number, unit: string) =>
    fmt(a) === fmt(b) ? fmt(a, unit) : fmt(a, "") + "–" + fmt(b, unit);
  for (const d of week) {
    if ((d.hi ?? 0) < 2 || !d.wet) continue;
    const next = week.find((n) => n.i === d.i + 1);
    // A daily minimum may precede the wet daytime high. Compare forward only.
    const night = next && (next.lo ?? 0) <= -5 ? next : undefined;
    if (night || (next?.hi ?? 0) <= -5) {
      notes.push({
        kind: "freeze",
        text: `Flash-freeze watch · ${d.name} looks wet near ${fmt(d.hi)}. Watch for ice as temperatures fall to ${fmt(night?.lo ?? next?.hi)} ${next!.name + (night ? " night" : "")}.`,
      });
      break;
    }
  }
  const snowy = week.find(
    (d) =>
      (d.snow.median ?? 0) >= 5 &&
      d.models.filter((f) => finite(f.snowCm)).length >= 2,
  );
  const mix = week.find(
    (d) =>
      (d.pop ?? 0) >= 50 &&
      [d.hi, d.lo].some((t) => finite(t) && Math.abs(t) <= 2) &&
      d.models.filter((f) => finite(f.precipProb)).length >= 2,
  );
  if (snowy) {
    const d = snowy,
      amounts = d.models.map((f) => f.snowCm).filter(finite);
    notes.push({
      kind: "snow",
      text: `${d.name} snow · ${range(d.snow.low, d.snow.high, " cm")} forecast. ${amounts.filter((x) => x >= 5).length} of ${amounts.length} sources expect at least 5 cm.`,
    });
  } else if (mix) {
    const probs = mix.models.map((f) => f.precipProb).filter(finite);
    notes.push({
      kind: "snow",
      text: `${mix.name} ice risk · ${range(Math.min(...probs), Math.max(...probs), "%")} precipitation chance near freezing. ${probs.filter((x) => x >= 50).length} of ${probs.length} sources give at least 50%.`,
    });
  }
  const cold = week
    .filter((d) => (d.lo ?? 0) <= -18 || (d.hi ?? 0) <= -12)
    .sort((a, b) => (a.lo ?? a.hi ?? 0) - (b.lo ?? b.hi ?? 0))[0];
  if (cold)
    notes.push({
      kind: "cold",
      text: `Deep freeze · ${cold.name} brings ${(cold.lo ?? 0) <= -18 ? "a low of " + fmt(cold.lo) : "a high of " + fmt(cold.hi)}. Plan indoor activities.`,
    });
  const split = week.find(
    (d) =>
      d.spread >= 6 ||
      d.snow.high - d.snow.low >= 5 ||
      d.rain.high - d.rain.low >= 50,
  );
  if (split)
    notes.push({
      kind: "split",
      text: `Low confidence · ${split.name} forecasts differ by ${split.spread >= 6 ? fmt(split.spread, "°C") : split.snow.high - split.snow.low >= 5 ? fmt(split.snow.high - split.snow.low, " cm of snow") : fmt(split.rain.high - split.rain.low, " mm of precipitation")}.`,
    });
  if (!notes.length) {
    const best = week
      .filter((d) => finite(d.hi) && (finite(d.pop) || finite(d.rain.avg)))
      .sort(
        (a, b) =>
          (a.pop ?? (a.wet ? 100 : 0)) - (b.pop ?? (b.wet ? 100 : 0)) ||
          b.hi! - a.hi!,
      )[0];
    notes.push(
      best
        ? {
            kind: "calm",
            text: `Best outing window · ${best.name} has a high near ${fmt(best.hi)} with ${finite(best.pop) ? fmt(best.pop, "%") + " chance of precipitation" : fmt(best.rain.avg, " mm of precipitation")}.`,
          }
        : { kind: "limited", text: "Waiting for more full-day forecasts." },
    );
  }
  return {
    notes: notes.slice(0, 2),
    agreement: !week.length
      ? "Limited data"
      : split
        ? "Mixed signals"
        : week.some((d) => d.models.length < 3)
          ? "Limited data"
          : "High model agreement",
  };
}
