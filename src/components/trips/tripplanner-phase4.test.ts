import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanner phase 4 source contracts", () => {
  it("uses a dark tile provider for the planner maps", () => {
    const surfaceSource = readFileSync(resolve("src/components/trips/TripInteractiveMapSurface.tsx"), "utf8");
    const staticMapSource = readFileSync(resolve("src/lib/trip-map.ts"), "utf8");

    expect(surfaceSource).toContain("cartodb-basemaps-a.global.ssl.fastly.net/dark_all");
    expect(surfaceSource).toContain("Loading dark map...");
    expect(surfaceSource).toContain("aria-label=\"Interactive trip map\"");
    expect(staticMapSource).toContain("cartodb-basemaps-a.global.ssl.fastly.net/dark_all");
  });

  it("keeps the expanded map controls accessible and responsive", () => {
    const panelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");

    expect(panelSource).toContain("Fullscreen");
    expect(panelSource).toContain("data-mobile-map-controls");
    expect(panelSource).toContain("Show all days");
  });
});
