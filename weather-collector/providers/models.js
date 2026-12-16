import { json, localDate, zone, num, empty } from "./shared.js";
const weather = (code) =>
  code == null
    ? ""
    : code <= 3
      ? ["Clear", "Mainly clear", "Partly cloudy", "Overcast"][code]
      : code <= 48
        ? "Fog"
        : code <= 55
          ? "Drizzle"
          : [56, 57, 66, 67].includes(code)
            ? "Freezing rain"
            : code <= 65
              ? "Rain"
              : code <= 77
                ? "Snow"
                : code <= 82
                  ? "Showers"
                  : code <= 86
                    ? "Snow showers"
                    : "Thunderstorms";
export async function meteo(model) {
  const params = new URLSearchParams({
    latitude: "45.4375",
    longitude: "-75.6579",
    daily:
      "temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum" +
      (model ? ",precipitation_probability_max,weather_code" : ""),
    timezone: zone,
    forecast_days: model ? "7" : "1",
    ...(model ? { models: model } : { past_days: "3" }),
  });
  const { daily: d } = await json(
    "https://api.open-meteo.com/v1/forecast?" + params,
  );
  return {
    days: Object.fromEntries(
      d.time.map((date, i) => [
        date,
        {
          highC: num(d.temperature_2m_max[i]),
          lowC: num(d.temperature_2m_min[i]),
          precipProb: num(d.precipitation_probability_max?.[i]),
          precipMm: num(d.precipitation_sum[i]),
          snowCm: num(d.snowfall_sum[i]),
          condition: weather(d.weather_code?.[i]),
        },
      ]),
    ),
  };
}
export async function weatherapi() {
  const data = await json(
    "https://api.weatherapi.com/v1/forecast.json?" +
      new URLSearchParams({
        key: process.env.WEATHERAPI_KEY,
        q: "45.4375,-75.6579",
        days: "7",
        aqi: "no",
        alerts: "yes",
      }),
  );
  return {
    days: Object.fromEntries(
      data.forecast.forecastday.map(({ date, day: d }) => [
        date,
        {
          highC: num(d.maxtemp_c),
          lowC: num(d.mintemp_c),
          precipProb:
            num(
              Math.max(
                d.daily_chance_of_rain ?? -1,
                d.daily_chance_of_snow ?? -1,
              ),
            ) === -1
              ? null
              : Math.max(
                  d.daily_chance_of_rain ?? 0,
                  d.daily_chance_of_snow ?? 0,
                ),
          precipMm: num(d.totalprecip_mm),
          snowCm: num(d.totalsnow_cm),
          condition: d.condition?.text || "",
        },
      ]),
    ),
  };
}
export function blocks(list) {
  const days = {};
  for (const row of list) {
    const date = localDate(row.dt * 1000);
    const d = (days[date] ??= { ...empty(), snowCm: 0, precipMm: 0 });
    d.blockCount = (d.blockCount ?? 0) + 1;
    d.highC = Math.max(
      d.highC ?? -Infinity,
      row.main.temp_max ?? row.main.temp,
    );
    d.lowC = Math.min(d.lowC ?? Infinity, row.main.temp_min ?? row.main.temp);
    if (num(row.pop) != null && row.pop * 100 >= (d.precipProb ?? 0)) {
      d.precipProb = row.pop * 100;
      d.condition = row.weather?.[0]?.description || "";
    }
    const snow = row.snow?.["3h"] ?? 0;
    d.precipMm += (row.rain?.["3h"] ?? 0) + snow;
    // OpenWeather reports snow as water equivalent. Approximate depth using 10:1.
    d.snowCm += snow;
  }
  return { days };
}
export async function openweather() {
  return blocks(
    (
      await json(
        "https://api.openweathermap.org/data/2.5/forecast?" +
          new URLSearchParams({
            lat: "45.4375",
            lon: "-75.6579",
            units: "metric",
            appid: process.env.OPENWEATHER_API_KEY,
          }),
      )
    ).list,
  );
}
