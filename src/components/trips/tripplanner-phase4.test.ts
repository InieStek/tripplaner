import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanner phase 4 source contracts", () => {
  it("uses readable street tile providers for the planner maps", () => {
    const surfaceSource = readFileSync(resolve("src/components/trips/TripInteractiveMapSurface.tsx"), "utf8");
    const staticMapSource = readFileSync(resolve("src/lib/trip-map.ts"), "utf8");

    expect(surfaceSource).toContain("basemaps.cartocdn.com/rastertiles/voyager");
    expect(surfaceSource).toContain("tile.openstreetmap.org");
    expect(surfaceSource).toContain("tile.openstreetmap.fr/hot");
    expect(surfaceSource).toContain("Loading map...");
    expect(surfaceSource).toContain('aria-label="Interactive trip map"');
    expect(staticMapSource).toContain("cartodb-basemaps-a.global.ssl.fastly.net/dark_all");
  });

  it("keeps the expanded map controls accessible and responsive", () => {
    const panelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");

    expect(panelSource).toContain("Fullscreen");
    expect(panelSource).toContain("data-mobile-map-controls");
    expect(panelSource).toContain("Show all days");
  });
});
