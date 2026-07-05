import { describe, expect, it } from "vitest";
import { buildTripMapBounds } from "./trip-map";
import type { StaticMapPoint } from "./trip-map";

const cityPoint: StaticMapPoint = {
  id: "city-center",
  label: "New York City",
  kind: "city",
  lat: 40.7128,
  lon: -74.006,
};

function createPoint(overrides: Partial<StaticMapPoint> = {}): StaticMapPoint {
  return {
    id: "poi-1",
    label: "Central Park",
    kind: "planned",
    lat: 40.7812,
    lon: -73.9665,
    ...overrides,
  };
}

describe("buildTripMapBounds", () => {
  it("pads the visible POI subset so the interactive map can bootstrap a fit-to-data view", () => {
    const bounds = buildTripMapBounds(cityPoint, [
      createPoint({ id: "poi-1", lat: 40.758, lon: -73.9855 }),
      createPoint({ id: "poi-2", lat: 40.706, lon: -74.009 }),
    ]);

    expect(bounds[0][0]).toBeLessThan(40.706);
    expect(bounds[0][1]).toBeLessThan(-74.009);
    expect(bounds[1][0]).toBeGreaterThan(40.758);
    expect(bounds[1][1]).toBeGreaterThan(-73.9855);
  });

  it("still returns a small usable frame when only the city center is available", () => {
    const bounds = buildTripMapBounds(cityPoint, []);

    expect(bounds[0][0]).toBeLessThan(cityPoint.lat);
    expect(bounds[0][1]).toBeLessThan(cityPoint.lon);
    expect(bounds[1][0]).toBeGreaterThan(cityPoint.lat);
    expect(bounds[1][1]).toBeGreaterThan(cityPoint.lon);
  });
});
