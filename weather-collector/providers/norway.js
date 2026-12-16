import { empty, json, localDate, num, sum } from "./shared.js";

export async function norway() {
  const data = await json(
    "https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=45.4375&lon=-75.6579",
  );
  return norwayDays(data.properties.timeseries);
}

export function norwayDays(series) {
  const days = {};
  const coverage = new Map();
  const hour = 3600000;
  for (const { time, data } of series) {
    const start = Date.parse(time);
    const temp = num(data.instant?.details?.air_temperature);
    // MET publishes overlapping 1, 6 and 12 hour forecasts. Use the shortest
    // available period and never add a longer period on top of hourly data.
    const hours = data.next_1_hours ? 1 : 6;
    const period = data["next_" + hours + "_hours"];
    const {
      precipitation_amount: mm,
      probability_of_precipitation: pop,
      air_temperature_max: max,
      air_temperature_min: min,
    } = period?.details ?? {};
    const symbol = period?.summary?.symbol_code?.split("_")[0];
    const startDay = localDate(start);
    for (let i = 0; i < (period ? hours : 1); i++) {
      const date = localDate(start + i * hour);
      const d = (days[date] ??= empty());
      const c = coverage.get(date) ?? { hours: 0, wettest: -1 };
      coverage.set(date, c);
      if (i === 0 && temp !== null) {
        d.highC = Math.max(d.highC ?? -Infinity, temp);
        d.lowC = Math.min(d.lowC ?? Infinity, temp);
      }
      if (!period) continue;
      c.hours++;
      // Only attribute extrema when their entire interval falls on one day.
      if (i === 0 && localDate(start + (hours - 1) * hour) === startDay) {
        if (num(max) != null) d.highC = Math.max(d.highC ?? -Infinity, max);
        if (num(min) != null) d.lowC = Math.min(d.lowC ?? Infinity, min);
      }
      if (num(mm) != null) d.precipMm = sum(d.precipMm, mm / hours);
      if (num(pop) != null) d.precipProb = Math.max(d.precipProb ?? 0, pop);
      if (symbol && (mm ?? 0) / hours > c.wettest) {
        c.wettest = (mm ?? 0) / hours;
        const words = symbol
          .replace(/^(light|heavy|partly|clear)(?=.)/, "$1 ")
          .replace("showers", " showers")
          .replace("andthunder", " and thunder");
        d.condition = words[0].toUpperCase() + words.slice(1);
      }
    }
  }
  for (const [date, d] of Object.entries(days)) {
    if (coverage.get(date).hours < 18) d.isPartialDay = true;
    if (d.precipMm != null) d.precipMm = +d.precipMm.toFixed(3);
  }
  return { days };
}
