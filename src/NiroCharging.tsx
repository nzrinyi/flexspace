import { Help } from "./NiroLayout";
import { useState } from "react";
import { PlugZap } from "lucide-react";

const batteryKwh = 64.8;
const stations = [
  {
    name: "Overbrook Community Centre",
    address: "33 Quill St",
    power: 7.2,
    rate: 2,
    unit: "hour",
    tariff: "FLO · 7.2 kW · $2/hour until unplugged",
  },
  {
    name: "Canadian Tire Ottawa East",
    address: "330 Coventry Rd",
    power: 150,
    rate: 0.6,
    unit: "kWh",
    tariff:
      "Electrify Canada · CCS1 · $0.60/kWh. Listed idle fee $0.006667/min.",
  },
  {
    name: "Loblaws McArthur Ave",
    address: "100 McArthur Ave",
    power: 150,
    rate: 0.54,
    unit: "minute",
    tariff:
      "Park + Charge · CCS1 · $0.54/min for the listed ≤50 and ≤100 kW tiers.",
  },
  {
    name: "Environment and Climate Change Canada",
    address: "335 River Rd",
    power: 6.24,
    rate: 0.95,
    unit: "hour",
    tariff: "FLO · 6.24 kW · $0.95/hour",
  },
];
export function NiroCharging({ charge }: { charge: number | null }) {
  const [override, setOverride] = useState<string | null>(null);
  const [target, setTarget] = useState("80");
  const [rate, setRate] = useState(".54");
  const start = override ?? (charge == null ? "40" : String(charge));
  const valid =
    start !== "" &&
    target !== "" &&
    +start >= 0 &&
    +start <= 100 &&
    +target >= 0 &&
    +target <= 100;
  const gain = Math.max(0, +target - +start);
  const energy = (batteryKwh * gain) / 100;
  return (
    <section id="charging-comparison">
      <h2>
        <PlugZap /> Charging time and cost{" "}
        <Help label="About charging estimates">
          Estimated from station rates and your selected charge levels. Charging
          speed depends on battery temperature and available power.
        </Help>
      </h2>
      {charge == null && override === null && (
        <p>
          Example charge{" "}
          <Help label="About example charge">
            Using 40% until a vehicle reading is available.
          </Help>
        </p>
      )}
      <div className="niro-controls">
        <label>
          Starting charge (%)
          <input
            type="number"
            min="0"
            max="100"
            value={start}
            onChange={(e) => setOverride(e.target.value)}
          />
        </label>
        <label>
          Target (%)
          <input
            type="number"
            min="0"
            max="100"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
      </div>
      {override !== null && charge != null && (
        <button onClick={() => setOverride(null)}>
          Use vehicle charge ({charge}%)
        </button>
      )}
      {!valid ? (
        <p>Enter percentages between 0 and 100.</p>
      ) : (
        <>
          {gain ? (
            <p>About {energy.toFixed(1)} kWh to add to the battery.</p>
          ) : (
            <p>
              Target already reached.{" "}
              <button
                onClick={() => {
                  setOverride("40");
                  setTarget("80");
                }}
              >
                Compare 40% to 80%
              </button>
            </p>
          )}
          <table className="niro-costs">
            <thead>
              <tr>
                <th>Station</th>
                <th>Time</th>
                <th>Cost (CAD)</th>
              </tr>
            </thead>
            <tbody>
              {stations.map((s) => {
                const dc = s.power >= 50;
                const delivered = energy / (dc ? 0.95 : 0.9);
                const above80 =
                  (Math.max(0, +target - Math.max(80, +start)) * batteryKwh) /
                  100;
                const hours = dc
                  ? ((energy - above80) / 60 + above80 / 25) / 0.95
                  : delivered / s.power;
                const minutes = Math.ceil(hours * 60);
                const cost =
                  s.unit === "hour"
                    ? hours * s.rate
                    : s.unit === "minute"
                      ? hours * 60 * Number(rate)
                      : delivered * s.rate;
                return (
                  <tr key={s.name}>
                    <th scope="row">{s.name}</th>
                    <td>
                      ≈{" "}
                      {Math.floor(minutes / 60) > 0
                        ? Math.floor(minutes / 60) + " h "
                        : ""}
                      {minutes % 60} min
                    </td>
                    <td>${cost.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <label>
            McArthur pricing assumption
            <select value={rate} onChange={(e) => setRate(e.target.value)}>
              <option value=".54">$0.54/min · listed power tiers</option>
              <option value=".10">$0.10/min · other listed rate</option>
            </select>
          </label>
        </>
      )}
    </section>
  );
}
