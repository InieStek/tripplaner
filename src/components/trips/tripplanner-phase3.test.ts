import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanner phase 3 source contracts", () => {
  it("uses thumbnails and controlled disclosure for place cards", () => {
    const poiCardSource = readFileSync(resolve("src/components/trips/TripPlannerPoiCard.tsx"), "utf8");

    expect(poiCardSource).toContain("TripPoiThumbnail");
    expect(poiCardSource).toContain("<details");
    expect(poiCardSource).toContain("getTripPoiDisplayGroupLabel");
    expect(poiCardSource).toContain("Photo-backed thumbnail");
  });

  it("groups discovery cards and adds day preview thumbnails", () => {
    const workspaceSource = readFileSync(resolve("src/components/trips/TripPlannerWorkspace.tsx"), "utf8");
    const daySectionSource = readFileSync(resolve("src/components/trips/TripPlannerDaySection.tsx"), "utf8");

    expect(workspaceSource).toContain("groupTripPoisByDisplayGroup");
    expect(workspaceSource).toContain("bucketGroupFilter");
    expect(workspaceSource).toContain("suggestedGroupFilter");
    expect(workspaceSource).toContain('All');
    expect(workspaceSource).toContain('"viewpoint"');
    expect(workspaceSource).toContain('"bridge"');
    expect(workspaceSource).toContain("previewPois={section.pois}");
    expect(daySectionSource).toContain("TripPoiThumbnail");
    expect(daySectionSource).toContain("previewPois?: TripPoiRecord[]");
  });
});
