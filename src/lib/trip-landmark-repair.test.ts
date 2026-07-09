import { describe, expect, it } from "vitest";
import type { CitySuggestion, TripPoiRecord } from "@/types";
import {
  addMissingLandmarksToTripPois,
  missingLandmarkSeeds,
  normalizeSeedLandmarkPois,
  shouldRepairTripLandmarks,
} from "./trip-landmark-repair";

const nyc: CitySuggestion = {
  query: "New York",
  displayName: "New York, United States",
  cityName: "New York",
  countryName: "United States",
  lat: 40.7128,
  lon: -74.006,
  sourceId: "city",
  sourceType: "relation",
  sourceClass: "boundary",
  sourceCategory: "administrative",
};

const memorial: TripPoiRecord = {
  id: "poi-1",
  tripId: "trip-1",
  dayId: null,
  status: "suggested",
  sourceId: "node/1",
  sourceType: "node",
  sourceProvider: "openstreetmap",
  name: "Eric Garner Memorial",
  category: "Memorial",
  summary: null,
  lat: 40.6,
  lon: -74.1,
  suggestionRank: 1,
  rawPayload: {},
  isCustom: false,
};

describe("trip landmark repair", () => {
  it("detects missing New York landmark seeds", () => {
    expect(shouldRepairTripLandmarks(nyc, [memorial])).toBe(true);
    expect(missingLandmarkSeeds(nyc, [memorial]).map((poi) => poi.name)).toEqual(
      expect.arrayContaining(["Times Square", "One World Observatory"]),
    );
  });

  it("adds missing landmarks to existing weak suggestions for immediate display", () => {
    const result = addMissingLandmarksToTripPois("trip-1", nyc, [memorial]);

    expect(result.map((poi) => poi.name)).toEqual(
      expect.arrayContaining(["Times Square", "One World Observatory", "Eric Garner Memorial"]),
    );
    expect(result.find((poi) => poi.name === "Times Square")).toMatchObject({
      status: "suggested",
      tripId: "trip-1",
    });
  });

  it("keeps legacy custom rows custom while linking them to a matching seed", () => {
    const legacy = {
      ...memorial,
      id: "poi-legacy",
      sourceId: "custom:trip-1:seed/nyc/one-world-trade-center:0:0",
      name: "One World Observatory",
      category: "Viewpoint",
      isCustom: true,
      rawPayload: {
        ...memorial.rawPayload,
        displayName: "One World Observatory, New York, United States",
        query: "One World Observatory",
        origin: "user_created",
      },
    };

    const result = normalizeSeedLandmarkPois(nyc, [legacy]);

    expect(result[0]).toMatchObject({
      name: "One World Observatory",
      isCustom: true,
      sourceId: "custom:trip-1:seed/nyc/one-world-trade-center:0:0",
    });
    expect(result[0]?.rawPayload).toMatchObject({
      relatedSeedId: "seed/nyc/one-world-trade-center",
      relatedSeedName: "One World Observatory",
    });
  });
});
