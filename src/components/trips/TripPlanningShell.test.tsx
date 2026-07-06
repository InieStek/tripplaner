import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanningShell source contracts", () => {
  it("keeps planner workspace and map panel inside one shared shell", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");

    expect(shellSource).toContain('const [mobileView, setMobileView] = useState<MobilePlannerView>("plan");');
    expect(shellSource).toContain("Plan day first");
    expect(shellSource).toContain("Discover");
    expect(shellSource).toContain("Map");
    expect(shellSource).toContain("<TripPlannerMapPanel");
    expect(shellSource).toContain("<TripPlannerWorkspace");
    expect(shellSource).toContain("const [activeDay, setActiveDay] = useState<TripPlanningActiveDay>(null);");
    expect(shellSource).toContain(
      "const [tripMapViewport, setTripMapViewport] = useState<TripMapViewport | null>(null);",
    );
    expect(shellSource).toContain(
      'mobileMode={isCompactLayout ? (mobileView === "discover" ? "discover" : "plan") : undefined}',
    );
    expect(shellSource).toContain("visibleMapPoiIds={visibleMapPoiIds}");
    expect(shellSource).toContain("onCreateCustomPlace={createCustomPlace}");
    expect(shellSource).toContain("setPois((current) => upsertTripPoi(current, payload.poi));");
  });

  it("mounts fullscreen map UI lazily", () => {
    const mapPanelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");

    expect(mapPanelSource).toContain("const [hasOpenedFullscreen, setHasOpenedFullscreen] = useState(false);");
    expect(mapPanelSource).toContain("{hasOpenedFullscreen ? (");
    expect(mapPanelSource).toContain("setHasOpenedFullscreen(true);");
  });

  it("builds the map panel from visible map POIs rather than the full suggestion pool", () => {
    const mapPanelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");

    expect(mapPanelSource).toContain("planningSnapshot.visibleMapPois.map(createMapPoint)");
    expect(mapPanelSource).toContain("No planned points for this day yet.");
    expect(mapPanelSource).toContain("viewport={viewport}");
    expect(mapPanelSource).toContain("onViewportChange={onViewportChange}");
  });

  it("adds sticky mobile controls and marker legend polish for planned, bucket-list, and custom places", () => {
    const mapPanelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");
    const mapSurfaceSource = readFileSync(resolve("src/components/trips/TripInteractiveMapSurface.tsx"), "utf8");
    const bridgeSource = readFileSync(resolve("src/components/trips/TripMapSurface.tsx"), "utf8");
    const legacyMapSource = readFileSync(resolve("src/components/trips/TripMap.astro"), "utf8");

    expect(mapPanelSource).toContain("data-mobile-map-controls");
    expect(mapPanelSource).toContain("Custom place you pinned directly to the trip");
    expect(mapPanelSource).toContain("interactive leaflet");
    expect(bridgeSource).toContain('export { default } from "./TripInteractiveMapSurface";');
    expect(mapSurfaceSource).toContain('await import("leaflet")');
    expect(mapSurfaceSource).toContain("leaflet.divIcon(");
    expect(mapSurfaceSource).toContain("basemaps.cartocdn.com/rastertiles/voyager");
    expect(mapSurfaceSource).toContain("tile.openstreetmap.org");
    expect(mapSurfaceSource).toContain('mode: "manual"');
    expect(mapSurfaceSource).toContain('mode: "auto"');
    expect(legacyMapSource).toContain("Legacy map");
    expect(legacyMapSource).toContain("Use the interactive planner map for zoom and pan");
    expect(legacyMapSource).not.toContain("Planner edits stay off-map until the next slice");
  });
});
