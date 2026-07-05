import type { SuggestedPoi } from "@/types";

const SUBLOCATION_SPLIT_RE = /\s*[-–—:|/]\s*/;
const PARENTHETICAL_SUFFIX_RE = /\s*\([^)]*\)\s*$/;
const VENUE_ANCHOR_RE = /\b(zoo|aquarium|museum|gallery|park|garden|theme park|center|centre)\b/i;
const MICRO_ATTRACTION_SUFFIX_RE =
  /\b(children'?s|house|hall|wing|aviary|habitat|enclosure|exhibit|trail|garden|pavilion|court|plaza|terrace|walk|path|playground|restaurant|cafe|shop)\b.*$/i;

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

export function dedupeSuggestedPois(pois: SuggestedPoi[]) {
  const bestByKey = new Map<
    string,
    {
      poi: SuggestedPoi;
      score: number;
    }
  >();

  pois.forEach((poi) => {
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
