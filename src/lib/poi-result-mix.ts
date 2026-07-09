import type { SuggestedPoi } from "@/types";

const MAX_PARKS = 3;
const MAX_MEMORIALS = 1;

function getTags(poi: SuggestedPoi) {
  const tags = poi.rawPayload.tags;
  return tags && typeof tags === "object" ? (tags as Partial<Record<string, string>>) : {};
}

function isPark(poi: SuggestedPoi) {
  const tags = getTags(poi);
  return tags.leisure === "park" || tags.leisure === "garden" || poi.category.toLowerCase() === "park";
}

function isMemorial(poi: SuggestedPoi) {
  const tags = getTags(poi);
  const text = [poi.name, poi.category, poi.summary ?? ""].join(" ").toLowerCase();

  return tags.historic === "memorial" || text.includes("memorial");
}

export function limitSuggestedPoiMix(pois: SuggestedPoi[]) {
  let parkCount = 0;
  let memorialCount = 0;

  return pois.filter((poi) => {
    if (isPark(poi)) {
      parkCount += 1;
      return parkCount <= MAX_PARKS;
    }

    if (isMemorial(poi) && !poi.sourceId.startsWith("seed/")) {
      memorialCount += 1;
      return memorialCount <= MAX_MEMORIALS;
    }

    return true;
  });
}
