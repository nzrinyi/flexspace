import { electricSpecs, electricValue } from "../domain/electricSpecs";
import { BatteryCharging } from "lucide-react";
import {
  codes,
  driveOptions,
  driveTypes,
  type DriveCode,
} from "../domain/powertrains";
import type { VehicleReference } from "../types";
import "./powertrains.css";

export function DrivePill({ code }: { code: DriveCode }) {
  const info = driveTypes[code];
  return (
    <span
      className={"drive-pill drive-" + code}
      title={info.name + " — " + info.help}
      aria-label={code + " · " + info.name}
    >
      {code}
    </span>
  );
}

export function PowertrainPills({ vehicle }: { vehicle: VehicleReference }) {
  return (
    <span className="drive-pills">
      {driveOptions(vehicle).map((code) => (
        <DrivePill key={code} code={code} />
      ))}
    </span>
  );
}

export function PowertrainPicker({
  selected,
  choose,
}: {
  selected: string;
  choose: (code: DriveCode | "All") => void;
}) {
  return (
    <div className="drive-picker">
      <div role="group" aria-label="Filter by powertrain">
        <button aria-pressed={selected === "All"} onClick={() => choose("All")}>
          All
        </button>
        {codes.map((code) => (
          <button
            key={code}
            aria-label={code + " · " + driveTypes[code].name}
            aria-pressed={selected === code}
            onClick={() => choose(selected === code ? "All" : code)}
          >
            <DrivePill code={code} />
          </button>
        ))}
      </div>
      <details>
        <summary>What do these powertrains mean?</summary>
        {codes.map((code) => (
          <div key={code}>
            <DrivePill code={code} />
            <span>
              <strong>{driveTypes[code].name}.</strong> {driveTypes[code].help}
            </span>
          </div>
        ))}
      </details>
      <small>
        Tags show model options. Check the specific trim and price before
        comparing. 2027 options are provisional.
      </small>
    </div>
  );
}

export function ElectricSummary({
  vehicle,
  detail = false,
}: {
  vehicle: VehicleReference;
  detail?: boolean;
}) {
  const spec = electricSpecs(vehicle);
  if (!spec)
    return driveOptions(vehicle).includes("PHEV") ? (
      <small>PHEV electric range unconfirmed</small>
    ) : null;
  return (
    <span className="ev-summary">
      <span>
        <BatteryCharging size={18} aria-hidden />{" "}
        {vehicle.electric ? "BEV" : "PHEV"} ·{" "}
        {electricValue(vehicle, "rangeKm")} electric
      </span>
      <small>{electricValue(vehicle, "batteryKWh")} battery · Estimate</small>
      {vehicle.electric && (
        <small>
          {(vehicle.electric.lengthMm / 1000).toFixed(2)} m long ·{" "}
          {vehicle.fuelEfficiency}
        </small>
      )}
      {detail && (
        <small>
          {spec.variant} on a full charge. Cold weather, cabin heat and highway
          speeds can reduce range. Confirm the exact trim with the dealer.
        </small>
      )}
    </span>
  );
}
