import type { Powertrain, VehicleReference } from "../types";

export const driveTypes = {
  PHEV: {
    type: "Plug-in Hybrid",
    name: "Plug-in hybrid",
    help: "Charge from a plug for electric driving. A gas engine handles longer trips.",
  },
  HEV: {
    type: "Hybrid",
    name: "Full hybrid",
    help: "Gas and electric power work together. No plug needed.",
  },
  BEV: {
    type: "Electric",
    name: "Battery electric",
    help: "Runs entirely on electricity. Plug in to recharge.",
  },
  ICE: {
    type: "Gas",
    name: "Gas engine",
    help: "Runs on fuel without hybrid assistance.",
  },
  MHEV: {
    type: "Hybrid",
    name: "Mild hybrid",
    help: "An electric motor assists the gas engine. No plug or sustained electric-only driving.",
  },
} as const;
export type DriveCode = keyof typeof driveTypes;
export const codes = Object.keys(driveTypes) as DriveCode[];

export function driveCode(type: Powertrain, trim = ""): DriveCode {
  if (type === "Hybrid" && /\bMHEV\b/i.test(trim)) return "MHEV";
  return codes.find((code) => driveTypes[code].type === type)!;
}

// Additional Canadian model variants beyond the single reference powertrain.
// 2027 planning entries inherit the same assumptions as their price estimates.
const variants: Record<string, DriveCode[]> = {
  crv: ["ICE"],
  rav4: ["PHEV"],
  forester: ["HEV"],
  tucson: ["ICE", "PHEV"],
  sportage: ["ICE", "PHEV"],
  escape: ["ICE", "HEV"],
  sorento: ["ICE", "PHEV"],
  cx70: ["MHEV", "PHEV"],
  cx90: ["MHEV", "PHEV"],
  grandhighlander: ["ICE"],
  palisade: ["ICE"],
  lexusrx: ["ICE", "PHEV"],
  "telluride-2027": ["HEV"],
};

export function driveOptions(v: VehicleReference) {
  const base = v.id.replace(/-2027$/, "");
  const available = new Set<DriveCode>(variants[v.id] ?? variants[base]);
  available.add(driveCode(v.powertrain, available.has("MHEV") ? "MHEV" : ""));
  for (const trim of v.trimOptions ?? [])
    available.add(driveCode(trim.powertrain, trim.name));
  return codes.filter((code) => available.has(code));
}
