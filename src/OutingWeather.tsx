import { useEffect, useState } from "react";
const endpoint =
  "https://api.open-meteo.com/v1/forecast?latitude=45.4375&longitude=-75.6579&current=temperature_2m,apparent_temperature,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=America%2FToronto&forecast_days=3";
const key = "outings.weather",
  ttl = 30 * 60 * 1000;
type Forecast = {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
  };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    weather_code: number[];
  };
};
type Stored = { when: number; data: Forecast };
function valid(data: Forecast, today: string) {
  return (
    data?.daily?.time?.[0] === today &&
    [
      data.current?.temperature_2m,
      data.current?.apparent_temperature,
      ...[0, 1].flatMap((i) => [
        data.daily.temperature_2m_max?.[i],
        data.daily.temperature_2m_min?.[i],
      ]),
    ].every(Number.isFinite)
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
  if (!value || !valid(value.data, today)) return null;
  const { current: c, daily: d } = value.data;
  const cold = c.apparent_temperature <= -15,
    wet = d.precipitation_probability_max[0] >= 60;
  return (
    <aside className="forecast" aria-label="Ottawa weather">
      <strong>Ottawa · {Math.round(c.temperature_2m)}°C</strong>
      <span>Feels like {Math.round(c.apparent_temperature)}°C</span>
      {["Today", "Tomorrow"].map((name, i) => (
        <span key={name}>
          {name} ↑ {Math.round(d.temperature_2m_max[i])}° ↓{" "}
          {Math.round(d.temperature_2m_min[i])}°
        </span>
      ))}
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
        Open-Meteo
      </a>
      {(cold || wet) && (
        <div>
          {cold ? "Bundle up!" : "Rain or snow is likely."} A warm pool, library
          Stay & Play or Starr Gymnastics could be a good indoor pick today.
        </div>
      )}
    </aside>
  );
}
