import {
  Cloud,
  Sun,
  Moon,
  CloudSun,
  CloudMoon,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudSnow,
  CloudLightning,
  Wind,
  X,
  TriangleAlert,
} from "lucide-react";
import { windLevel, reminders } from "./outingsConditions";
import { OutingAir } from "./OutingAir";
import { useState, useRef, useEffect } from "react";
import { home } from "./facilities";
const current = [
  "temperature_2m",
  "apparent_temperature",
  "weather_code",
  "relative_humidity_2m",
  "wind_speed_10m",
  "wind_gusts_10m",
  "cloud_cover",
  "precipitation",
  "is_day",
] as const;
const daily = [
  "temperature_2m_max",
  "temperature_2m_min",
  "apparent_temperature_max",
  "apparent_temperature_min",
  "precipitation_probability_max",
  "weather_code",
  "precipitation_sum",
  "snowfall_sum",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "uv_index_max",
  "daylight_duration",
  "sunshine_duration",
] as const;
const hourly = [
  "temperature_2m",
  "apparent_temperature",
  "weather_code",
  "precipitation_probability",
  "wind_speed_10m",
  "precipitation",
  "snowfall",
  "relative_humidity_2m",
  "visibility",
  "uv_index",
] as const;
const endpoint =
  "https://api.open-meteo.com/v1/forecast?" +
  new URLSearchParams({
    latitude: String(home[0]),
    longitude: String(home[1]),
    timezone: "America/Toronto",
    forecast_days: "7",
    current: current.join(","),
    daily: [...daily, "sunrise", "sunset"].join(","),
    hourly: hourly.join(","),
  });
const key = "outings.weather.week",
  ttl = 30 * 60 * 1000;
type Forecast = {
  current: Record<(typeof current)[number], number> & { time: string };
  daily: Record<(typeof daily)[number], number[]> & {
    time: string[];
    sunrise: string[];
    sunset: string[];
  };
  hourly: Record<(typeof hourly)[number], number[]> & { time: string[] };
};
type Stored = { when: number; data: Forecast };
function valid(data: Forecast, today: string) {
  return (
    data?.daily?.time?.[0] === today &&
    data.daily.time.length === 7 &&
    Number.isFinite(data.current?.temperature_2m) &&
    typeof data.current.time === "string" &&
    hourly.every((k) => Array.isArray(data.hourly?.[k])) &&
    Array.isArray(data.hourly.time) &&
    [...daily, "sunrise", "sunset"].every((k) =>
      Array.isArray(data.daily[k as keyof Forecast["daily"]]),
    )
  );
}
function condition(code: number) {
  if (code === 0) return "Clear";
  if (code === 1) return "Mostly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if ([56, 57, 66, 67].includes(code)) return "Freezing rain";
  if (code >= 51 && code <= 55) return "Drizzle";
  if (code >= 61 && code <= 65) return code === 65 ? "Heavy rain" : "Rain";
  if (code >= 71 && code <= 77) return code === 75 ? "Heavy snow" : "Snow";
  if (code >= 80 && code <= 82) return "Showers";
  if (code === 85 || code === 86) return "Snow showers";
  if (code >= 95) return "Thunderstorms";
  return "—";
}
const unit = (n: number, suffix: string, places = 0) =>
  Number.isFinite(n) ? Number(n.toFixed(places)) + suffix : "—";
const temp = (n: number) => unit(n, "°");
const pct = (n: number) => unit(n, "%");
const wind = (n: number) => unit(n, " km/h");
const hour = (iso: string) => {
  if (!iso) return "—";
  const h = Number(iso.slice(11, 13));
  return (
    (h % 12 || 12) +
    (iso.slice(14, 16) === "00" ? "" : iso.slice(13, 16)) +
    (h < 12 ? " am" : " pm")
  );
};
const dateLabel = (date: string, short = false) =>
  new Date(date + "T12:00Z").toLocaleDateString("en-CA", {
    timeZone: "America/Toronto",
    weekday: short ? "short" : "long",
    ...(!short && { month: "short", day: "numeric" }),
  });
function WeatherIcon({
  code,
  night = false,
  size = 20,
}: {
  code: number;
  night?: boolean;
  size?: number;
}) {
  const Icon =
    code === 0
      ? night
        ? Moon
        : Sun
      : code <= 2
        ? night
          ? CloudMoon
          : CloudSun
        : code === 3
          ? Cloud
          : code <= 48
            ? CloudFog
            : code <= 57
              ? CloudDrizzle
              : code >= 95
                ? CloudLightning
                : (code >= 71 && code <= 77) || code === 85 || code === 86
                  ? CloudSnow
                  : CloudRain;
  return <Icon size={size} aria-hidden="true" className="weather-icon" />;
}
function Breeze({ speed, gust }: { speed: number; gust?: number }) {
  if (!Number.isFinite(speed)) return <>—</>;
  const level = windLevel(speed);
  return (
    <>
      <span className={"breeze " + level}>
        <Wind size={16} aria-hidden="true" />
        {level}
      </span>{" "}
      {wind(speed)}
      {gust != null && Number.isFinite(gust) && (
        <small> · Gusts {wind(gust)}</small>
      )}
    </>
  );
}
function Metrics({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="metrics">
      {items.map(([label, v]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function cached(today: string): Stored | null {
  try {
    const c = JSON.parse(localStorage.getItem(key) || "null");
    if (c && Date.now() - c.when < ttl && valid(c.data, today)) return c;
  } catch {}
  return null;
}
let pending: Promise<Stored> | undefined;
function forecast(today: string) {
  return (pending ??= fetch(endpoint, { signal: AbortSignal.timeout(12000) })
    .then(async (r) => {
      if (!r.ok) throw Error();
      const data = await r.json();
      if (!valid(data, today)) throw Error();
      const value = { when: Date.now(), data };
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
      return value;
    })
    .finally(() => {
      pending = undefined;
    }));
}
export function OutingWeather({ today }: { today: string }) {
  const popup = useRef<HTMLDialogElement>(null);
  const [day, choose] = useState(0);
  const [value, save] = useState(() => cached(today));
  useEffect(() => {
    let active = true,
      timer: number;
    async function update() {
      clearTimeout(timer);
      let next = cached(today);
      try {
        next ??= await forecast(today);
      } catch {}
      if (!active) return;
      save(next);
      timer = window.setTimeout(
        update,
        next ? Math.max(1000, next.when + ttl - Date.now()) : 300000,
      );
    }
    void update();
    window.addEventListener("online", update);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("online", update);
    };
  }, [today]);
  const data = value && valid(value.data, today) ? value.data : null;
  const c = data?.current,
    d = data?.daily,
    h = data?.hourly;
  const [dismissed, dismiss] = useState(() => {
    try {
      return localStorage.getItem("outings.dismissed");
    } catch {
      return null;
    }
  });
  const alerts =
    c && d
      ? reminders(
          today,
          d.temperature_2m_max[0],
          c.apparent_temperature,
          d.precipitation_sum[0],
          d.precipitation_probability_max[0],
          d.snowfall_sum[0],
        )
      : [];
  const reminderId = today + alerts.join("|");
  const tip =
    d &&
    c &&
    (day === 0 ? c.apparent_temperature : d.apparent_temperature_max[day]) <=
      -15
      ? "Bundle up. A warm pool or library visit is a good pick for this cold."
      : d && d.precipitation_probability_max[day] >= 60
        ? "Precipitation is likely. Check the hourly forecast or plan an indoor outing."
        : d && d.uv_index_max[day] >= 6
          ? "High UV. Pack sunscreen and hats for outdoor time."
          : "";
  return (
    <>
      <button
        className="weather-toggle"
        aria-haspopup="dialog"
        onClick={() => {
          choose(0);
          popup.current?.showModal();
          if (popup.current) popup.current.scrollTop = 0;
        }}
      >
        <WeatherIcon
          code={c?.weather_code ?? 2}
          night={c?.is_day === 0}
          size={24}
        />
        {c ? (
          <>
            <strong>
              {temp(c.temperature_2m)}C · {condition(c.weather_code)}
            </strong>
            <span>Feels like {temp(c.apparent_temperature)}</span>
          </>
        ) : (
          <strong>Ottawa weather</strong>
        )}
        <b>Forecast ›</b>
      </button>
      {alerts.length > 0 && dismissed !== reminderId && (
        <aside className="weather-alert" role="status">
          <TriangleAlert aria-hidden="true" size={18} />
          <span>{alerts.join(" · ")} today</span>
          <button
            aria-label="Dismiss weather alert"
            onClick={() => {
              dismiss(reminderId);
              try {
                localStorage.setItem("outings.dismissed", reminderId);
              } catch {}
            }}
          >
            <X size={17} />
          </button>
        </aside>
      )}
      <dialog
        className="weather-dialog"
        aria-label="Ottawa weather"
        ref={popup}
      >
        <div className="weather-head">
          <h2>Ottawa weather</h2>
          <button onClick={() => popup.current?.close()}>Close</button>
        </div>
        {c && d && h && value ? (
          <>
            <section className="weather-now">
              <small>Now · {hour(c.time)} Ottawa time</small>
              <div>
                <WeatherIcon
                  code={c.weather_code}
                  night={!c.is_day}
                  size={32}
                />{" "}
                <strong>{temp(c.temperature_2m)}C</strong>{" "}
                {condition(c.weather_code)}
              </div>
              Feels like {temp(c.apparent_temperature)}C · Humidity{" "}
              {pct(c.relative_humidity_2m)}
              <Metrics
                items={[
                  [
                    "Wind",
                    <Breeze speed={c.wind_speed_10m} gust={c.wind_gusts_10m} />,
                  ],
                  ["Cloud cover", pct(c.cloud_cover)],
                  ["Precipitation", unit(c.precipitation, " mm", 1)],
                ]}
              />
              <OutingAir />
            </section>
            <h3>7-day forecast</h3>
            <div className="weather-days">
              {d.time.map((date, i) => (
                <button
                  key={date}
                  aria-pressed={day === i}
                  aria-label={dateLabel(date)}
                  onClick={() => choose(i)}
                >
                  {dateLabel(date, true)}
                  <WeatherIcon code={d.weather_code[i]} />
                  <b>{temp(d.temperature_2m_max[i])}</b>
                  <span>{temp(d.temperature_2m_min[i])}</span>
                </button>
              ))}
            </div>
            <h3>
              {dateLabel(d.time[day])} · {condition(d.weather_code[day])}
            </h3>
            {tip && <p className="weather-tip">{tip}</p>}
            <Metrics
              items={[
                [
                  "Feels like",
                  temp(d.apparent_temperature_min[day]) +
                    " to " +
                    temp(d.apparent_temperature_max[day]),
                ],
                ["Precip. chance", pct(d.precipitation_probability_max[day])],
                ["Total precip.", unit(d.precipitation_sum[day], " mm", 1)],
                ["Snowfall", unit(d.snowfall_sum[day], " cm", 1)],
                [
                  "Peak wind",
                  <Breeze
                    speed={d.wind_speed_10m_max[day]}
                    gust={d.wind_gusts_10m_max[day]}
                  />,
                ],
                ["Sunrise", hour(d.sunrise[day])],
                ["Sunset", hour(d.sunset[day])],
                ["Max UV", unit(d.uv_index_max[day], "", 1)],
                ["Daylight", unit(d.daylight_duration[day] / 3600, " h", 1)],
                ["Sunshine", unit(d.sunshine_duration[day] / 3600, " h", 1)],
              ]}
            />
            <h3>Hourly forecast</h3>
            {h.time.map(
              (iso, i) =>
                iso.startsWith(d.time[day]) &&
                (day !== 0 || iso.slice(0, 13) >= c.time.slice(0, 13)) && (
                  <details className="weather-hour" key={i}>
                    <summary>
                      <b>{hour(iso)}</b>
                      <span>
                        <WeatherIcon code={h.weather_code[i]} size={16} />{" "}
                        {condition(h.weather_code[i])}
                      </span>
                      <strong>{temp(h.temperature_2m[i])}</strong>
                      <span>{pct(h.precipitation_probability[i])}</span>
                    </summary>
                    <Metrics
                      items={[
                        ["Feels like", temp(h.apparent_temperature[i])],
                        ["Wind", <Breeze speed={h.wind_speed_10m[i]} />],
                        ["Humidity", pct(h.relative_humidity_2m[i])],
                        ["Precipitation", unit(h.precipitation[i], " mm", 1)],
                        ["Snowfall", unit(h.snowfall[i], " cm", 1)],
                        ["UV index", unit(h.uv_index[i], "", 1)],
                        ["Visibility", unit(h.visibility[i] / 1000, " km", 1)],
                      ]}
                    />
                  </details>
                ),
            )}
          </>
        ) : (
          <p>
            Forecast unavailable. Check your connection and try again later.
          </p>
        )}
      </dialog>
    </>
  );
}
