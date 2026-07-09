import type { CitySuggestion, SuggestedPoi } from "@/types";

const NYC_LANDMARKS: SuggestedPoi[] = [
  {
    sourceId: "seed/nyc/times-square",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "Times Square",
    category: "Attraction",
    summary: "Iconic square and theatre district landmark",
    lat: 40.758,
    lon: -73.9855,
    suggestionRank: 220,
    rawPayload: {
      tags: {
        place: "square",
        tourism: "attraction",
        wikidata: "Q11259",
      },
    },
  },
  {
    sourceId: "seed/nyc/one-world-trade-center",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "One World Observatory",
    category: "Viewpoint",
    summary: "Downtown skyline landmark with observation deck",
    lat: 40.713,
    lon: -74.0132,
    suggestionRank: 218,
    rawPayload: {
      tags: {
        man_made: "tower",
        tourism: "viewpoint",
        wikidata: "Q11271",
      },
    },
  },
  {
    sourceId: "seed/nyc/national-september-11-memorial",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "National September 11 Memorial",
    category: "Memorial",
    summary: "Major World Trade Center memorial and museum site",
    lat: 40.7115,
    lon: -74.0134,
    suggestionRank: 217,
    rawPayload: {
      tags: {
        historic: "memorial",
        tourism: "attraction",
        wikidata: "Q1121708",
      },
    },
  },
  {
    sourceId: "seed/nyc/empire-state-building",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "Empire State Building",
    category: "Viewpoint",
    summary: "Classic Manhattan observation deck",
    lat: 40.7484,
    lon: -73.9857,
    suggestionRank: 216,
    rawPayload: {
      tags: {
        man_made: "tower",
        tourism: "viewpoint",
        wikidata: "Q9188",
      },
    },
  },
  {
    sourceId: "seed/nyc/rockefeller-center",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "Rockefeller Center",
    category: "Attraction",
    summary: "Midtown landmark with Top of the Rock nearby",
    lat: 40.7587,
    lon: -73.9787,
    suggestionRank: 215,
    rawPayload: {
      tags: {
        tourism: "attraction",
        wikidata: "Q204728",
      },
    },
  },
  {
    sourceId: "seed/nyc/statue-of-liberty",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "Statue of Liberty",
    category: "Monument",
    summary: "Harbor monument and ferry destination",
    lat: 40.6892,
    lon: -74.0445,
    suggestionRank: 214,
    rawPayload: {
      tags: {
        historic: "monument",
        tourism: "attraction",
        wikidata: "Q9202",
      },
    },
  },
  {
    sourceId: "seed/nyc/grand-central-terminal",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "Grand Central Terminal",
    category: "Attraction",
    summary: "Historic transport hall and Midtown landmark",
    lat: 40.7527,
    lon: -73.9772,
    suggestionRank: 213,
    rawPayload: {
      tags: {
        tourism: "attraction",
        historic: "yes",
        wikidata: "Q16458",
      },
    },
  },
  {
    sourceId: "seed/nyc/brooklyn-bridge",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "Brooklyn Bridge",
    category: "Bridge",
    summary: "Historic bridge between Manhattan and Brooklyn",
    lat: 40.7061,
    lon: -73.9969,
    suggestionRank: 212,
    rawPayload: {
      tags: {
        man_made: "bridge",
        tourism: "attraction",
        wikidata: "Q12506",
      },
    },
  },
  {
    sourceId: "seed/nyc/high-line",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "The High Line",
    category: "Park",
    summary: "Elevated park and west side walking route",
    lat: 40.748,
    lon: -74.0048,
    suggestionRank: 211,
    rawPayload: {
      tags: {
        leisure: "park",
        tourism: "attraction",
        wikidata: "Q462129",
      },
    },
  },
  {
    sourceId: "seed/nyc/the-met",
    sourceType: "seed",
    sourceProvider: "openstreetmap",
    name: "The Metropolitan Museum of Art",
    category: "Museum",
    summary: "Major museum on Museum Mile",
    lat: 40.7794,
    lon: -73.9632,
    suggestionRank: 209,
    rawPayload: {
      tags: {
        tourism: "museum",
        wikidata: "Q160236",
      },
    },
  },
];

export function getCityLandmarkSeeds(city: CitySuggestion) {
  const cityName = city.cityName.toLowerCase();
  const displayName = city.displayName.toLowerCase();
  const countryName = city.countryName?.toLowerCase() ?? "";

  if (
    (cityName.includes("new york") || displayName.includes("new york")) &&
    (countryName.includes("united states") || displayName.includes("united states"))
  ) {
    return NYC_LANDMARKS;
  }

  return [];
}

export function isCityWithLandmarkSeeds(city: Pick<CitySuggestion, "cityName" | "countryName" | "displayName">) {
  return (
    getCityLandmarkSeeds({
      ...city,
      query: city.cityName,
      lat: 0,
      lon: 0,
      sourceId: "city",
      sourceType: "seed",
      sourceClass: "seed",
      sourceCategory: "city",
    }).length > 0
  );
}
