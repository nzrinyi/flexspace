import { json, empty, num, shift, localDate, sum } from "./shared.js";
import { meteo } from "./models.js";
const root = "https://api.weather.gc.ca/collections/";
function textAmount(summary, unit) {
  const match = summary.match(
    new RegExp(
      String.raw`\b(?:amount|rainfall|snowfall)(?: of)?\s+(\d+(?:\.\d+)?)(?:\s*(?:to|[-–])\s*(\d+(?:\.\d+)?))?\s*${unit}\b`,
      "i",
    ),
  );
  if (!match) return null;
  return match[2] ? (+match[1] + +match[2]) / 2 : +match[1];
}
export function parseOfficial(p, now) {
  const days = {};
  const group = p.forecastGroup;
  let date = localDate(group.timestamp?.en || now);
  for (const f of group.forecasts) {
    const period = f.period.value.en;
    const weekday = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ].indexOf(period.split(" ")[0]);
    if (weekday < 0 && !/^(today|tonight|this evening)$/i.test(period))
      continue;
    if (weekday >= 0)
      date = shift(date, (weekday - new Date(date).getUTCDay() + 7) % 7);
    const night = /night|evening/i.test(period);
    const d = (days[date] ??= empty());
    const t = f.temperatures?.temperature || [];
    const temp =
      t.find((x) => x.class?.en === (night ? "low" : "high")) ?? t[0];
    d[night ? "lowC" : "highC"] = num(temp?.value?.en);
    const summary = f.textSummary?.en || "";
    const pop =
      f.abbreviatedForecast?.pop?.value?.en ??
      summary.match(/(\d+) percent chance/i)?.[1];
    if (pop != null && Number.isFinite(+pop))
      d.precipProb = Math.max(d.precipProb ?? 0, +pop);
    const amount = f.precipitation?.accumulation?.amount;
    for (const [unit, key] of [
      ["mm", "precipMm"],
      ["cm", "snowCm"],
    ]) {
      const structured =
        amount?.units?.en === unit ? num(amount.value?.en) : null;
      d[key] = sum(d[key], structured ?? textAmount(summary, unit));
    }
    d.condition = [
      d.condition,
      f.abbreviatedForecast?.textSummary?.en || summary,
    ]
      .filter(Boolean)
      .join(" / ");
    d.summary = [d.summary, period + " · " + summary]
      .filter(Boolean)
      .join("\n");
  }
  const alerts = (p.warnings ?? [])
    .map((w) => ({
      title: w.description?.en || w.type?.en || "Weather statement",
      expires: w.expiryTime?.en || null,
      url: w.url?.en || "https://weather.gc.ca/",
    }))
    .filter((a) => !a.expires || Date.parse(a.expires) > +now);
  return { days, alerts };
}
export async function official(now) {
  return parseOfficial(
    (await json(root + "citypageweather-realtime/items/on-118?f=json"))
      .properties,
    now,
  );
}
export async function actuals(today) {
  const missing = new Set([1, 2, 3].map((i) => shift(today, -i))),
    records = [];
  for (const station of ["6106000", "6106001", "6105976"]) {
    try {
      const data = await json(
        root +
          "climate-daily/items?CLIMATE_IDENTIFIER=" +
          station +
          "&sortby=-LOCAL_DATE&limit=5&f=json",
      );
      for (const { properties: p } of data.features) {
        const date = p.LOCAL_DATE.slice(0, 10);
        if (
          !missing.has(date) ||
          p.CLIMATE_IDENTIFIER !== station ||
          num(p.MAX_TEMPERATURE) == null ||
          num(p.MIN_TEMPERATURE) == null
        )
          continue;
        records.push({
          date,
          source: station === "6105976" ? "Ottawa CDA" : "YOW",
          station,
          highC: p.MAX_TEMPERATURE,
          lowC: p.MIN_TEMPERATURE,
          precipMm: num(p.TOTAL_PRECIPITATION),
          snowCm: num(p.TOTAL_SNOW),
        });
        missing.delete(date);
      }
    } catch {
      console.warn("Station unavailable", station);
    }
    if (!missing.size) break;
  }
  if (missing.size) {
    try {
      const { days } = await meteo();
      for (const date of missing) {
        const d = days[date];
        if (d?.highC != null && d.lowC != null)
          records.push({
            date,
            source: "Open-Meteo estimate",
            highC: d.highC,
            lowC: d.lowC,
            precipMm: d.precipMm,
            snowCm: d.snowCm,
          });
      }
    } catch {
      console.warn("Past-day estimates unavailable");
    }
  }
  return records;
}
