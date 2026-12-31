import { useState } from "react";
import { PlugZap } from "lucide-react";
import { Help } from "./NiroLayout";
import { estimate, stations, type Charger } from "./niroModel";
export function NiroCharging({
  accountId,
  charge,
  target = 80,
  home,
  preferred = "All stations",
}: {
  accountId: string;
  charge: number | null;
  target?: number;
  home?: Charger;
  preferred?: string;
}) {
  const [open, setOpen] = useState(
    () => localStorage.getItem("niro-calculator-open-" + accountId) === "true",
  );
  const [manual, setManual] = useState<string | null>(null),
    [goal, setGoal] = useState<string | null>(null),
    [selection, setSelection] = useState<string | null>(null),
    [rate, setRate] = useState(".54"),
    [sort, setSort] = useState("Cost"),
    [method, setMethod] = useState("All");
  const start = manual ?? String(charge ?? ""),
    end = goal ?? String(target),
    station = selection ?? preferred;
  const valid = [start, end].every(
    (s) => s.trim() !== "" && Number.isFinite(+s) && +s >= 0 && +s <= 100,
  );
  const all = home ? [...stations, home] : stations;
  const results = all
    .filter(
      (s) =>
        (station === "All stations" || s.name === station) &&
        (method === "All" || s.method === method),
    )
    .map((s) => {
      const source = s === stations[2] ? { ...s, rate: +rate } : s;
      return { source, e: estimate(source, +start, +end, 64.8) };
    })
    .sort(
      (a, b) =>
        (a.e?.[sort === "Cost" ? "cost" : "hours"] ?? Infinity) -
        (b.e?.[sort === "Cost" ? "cost" : "hours"] ?? Infinity),
    );
  return (
    <details
      className="niro-calc"
      open={open}
      onToggle={(e) => {
        setOpen(e.currentTarget.open);
        localStorage.setItem(
          "niro-calculator-open-" + accountId,
          String(e.currentTarget.open),
        );
      }}
    >
      <summary>
        <PlugZap /> Charging calculator <small>Time and cost</small>
      </summary>
      {open && (
        <>
          <div className="niro-controls">
            {[
              ["Starting charge", start, setManual],
              ["Target charge", end, setGoal],
            ].map(([label, value, set]) => (
              <label key={String(label)}>
                {String(label)} (%)
                <input
                  inputMode="decimal"
                  type="number"
                  min="0"
                  max="100"
                  value={String(value)}
                  onChange={(e) => (set as (v: string) => void)(e.target.value)}
                />
              </label>
            ))}
          </div>
          {manual !== null && charge != null && (
            <button onClick={() => setManual(null)}>Use vehicle reading</button>
          )}
          <div className="niro-controls">
            <label>
              Location
              <select
                value={station}
                onChange={(e) => {
                  setSelection(e.target.value);
                  setMethod("All");
                }}
              >
                {["All stations", ...all.map((s) => s.name)].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Charging method
              <select
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value);
                  setSelection("All stations");
                }}
              >
                <option>All</option>
                <option>AC</option>
                <option>DC</option>
              </select>
            </label>
            <label>
              Order by
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option>Cost</option>
                <option>Time</option>
              </select>
            </label>
          </div>
          {!valid ? (
            <p>Enter a starting charge and target from 0 to 100%.</p>
          ) : +start >= +end ? (
            <p>Already at or above target</p>
          ) : (
            <>
              <p>
                {((+end - +start) * 0.648).toFixed(1)} kWh to add{" "}
                <Help label="Estimate assumptions">
                  Assumes 64.8 kWh usable capacity, 90% AC or 95% DC efficiency.
                  DC averages up to 60 kW below 80% and 25 kW above. Cold
                  batteries can charge more slowly. Public rates come from the
                  household’s station listings. Overbrook bills until unplugged.
                  Idle fees are excluded.
                </Help>
              </p>
              {results.map(({ source: s, e }) => (
                <article key={s.name}>
                  <small>
                    {s.method} · {s.power ?? "Unknown"} kW ·{" "}
                    {s.rate === null
                      ? "Rate unavailable"
                      : "$" + s.rate + "/" + s.unit}
                  </small>
                  <b>{s.name}</b>
                  {s.address && (
                    <small>
                      {s.address}{" "}
                      <Help label={s.name + " pricing details"}>
                        {s.tariff}
                      </Help>
                    </small>
                  )}
                  <strong>
                    {e?.hours == null
                      ? "Time unavailable"
                      : Math.ceil(e.hours * 60) + " min"}{" "}
                    ·{" "}
                    {e?.cost == null
                      ? "Cost unavailable"
                      : "CA$" + e.cost.toFixed(2)}
                  </strong>
                  {e?.effective != null && (
                    <small>CA${e.effective.toFixed(2)} per kWh added</small>
                  )}
                </article>
              ))}
              {(station === "All stations" || station === stations[2].name) && (
                <label>
                  McArthur rate
                  <select
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                  >
                    <option value=".54">$0.54/min · listed power tiers</option>
                    <option value=".10">$0.10/min · alternate listing</option>
                  </select>
                </label>
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
