import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanningShell source contracts", () => {
  it("keeps schedule, discover, and map panels inside one shared shell", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const mobileNavSource = readFileSync(resolve("src/components/trips/MobilePlannerNav.tsx"), "utf8");

    expect(shellSource).toContain('const [mobileView, setMobileView] = useState<MobilePlannerView>("plan");');
    expect(mobileNavSource).toContain("Plan");
    expect(mobileNavSource).toContain("Discover");
    expect(mobileNavSource).toContain("Map");
    expect(shellSource).toContain("<TripPlannerMapPanel");
    expect(shellSource).toContain("<SchedulePanel");
    expect(shellSource).toContain("<DiscoverPanel");
    expect(shellSource).toContain("<MobilePlannerNav");
    expect(shellSource).toContain("const [activeDay, setActiveDay] = useState<TripPlanningActiveDay>(null);");
    expect(shellSource).toContain(
      "const [tripMapViewport, setTripMapViewport] = useState<TripMapViewport | null>(null);",
    );
    expect(shellSource).toContain(
      'mobileMode={isCompactLayout ? (mobileView === "discover" ? "discover" : "plan") : undefined}',
    );
    expect(shellSource).toContain('className={mobileView === "plan" ? "min-w-0" : "hidden xl:block"}');
    expect(shellSource).toContain('className={mobileView === "discover" ? "min-w-0" : "hidden xl:block"}');
    expect(shellSource).toContain("visibleMapPoiIds.includes(poi.id)");
    expect(shellSource).toContain("onCreateCustomPlace={createCustomPlace}");
    expect(shellSource).toContain("setPois((current) => upsertTripPoi(current, payload.poi));");
    expect(shellSource).toContain("xl:sticky xl:top-6");
  });

  it("provides shared shadcn-style primitives for the redesign", () => {
    const buttonSource = readFileSync(resolve("src/components/ui/button.tsx"), "utf8");
    const tabsSource = readFileSync(resolve("src/components/ui/tabs.tsx"), "utf8");
    const accordionSource = readFileSync(resolve("src/components/ui/accordion.tsx"), "utf8");
    const dialogSource = readFileSync(resolve("src/components/ui/dialog.tsx"), "utf8");
    const sonnerSource = readFileSync(resolve("src/components/ui/sonner.tsx"), "utf8");
    const globalSource = readFileSync(resolve("src/styles/global.css"), "utf8");

    expect(buttonSource).toContain("buttonVariants");
    expect(tabsSource).toContain("@radix-ui/react-tabs");
    expect(accordionSource).toContain("@radix-ui/react-accordion");
    expect(dialogSource).toContain("@radix-ui/react-dialog");
    expect(sonnerSource).toContain("sonner");
    expect(globalSource).toContain("--app-panel");
    expect(globalSource).toContain("@utility panel-product");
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

  it("routes confirmed planned-card removal through persisted and guest canonical state", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const cardSource = readFileSync(resolve("src/components/trips/TripPlannerPoiCard.tsx"), "utf8");
    const dialogSource = readFileSync(resolve("src/components/trips/TripPoiRemoveDialog.tsx"), "utf8");
    const guestSource = readFileSync(resolve("src/lib/guest-trip-state.ts"), "utf8");

    expect(cardSource).toContain("onRemovePlanned?: (poi: TripPoiRecord) => void;");
    expect(cardSource).toContain('{context === "planned" ? (');
    expect(cardSource).toContain("<TripPoiRemoveDialog");
    expect(dialogSource).toContain("Remove from day");
    expect(dialogSource).toContain("Remove attraction");
    expect(dialogSource).toContain("onConfirm();");
    expect(shellSource).toContain("function removePlannedPoi(poi: TripPoiRecord)");
    expect(shellSource).toContain('applyGuestPoiTarget(poi, { kind: "removed" })');
    expect(shellSource).toContain('status: "removed"');
    expect(shellSource).toContain("/pois/${poi.id}/remove");
    expect(shellSource).toContain("onRemovePlanned={removePlannedPoi}");
    expect(guestSource).toContain('GuestPoiPlacementTarget | { kind: "removed" }');
  });
});

describe("TripPlanningShell guest save contracts", () => {
  it("persists a versioned envelope instead of silently falling back to POI arrays", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");

    expect(shellSource).toContain("readGuestTripEnvelope");
    expect(shellSource).toContain("createGuestTripEnvelope");
    expect(shellSource).toContain("updateGuestTripPois");
    expect(shellSource).toContain("writeGuestTripEnvelope");
    expect(shellSource).toContain("guestEnvelopeRef");
    expect(shellSource).not.toContain("readGuestTripPois");
    expect(shellSource).not.toContain("writeGuestTripPois");
  });

  it("requires synchronous intent persistence before auth navigation", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const dialogSource = readFileSync(resolve("src/components/trips/GuestSaveDialog.tsx"), "utf8");

    expect(shellSource).toContain("startGuestSaveIntent");
    expect(shellSource).toContain("onStartAuthentication={startGuestAuthentication}");
    expect(dialogSource).toContain("const result = onStartAuthentication();");
    expect(dialogSource).toContain("event.preventDefault();");
    expect(dialogSource).toContain('role="alert"');
  });

  it("requires a deliberate authenticated save and keeps retryable failure state", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");

    expect(shellSource).toContain('guestMode.authenticated && guestSaveState === "pending"');
    expect(shellSource).toContain("guestMode?.authenticated && guestMode.savePending");
    expect(shellSource).toContain("GUEST_SNAPSHOT_MISSING_ERROR");
    expect(shellSource).toContain("markGuestTripSaved(envelope, payload.tripId)");
    expect(shellSource).toContain('setGuestSaveState("error")');
    expect(shellSource).toContain("Retry");
    expect(shellSource).toContain("Authentication complete. Review your demo edits and click Save again");
  });
});
