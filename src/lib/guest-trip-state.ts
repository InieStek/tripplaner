import type { PlaceSuggestion, TripDay, TripDraft, TripPoiRecord } from "@/types";
import { DEMO_CITY, buildTripDays, getDefaultDemoDates } from "./trips";

export const GUEST_DEMO_STORAGE_KEY = "tripplanner:guest-demo-nyc";

export interface GuestTripState {
  trip: TripDraft;
  tripDays: TripDay[];
  pois: TripPoiRecord[];
}

export type GuestPoiPlacementTarget = { kind: "bucket_list" } | { kind: "planned"; dayId: string };
export type GuestPoiTarget = GuestPoiPlacementTarget | { kind: "removed" };

const GUEST_DEMO_TRIP_ID = "guest-demo-nyc";

function buildGuestTripDays(startDate: string, endDate: string) {
  return buildTripDays(startDate, endDate).map((day) => ({
    id: `guest-day-${day.dayNumber}`,
    dayNumber: day.dayNumber,
    tripDate: day.tripDate,
  }));
}

function buildGuestDemoPois(tripDays: TripDay[]): TripPoiRecord[] {
  const dayByNumber = new Map(tripDays.map((day) => [day.dayNumber, day.id]));
  const day1Id = dayByNumber.get(1) ?? null;
  const day2Id = dayByNumber.get(2) ?? null;
  const day3Id = dayByNumber.get(3) ?? null;

  return [
    {
      id: "guest-plan-grand-central",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "planned",
      dayId: day1Id,
      sourceId: "demo/grand-central-terminal",
      sourceType: "way",
      sourceProvider: "openstreetmap",
      name: "Grand Central Terminal",
      category: "station",
      summary: "Historic arrival point that anchors an easy Midtown first day.",
      lat: 40.7527262,
      lon: -73.9772294,
      suggestionRank: 1,
      rawPayload: { tags: { railway: "station", tourism: "attraction" } },
      isCustom: false,
    },
    {
      id: "guest-plan-empire-state",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "planned",
      dayId: day1Id,
      sourceId: "demo/empire-state-building",
      sourceType: "way",
      sourceProvider: "openstreetmap",
      name: "Empire State Building",
      category: "viewpoint",
      summary: "Classic skyline stop that works well after arrival in Midtown.",
      lat: 40.7484405,
      lon: -73.9856644,
      suggestionRank: 2,
      rawPayload: { tags: { tourism: "viewpoint", building: "yes" } },
      isCustom: false,
    },
    {
      id: "guest-plan-one-world",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "planned",
      dayId: day2Id,
      sourceId: "demo/one-world-observatory",
      sourceType: "node",
      sourceProvider: "openstreetmap",
      name: "One World Observatory",
      category: "viewpoint",
      summary: "Downtown skyline deck that pairs with the memorial and waterfront.",
      lat: 40.7130422,
      lon: -74.0132034,
      suggestionRank: 3,
      rawPayload: { tags: { tourism: "viewpoint" } },
      isCustom: false,
    },
    {
      id: "guest-plan-brooklyn-bridge",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "planned",
      dayId: day2Id,
      sourceId: "demo/brooklyn-bridge",
      sourceType: "way",
      sourceProvider: "openstreetmap",
      name: "Brooklyn Bridge",
      category: "bridge",
      summary: "Walkable landmark that turns the downtown day into a strong photo loop.",
      lat: 40.706086,
      lon: -73.9968643,
      suggestionRank: 4,
      rawPayload: { tags: { bridge: "yes", tourism: "attraction" } },
      isCustom: false,
    },
    {
      id: "guest-plan-moma",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "planned",
      dayId: day3Id,
      sourceId: "demo/moma",
      sourceType: "way",
      sourceProvider: "openstreetmap",
      name: "MoMA",
      category: "museum",
      summary: "A focused museum stop that keeps the third day compact and indoor-friendly.",
      lat: 40.7614334,
      lon: -73.9776216,
      suggestionRank: 5,
      rawPayload: { tags: { tourism: "museum" } },
      isCustom: false,
    },
    {
      id: "guest-bucket-central-park",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "bucket_list",
      dayId: null,
      sourceId: "demo/central-park",
      sourceType: "relation",
      sourceProvider: "openstreetmap",
      name: "Central Park",
      category: "park",
      summary: "Flexible recovery space that can be attached to multiple neighborhood days.",
      lat: 40.7827725,
      lon: -73.9653627,
      suggestionRank: 6,
      rawPayload: { tags: { leisure: "park" } },
      isCustom: false,
    },
    {
      id: "guest-bucket-top-of-the-rock",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "bucket_list",
      dayId: null,
      sourceId: "demo/top-of-the-rock",
      sourceType: "node",
      sourceProvider: "openstreetmap",
      name: "Top of the Rock",
      category: "viewpoint",
      summary: "Alternative skyline deck that competes well with sunset plans.",
      lat: 40.7591024,
      lon: -73.9793983,
      suggestionRank: 7,
      rawPayload: { tags: { tourism: "viewpoint" } },
      isCustom: false,
    },
    {
      id: "seed-demo-times-square",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "suggested",
      dayId: null,
      sourceId: "seed/times-square",
      sourceType: "node",
      sourceProvider: "openstreetmap",
      name: "Times Square",
      category: "attraction",
      summary: "High-energy Midtown stop best used in short bursts, not as an all-day anchor.",
      lat: 40.758,
      lon: -73.9855,
      suggestionRank: 8,
      rawPayload: { tags: { tourism: "attraction" } },
      isCustom: false,
    },
    {
      id: "seed-demo-metropolitan",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "suggested",
      dayId: null,
      sourceId: "seed/metropolitan-museum-of-art",
      sourceType: "way",
      sourceProvider: "openstreetmap",
      name: "The Metropolitan Museum of Art",
      category: "museum",
      summary: "A larger museum block that can replace or complement the MoMA day.",
      lat: 40.7794366,
      lon: -73.963244,
      suggestionRank: 9,
      rawPayload: { tags: { tourism: "museum" } },
      isCustom: false,
    },
    {
      id: "seed-demo-bryant-park",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "suggested",
      dayId: null,
      sourceId: "seed/bryant-park",
      sourceType: "way",
      sourceProvider: "openstreetmap",
      name: "Bryant Park",
      category: "park",
      summary: "Quick Midtown reset that fits lunch, coffee, and evening pacing.",
      lat: 40.7535965,
      lon: -73.9832326,
      suggestionRank: 10,
      rawPayload: { tags: { leisure: "park" } },
      isCustom: false,
    },
    {
      id: "seed-demo-chelsea-market",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "suggested",
      dayId: null,
      sourceId: "seed/chelsea-market",
      sourceType: "way",
      sourceProvider: "openstreetmap",
      name: "Chelsea Market",
      category: "restaurant",
      summary: "Food-heavy anchor that works well with the High Line and west side walking.",
      lat: 40.7422267,
      lon: -74.0063442,
      suggestionRank: 11,
      rawPayload: { tags: { amenity: "marketplace" } },
      isCustom: false,
    },
    {
      id: "seed-demo-high-line",
      tripId: GUEST_DEMO_TRIP_ID,
      status: "suggested",
      dayId: null,
      sourceId: "seed/high-line",
      sourceType: "way",
      sourceProvider: "openstreetmap",
      name: "The High Line",
      category: "park",
      summary: "Linear walk that ties Hudson Yards, Chelsea, and the Meatpacking District together.",
      lat: 40.748,
      lon: -74.0048,
      suggestionRank: 12,
      rawPayload: { tags: { leisure: "park" } },
      isCustom: false,
    },
  ];
}

export function buildGuestDemoState(): GuestTripState {
  const { startDate, endDate } = getDefaultDemoDates();
  const tripDays = buildGuestTripDays(startDate, endDate);

  return {
    trip: {
      id: GUEST_DEMO_TRIP_ID,
      cityName: DEMO_CITY.cityName,
      cityCountry: DEMO_CITY.countryName,
      cityDisplayName: DEMO_CITY.displayName,
      cityLat: DEMO_CITY.lat,
      cityLon: DEMO_CITY.lon,
      startDate,
      endDate,
      status: "draft",
      poiFetchStatus: "succeeded",
      poiFetchError: null,
    },
    tripDays,
    pois: buildGuestDemoPois(tripDays),
  };
}

export function applyGuestPoiTarget(poi: TripPoiRecord, target: GuestPoiTarget): TripPoiRecord {
  return {
    ...poi,
    status: target.kind,
    dayId: target.kind === "planned" ? target.dayId : null,
  };
}

export function createGuestCustomPoi(
  tripId: string,
  place: PlaceSuggestion,
  target: GuestPoiPlacementTarget,
  suggestionRank: number,
): TripPoiRecord {
  return {
    id: `guest-custom-${Date.now()}`,
    tripId,
    status: target.kind === "planned" ? "planned" : "bucket_list",
    dayId: target.kind === "planned" ? target.dayId : null,
    sourceId: `guest/${place.sourceId}`,
    sourceType: place.sourceType,
    sourceProvider: "openstreetmap",
    name: place.name,
    category: place.sourceCategory || "attraction",
    summary: place.displayName,
    lat: place.lat,
    lon: place.lon,
    suggestionRank,
    rawPayload: {
      origin: "user_created",
      sourceClass: place.sourceClass,
      sourceCategory: place.sourceCategory,
      sourceDisplayName: place.displayName,
      tags: {},
    },
    isCustom: true,
  };
}

export function readGuestTripPois(storageKey: string, fallbackPois: TripPoiRecord[]) {
  if (typeof window === "undefined") {
    return fallbackPois;
  }

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return fallbackPois;
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return fallbackPois;
    }

    const pois = parsed.filter((entry): entry is TripPoiRecord => {
      return (
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as TripPoiRecord).id === "string" &&
        typeof (entry as TripPoiRecord).tripId === "string" &&
        typeof (entry as TripPoiRecord).name === "string" &&
        typeof (entry as TripPoiRecord).status === "string" &&
        typeof (entry as TripPoiRecord).lat === "number" &&
        typeof (entry as TripPoiRecord).lon === "number"
      );
    });

    return pois.length > 0 ? pois : fallbackPois;
  } catch {
    return fallbackPois;
  }
}

export function writeGuestTripPois(storageKey: string, pois: TripPoiRecord[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(storageKey, JSON.stringify(pois));
}
