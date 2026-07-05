import type { CitySuggestion, PlaceSuggestion, SuggestedPoi } from "../types";

const DEFAULT_POI_FETCH_ATTEMPTS = 2;

export type SearchCitiesResult =
  | { ok: true; suggestions: CitySuggestion[] }
  | { ok: false; message: string; suggestions: [] };

export type SearchPlacesResult =
  | { ok: true; suggestions: PlaceSuggestion[] }
  | { ok: false; message: string; suggestions: [] };

export type PoiSuggestionsResult =
  | { ok: true; suggestions: SuggestedPoi[] }
  | { ok: false; reason: "provider_failed" | "no_results"; message: string };

interface SearchCitiesOptions {
  searchCities?: (query: string) => Promise<CitySuggestion[]>;
}

interface SearchPlacesOptions {
  searchPlaces?: (query: string) => Promise<PlaceSuggestion[]>;
}

interface PoiFetchOptions {
  fetchSuggestedPois?: (city: CitySuggestion) => Promise<SuggestedPoi[]>;
  maxAttempts?: number;
}

async function searchCitiesFromProvider(query: string) {
  const { searchCities } = await import("./osm");
  return searchCities(query);
}

async function searchPlacesFromProvider(query: string) {
  const { searchPlaces } = await import("./osm");
  return searchPlaces(query);
}

async function fetchSuggestedPoisFromProvider(city: CitySuggestion) {
  const { fetchSuggestedPois } = await import("./osm");
  return fetchSuggestedPois(city);
}

export function toStoredCitySuggestion(row: Record<string, unknown>): CitySuggestion {
  return {
    query: String(row.city_query),
    displayName: String(row.city_display_name),
    cityName: String(row.city_name),
    countryName: typeof row.city_country === "string" ? row.city_country : null,
    lat: Number(row.city_lat),
    lon: Number(row.city_lon),
    sourceId: String(row.city_source_id),
    sourceType: String(row.city_source_type),
    sourceClass: typeof row.city_provider === "string" ? row.city_provider : "place",
    sourceCategory: "city",
  };
}

export async function searchCitiesForPlanning(
  query: string,
  options: SearchCitiesOptions = {},
): Promise<SearchCitiesResult> {
  const searchCities = options.searchCities ?? searchCitiesFromProvider;
  const trimmed = query.trim();

  if (trimmed.length < 2) {
    return { ok: true, suggestions: [] };
  }

  try {
    const suggestions = await searchCities(trimmed);
    return { ok: true, suggestions };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "City search is temporarily unavailable.",
      suggestions: [],
    };
  }
}

export async function searchPlacesForPlanning(
  query: string,
  options: SearchPlacesOptions = {},
): Promise<SearchPlacesResult> {
  const searchPlaces = options.searchPlaces ?? searchPlacesFromProvider;
  const trimmed = query.trim();

  if (trimmed.length < 2) {
    return { ok: true, suggestions: [] };
  }

  try {
    const suggestions = await searchPlaces(trimmed);
    return { ok: true, suggestions };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Place search is temporarily unavailable.",
      suggestions: [],
    };
  }
}

export async function fetchSuggestedPoisForPlanning(
  city: CitySuggestion,
  options: PoiFetchOptions = {},
): Promise<PoiSuggestionsResult> {
  const fetchSuggestedPois = options.fetchSuggestedPois ?? fetchSuggestedPoisFromProvider;
  const maxAttempts = options.maxAttempts ?? DEFAULT_POI_FETCH_ATTEMPTS;
  let lastError: string | null = null;
  let sawEmptyResult = false;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const suggestions = await fetchSuggestedPois(city);
      if (suggestions.length > 0) {
        return { ok: true, suggestions };
      }

      sawEmptyResult = true;
      lastError = "No suggested attractions were found for this city yet.";
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Suggested attractions are temporarily unavailable.";
    }
  }

  return {
    ok: false,
    reason: sawEmptyResult ? "no_results" : "provider_failed",
    message: lastError ?? "Suggested attractions are temporarily unavailable.",
  };
}
