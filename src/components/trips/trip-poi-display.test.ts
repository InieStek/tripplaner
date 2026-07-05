import { describe, expect, it } from "vitest";
import {
  getTripPoiDisplayGroup,
  getTripPoiDisplayGroupLabel,
  getTripPoiThumbnailUrl,
  groupTripPoisByDisplayGroup,
} from "./trip-poi-display";
import type { TripPoiRecord } from "@/types";

function makePoi(overrides: Partial<TripPoiRecord>): TripPoiRecord {
  return {
    id: "poi-1",
    tripId: "trip-1",
    sourceId: "source-1",
    sourceType: "node",
    sourceProvider: "openstreetmap",
    name: "Sample",
    category: "Attraction",
    summary: null,
    lat: 40.7,
    lon: -73.9,
    suggestionRank: 1,
    rawPayload: {},
    status: "suggested",
    dayId: null,
    isCustom: false,
    ...overrides,
  };
}

describe("trip poi display helpers", () => {
  it("maps places into the intended discovery categories", () => {
    expect(getTripPoiDisplayGroup(makePoi({ category: "Museum" }))).toBe("museum");
    expect(getTripPoiDisplayGroup(makePoi({ category: "Park" }))).toBe("park");
    expect(getTripPoiDisplayGroup(makePoi({ category: "Restaurant" }))).toBe("restaurant");
    expect(getTripPoiDisplayGroup(makePoi({ category: "Bridge" }))).toBe("bridge");
    expect(getTripPoiDisplayGroup(makePoi({ category: "Viewpoint" }))).toBe("viewpoint");
  });

  it("returns stable labels and thumbnail URLs for each category", () => {
    const groups = groupTripPoisByDisplayGroup([
      makePoi({ category: "Museum" }),
      makePoi({ category: "Park" }),
      makePoi({ category: "Bridge" }),
      makePoi({ category: "Viewpoint" }),
      makePoi({ category: "Restaurant" }),
      makePoi({ category: "Attraction" }),
    ]);

    expect(groups.museum).toHaveLength(1);
    expect(groups.park).toHaveLength(1);
    expect(groups.bridge).toHaveLength(1);
    expect(groups.viewpoint).toHaveLength(1);
    expect(groups.restaurant).toHaveLength(1);
    expect(groups.attraction).toHaveLength(1);
    expect(getTripPoiDisplayGroupLabel("museum")).toBe("Muzea");
    expect(getTripPoiThumbnailUrl(makePoi({ category: "Museum" }))).toContain("images.unsplash.com");
  });
});
