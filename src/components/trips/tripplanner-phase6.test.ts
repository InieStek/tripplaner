import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanner phase 6 source contracts", () => {
  it("defers heavy planner UI updates and exposes lightweight refresh states", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const discoverSource = readFileSync(resolve("src/components/trips/DiscoverPanel.tsx"), "utf8");
    const scheduleSource = readFileSync(resolve("src/components/trips/SchedulePanel.tsx"), "utf8");

    expect(shellSource).toContain("useDeferredValue");
    expect(shellSource).toContain("const deferredPois = useDeferredValue(pois);");
    expect(shellSource).toContain("const isUiRefreshing = deferredPois !== pois;");
    expect(discoverSource).toContain("LoadingPoiCards");
    expect(discoverSource).toContain("Refreshing");
    expect(scheduleSource).toContain("loading-day-");
    expect(scheduleSource).toContain("Refreshing");
  });

  it("lazy-mounts hidden mobile maps and shows a real tile failure fallback", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const mapPanelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");
    const mapSurfaceSource = readFileSync(resolve("src/components/trips/TripInteractiveMapSurface.tsx"), "utf8");
    const thumbnailSource = readFileSync(resolve("src/components/trips/TripPoiThumbnail.tsx"), "utf8");

    expect(shellSource).toContain('isVisible={!isCompactLayout || mobileView === "map"}');
    expect(mapPanelSource).toContain("const shouldRenderMapSurface = isVisible || hasOpenedFullscreen;");
    expect(mapPanelSource).toContain("Map preview loads when this panel becomes active.");
    expect(mapSurfaceSource).toContain("isTileLayerUnavailable");
    expect(mapSurfaceSource).toContain("Map tiles are unavailable right now.");
    expect(mapSurfaceSource).toContain("using dark backup tiles");
    expect(thumbnailSource).toContain("data-thumbnail-skeleton");
    expect(thumbnailSource).toContain("loadedThumbnailUrl");
  });

  it("keeps final motion scoped and records the November NYC smoke workflow", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const mapPanelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");
    const globalSource = readFileSync(resolve("src/styles/global.css"), "utf8");
    const verificationSource = readFileSync(
      resolve("context/changes/tripplanner-modernist-visual-polish/verification.md"),
      "utf8",
    );

    expect(shellSource).toContain("trip-enter");
    expect(mapPanelSource).toContain("transition-shadow duration-300");
    expect(globalSource).toContain("@keyframes trip-enter");
    expect(globalSource).toContain("@utility trip-enter");
    expect(globalSource).toContain("prefers-reduced-motion");
    expect(verificationSource).toContain("/trips/new?mode=demo&demo=november");
    expect(verificationSource).toContain("The Capital Hotel");
    expect(verificationSource).toContain("MoMA");
    expect(verificationSource).toContain("Central Park");
    expect(verificationSource).toContain("prefers-reduced-motion");
  });
});
