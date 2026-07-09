import { describe, expect, it } from "vitest";
import type { SuggestedPoi } from "@/types";
import { getCityLandmarkSeeds } from "./city-landmark-seeds";
import { limitSuggestedPoiMix } from "./poi-result-mix";

function park(index: number): SuggestedPoi {
  return {
    sourceId: `park/${index}`,
    sourceType: "relation",
    sourceProvider: "openstreetmap",
    name: `Park ${index}`,
    category: "Park",
    summary: null,
    lat: 40 + index / 100,
    lon: -73 - index / 100,
    suggestionRank: 100 - index,
    rawPayload: {
      tags: {
        leisure: "park",
        wikidata: `Q${index}`,
      },
    },
  };
}

const landmark: SuggestedPoi = {
  sourceId: "landmark/1",
  sourceType: "node",
  sourceProvider: "openstreetmap",
  name: "Times Square",
  category: "Attraction",
  summary: null,
  lat: 40.758,
  lon: -73.9855,
  suggestionRank: 200,
  rawPayload: {
    tags: {
      place: "square",
      wikidata: "Q11259",
    },
  },
};

function memorial(index: number): SuggestedPoi {
  return {
    sourceId: `memorial/${index}`,
    sourceType: "node",
    sourceProvider: "openstreetmap",
    name: `Unknown Memorial ${index}`,
    category: "Memorial",
    summary: null,
    lat: 40 + index / 100,
    lon: -73 - index / 100,
    suggestionRank: 80 - index,
    rawPayload: {
      tags: {
        historic: "memorial",
        wikidata: `Q9${index}`,
      },
    },
  };
}

describe("limitSuggestedPoiMix", () => {
  it("caps parks so they cannot dominate the suggested pool", () => {
    const result = limitSuggestedPoiMix([landmark, park(1), park(2), park(3), park(4), park(5)]);

    expect(result).toHaveLength(4);
    expect(result.filter((poi) => poi.category === "Park")).toHaveLength(3);
    expect(result[0]).toMatchObject({ name: "Times Square" });
  });

  it("caps non-seeded memorials so obscure memorials do not dominate discovery", () => {
    const result = limitSuggestedPoiMix([landmark, memorial(1), memorial(2), memorial(3)]);

    expect(result.map((poi) => poi.name)).toEqual(["Times Square", "Unknown Memorial 1"]);
  });
});

describe("getCityLandmarkSeeds", () => {
  it("adds iconic New York landmarks when OSM category search is too park-heavy", () => {
    const result = getCityLandmarkSeeds({
      query: "New York",
      displayName: "New York, United States",
      cityName: "New York",
      countryName: "United States",
      lat: 40.7128,
      lon: -74.006,
      sourceId: "1",
      sourceType: "relation",
      sourceClass: "boundary",
      sourceCategory: "administrative",
    });

    expect(result.map((poi) => poi.name)).toEqual(
      expect.arrayContaining(["Times Square", "One World Observatory", "Brooklyn Bridge"]),
    );
  });
});
