import type { CitySuggestion, SuggestedPoi, TripPoiRecord } from "@/types";
import { getCityLandmarkSeeds } from "./city-landmark-seeds";

function normalizeName(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function missingLandmarkSeeds(city: CitySuggestion, pois: Pick<TripPoiRecord, "name" | "sourceId">[]) {
  const existing = new Set(pois.flatMap((poi) => [normalizeName(poi.name), poi.sourceId]));

  return getCityLandmarkSeeds(city).filter(
    (seed) => !existing.has(normalizeName(seed.name)) && !existing.has(seed.sourceId),
  );
}

export function shouldRepairTripLandmarks(city: CitySuggestion, pois: Pick<TripPoiRecord, "name" | "sourceId">[]) {
  return missingLandmarkSeeds(city, pois).length > 0;
}

export function seedToTripPoiRecord(tripId: string, seed: SuggestedPoi): TripPoiRecord {
  return {
    ...seed,
    id: `seed-${seed.sourceId.replace(/[^a-z0-9-]+/gi, "-")}`,
    tripId,
    dayId: null,
    status: "suggested",
    isCustom: false,
  };
}

export function addMissingLandmarksToTripPois(
  tripId: string,
  city: CitySuggestion,
  pois: TripPoiRecord[],
): TripPoiRecord[] {
  const missingSeeds = missingLandmarkSeeds(city, pois);

  if (missingSeeds.length === 0) {
    return pois;
  }

  return [...missingSeeds.map((seed) => seedToTripPoiRecord(tripId, seed)), ...pois].sort(
    (left, right) => left.suggestionRank - right.suggestionRank,
  );
}

export function normalizeSeedLandmarkPois(city: CitySuggestion, pois: TripPoiRecord[]) {
  const seeds = getCityLandmarkSeeds(city);
  const seedByName = new Map(seeds.map((seed) => [normalizeName(seed.name), seed]));
  const seedById = new Map(seeds.map((seed) => [seed.sourceId, seed]));

  return pois.map((poi) => {
    if (!poi.isCustom) {
      return poi;
    }

    const rawPayload = poi.rawPayload as Record<string, unknown> | null;
    const rawDisplayName = typeof rawPayload?.displayName === "string" ? rawPayload.displayName : null;
    const rawQuery = typeof rawPayload?.query === "string" ? rawPayload.query : null;
    const candidates = [poi.sourceId, poi.name, rawDisplayName, rawQuery]
      .filter((value): value is string => typeof value === "string")
      .map((value) => normalizeName(value));

    const seed =
      seedById.get(poi.sourceId) ??
      candidates.map((candidate) => seedByName.get(candidate)).find((candidateSeed) => candidateSeed) ??
      null;

    if (!seed) {
      return poi;
    }

    const relatedSeedPayload = rawPayload && typeof rawPayload === "object" ? rawPayload : {};

    return {
      ...poi,
      rawPayload: {
        ...relatedSeedPayload,
        relatedSeedId: seed.sourceId,
        relatedSeedName: seed.name,
      },
    };
  });
}
