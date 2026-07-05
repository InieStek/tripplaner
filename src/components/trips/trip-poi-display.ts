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
  imageUrl: string;
  keywords: string[];
  label: string;
}

const POI_DISPLAY_GROUPS: Record<TripPoiDisplayGroup, TripPoiDisplayGroupConfig> = {
  museum: {
    label: "Muzea",
    accentClass: "from-cyan-400/55 via-cyan-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1544984243-ec57ea16fe25?auto=format&fit=crop&w=900&q=80",
    keywords: ["museum", "gallery", "historic", "memorial", "monument", "art", "castle", "exhibit", "exhibition"],
  },
  park: {
    label: "Parki",
    accentClass: "from-emerald-400/55 via-emerald-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80",
    keywords: ["park", "garden", "leisure", "nature", "trail", "viewpoint"],
  },
  viewpoint: {
    label: "Viewpoints",
    accentClass: "from-sky-400/55 via-sky-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=900&q=80",
    keywords: ["viewpoint", "view point", "lookout", "scenic"],
  },
  bridge: {
    label: "Bridges",
    accentClass: "from-indigo-400/55 via-indigo-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1518638150340-f706e86654de?auto=format&fit=crop&w=900&q=80",
    keywords: ["bridge"],
  },
  zoo: {
    label: "Zoos",
    accentClass: "from-lime-400/55 via-lime-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1546182990-dffeafbe841d?auto=format&fit=crop&w=900&q=80",
    keywords: ["zoo", "animal"],
  },
  aquarium: {
    label: "Aquariums",
    accentClass: "from-teal-400/55 via-teal-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1520637836862-4d197d17c32a?auto=format&fit=crop&w=900&q=80",
    keywords: ["aquarium", "marine"],
  },
  monument: {
    label: "Monuments",
    accentClass: "from-orange-400/55 via-orange-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1460317442991-0ec209397118?auto=format&fit=crop&w=900&q=80",
    keywords: ["monument"],
  },
  memorial: {
    label: "Memorials",
    accentClass: "from-rose-400/55 via-rose-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1508697014387-45c7dd6e7dd7?auto=format&fit=crop&w=900&q=80",
    keywords: ["memorial"],
  },
  castle: {
    label: "Castles",
    accentClass: "from-violet-400/55 via-violet-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1520637836862-4d197d17c32a?auto=format&fit=crop&w=900&q=80",
    keywords: ["castle"],
  },
  gallery: {
    label: "Galleries",
    accentClass: "from-fuchsia-400/55 via-fuchsia-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1554907984-15263bfd63bd?auto=format&fit=crop&w=900&q=80",
    keywords: ["gallery", "exhibit", "exhibition", "art"],
  },
  restaurant: {
    label: "Restauracje",
    accentClass: "from-amber-400/55 via-amber-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80",
    keywords: ["restaurant", "cafe", "bar", "bakery", "pub", "food", "diner"],
  },
  attraction: {
    label: "Atrakcje",
    accentClass: "from-fuchsia-400/55 via-fuchsia-300/25 to-slate-950/10",
    imageUrl:
      "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=900&q=80",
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
  return POI_DISPLAY_GROUPS[getTripPoiDisplayGroup(poi)].imageUrl;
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
