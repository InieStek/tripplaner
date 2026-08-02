import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("trip start async and manual-place contracts", () => {
  it("creates the trip before fetching suggestions and refreshes pending POIs in the planner", () => {
    const routeSource = readFileSync(resolve("src/pages/api/trips.ts"), "utf8");
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");

    expect(routeSource).toContain('poi_fetch_status: "pending"');
    expect(routeSource).not.toContain("fetchSuggestedPoisForPlanning");
    expect(shellSource).toContain('trip.poiFetchStatus !== "pending"');
    expect(shellSource).toContain("fetch(`/api/trips/${trip.id}/retry`");
  });

  it("prevents selecting an end date before the start and moves manual search into Discover", () => {
    const formSource = readFileSync(resolve("src/components/trips/TripStartForm.tsx"), "utf8");
    const discoverSource = readFileSync(resolve("src/components/trips/DiscoverPanel.tsx"), "utf8");
    const customPlaceSource = readFileSync(resolve("src/components/trips/TripCustomPlaceCreator.tsx"), "utf8");
    const mapPanelSource = readFileSync(resolve("src/components/trips/TripPlannerMapPanel.tsx"), "utf8");

    expect(formSource).toContain("min={startDate || undefined}");
    expect(formSource).toContain("if (endDate && endDate < nextStartDate)");
    expect(discoverSource).toContain("<TripCustomPlaceCreator");
    expect(customPlaceSource).toContain("<Dialog open={isOpen}");
    expect(customPlaceSource).toContain("Add a place");
    expect(mapPanelSource).not.toContain("TripCustomPlaceCreator");
  });
});
