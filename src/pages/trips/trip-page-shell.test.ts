import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("trip page shell composition", () => {
  it("hydrates the planner and map through one shared client shell", () => {
    const pageSource = readFileSync(resolve("src/pages/trips/[tripId].astro"), "utf8");

    expect(pageSource).toContain('import TripPlanningShell from "@/components/trips/TripPlanningShell";');
    expect(pageSource).not.toContain('import TripMap from "@/components/trips/TripMap.astro";');
    expect(pageSource).not.toContain('import TripPlannerWorkspace from "@/components/trips/TripPlannerWorkspace";');
    expect(pageSource.match(/<TripPlanningShell client:load/g)).toHaveLength(1);
    expect(pageSource).not.toContain("pois.length > 0 ? <TripPlanningShell");
  });

  it("keeps the persisted trip page separate from guest import routing", () => {
    const pageSource = readFileSync(resolve("src/pages/trips/[tripId].astro"), "utf8");

    expect(pageSource).toContain("trip={trip}");
    expect(pageSource).toContain("tripDays={tripDays}");
    expect(pageSource).toContain("pois={pois}");
    expect(pageSource).not.toContain("import-demo");
  });
});
