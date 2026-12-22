import type { VehicleReference } from "../types";
import { driveOptions } from "./powertrains";

type ElectricSpecs = {
  variant: string;
  rangeKm: number;
  batteryKWh: number;
};

// Approximate planning figures for the plug-in variant only. Do not apply
// these to a different model year, to the base price or to a non-plug-in trim.
const phev2026: Record<string, ElectricSpecs> = {
  rav4: { variant: "RAV4 Plug-in Hybrid", rangeKm: 80, batteryKWh: 22.7 },
  tucson: { variant: "Tucson Plug-in Hybrid", rangeKm: 51, batteryKWh: 13.8 },
  sportage: { variant: "Sportage PHEV", rangeKm: 55, batteryKWh: 13.8 },
  sorento: { variant: "Sorento PHEV", rangeKm: 48, batteryKWh: 13.8 },
  escape: {
    variant: "Escape Plug-in Hybrid FWD",
    rangeKm: 60,
    batteryKWh: 14.4,
  },
  cx70: { variant: "CX-70 GT PHEV", rangeKm: 42, batteryKWh: 17.8 },
  cx90: { variant: "CX-90 GT PHEV", rangeKm: 42, batteryKWh: 17.8 },
  lexusrx: { variant: "RX 450h+ AWD", rangeKm: 60, batteryKWh: 18.1 },
};

export function electricSpecs(vehicle: VehicleReference) {
  if (vehicle.powertrain === "Electric") return vehicle.electric;
  if (vehicle.year !== 2026 || !driveOptions(vehicle).includes("PHEV")) return;
  return phev2026[vehicle.id];
}

export function electricValue(
  vehicle: VehicleReference,
  metric: "rangeKm" | "batteryKWh",
) {
  const specs = electricSpecs(vehicle);
  if (specs)
    return metric === "rangeKm"
      ? `≈${specs.rangeKm} km`
      : `≈${specs.batteryKWh} kWh`;
  return driveOptions(vehicle).some((code) => code === "PHEV" || code === "BEV")
    ? "Unconfirmed"
    : "—";
}
