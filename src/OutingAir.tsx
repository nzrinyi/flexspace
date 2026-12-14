import { useState, useEffect } from "react";
import { home } from "./facilities";
import { airLevel } from "./outingsConditions";
import { Leaf } from "lucide-react";
const endpoint =
  "https://air-quality-api.open-meteo.com/v1/air-quality?" +
  new URLSearchParams({
    latitude: String(home[0]),
    longitude: String(home[1]),
    timezone: "America/Toronto",
    current: "us_aqi,pm2_5",
    forecast_days: "1",
  });
type Air = { us_aqi: number; pm2_5: number; time: string };
const key = "outings.air";
function cache(): Air | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved && Date.now() - saved.at < 1800000) return saved.air;
  } catch {}
  return null;
}
let pending: Promise<Air> | undefined;
function request() {
  return (pending ??= fetch(endpoint, { signal: AbortSignal.timeout(10000) })
    .then(async (r) => {
      if (!r.ok) throw Error();
      const { current: air } = await r.json();
      if (!Number.isFinite(air?.us_aqi)) throw Error();
      try {
        localStorage.setItem(key, JSON.stringify({ air, at: Date.now() }));
      } catch {}
      return air;
    })
    .finally(() => {
      pending = undefined;
    }));
}
export function OutingAir() {
  const [air, set] = useState(cache);
  useEffect(() => {
    let active = true;
    async function update() {
      let fresh = cache();
      try {
        fresh ??= await request();
      } catch {}
      if (active) set(fresh);
    }
    void update();
    const timer = setInterval(update, 1800000);
    window.addEventListener("online", update);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("online", update);
    };
  }, []);
  return (
    <div className="out-air">
      <Leaf size={18} aria-hidden="true" />
      <div>
        <strong>
          Air quality · {air ? airLevel(air.us_aqi) : "Unavailable"}
        </strong>
        {air && (
          <div>
            US AQI {Math.round(air.us_aqi)}
            {Number.isFinite(air.pm2_5) &&
              " · PM₂.₅ " + air.pm2_5.toFixed(1) + " µg/m³"}
          </div>
        )}
      </div>
    </div>
  );
}
