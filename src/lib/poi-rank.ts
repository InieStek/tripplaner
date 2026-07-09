export function getPoiRank(tags: Partial<Record<string, string>>) {
  const key =
    tags.tourism ??
    (tags.man_made === "tower" ? "tower" : null) ??
    (tags.man_made === "bridge" || tags.bridge === "yes" ? "bridge" : null) ??
    tags.place ??
    tags.historic ??
    tags.amenity ??
    tags.leisure ??
    "attraction";
  const weights: Record<string, number> = {
    zoo: 140,
    aquarium: 136,
    theme_park: 130,
    museum: 122,
    gallery: 116,
    attraction: 114,
    viewpoint: 112,
    tower: 110,
    square: 108,
    bridge: 104,
    monument: 96,
    memorial: 94,
    park: 72,
    castle: 72,
    artwork: 56,
    garden: 44,
    ruins: 20,
  };

  let score = weights[key] ?? 40;

  if (tags.wikidata || tags.wikipedia) {
    score += 18;
  }

  if (tags.heritage || tags["heritage:website"]) {
    score += 10;
  }

  if (tags.place === "square") {
    score += 8;
  }

  if (tags.man_made === "tower") {
    score += 10;
  }

  if (tags.leisure === "park" && !tags.wikidata && !tags.wikipedia) {
    score -= 18;
  }

  return score;
}
