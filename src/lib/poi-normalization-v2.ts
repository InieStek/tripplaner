import type { SuggestedPoi } from "@/types";

const SUBLOCATION_SPLIT_RE = /\s*[-–—:|/]\s*/;
const PARENTHETICAL_SUFFIX_RE = /\s*\([^)]*\)\s*$/;
const VENUE_ANCHOR_RE = /\b(zoo|aquarium|museum|gallery|park|garden|theme park|center|centre)\b/i;
const MICRO_ATTRACTION_SUFFIX_RE =
  /\b(children'?s|house|hall|wing|aviary|habitat|enclosure|exhibit|trail|garden|pavilion|court|plaza|terrace|walk|path|playground|restaurant|cafe|shop)\b.*$/i;
const MICRO_NAME_RE =
  /\b(fountain|statue|sculpture|artwork|memorial|monument|aviary|enclosure|exhibit|habitat|children'?s zoo|petting zoo|carousel|playground|bird house|butterfly house|lion house|bear house|monkey house|penguin house)\b/i;

const MAJOR_TOURISM_TYPES = new Set(["zoo", "aquarium", "theme_park", "museum", "gallery", "viewpoint", "attraction"]);
const MAJOR_LEISURE_TYPES = new Set(["park", "garden", "nature_reserve"]);
const MICRO_ATTRACTION_VALUES = new Set([
  "animal",
  "aviary",
  "birdhouse",
  "carousel",
  "enclosure",
  "exhibit",
  "fountain",
  "garden",
  "habitat",
  "house",
  "installation",
  "memorial",
  "monument",
  "playground",
  "sculpture",
  "shop",
  "statue",
  "trail",
  "walkway",
  "wing",
]);

function getPoiTags(poi: SuggestedPoi) {
  const payload = poi.rawPayload as Record<string, unknown> | undefined;
  const tags = payload?.tags;
  if (!tags || typeof tags !== "object") {
    return {};
  }

  return tags as Partial<Record<string, string>>;
}

export function canonicalizePoiName(name: string) {
  const trimmed = name.trim().toLowerCase();
  if (!trimmed) {
    return "";
  }

  const withoutParentheticals = trimmed.replace(PARENTHETICAL_SUFFIX_RE, "").trim();
  const [prefix] = withoutParentheticals.split(SUBLOCATION_SPLIT_RE, 1);
  const venueAwarePrefix = VENUE_ANCHOR_RE.test(prefix)
    ? prefix.replace(MICRO_ATTRACTION_SUFFIX_RE, "").trim()
    : prefix;

  return venueAwarePrefix.replace(/\s+/g, " ");
}

export function shouldKeepSuggestedPoi(poi: SuggestedPoi) {
  const tags = getPoiTags(poi);
  const tourism = typeof tags.tourism === "string" ? tags.tourism : null;
  const leisure = typeof tags.leisure === "string" ? tags.leisure : null;
  const historic = typeof tags.historic === "string" ? tags.historic : null;
  const amenity = typeof tags.amenity === "string" ? tags.amenity : null;
  const attraction = typeof tags.attraction === "string" ? tags.attraction : null;
  const name = poi.name.trim();

  if (tourism && MAJOR_TOURISM_TYPES.has(tourism)) {
    return true;
  }

  if (leisure && MAJOR_LEISURE_TYPES.has(leisure)) {
    return true;
  }

  if (tourism === "artwork" || amenity === "fountain") {
    return false;
  }

  if (attraction && MICRO_ATTRACTION_VALUES.has(attraction)) {
    return false;
  }

  if (historic && MICRO_ATTRACTION_VALUES.has(historic)) {
    return false;
  }

  if (MICRO_NAME_RE.test(name)) {
    return false;
  }

  return true;
}

export function dedupeSuggestedPois(pois: SuggestedPoi[]) {
  const bestByKey = new Map<
    string,
    {
      poi: SuggestedPoi;
      score: number;
    }
  >();

  pois.forEach((poi) => {
    if (!shouldKeepSuggestedPoi(poi)) {
      return;
    }

    const key = canonicalizePoiName(poi.name) || poi.sourceId;
    const score = poi.suggestionRank;
    const current = bestByKey.get(key);

    if (
      !current ||
      score > current.score ||
      (score === current.score && poi.name.length < current.poi.name.length) ||
      (score === current.score && poi.name.length === current.poi.name.length && poi.sourceId < current.poi.sourceId)
    ) {
      bestByKey.set(key, { poi, score });
    }
  });

  return [...bestByKey.values()]
    .map(({ poi }) => poi)
    .sort((left, right) => right.suggestionRank - left.suggestionRank || left.name.localeCompare(right.name));
}
