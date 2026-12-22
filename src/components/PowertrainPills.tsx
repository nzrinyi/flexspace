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
