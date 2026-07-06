import type { SuggestedPoi } from "@/types";

const SUBLOCATION_SPLIT_RE = /\s*[-:|/]\s*/;
const PARENTHETICAL_SUFFIX_RE = /\s*\([^)]*\)\s*$/;
const VENUE_ANCHOR_RE = /\b(zoo|aquarium|museum|gallery|park|garden|theme park|center|centre)\b/i;
const MICRO_ATTRACTION_SUFFIX_RE =
  /\b(children'?s|house|hall|wing|aviary|habitat|enclosure|exhibit|trail|garden|pavilion|court|plaza|terrace|walk|path|playground|restaurant|cafe|shop)\b.*$/i;

const ENCLOSED_CAMPUS_TOURISM_TYPES = new Set(["zoo", "aquarium", "theme_park"]);
const MAJOR_TOURISM_TYPES = new Set(["museum", "gallery", "viewpoint", "attraction"]);
const MAJOR_LEISURE_TYPES = new Set(["park", "garden"]);
const SUBORDINATE_ATTRACTION_VALUES = new Set(["animal", "aviary", "enclosure", "exhibit", "habitat", "installation"]);
const SUBORDINATE_TOURISM_VALUES = new Set(["artwork"]);
const SUBORDINATE_AMENITY_VALUES = new Set(["clock", "fountain"]);
const SUBORDINATE_LEISURE_VALUES = new Set(["pitch", "playground", "track"]);
const NATURAL_RESERVE_VALUES = new Set(["heath", "marsh", "scrub", "wetland"]);
const LANDMARK_AMENITY_VALUES = new Set(["arts_centre", "marketplace", "theatre"]);

function getPoiTags(poi: SuggestedPoi) {
  const payload = poi.rawPayload as Record<string, unknown> | undefined;
  const tags = payload?.tags;

  if (!tags || typeof tags !== "object") {
    return {};
  }

  return tags as Partial<Record<string, string>>;
}

function getTagValue(tags: Partial<Record<string, string>>, key: string) {
  return typeof tags[key] === "string" ? tags[key] : null;
}

function getPoiTypePriority(poi: SuggestedPoi) {
  const tags = getPoiTags(poi);
  const tourism = getTagValue(tags, "tourism");
  const leisure = getTagValue(tags, "leisure");
  const historic = getTagValue(tags, "historic");
  const manMade = getTagValue(tags, "man_made");
  const bridge = getTagValue(tags, "bridge");
  const place = getTagValue(tags, "place");
  const amenity = getTagValue(tags, "amenity");

  if (tourism && ENCLOSED_CAMPUS_TOURISM_TYPES.has(tourism)) {
    return 5;
  }

  if (
    (tourism && MAJOR_TOURISM_TYPES.has(tourism)) ||
    manMade === "bridge" ||
    bridge === "yes" ||
    manMade === "tower" ||
    place === "square" ||
    (amenity !== null && LANDMARK_AMENITY_VALUES.has(amenity))
  ) {
    return 4;
  }

  if (historic === "monument" || historic === "memorial" || historic === "castle" || historic === "ruins") {
    return 3;
  }

  if (leisure && MAJOR_LEISURE_TYPES.has(leisure)) {
    return 2;
  }

  return 1;
}

function isSubordinatePoi(poi: SuggestedPoi) {
  const tags = getPoiTags(poi);
  const tourism = getTagValue(tags, "tourism");
  const attraction = getTagValue(tags, "attraction");
  const amenity = getTagValue(tags, "amenity");
  const leisure = getTagValue(tags, "leisure");

  return (
    (tourism !== null && SUBORDINATE_TOURISM_VALUES.has(tourism)) ||
    (attraction !== null && SUBORDINATE_ATTRACTION_VALUES.has(attraction)) ||
    (amenity !== null && SUBORDINATE_AMENITY_VALUES.has(amenity)) ||
    (leisure !== null && SUBORDINATE_LEISURE_VALUES.has(leisure))
  );
}

function isNaturalAreaCandidate(poi: SuggestedPoi) {
  const tags = getPoiTags(poi);
  const leisure = getTagValue(tags, "leisure");
  const natural = getTagValue(tags, "natural");
  const boundary = getTagValue(tags, "boundary");
  const protectedArea = getTagValue(tags, "protected_area");
  const protectClass = getTagValue(tags, "protect_class");

  if (!leisure || !MAJOR_LEISURE_TYPES.has(leisure)) {
    return false;
  }

  return (
    (natural !== null && NATURAL_RESERVE_VALUES.has(natural)) ||
    boundary === "protected_area" ||
    protectedArea !== null ||
    protectClass !== null
  );
}

function isGenericUrbanPark(poi: SuggestedPoi) {
  const tags = getPoiTags(poi);
  const leisure = getTagValue(tags, "leisure");

  if (!leisure || !MAJOR_LEISURE_TYPES.has(leisure)) {
    return false;
  }

  return !tags.wikidata && !tags.wikipedia && !tags.heritage && !tags.website && !tags["contact:website"];
}

function isWeakMemorialCandidate(poi: SuggestedPoi) {
  const tags = getPoiTags(poi);
  const historic = getTagValue(tags, "historic");
  const text = [poi.name, poi.category, poi.summary ?? ""].join(" ").toLowerCase();
  const isMemorial = historic === "memorial" || text.includes("memorial");
  const hasNotabilitySignal = tags.wikidata ?? tags.wikipedia ?? tags.website ?? tags["contact:website"];

  return isMemorial && !hasNotabilitySignal && !poi.sourceId.startsWith("seed/");
}

export function shouldKeepSuggestedPoi(poi: SuggestedPoi) {
  const tags = getPoiTags(poi);
  const tourism = getTagValue(tags, "tourism");

  if (tourism && ENCLOSED_CAMPUS_TOURISM_TYPES.has(tourism)) {
    return true;
  }

  if (isSubordinatePoi(poi)) {
    return false;
  }

  if (isNaturalAreaCandidate(poi)) {
    return false;
  }

  if (isGenericUrbanPark(poi)) {
    return false;
  }

  if (isWeakMemorialCandidate(poi)) {
    return false;
  }

  return true;
}

function isCampusAnchor(poi: SuggestedPoi) {
  const tourism = getTagValue(getPoiTags(poi), "tourism");
  return tourism !== null && ENCLOSED_CAMPUS_TOURISM_TYPES.has(tourism);
}

function getCampusClusterRadiusMeters(poi: SuggestedPoi) {
  const tourism = getTagValue(getPoiTags(poi), "tourism");

  if (tourism === "theme_park") {
    return 400;
  }

  if (tourism === "zoo" || tourism === "aquarium") {
    return 250;
  }

  return 100;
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

export function haversineDistanceMeters(
  left: Pick<SuggestedPoi, "lat" | "lon">,
  right: Pick<SuggestedPoi, "lat" | "lon">,
) {
  const radiusMeters = 6_371_000;
  const lat1 = (left.lat * Math.PI) / 180;
  const lat2 = (right.lat * Math.PI) / 180;
  const deltaLat = ((right.lat - left.lat) * Math.PI) / 180;
  const deltaLon = ((right.lon - left.lon) * Math.PI) / 180;

  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return radiusMeters * c;
}

function chooseBetterPoi(left: SuggestedPoi, right: SuggestedPoi) {
  const leftPriority = getPoiTypePriority(left);
  const rightPriority = getPoiTypePriority(right);

  if (leftPriority !== rightPriority) {
    return leftPriority > rightPriority ? left : right;
  }

  if (left.name.length !== right.name.length) {
    return left.name.length < right.name.length ? left : right;
  }

  if (left.suggestionRank !== right.suggestionRank) {
    return left.suggestionRank < right.suggestionRank ? left : right;
  }

  return left.sourceId <= right.sourceId ? left : right;
}

function buildNameKey(poi: SuggestedPoi) {
  return canonicalizePoiName(poi.name) || poi.sourceId;
}

function shouldCollapseIntoCampus(anchor: SuggestedPoi, candidate: SuggestedPoi) {
  if (!isCampusAnchor(anchor) || anchor.sourceId === candidate.sourceId) {
    return false;
  }

  if (haversineDistanceMeters(anchor, candidate) >= getCampusClusterRadiusMeters(anchor)) {
    return false;
  }

  return isSubordinatePoi(candidate) || getPoiTypePriority(candidate) < getPoiTypePriority(anchor);
}

function getPrimaryKind(poi: SuggestedPoi) {
  const tags = getPoiTags(poi);

  return (
    getTagValue(tags, "tourism") ??
    getTagValue(tags, "leisure") ??
    (getTagValue(tags, "man_made") === "bridge" ? "bridge" : null) ??
    (getTagValue(tags, "bridge") === "yes" ? "bridge" : null) ??
    getTagValue(tags, "historic") ??
    getTagValue(tags, "amenity") ??
    getTagValue(tags, "attraction") ??
    poi.category.toLowerCase()
  );
}

function shouldMergeByProximity(left: SuggestedPoi, right: SuggestedPoi) {
  if (buildNameKey(left) === buildNameKey(right)) {
    return true;
  }

  if (isSubordinatePoi(left) || isSubordinatePoi(right)) {
    return true;
  }

  return getPrimaryKind(left) === getPrimaryKind(right);
}

export function dedupeSuggestedPois(pois: SuggestedPoi[]) {
  const filtered = pois.filter(shouldKeepSuggestedPoi);
  const exactNameGroups = new Map<string, SuggestedPoi>();

  filtered.forEach((poi) => {
    const key = buildNameKey(poi);
    const current = exactNameGroups.get(key);
    if (!current) {
      exactNameGroups.set(key, poi);
      return;
    }

    exactNameGroups.set(key, chooseBetterPoi(current, poi));
  });

  const candidates = [...exactNameGroups.values()].sort((left, right) => {
    const priorityDelta = getPoiTypePriority(right) - getPoiTypePriority(left);
    if (priorityDelta !== 0) {
      return priorityDelta;
    }

    const lengthDelta = left.name.length - right.name.length;
    if (lengthDelta !== 0) {
      return lengthDelta;
    }

    const rankDelta = left.suggestionRank - right.suggestionRank;
    if (rankDelta !== 0) {
      return rankDelta;
    }

    return left.sourceId.localeCompare(right.sourceId);
  });

  const anchors = candidates.filter(isCampusAnchor);
  const campusCollapsed = candidates.filter(
    (candidate) => !anchors.some((anchor) => shouldCollapseIntoCampus(anchor, candidate)),
  );

  const kept: SuggestedPoi[] = [];

  campusCollapsed.forEach((candidate) => {
    const nearbyIndex = kept.findIndex(
      (existing) => haversineDistanceMeters(existing, candidate) < 100 && shouldMergeByProximity(existing, candidate),
    );

    if (nearbyIndex < 0) {
      kept.push(candidate);
      return;
    }

    kept[nearbyIndex] = chooseBetterPoi(kept[nearbyIndex], candidate);
  });

  return kept
    .sort((left, right) => right.suggestionRank - left.suggestionRank || left.name.localeCompare(right.name))
    .map((poi, index) => ({
      ...poi,
      suggestionRank: index + 1,
    }));
}
