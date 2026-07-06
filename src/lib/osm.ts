import { OSM_CONTACT_EMAIL } from "astro:env/server";
import type { CitySuggestion, PlaceSuggestion, SuggestedPoi } from "@/types";
import { getCityLandmarkSeeds } from "@/lib/city-landmark-seeds";
import { dedupeSuggestedPois } from "@/lib/poi-normalization-v3";
import { limitSuggestedPoiMix } from "@/lib/poi-result-mix";
import { getPoiRank } from "@/lib/poi-rank";
import { getPlaceNameFromDisplayName } from "./osm-place-name";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const MAX_CITY_RESULTS = 6;
const MAX_POI_RESULTS = 18;
const SEARCH_RADIUS_METERS = 12_000;
const LEISURE_SEARCH_RADIUS_METERS = 4_500;
const SQUARE_SEARCH_RADIUS_METERS = 8_000;
const OSM_USER_AGENT = "TripPlanner/1.0 (local dev)";

interface NominatimResult {
  osm_id: number;
  osm_type: string;
  category: string;
  type: string;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

interface OverpassResponse {
  elements: {
    id: number;
    type: string;
    lat?: number;
    lon?: number;
    center?: {
      lat: number;
      lon: number;
    };
    tags?: Partial<Record<string, string>>;
  }[];
}

function getCityName(result: NominatimResult) {
  return (
    result.address?.city ??
    result.address?.town ??
    result.address?.village ??
    result.address?.municipality ??
    result.address?.county ??
    result.display_name.split(",")[0]
  );
}

function getSummary(tags: Partial<Record<string, string>>) {
  const parts = [tags.tourism, tags.man_made, tags.bridge, tags.place, tags.historic, tags.amenity, tags.leisure]
    .filter((value): value is string => Boolean(value))
    .filter((value) => value !== "yes")
    .map((value) => humanizeCategory(value));

  if (tags["addr:city"]) {
    parts.push(tags["addr:city"]);
  }

  return parts.length > 0 ? parts.join(" - ") : null;
}

function humanizeCategory(raw: string) {
  return raw
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getPoiCategory(tags: Partial<Record<string, string>>) {
  if (tags.man_made === "bridge" || tags.bridge === "yes") {
    return "Bridge";
  }

  if (tags.man_made === "tower") {
    return "Viewpoint";
  }

  if (tags.place === "square") {
    return "Attraction";
  }

  return humanizeCategory(tags.tourism ?? tags.historic ?? tags.amenity ?? tags.leisure ?? tags.place ?? "Attraction");
}

function buildSearchParams(query: string) {
  const params = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    limit: String(MAX_CITY_RESULTS),
  });

  if (OSM_CONTACT_EMAIL) {
    params.set("email", OSM_CONTACT_EMAIL);
  }

  return params;
}

function buildOsmHeaders() {
  return {
    Accept: "application/json",
    "User-Agent": OSM_USER_AGENT,
  };
}

export async function searchCities(query: string) {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const response = await fetch(`${NOMINATIM_URL}?${buildSearchParams(trimmed).toString()}`, {
    headers: buildOsmHeaders(),
  });

  if (!response.ok) {
    throw new Error("City search is temporarily unavailable.");
  }

  const results = (await response.json()) as NominatimResult[];
  const suggestions = results
    .filter((result) => ["place", "boundary"].includes(result.category))
    .map((result) => ({
      query: trimmed,
      displayName: result.display_name,
      cityName: getCityName(result),
      countryName: result.address?.country ?? null,
      lat: Number(result.lat),
      lon: Number(result.lon),
      sourceId: String(result.osm_id),
      sourceType: result.osm_type,
      sourceClass: result.category,
      sourceCategory: result.type,
    }))
    .filter((result) => Number.isFinite(result.lat) && Number.isFinite(result.lon));

  const unique = new Map<string, CitySuggestion>();
  suggestions.forEach((suggestion) => {
    const key = `${suggestion.cityName.toLowerCase()}::${suggestion.countryName ?? ""}`;
    if (!unique.has(key)) {
      unique.set(key, suggestion);
    }
  });

  return [...unique.values()].slice(0, MAX_CITY_RESULTS);
}

export async function searchPlaces(query: string) {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const response = await fetch(`${NOMINATIM_URL}?${buildSearchParams(trimmed).toString()}`, {
    headers: buildOsmHeaders(),
  });

  if (!response.ok) {
    throw new Error("Place search is temporarily unavailable.");
  }

  const results = (await response.json()) as NominatimResult[];
  return results
    .map((result) => {
      const name = getPlaceNameFromDisplayName(result.display_name);
      const lat = Number(result.lat);
      const lon = Number(result.lon);

      if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) {
        return null;
      }

      return {
        query: trimmed,
        displayName: result.display_name,
        name,
        countryName: result.address?.country ?? null,
        lat,
        lon,
        sourceId: String(result.osm_id),
        sourceType: result.osm_type,
        sourceClass: result.category,
        sourceCategory: result.type,
      } satisfies PlaceSuggestion;
    })
    .filter((suggestion): suggestion is PlaceSuggestion => suggestion !== null)
    .slice(0, MAX_CITY_RESULTS + 2);
}

function buildPoiQuery(city: CitySuggestion) {
  return `
[out:json][timeout:25];
(
  node["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park)$"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  way["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park)$"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  relation["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park)$"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  way["leisure"="park"](around:${LEISURE_SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  relation["leisure"="park"](around:${LEISURE_SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  node["historic"~"^(monument|memorial)$"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  way["historic"~"^(monument|memorial)$"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  relation["historic"~"^(monument|memorial)$"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  way["man_made"="bridge"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  relation["man_made"="bridge"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  node["man_made"="tower"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  way["man_made"="tower"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  relation["man_made"="tower"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  node["place"="square"]["wikidata"](around:${SQUARE_SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  way["place"="square"]["wikidata"](around:${SQUARE_SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  relation["place"="square"]["wikidata"](around:${SQUARE_SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  way["highway"="pedestrian"]["wikidata"](around:${SQUARE_SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  relation["highway"="pedestrian"]["wikidata"](around:${SQUARE_SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  node["amenity"~"^(arts_centre|marketplace|theatre)$"]["wikidata"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  way["amenity"~"^(arts_centre|marketplace|theatre)$"]["wikidata"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
  relation["amenity"~"^(arts_centre|marketplace|theatre)$"]["wikidata"](around:${SEARCH_RADIUS_METERS},${city.lat},${city.lon});
);
out center qt;
`.trim();
}

export async function fetchSuggestedPois(city: CitySuggestion) {
  const response = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=UTF-8",
      ...buildOsmHeaders(),
    },
    body: buildPoiQuery(city),
  });

  if (!response.ok) {
    throw new Error("Suggested attractions are temporarily unavailable.");
  }

  const payload = (await response.json()) as OverpassResponse;
  const rows = payload.elements
    .map((element): SuggestedPoi | null => {
      const lat = element.lat ?? element.center?.lat;
      const lon = element.lon ?? element.center?.lon;
      const tags = element.tags ?? {};
      const name = typeof tags.name === "string" ? tags.name.trim() : null;

      if (!name || typeof lat !== "number" || typeof lon !== "number") {
        return null;
      }

      return {
        sourceId: `${element.type}/${element.id}`,
        sourceType: element.type,
        sourceProvider: "openstreetmap" as const,
        name,
        category: getPoiCategory(tags),
        summary: getSummary(tags),
        lat,
        lon,
        suggestionRank: getPoiRank(tags),
        rawPayload: {
          tags,
          type: element.type,
          id: element.id,
        },
      } satisfies SuggestedPoi;
    })
    .filter((poi): poi is SuggestedPoi => poi !== null);

  return limitSuggestedPoiMix(dedupeSuggestedPois([...getCityLandmarkSeeds(city), ...rows]))
    .sort((left, right) => right.suggestionRank - left.suggestionRank || left.name.localeCompare(right.name))
    .slice(0, MAX_POI_RESULTS)
    .map((poi, index) => ({
      ...poi,
      suggestionRank: index + 1,
    }));
}
