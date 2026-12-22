import { resolveFinance, DEFAULT_FINANCE } from "../src/domain/finance";
import test from "node:test";
import assert from "node:assert/strict";
import { VEHICLES } from "../src/vehicles";
import { electricSpecs, electricValue } from "../src/domain/electricSpecs";
import { driveOptions } from "../src/domain/powertrains";

test("catalogue labels use a single leading model year", () => {
  for (const v of VEHICLES)
    assert.equal(v.name, `${v.year} ${v.make} ${v.model}`);
});

test("electric estimates apply only to the catalogued year and plug-in variant", () => {
  const vehicle = (id: string) => VEHICLES.find((v) => v.id === id)!;
  for (const v of VEHICLES.filter((v) => !v.electric && electricSpecs(v))) {
    assert.equal(v.year, 2026);
    assert.ok(driveOptions(v).includes("PHEV"));
  }
  assert.equal(electricValue(vehicle("cx70"), "rangeKm"), "≈42 km");
  assert.equal(electricValue(vehicle("cx70-2027"), "rangeKm"), "Unconfirmed");
  assert.equal(electricValue(vehicle("crv"), "rangeKm"), "—");
});

test("compact electric vehicles are distinct from hybrid siblings and use electricity costs", () => {
  const bevs = VEHICLES.filter((v) => v.powertrain === "Electric");
  assert.ok(bevs.some((v) => v.model === "EV3"));
  assert.equal(new Set(VEHICLES.map((v) => v.id)).size, VEHICLES.length);
  for (const v of bevs) {
    assert.deepEqual(driveOptions(v), ["BEV"]);
    assert.ok(electricSpecs(v)?.rangeKm);
    assert.ok(v.electric && v.electric.lengthMm < 4500);
    const cost = resolveFinance(v, [], {
      ...DEFAULT_FINANCE,
      annualKm: 12000,
      electricityPrice: 0.2,
    });
    assert.ok(Math.abs(cost.energy - 2 * v.electric.kWhPer100Km) < 0.001);
  }
});
