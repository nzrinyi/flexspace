import type { VehicleReference } from "./types";

// One illustrative configuration per model. CAD planning budgets before tax,
// approximate full-charge range in km and energy use in kWh per 100 km.
type CompactEV = Pick<
  VehicleReference,
  | "id"
  | "make"
  | "model"
  | "year"
  | "msrp"
  | "drivetrain"
  | "cargoLitres"
  | "manufacturerUrl"
  | "highlights"
  | "tradeoffs"
> & {
  electric: NonNullable<VehicleReference["electric"]>;
};
const configurations: CompactEV[] = [
  {
    id: "ev3-2027",
    make: "Kia",
    model: "EV3",
    year: 2027,
    msrp: 48000,
    drivetrain: "FWD",
    cargoLitres: 460,
    electric: {
      variant: "Long Range FWD",
      rangeKm: 515,
      batteryKWh: 81.4,
      lengthMm: 4300,
      kWhPer100Km: 17.5,
    },
    manufacturerUrl: "https://www.kia.ca/en/vehicles/ev3/2027",
    highlights: ["Long-range battery in a short body", "Boxy rear opening"],
    tradeoffs: ["Standard-range versions have a smaller battery"],
  },
  {
    id: "kona-electric-2026",
    make: "Hyundai",
    model: "Kona Electric",
    year: 2026,
    msrp: 46000,
    drivetrain: "FWD",
    cargoLitres: 723,
    electric: {
      variant: "Long Range FWD",
      rangeKm: 420,
      batteryKWh: 64.8,
      lengthMm: 4355,
      kWhPer100Km: 17,
    },
    manufacturerUrl:
      "https://www.hyundaicanada.com/en/showroom/2026/kona-electric",
    highlights: ["Short footprint", "Flexible cargo floor"],
    tradeoffs: ["Front-wheel drive only"],
  },
  {
    id: "niro-ev-2026",
    make: "Kia",
    model: "Niro EV",
    year: 2026,
    msrp: 46000,
    drivetrain: "FWD",
    cargoLitres: 646,
    electric: {
      variant: "Niro EV FWD",
      rangeKm: 407,
      batteryKWh: 64.8,
      lengthMm: 4420,
      kWhPer100Km: 17.8,
    },
    manufacturerUrl: "https://www.kia.ca/en/vehicles/niro-ev/2026",
    highlights: ["Five-seat electric crossover", "Low load floor"],
    tradeoffs: ["Slower DC charging on longer trips"],
  },
  {
    id: "ex30-2026",
    make: "Volvo",
    model: "EX30",
    year: 2026,
    msrp: 58000,
    drivetrain: "AWD",
    cargoLitres: 318,
    electric: {
      variant: "Twin Motor Performance AWD",
      rangeKm: 405,
      batteryKWh: 69,
      lengthMm: 4233,
      kWhPer100Km: 19.5,
    },
    manufacturerUrl: "https://www.volvocars.com/en-ca/cars/ex30-electric/",
    highlights: ["Compact footprint", "Dual-motor AWD"],
    tradeoffs: ["Check rear-facing child seat clearance and stroller fit"],
  },
  {
    id: "countryman-se-2026",
    make: "MINI",
    model: "Countryman SE ALL4",
    year: 2026,
    msrp: 53000,
    drivetrain: "AWD",
    cargoLitres: 460,
    electric: {
      variant: "SE ALL4",
      rangeKm: 341,
      batteryKWh: 66.5,
      lengthMm: 4445,
      kWhPer100Km: 21,
    },
    manufacturerUrl: "https://www.mini.ca/",
    highlights: ["Dual-motor AWD", "Upright seating"],
    tradeoffs: ["Shorter driving range than the long-range EV3"],
  },
  {
    id: "bolt-2027",
    make: "Chevrolet",
    model: "Bolt",
    year: 2027,
    msrp: 40000,
    drivetrain: "FWD",
    cargoLitres: 456,
    electric: {
      variant: "LT FWD",
      rangeKm: 422,
      batteryKWh: 65,
      lengthMm: 4300,
      kWhPer100Km: 17.4,
    },
    manufacturerUrl: "https://www.chevrolet.ca/en/electric/bolt",
    highlights: ["Compact city footprint", "Lithium iron phosphate battery"],
    tradeoffs: ["Check cargo depth for a full-size stroller"],
  },
];

export const compactEVs: VehicleReference[] = configurations.map((v) => ({
  ...v,
  name: v.make + " " + v.model,
  bodyStyle: "Compact SUV",
  seats: 5,
  powertrain: "Electric",
  fuelEfficiency: v.electric.kWhPer100Km + " kWh/100 km",
  photoCredit: "Illustrative crossover silhouette, not a model photograph.",
  imageUrl: "/vehicles/" + v.id + ".svg",
  // Relative planning scores, with neutral values for unverified criteria.
  spaceScore: Math.round(62 + v.cargoLitres / 32),
  winterScore: v.drivetrain === "AWD" ? 88 : 72,
  valueScore: Math.round(90 - (v.msrp - 40000) / 1000),
  reliabilityScore: 75,
  safetyScore: 75,
  comfortScore: 75,
  efficiencyScore: Math.round(100 - (v.electric.kWhPer100Km - 15) * 2),
}));
