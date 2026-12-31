import { useEffect, useState } from "react";
import { doc, onSnapshot, setDoc, type Firestore } from "firebase/firestore";
import { stations, type Charger } from "./niroModel";

export function useGarage(db: Firestore, uid?: string) {
  const [settings, read] = useState<{
      target?: number;
      home?: Charger;
      station?: string;
    }>({}),
    [error, fail] = useState("");
  const [miles, setMiles] = useState(false);
  useEffect(() => {
    read({});
    fail("");
    if (!uid) return;
    setMiles(localStorage.getItem("niro-units-" + uid) === "mi");
    return onSnapshot(
      doc(db, "ev_config/preferences"),
      (snap) => read(snap.data() ?? {}),
      () => fail("Shared preferences unavailable."),
    );
  }, [db, uid]);
  async function save(data: typeof settings) {
    try {
      await setDoc(doc(db, "ev_config/preferences"), data, { merge: true });
      fail("Preferences saved.");
    } catch {
      fail("Unable to save household preferences.");
    }
  }
  return {
    target: settings.target ?? 80,
    home: settings.home,
    station: settings.station ?? "All stations",
    save,
    error,
    miles,
    units: (value: boolean) => {
      setMiles(value);
      localStorage.setItem("niro-units-" + uid, value ? "mi" : "km");
    },
    distance: (value: unknown) =>
      typeof value === "number" && Number.isFinite(value)
        ? (miles ? value / 1.609344 : value).toLocaleString(undefined, {
            maximumFractionDigits: 1,
          }) + (miles ? " mi" : " km")
        : "Unavailable",
  };
}
export function Preferences({
  garage: g,
}: {
  garage: ReturnType<typeof useGarage>;
}) {
  return (
    <>
      <label>
        Distance units
        <select
          value={g.miles ? "mi" : "km"}
          onChange={(e) => g.units(e.target.value === "mi")}
        >
          <option>km</option>
          <option>mi</option>
        </select>
      </label>
      <details>
        <summary>Household charging preferences</summary>
        <form
          key={JSON.stringify([g.home, g.target, g.station])}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              str = (k: string) => String(f.get(k)),
              num = (k: string) => Number(str(k));
            const name = str("name").trim(),
              station = str("station");
            void g.save({
              target: num("target"),
              station: station === g.home?.name ? name : station,
              ...(name
                ? {
                    home: {
                      name,
                      method: str("method") as Charger["method"],
                      unit: str("unit") as Charger["unit"],
                      power: str("power") ? num("power") : null,
                      rate: str("rate") ? num("rate") : null,
                      fee: num("fee"),
                      tax: num("tax"),
                      minimum: num("minimum"),
                    },
                  }
                : {}),
            });
          }}
        >
          <label>
            Daily target (%)
            <input
              type="number"
              name="target"
              min="1"
              max="100"
              required
              defaultValue={g.target}
            />
          </label>
          <label>
            Preferred location
            <select name="station" defaultValue={g.station}>
              {[
                "All stations",
                ...stations.map((s) => s.name),
                ...(g.home ? [g.home.name] : []),
              ].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Custom charging location
            <input
              name="name"
              maxLength={80}
              defaultValue={g.home?.name ?? "Home"}
            />
          </label>
          <label>
            Method
            <select name="method" defaultValue={g.home?.method}>
              <option>AC</option>
              <option>DC</option>
            </select>
          </label>
          <label>
            Billing unit
            <select name="unit" defaultValue={g.home?.unit ?? "kWh"}>
              {["kWh", "hour", "minute", "session"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {(["power", "rate", "fee", "minimum", "tax"] as const).map((k, i) => (
            <label key={k}>
              {
                [
                  "Power (kW)",
                  "Rate (CAD per billing unit)",
                  "Session fee (CAD)",
                  "Session minimum (CAD)",
                  "Tax (%)",
                ][i]
              }
              <input
                type="number"
                name={k}
                min={k === "power" ? 0.01 : 0}
                max={10000}
                step="any"
                defaultValue={g.home?.[k] ?? (i > 1 ? 0 : "")}
              />
            </label>
          ))}
          <button>Save charging preferences</button>
        </form>
      </details>
      <small role="status">{g.error}</small>
    </>
  );
}
