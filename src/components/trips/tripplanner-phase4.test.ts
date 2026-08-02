import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanner phase 4 source contracts", () => {
  it("renders a fixed mobile bottom navigation with the required modes", () => {
    const navSource = readFileSync(resolve("src/components/trips/MobilePlannerNav.tsx"), "utf8");
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");

    expect(navSource).toContain('export type MobilePlannerView = "plan" | "discover" | "map";');
    expect(navSource).toContain("fixed inset-x-3 bottom-3 z-40");
    expect(navSource).toContain("pb-[env(safe-area-inset-bottom)]");
    expect(navSource).toContain("min-h-11");
    expect(navSource).toContain("Plan");
    expect(navSource).toContain("Discover");
    expect(navSource).toContain("Map");
    expect(shellSource).toContain('const [mobileView, setMobileView] = useState<MobilePlannerView>("plan");');
    expect(shellSource).toContain("pb-28 xl:pb-0");
  });

  it("keeps mobile planner views mutually exclusive while desktop keeps all panels available", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const discoverSource = readFileSync(resolve("src/components/trips/DiscoverPanel.tsx"), "utf8");
    const navSource = readFileSync(resolve("src/components/trips/MobilePlannerNav.tsx"), "utf8");

    expect(shellSource).toContain('window.matchMedia("(max-width: 1279px)")');
    expect(navSource).toContain("xl:hidden");
    expect(shellSource).toContain('className={mobileView === "plan" ? "min-w-0" : "hidden xl:block"}');
    expect(shellSource).toContain('className={mobileView === "discover" ? "min-w-0 space-y-4"');
    expect(shellSource).toContain('className={mobileView === "map" ? "block xl:hidden" : "hidden"}');
    expect(discoverSource).toContain("overflow-x-auto");
    expect(discoverSource).toContain("touch-pan-x");
    expect(discoverSource).toContain("overscroll-x-contain");
    expect(discoverSource).toContain("[scrollbar-width:none]");
  });

  it("uses dark-only tile providers and a dark loading state for the planner maps", () => {
    const surfaceSource = readFileSync(resolve("src/components/trips/TripInteractiveMapSurface.tsx"), "utf8");
    const staticMapSource = readFileSync(resolve("src/lib/trip-map.ts"), "utf8");

    expect(surfaceSource).toContain("basemaps.cartocdn.com/dark_all");
    expect(surfaceSource).toContain("basemaps.cartocdn.com/dark_nolabels");
    expect(surfaceSource).toContain("zoomControl: false");
    expect(surfaceSource).toContain("Loading dark city map");
    expect(surfaceSource).toContain("Map tiles are unavailable right now.");
    expect(surfaceSource).toContain('aria-label="Interactive trip map"');
    expect(staticMapSource).toContain("cartodb-basemaps-a.global.ssl.fastly.net/dark_all");
  });

  it("keeps the expanded map controls accessible and responsive", () => {
    const panelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const surfaceSource = readFileSync(resolve("src/components/trips/TripInteractiveMapSurface.tsx"), "utf8");

    expect(panelSource).toContain("Fullscreen");
    expect(panelSource).toContain("data-mobile-map-controls");
    expect(panelSource).toContain("data-mobile-map-primary");
    expect(panelSource).toContain("h-[58vh] min-h-[22rem]");
    expect(panelSource).toContain("hidden sm:grid");
    expect(panelSource).toContain("Show all days");
    expect(panelSource).toContain("selectedMarkerId");
    expect(panelSource).toContain("onSelectedMarkerChange={setSelectedMarkerId}");
    expect(surfaceSource).toContain('aria-label="Zoom in"');
    expect(surfaceSource).toContain('aria-label="Zoom out"');
    expect(surfaceSource).toContain('aria-label="Recenter map"');
    expect(surfaceSource).toContain("trip-map-marker");
    expect(surfaceSource).toContain("escapeHtml(point.label)");
    expect(shellSource).toContain('isMobilePrimary={isCompactLayout && mobileView === "map"}');
  });
});
