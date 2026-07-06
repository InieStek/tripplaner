import { describe, expect, it, vi } from "vitest";
import type { CitySuggestion, SuggestedPoi } from "../types";
import { fetchSuggestedPoisForPlanning, searchCitiesForPlanning } from "./trip-planning-service";
import { dedupeSuggestedPois, haversineDistanceMeters, shouldKeepSuggestedPoi } from "./poi-normalization-v3";

const city: CitySuggestion = {
  query: "New York",
  displayName: "New York, United States",
  cityName: "New York",
  countryName: "United States",
  lat: 40.7127281,
  lon: -74.0060152,
  sourceId: "175905",
  sourceType: "relation",
  sourceClass: "boundary",
  sourceCategory: "administrative",
};

const poi: SuggestedPoi = {
  sourceId: "node/1",
  sourceType: "node",
  sourceProvider: "openstreetmap",
  name: "Central Park",
  category: "Attraction",
  summary: null,
  lat: 40.7,
  lon: -73.9,
  suggestionRank: 1,
  rawPayload: {},
};

const zooExhibit: SuggestedPoi = {
  sourceId: "way/2",
  sourceType: "way",
  sourceProvider: "openstreetmap",
  name: "Bronx Zoo - Congo Gorilla Forest",
  category: "Attraction",
  summary: null,
  lat: 40.8,
  lon: -73.88,
  suggestionRank: 95,
  rawPayload: {},
};

const zooParent: SuggestedPoi = {
  ...zooExhibit,
  sourceId: "relation/3",
  sourceType: "relation",
  name: "Bronx Zoo",
  suggestionRank: 100,
};

const parkFountain: SuggestedPoi = {
  sourceId: "node/4",
  sourceType: "node",
  sourceProvider: "openstreetmap",
  name: "Bethesda Fountain",
  category: "Attraction",
  summary: null,
  lat: 40.78,
  lon: -73.97,
  suggestionRank: 60,
  rawPayload: {
    tags: {
      amenity: "fountain",
    },
  },
};

const brooklynBridge: SuggestedPoi = {
  sourceId: "way/5",
  sourceType: "way",
  sourceProvider: "openstreetmap",
  name: "Brooklyn Bridge",
  category: "Attraction",
  summary: null,
  lat: 40.7061,
  lon: -73.9969,
  suggestionRank: 45,
  rawPayload: {
    tags: {
      tourism: "attraction",
      historic: "yes",
    },
  },
};

const naturalPark: SuggestedPoi = {
  sourceId: "relation/6",
  sourceType: "relation",
  sourceProvider: "openstreetmap",
  name: "Jamaica Bay Wildlife Preserve",
  category: "Park",
  summary: null,
  lat: 40.62,
  lon: -73.83,
  suggestionRank: 30,
  rawPayload: {
    tags: {
      leisure: "park",
      natural: "wetland",
      landuse: "grass",
    },
  },
};

const unknownMemorial: SuggestedPoi = {
  sourceId: "node/15",
  sourceType: "node",
  sourceProvider: "openstreetmap",
  name: "Small Local Memorial",
  category: "Memorial",
  summary: null,
  lat: 40.7,
  lon: -73.99,
  suggestionRank: 35,
  rawPayload: {
    tags: {
      historic: "memorial",
    },
  },
};

const notableMemorial: SuggestedPoi = {
  ...unknownMemorial,
  sourceId: "node/16",
  name: "National September 11 Memorial",
  rawPayload: {
    tags: {
      historic: "memorial",
      wikidata: "Q1121708",
    },
  },
};

const urbanPark: SuggestedPoi = {
  sourceId: "relation/7",
  sourceType: "relation",
  sourceProvider: "openstreetmap",
  name: "Prospect Park",
  category: "Park",
  summary: null,
  lat: 40.6602,
  lon: -73.969,
  suggestionRank: 28,
  rawPayload: {
    tags: {
      leisure: "park",
      landuse: "recreation_ground",
      wikidata: "Q160409",
    },
  },
};

const genericUrbanPark: SuggestedPoi = {
  sourceId: "relation/8",
  sourceType: "relation",
  sourceProvider: "openstreetmap",
  name: "Neighborhood Green",
  category: "Park",
  summary: null,
  lat: 40.71,
  lon: -73.95,
  suggestionRank: 26,
  rawPayload: {
    tags: {
      leisure: "park",
    },
  },
};

const landmarkSquare: SuggestedPoi = {
  sourceId: "relation/9",
  sourceType: "relation",
  sourceProvider: "openstreetmap",
  name: "Times Square",
  category: "Attraction",
  summary: null,
  lat: 40.758,
  lon: -73.9855,
  suggestionRank: 31,
  rawPayload: {
    tags: {
      place: "square",
      wikidata: "Q132671",
    },
  },
};

const zooMain: SuggestedPoi = {
  sourceId: "relation/10",
  sourceType: "relation",
  sourceProvider: "openstreetmap",
  name: "Prospect Park Zoo",
  category: "Zoo",
  summary: null,
  lat: 40.665,
  lon: -73.968,
  suggestionRank: 1,
  rawPayload: {
    tags: {
      tourism: "zoo",
    },
  },
};

const zooExhibitNearby: SuggestedPoi = {
  sourceId: "way/11",
  sourceType: "way",
  sourceProvider: "openstreetmap",
  name: "Animal Lifestyles",
  category: "Exhibit",
  summary: null,
  lat: 40.6654,
  lon: -73.9683,
  suggestionRank: 2,
  rawPayload: {
    tags: {
      attraction: "exhibit",
    },
  },
};

const zooAviaryNearby: SuggestedPoi = {
  sourceId: "node/12",
  sourceType: "node",
  sourceProvider: "openstreetmap",
  name: "Aviary",
  category: "Attraction",
  summary: null,
  lat: 40.6652,
  lon: -73.9681,
  suggestionRank: 3,
  rawPayload: {
    tags: {
      attraction: "aviary",
    },
  },
};

const zooPrairieDogNearby: SuggestedPoi = {
  sourceId: "node/13",
  sourceType: "node",
  sourceProvider: "openstreetmap",
  name: "Black-tailed Prairie Dog",
  category: "Animal",
  summary: null,
  lat: 40.6649,
  lon: -73.9682,
  suggestionRank: 4,
  rawPayload: {
    tags: {
      tourism: "attraction",
    },
  },
};

const zooGenericAttractionNearby: SuggestedPoi = {
  sourceId: "node/14",
  sourceType: "node",
  sourceProvider: "openstreetmap",
  name: "Rainforest Trail",
  category: "Attraction",
  summary: null,
  lat: 40.6663,
  lon: -73.9678,
  suggestionRank: 5,
  rawPayload: {
    tags: {
      tourism: "attraction",
    },
  },
};

describe("searchCitiesForPlanning", () => {
  it("returns normalized failures", async () => {
    const result = await searchCitiesForPlanning("New York", {
      searchCities: vi.fn().mockRejectedValue(new Error("City search is temporarily unavailable.")),
    });

    expect(result).toEqual({
      ok: false,
      message: "City search is temporarily unavailable.",
      suggestions: [],
    });
  });
});

describe("fetchSuggestedPoisForPlanning", () => {
  it("retries once and succeeds when the provider recovers", async () => {
    const fetchSuggestedPois = vi
      .fn<(city: CitySuggestion) => Promise<SuggestedPoi[]>>()
      .mockRejectedValueOnce(new Error("Suggested attractions are temporarily unavailable."))
      .mockResolvedValueOnce([poi]);

    const result = await fetchSuggestedPoisForPlanning(city, {
      fetchSuggestedPois,
      maxAttempts: 2,
    });

    expect(fetchSuggestedPois).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      ok: true,
      suggestions: [poi],
    });
  });

  it("returns a no_results outcome when every attempt resolves empty", async () => {
    const result = await fetchSuggestedPoisForPlanning(city, {
      fetchSuggestedPois: vi.fn().mockResolvedValue([]),
      maxAttempts: 2,
    });

    expect(result).toEqual({
      ok: false,
      reason: "no_results",
      message: "No suggested attractions were found for this city yet.",
    });
  });

  it("returns a provider_failed outcome when every attempt throws", async () => {
    const result = await fetchSuggestedPoisForPlanning(city, {
      fetchSuggestedPois: vi.fn().mockRejectedValue(new Error("Suggested attractions are temporarily unavailable.")),
      maxAttempts: 2,
    });

    expect(result).toEqual({
      ok: false,
      reason: "provider_failed",
      message: "Suggested attractions are temporarily unavailable.",
    });
  });
});

describe("dedupeSuggestedPois", () => {
  it("keeps the broader attraction when a venue and its sub-attraction share a name family", () => {
    const result = dedupeSuggestedPois([zooExhibit, zooParent]);

    expect(result).toEqual([
      {
        ...zooParent,
        suggestionRank: 1,
      },
    ]);
  });

  it("drops obvious micro-attractions such as fountains", () => {
    expect(shouldKeepSuggestedPoi(parkFountain)).toBe(false);
  });

  it("keeps landmark bridges when they are valid attractions", () => {
    expect(shouldKeepSuggestedPoi(brooklynBridge)).toBe(true);
  });

  it("drops nature-heavy park entries that read like natural reserves", () => {
    expect(shouldKeepSuggestedPoi(naturalPark)).toBe(false);
  });

  it("drops memorials without notability signals", () => {
    expect(shouldKeepSuggestedPoi(unknownMemorial)).toBe(false);
    expect(shouldKeepSuggestedPoi(notableMemorial)).toBe(true);
  });

  it("keeps urban parks instead of filtering them as natural areas", () => {
    expect(shouldKeepSuggestedPoi(urbanPark)).toBe(true);
  });

  it("drops generic parks that do not carry landmark signals", () => {
    expect(shouldKeepSuggestedPoi(genericUrbanPark)).toBe(false);
  });

  it("prioritizes landmark squares over parks when ordering candidates", () => {
    const result = dedupeSuggestedPois([urbanPark, landmarkSquare]);

    expect(result[0]).toMatchObject({
      name: "Times Square",
    });
  });

  it("keeps only one main attraction inside a tight zoo cluster", () => {
    const result = dedupeSuggestedPois([
      zooMain,
      zooExhibitNearby,
      zooAviaryNearby,
      zooPrairieDogNearby,
      zooGenericAttractionNearby,
    ]);

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      name: "Prospect Park Zoo",
    });
  });

  it("calculates distances with Haversine", () => {
    expect(haversineDistanceMeters({ lat: 40.665, lon: -73.968 }, { lat: 40.6654, lon: -73.9683 })).toBeLessThan(100);
  });

  it("treats enclosed-campus attractions as one place within a wider radius", () => {
    expect(haversineDistanceMeters(zooMain, zooGenericAttractionNearby)).toBeGreaterThan(100);
    expect(dedupeSuggestedPois([zooMain, zooGenericAttractionNearby])).toHaveLength(1);
  });
});
