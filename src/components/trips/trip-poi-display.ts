import type { TripPoiRecord } from "@/types";

export type TripPoiDisplayGroup =
  | "museum"
  | "park"
  | "restaurant"
  | "viewpoint"
  | "bridge"
  | "zoo"
  | "aquarium"
  | "monument"
  | "memorial"
  | "castle"
  | "gallery"
  | "attraction";

interface TripPoiDisplayGroupConfig {
  accentClass: string;
  keywords: string[];
  label: string;
}

const POI_DISPLAY_GROUPS: Record<TripPoiDisplayGroup, TripPoiDisplayGroupConfig> = {
  museum: {
    label: "Museums",
    accentClass: "from-cyan-400/55 via-cyan-300/25 to-slate-950/10",
    keywords: ["museum", "gallery", "historic", "memorial", "monument", "art", "castle", "exhibit", "exhibition"],
  },
  park: {
    label: "Parks",
    accentClass: "from-emerald-400/55 via-emerald-300/25 to-slate-950/10",
    keywords: ["park", "garden", "leisure", "nature", "trail", "viewpoint"],
  },
  viewpoint: {
    label: "Viewpoints",
    accentClass: "from-sky-400/55 via-sky-300/25 to-slate-950/10",
    keywords: ["viewpoint", "view point", "lookout", "scenic"],
  },
  bridge: {
    label: "Bridges",
    accentClass: "from-indigo-400/55 via-indigo-300/25 to-slate-950/10",
    keywords: ["bridge"],
  },
  zoo: {
    label: "Zoos",
    accentClass: "from-lime-400/55 via-lime-300/25 to-slate-950/10",
    keywords: ["zoo", "animal"],
  },
  aquarium: {
    label: "Aquariums",
    accentClass: "from-teal-400/55 via-teal-300/25 to-slate-950/10",
    keywords: ["aquarium", "marine"],
  },
  monument: {
    label: "Monuments",
    accentClass: "from-orange-400/55 via-orange-300/25 to-slate-950/10",
    keywords: ["monument"],
  },
  memorial: {
    label: "Memorials",
    accentClass: "from-rose-400/55 via-rose-300/25 to-slate-950/10",
    keywords: ["memorial"],
  },
  castle: {
    label: "Castles",
    accentClass: "from-violet-400/55 via-violet-300/25 to-slate-950/10",
    keywords: ["castle"],
  },
  gallery: {
    label: "Galleries",
    accentClass: "from-fuchsia-400/55 via-fuchsia-300/25 to-slate-950/10",
    keywords: ["gallery", "exhibit", "exhibition", "art"],
  },
  restaurant: {
    label: "Restaurants",
    accentClass: "from-amber-400/55 via-amber-300/25 to-slate-950/10",
    keywords: ["restaurant", "cafe", "bar", "bakery", "pub", "food", "diner"],
  },
  attraction: {
    label: "Attractions",
    accentClass: "from-fuchsia-400/55 via-fuchsia-300/25 to-slate-950/10",
    keywords: ["attraction", "zoo", "aquarium", "theme park", "bridge", "tourism", "landmark", "viewpoint"],
  },
};

function normalizeText(value: string) {
  return value.toLowerCase();
}

export function getTripPoiDisplayGroup(poi: TripPoiRecord): TripPoiDisplayGroup {
  const text = normalizeText([poi.category, poi.name, poi.summary ?? ""].join(" "));

  if (POI_DISPLAY_GROUPS.viewpoint.keywords.some((keyword) => text.includes(keyword))) {
    return "viewpoint";
  }

  if (POI_DISPLAY_GROUPS.bridge.keywords.some((keyword) => text.includes(keyword))) {
    return "bridge";
  }

  if (POI_DISPLAY_GROUPS.zoo.keywords.some((keyword) => text.includes(keyword))) {
    return "zoo";
  }

  if (POI_DISPLAY_GROUPS.aquarium.keywords.some((keyword) => text.includes(keyword))) {
    return "aquarium";
  }

  if (POI_DISPLAY_GROUPS.monument.keywords.some((keyword) => text.includes(keyword))) {
    return "monument";
  }

  if (POI_DISPLAY_GROUPS.memorial.keywords.some((keyword) => text.includes(keyword))) {
    return "memorial";
  }

  if (POI_DISPLAY_GROUPS.castle.keywords.some((keyword) => text.includes(keyword))) {
    return "castle";
  }

  if (POI_DISPLAY_GROUPS.gallery.keywords.some((keyword) => text.includes(keyword))) {
    return "gallery";
  }

  if (POI_DISPLAY_GROUPS.museum.keywords.some((keyword) => text.includes(keyword))) {
    return "museum";
  }

  if (POI_DISPLAY_GROUPS.park.keywords.some((keyword) => text.includes(keyword))) {
    return "park";
  }

  if (POI_DISPLAY_GROUPS.restaurant.keywords.some((keyword) => text.includes(keyword))) {
    return "restaurant";
  }

  return "attraction";
}

export function getTripPoiDisplayGroupLabel(group: TripPoiDisplayGroup) {
  return POI_DISPLAY_GROUPS[group].label;
}

export function getTripPoiDisplayAccentClass(group: TripPoiDisplayGroup) {
  return POI_DISPLAY_GROUPS[group].accentClass;
}

export function getTripPoiThumbnailUrl(poi: TripPoiRecord) {
  void poi;
  return "";
}

export function groupTripPoisByDisplayGroup(pois: TripPoiRecord[]) {
  return pois.reduce<Record<TripPoiDisplayGroup, TripPoiRecord[]>>(
    (groups, poi) => {
      groups[getTripPoiDisplayGroup(poi)].push(poi);
      return groups;
    },
    {
      attraction: [],
      aquarium: [],
      bridge: [],
      castle: [],
      gallery: [],
      memorial: [],
      museum: [],
      park: [],
      viewpoint: [],
      zoo: [],
      restaurant: [],
      monument: [],
    } satisfies Record<TripPoiDisplayGroup, TripPoiRecord[]>,
  );
}
