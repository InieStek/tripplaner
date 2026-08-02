import type { PlaceSuggestion, TripDay, TripDraft, TripPoiRecord } from "@/types";
import { DEMO_CITY, buildTripDays, getDefaultDemoDates } from "./trips";

export const GUEST_DEMO_STORAGE_KEY = "tripplanner:guest-demo-nyc";
export const GUEST_TRIP_STATE_VERSION = 1 as const;
export const GUEST_SAVE_INTENT_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_GUEST_TRIP_POIS = 200;
export const MAX_GUEST_TRIP_STORAGE_BYTES = 512 * 1024;

export interface GuestSaveIntent {
  startedAt: string;
  expiresAt: string;
}

export interface GuestTripEnvelope {
  version: typeof GUEST_TRIP_STATE_VERSION;
  snapshotId: string;
  updatedAt: string;
  trip: GuestTripSnapshot;
  pois: TripPoiRecord[];
  saveIntent: GuestSaveIntent | null;
  savedTripId: string | null;
}

export interface GuestTripSnapshot {
  cityQuery: string;
  cityName: string;
  cityCountry: string | null;
  cityDisplayName: string;
  cityLat: number;
  cityLon: number;
  startDate: string;
  endDate: string;
}

export interface GuestTripStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface GuestTripRuntimeOptions {
  storage?: GuestTripStorage | null;
  now?: Date;
  createSnapshotId?: () => string;
  trip?: TripDraft;
}

export type GuestTripEnvelopeReadResult =
  | {
      ok: true;
      envelope: GuestTripEnvelope;
      source: "envelope" | "legacy";
      intentExpired: boolean;
    }
  | {
      ok: false;
      reason: "missing" | "corrupt" | "unavailable";
    };

export type GuestTripEnvelopeWriteResult =
  | { ok: true; envelope: GuestTripEnvelope }
  | { ok: false; reason: "invalid" | "too_large" | "unavailable" };

export interface GuestTripState {
  trip: TripDraft;
  tripDays: TripDay[];
  pois: TripPoiRecord[];
}

export interface NovemberGuestDemoState extends GuestTripState {
  stayContext: "The Capital Hotel";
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

export function buildNovemberGuestDemoState(): NovemberGuestDemoState {
  const base = buildGuestDemoState();
  const startDate = "2026-11-11";
  const endDate = "2026-11-18";
  const tripDays = buildGuestTripDays(startDate, endDate);
  const dayIds = new Map(tripDays.map((day) => [day.dayNumber, day.id]));

  return {
    trip: { ...base.trip, startDate, endDate },
    tripDays,
    pois: base.pois.map((poi) => {
      const match = /^guest-day-(\d+)$/.exec(poi.dayId ?? "");
      return match ? { ...poi, dayId: dayIds.get(Number(match[1])) ?? null } : poi;
    }),
    stayContext: "The Capital Hotel",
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

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GUEST_POI_STATUSES = new Set<TripPoiRecord["status"]>(["suggested", "bucket_list", "planned", "removed"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBoundedString(value: unknown, maximumLength: number, allowEmpty = false): value is string {
  return typeof value === "string" && value.length <= maximumLength && (allowEmpty || value.trim().length > 0);
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function isValidGuestPoi(value: unknown): value is TripPoiRecord {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isBoundedString(value.id, 200) &&
    isBoundedString(value.tripId, 200) &&
    isBoundedString(value.sourceId, 300) &&
    isBoundedString(value.sourceType, 100) &&
    value.sourceProvider === "openstreetmap" &&
    isBoundedString(value.name, 300) &&
    isBoundedString(value.category, 200) &&
    (value.summary === null || isBoundedString(value.summary, 2_000, true)) &&
    (value.dayId === null || isBoundedString(value.dayId, 200)) &&
    typeof value.status === "string" &&
    GUEST_POI_STATUSES.has(value.status as TripPoiRecord["status"]) &&
    typeof value.lat === "number" &&
    Number.isFinite(value.lat) &&
    Math.abs(value.lat) <= 90 &&
    typeof value.lon === "number" &&
    Number.isFinite(value.lon) &&
    Math.abs(value.lon) <= 180 &&
    typeof value.suggestionRank === "number" &&
    Number.isInteger(value.suggestionRank) &&
    value.suggestionRank >= 0 &&
    isRecord(value.rawPayload) &&
    typeof value.isCustom === "boolean"
  );
}

function isValidGuestPois(value: unknown): value is TripPoiRecord[] {
  return (
    Array.isArray(value) && value.length > 0 && value.length <= MAX_GUEST_TRIP_POIS && value.every(isValidGuestPoi)
  );
}

function isValidSaveIntent(value: unknown): value is GuestSaveIntent {
  if (!isRecord(value) || !isIsoTimestamp(value.startedAt) || !isIsoTimestamp(value.expiresAt)) {
    return false;
  }

  const lifetime = Date.parse(value.expiresAt) - Date.parse(value.startedAt);
  return lifetime > 0 && lifetime <= GUEST_SAVE_INTENT_TTL_MS;
}

function isValidGuestTripSnapshot(value: unknown): value is GuestTripSnapshot {
  if (!isRecord(value)) return false;
  return (
    isBoundedString(value.cityQuery, 300) &&
    isBoundedString(value.cityName, 300) &&
    (value.cityCountry === null || isBoundedString(value.cityCountry, 300)) &&
    isBoundedString(value.cityDisplayName, 500) &&
    typeof value.cityLat === "number" &&
    isFinite(value.cityLat) &&
    Math.abs(value.cityLat) <= 90 &&
    typeof value.cityLon === "number" &&
    isFinite(value.cityLon) &&
    Math.abs(value.cityLon) <= 180 &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(value.startDate)) &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(value.endDate))
  );
}

function snapshotTrip(trip?: TripDraft): GuestTripSnapshot {
  const demo = buildGuestDemoState().trip;
  const source = trip ?? demo;
  return {
    cityQuery: DEMO_CITY.query,
    cityName: source.cityName,
    cityCountry: source.cityCountry,
    cityDisplayName: source.cityDisplayName,
    cityLat: source.cityLat,
    cityLon: source.cityLon,
    startDate: source.startDate,
    endDate: source.endDate,
  };
}

export function isGuestTripEnvelope(value: unknown): value is GuestTripEnvelope {
  return (
    isRecord(value) &&
    value.version === GUEST_TRIP_STATE_VERSION &&
    isUuid(value.snapshotId) &&
    isIsoTimestamp(value.updatedAt) &&
    isValidGuestTripSnapshot(value.trip) &&
    isValidGuestPois(value.pois) &&
    (value.saveIntent === null || isValidSaveIntent(value.saveIntent)) &&
    (value.savedTripId === null || value.savedTripId === undefined || isUuid(value.savedTripId))
  );
}

function getStorage(storage: GuestTripStorage | null | undefined) {
  if (storage !== undefined) {
    return storage;
  }

  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function createRandomUuid() {
  if (typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  throw new Error("Secure UUID generation is unavailable.");
}

function storageByteLength(value: string) {
  return new TextEncoder().encode(value).byteLength;
}

function isoNow(now?: Date) {
  const value = now ? new Date(now) : new Date();
  if (!Number.isFinite(value.getTime())) {
    throw new Error("A valid timestamp is required.");
  }

  return value.toISOString();
}

export function createGuestTripEnvelope(
  pois: TripPoiRecord[],
  options: Pick<GuestTripRuntimeOptions, "now" | "createSnapshotId" | "trip"> = {},
): GuestTripEnvelope {
  if (!isValidGuestPois(pois)) {
    throw new Error("Guest trip POIs are invalid or exceed the storage bounds.");
  }

  return {
    version: GUEST_TRIP_STATE_VERSION,
    snapshotId: (options.createSnapshotId ?? createRandomUuid)(),
    updatedAt: isoNow(options.now),
    trip: snapshotTrip(options.trip),
    pois,
    saveIntent: null,
    savedTripId: null,
  };
}

export function updateGuestTripPois(envelope: GuestTripEnvelope, pois: TripPoiRecord[], now?: Date): GuestTripEnvelope {
  return {
    ...envelope,
    updatedAt: isoNow(now),
    pois,
  };
}

export function expireGuestSaveIntent(envelope: GuestTripEnvelope, now = new Date()) {
  if (!envelope.saveIntent || Date.parse(envelope.saveIntent.expiresAt) > now.getTime()) {
    return envelope;
  }

  return clearGuestSaveIntent(envelope, now);
}

export function clearGuestSaveIntent(envelope: GuestTripEnvelope, now = new Date()): GuestTripEnvelope {
  return {
    ...envelope,
    updatedAt: isoNow(now),
    saveIntent: null,
  };
}

export function markGuestTripSaved(envelope: GuestTripEnvelope, tripId: string, now = new Date()): GuestTripEnvelope {
  if (!isUuid(tripId)) {
    throw new Error("A persisted trip UUID is required.");
  }

  return {
    ...envelope,
    updatedAt: isoNow(now),
    saveIntent: null,
    savedTripId: tripId,
  };
}

export function resetGuestTripEnvelope(
  pois: TripPoiRecord[],
  options: Pick<GuestTripRuntimeOptions, "now" | "createSnapshotId"> = {},
) {
  return createGuestTripEnvelope(pois, options);
}

export function readGuestTripEnvelope(
  storageKey: string,
  options: GuestTripRuntimeOptions = {},
): GuestTripEnvelopeReadResult {
  const storage = getStorage(options.storage);
  if (!storage) {
    return { ok: false, reason: "unavailable" };
  }

  let raw: string | null;
  try {
    raw = storage.getItem(storageKey);
  } catch {
    return { ok: false, reason: "unavailable" };
  }

  if (raw === null) {
    return { ok: false, reason: "missing" };
  }

  if (storageByteLength(raw) > MAX_GUEST_TRIP_STORAGE_BYTES) {
    return { ok: false, reason: "corrupt" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { ok: false, reason: "corrupt" };
  }

  if (isValidGuestPois(parsed)) {
    try {
      return {
        ok: true,
        envelope: createGuestTripEnvelope(parsed, options),
        source: "legacy",
        intentExpired: false,
      };
    } catch {
      return { ok: false, reason: "unavailable" };
    }
  }

  if (!isGuestTripEnvelope(parsed)) {
    return { ok: false, reason: "corrupt" };
  }

  const normalizedEnvelope: GuestTripEnvelope = {
    ...parsed,
    savedTripId: parsed.savedTripId ?? null,
  };
  const envelope = expireGuestSaveIntent(normalizedEnvelope, options.now);
  return {
    ok: true,
    envelope,
    source: "envelope",
    intentExpired: envelope !== normalizedEnvelope,
  };
}

export function writeGuestTripEnvelope(
  storageKey: string,
  envelope: GuestTripEnvelope,
  options: Pick<GuestTripRuntimeOptions, "storage"> = {},
): GuestTripEnvelopeWriteResult {
  if (!isGuestTripEnvelope(envelope)) {
    return { ok: false, reason: "invalid" };
  }

  const serialized = JSON.stringify(envelope);
  if (storageByteLength(serialized) > MAX_GUEST_TRIP_STORAGE_BYTES) {
    return { ok: false, reason: "too_large" };
  }

  const storage = getStorage(options.storage);
  if (!storage) {
    return { ok: false, reason: "unavailable" };
  }

  try {
    storage.setItem(storageKey, serialized);
    return { ok: true, envelope };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export function startGuestSaveIntent(
  storageKey: string,
  envelope: GuestTripEnvelope,
  options: Pick<GuestTripRuntimeOptions, "storage" | "now"> = {},
): GuestTripEnvelopeWriteResult {
  const now = options.now ? new Date(options.now) : new Date();
  const nextEnvelope: GuestTripEnvelope = {
    ...envelope,
    updatedAt: isoNow(now),
    saveIntent: {
      startedAt: isoNow(now),
      expiresAt: new Date(now.getTime() + GUEST_SAVE_INTENT_TTL_MS).toISOString(),
    },
  };

  return writeGuestTripEnvelope(storageKey, nextEnvelope, options);
}

export function clearGuestTripEnvelope(storageKey: string, options: Pick<GuestTripRuntimeOptions, "storage"> = {}) {
  const storage = getStorage(options.storage);
  if (!storage) {
    return false;
  }

  try {
    storage.removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}
