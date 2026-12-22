import { createContext, useEffect, useState, useContext, useRef } from "react";
import {
  Sun,
  Moon,
  CloudSun,
  CloudMoon,
  Cloud,
  CloudFog,
  CloudRain,
  CloudLightning,
  CloudSnow,
  CloudDrizzle,
} from "lucide-react";
import { weatherFormatter, shift, label } from "./analysis";

type Hour = {
  time: string;
  temperature_2m: number;
  apparent_temperature: number;
  weather_code: number;
  is_day: number;
  rain: number;
  showers: number;
  snowfall: number;
  precipitation_probability: number;
  uv_index: number;
};
type Forecast = {
  current: Hour;
  hourly: { [K in keyof Hour]: Hour[K][] };
  daily: {
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    precipitation_sum: number[];
    rain_sum: number[];
    showers_sum: number[];
    snowfall_sum: number[];
    time: string[];
    weather_code: number[];
    uv_index_max: number[];
  };
};
type Conditions = {
  showUV?: boolean;
  showAQI?: boolean;
  forecast?: Forecast;
  aqi?: number;
  failed?: boolean;
};
export const LocalWeather = createContext<Conditions>({});
export function useConditions(today: string) {
  const [data, set] = useState<Conditions>({});
  useEffect(() => {
    const controller = new AbortController();
    const params =
      "&latitude=45.4375&longitude=-75.6579&timezone=America%2FToronto";
    async function get(url: string) {
      const r = await fetch(url + params, {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(14000),
        ]),
      });
      if (!r.ok) throw Error();
      return r.json();
    }
    function load() {
      const common = "temperature_2m,apparent_temperature,weather_code,is_day";
      get(
        "https://api.open-meteo.com/v1/forecast?forecast_days=16&current=" +
          common +
          ",uv_index&hourly=" +
          common +
          ",precipitation_probability,uv_index,rain,showers,snowfall&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code,uv_index_max,rain_sum,showers_sum,snowfall_sum",
      )
        .then((forecast) => set((old) => ({ ...old, forecast, failed: false })))
        .catch(() => {
          if (!controller.signal.aborted)
            set((old) => ({ ...old, forecast: undefined, failed: true }));
        });
      get(
        "https://air-quality-api.open-meteo.com/v1/air-quality?current=us_aqi",
      )
        .then((d) => set((old) => ({ ...old, aqi: d.current.us_aqi })))
        .catch(() => {
          if (!controller.signal.aborted)
            set((old) => ({ ...old, aqi: undefined }));
        });
    }
    load();
    const timer = setInterval(load, 900000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [today]);
  return data;
}
export function Sky({
  code,
  night = false,
  size = 28,
}: {
  code?: number;
  night?: boolean;
  size?: number;
}) {
  if (code == null) return null;
  const [Icon, title, color] =
    code >= 95
      ? ([CloudLightning, "Thunderstorm", "#9253ba"] as const)
      : (code >= 71 && code <= 77) || code === 85 || code === 86
        ? ([CloudSnow, "Snow", "#389ecb"] as const)
        : code >= 61
          ? ([CloudRain, "Rain", "#2478cc"] as const)
          : code >= 51
            ? ([CloudDrizzle, "Drizzle", "#2495bd"] as const)
            : code >= 45
              ? ([CloudFog, "Fog", "#8896a7"] as const)
              : code === 3
                ? ([Cloud, "Overcast", "#839bb4"] as const)
                : code > 0
                  ? ([
                      night ? CloudMoon : CloudSun,
                      "Partly cloudy",
                      night ? "#ce921c" : "#edae16",
                    ] as const)
                  : ([
                      night ? Moon : Sun,
                      "Clear",
                      night ? "#ce921c" : "#efb000",
                    ] as const);
  return (
    <Icon
      role="img"
      aria-label={title}
      size={size}
      style={{
        color,
        fill: code === 0 ? (night ? "#ffd263" : "#ffda55") : "none",
      }}
    />
  );
}
type Format = ReturnType<typeof weatherFormatter>;
function uv(v: number | undefined, fmt: Format) {
  return v == null
    ? "—"
    : fmt(v, "") +
        " · " +
        (v < 3
          ? "Low"
          : v < 6
            ? "Moderate"
            : v < 8
              ? "High"
              : v < 11
                ? "Very high"
                : "Extreme");
}
export function Current({
  fmt,
  high,
  low,
}: {
  fmt: Format;
  high: number | null;
  low: number | null;
}) {
  const { forecast, aqi, showUV, showAQI } = useContext(LocalWeather),
    c = forecast?.current;
  return (
    <div className="wt-now">
      <div className="wt-temp">
        <Sky size={48} code={c?.weather_code} night={!c?.is_day} />
        <div>
          <small>Now</small>
          <strong>{fmt(c?.temperature_2m, "°C")}</strong>
        </div>
      </div>
      <div className="wt-feels">
        Feels like <b>{fmt(c?.apparent_temperature, "°C")}</b>
        <br />
        High <b>{fmt(high)}</b> · Low <b>{fmt(low)}</b>
      </div>
      {(showUV || showAQI) && (
        <div className="wt-air">
          {showUV && (
            <span>
              UV <b>{uv(c?.uv_index, fmt)}</b>
            </span>
          )}
          {showAQI && (
            <span>
              Air quality (US AQI){" "}
              <b>
                {aqi == null
                  ? "—"
                  : Math.round(aqi) +
                    " · " +
                    (aqi <= 50
                      ? "Good"
                      : aqi <= 100
                        ? "Moderate"
                        : aqi <= 150
                          ? "Unhealthy for sensitive groups"
                          : aqi <= 200
                            ? "Unhealthy"
                            : aqi <= 300
                              ? "Very unhealthy"
                              : "Hazardous")}
              </b>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function rainfall(rain: number, showers: number) {
  return rain == null || showers == null ? null : rain + showers;
}
function peak(values: (number | null)[]) {
  return Math.max(1, ...values.map((v) => v ?? 0));
}
function Depth({
  amount,
  max,
  fmt,
  snow = false,
}: {
  amount: number | null;
  max: number;
  fmt: Format;
  snow?: boolean;
}) {
  const unit = snow ? "cm" : "mm";
  const text =
    amount != null && amount > 0 && fmt(amount, "") === fmt(0, "")
      ? fmt(0, "") === "0"
        ? "<1"
        : "<0.1"
      : fmt(amount, "");
  return (
    <span
      className={"wt-depth" + (snow ? " wt-snow" : "")}
      aria-label={
        (snow ? "Snow " : "Rain ") +
        (amount == null ? "unavailable" : text + " " + unit)
      }
    >
      <span>{text}</span>
      <i
        style={{
          height: amount ? "max(3px," + (amount / max) * 48 + "px)" : 0,
        }}
      />
    </span>
  );
}
export function PrecipWeek({
  today,
  fmt,
  open,
  active,
}: {
  today: string;
  fmt: Format;
  open: (date: string) => void;
  active?: string;
}) {
  const daily = useContext(LocalWeather).forecast?.daily;
  if (!daily) return null;
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = shift(today, i),
      j = daily.time.indexOf(date);
    return {
      date,
      rain: rainfall(daily.rain_sum[j], daily.showers_sum[j]),
      snow: daily.snowfall_sum[j],
    };
  });
  const rainMax = peak(days.map((d) => d.rain)),
    snowMax = peak(days.map((d) => d.snow));
  const snowy = days.some((d) => d.snow > 0);
  return (
    <div className="wt-precip">
      <div className="wt-line">
        <b>Rain (mm){snowy ? " · Snow (cm)" : ""}</b>
        <small>Open-Meteo</small>
      </div>
      <div className="wt-columns">
        {days.map(({ date, rain, snow }, i) => (
          <button
            key={date}
            aria-expanded={active === date}
            onClick={() => open(date)}
          >
            <b>{i ? label(date).split(",")[0] : "Today"}</b>
            <Depth amount={rain} max={rainMax} fmt={fmt} />
            {snowy && <Depth amount={snow} max={snowMax} fmt={fmt} snow />}
          </button>
        ))}
      </div>
      {snowy && (
        <small>
          Blue shows rain and white shows snow. Each uses its own scale.
        </small>
      )}
    </div>
  );
}
export function Hourly({ date, fmt }: { date: string; fmt: Format }) {
  const { forecast, failed, showUV } = useContext(LocalWeather);
  const strip = useRef<HTMLDivElement>(null);
  const now = forecast?.current.time?.slice(0, 13);
  const h = forecast?.hourly;
  useEffect(() => {
    const current = strip.current?.querySelector<HTMLElement>(
      '[aria-current="time"]',
    );
    if (current && strip.current)
      strip.current.scrollLeft = current.offsetLeft - strip.current.offsetLeft;
  }, [date, now]);
  if (!h)
    return (
      <p>
        {failed ? "Hourly weather unavailable." : "Loading hourly weather…"}
      </p>
    );
  const hours = h.time
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.startsWith(date));
  const rain = hours.map(({ i }) => rainfall(h.rain[i], h.showers[i]));
  const snow = hours.map(({ i }) => h.snowfall[i]);
  const snowy = snow.some((v) => v > 0);
  const rainMax = peak(rain),
    snowMax = peak(snow);
  return (
    <>
      <h3>Hourly · {label(date)}</h3>
      <small>
        Open-Meteo · Rain (mm) {snowy && " · Snow (cm)"}
        {showUV && (
          <>
            {" "}
            · Peak UV{" "}
            {uv(
              forecast.daily.uv_index_max[forecast.daily.time.indexOf(date)],
              fmt,
            )}
          </>
        )}
      </small>
      <div
        ref={strip}
        className="wt-hours"
        tabIndex={0}
        aria-label="Hourly forecast"
      >
        {hours.map(({ t, i }, index) => {
          const hour = Number(t.slice(11, 13));
          return (
            <div
              key={i}
              aria-current={t.slice(0, 13) === now ? "time" : undefined}
            >
              <b>
                {hour % 12 || 12} {hour < 12 ? "am" : "pm"}
              </b>
              <Sky code={h.weather_code[i]} night={!h.is_day[i]} />
              <strong>{fmt(h.temperature_2m[i])}</strong>
              <small>Feels {fmt(h.apparent_temperature[i])}</small>
              <span>{fmt(h.precipitation_probability[i], "%")}</span>
              {showUV && <small>UV {fmt(h.uv_index[i], "")}</small>}
              <Depth amount={rain[index]} max={rainMax} fmt={fmt} />
              {snowy && (
                <Depth amount={snow[index]} max={snowMax} fmt={fmt} snow />
              )}
            </div>
          );
        })}
        {!hours.length && "Hourly weather unavailable."}
      </div>
    </>
  );
}
