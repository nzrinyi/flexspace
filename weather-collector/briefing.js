import { json, localDate, zone } from "./providers/shared.js";

export function timing({ time, enabledAt }, lastDate, now) {
  const date = localDate(now);
  const [hour, minute] = now
    .toLocaleTimeString("en-GB", { timeZone: zone, hourCycle: "h23" })
    .split(":")
    .map(Number);
  const [h, m] = time.split(":").map(Number);
  let delta = h * 60 + m - hour * 60 - minute;
  // Don't back-send today's notification if the user chose a time already past.
  if (
    lastDate === date ||
    delta < -120 ||
    enabledAt.toMillis() >=
      now.getTime() +
        delta * 60000 +
        60000 -
        now.getSeconds() * 1000 -
        now.getMilliseconds()
  )
    delta += 1440;
  return { date, delta };
}

export function trustedEndpoint(endpoint) {
  return /^https:\/\/(?:fcm\.googleapis\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)\/[A-Za-z0-9_~.:/?=&%-]+$/.test(
    endpoint,
  );
}

export async function currentWeather() {
  const q = new URLSearchParams({
    latitude: "45.4375",
    longitude: "-75.6579",
    timezone: zone,
    forecast_days: "1",
    current: "temperature_2m,apparent_temperature,wind_speed_10m",
    daily:
      "temperature_2m_min,temperature_2m_max,precipitation_sum,precipitation_probability_max,snowfall_sum",
  });
  const { current: c, daily: d } = await json(
    "https://api.open-meteo.com/v1/forecast?" + q,
  );
  if (
    d.time[0] !== localDate(Date.now()) ||
    !Number.isFinite(c.apparent_temperature)
  )
    throw Error("Weather unavailable");
  return {
    feels: c.apparent_temperature,
    temp: c.temperature_2m,
    wind: c.wind_speed_10m,
    high: d.temperature_2m_max[0],
    low: d.temperature_2m_min[0],
    chance: d.precipitation_probability_max[0],
    amount: d.precipitation_sum[0],
    snow: d.snowfall_sum[0],
  };
}

export function message(w, fields) {
  const parts = [];
  const add = (key, value, label, unit) => {
    if (fields.includes(key) && Number.isFinite(value))
      parts.push(label + Math.round(value) + unit);
  };
  add("feels", w.feels, "Feels like ", "°C");
  add("temp", w.temp, "Now ", "°C");
  add("highLow", w.high, "High ", "°");
  add("highLow", w.low, "Low ", "°");
  add("wind", w.wind, "Wind ", " km/h");
  if (w.chance > 0) add("chance", w.chance, "", "% chance of precipitation");
  for (const [key, unit] of [
    ["amount", " mm precip."],
    ["snow", " cm snow"],
  ]) {
    if (fields.includes(key) && w[key] > 0)
      parts.push((w[key] < 0.1 ? "<0.1" : +w[key].toFixed(1)) + unit);
  }
  return (
    parts.join(" · ") ||
    (w.chance === 0 && w.amount === 0
      ? "No precipitation expected today."
      : "No update for your selected readings.")
  );
}
