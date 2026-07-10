import { GUEST_SAVE_INTENT_TTL_MS, MAX_GUEST_TRIP_STORAGE_BYTES, isGuestTripEnvelope } from "./guest-trip-state";
import { buildCustomSourceId } from "./trip-custom-poi";
import { buildGuestDemoState } from "./guest-trip-state";
import { DEMO_CITY } from "./trips";
import type { PlaceSuggestion, TripPoiRecord } from "@/types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GUEST_DAY_PATTERN = /^guest-day-([1-9][0-9]*)$/;

export type GuestTripImportErrorCode = "invalid_snapshot" | "expired_intent" | "invalid_assignment";

export interface GuestTripImportError {
  ok: false;
  code: GuestTripImportErrorCode;
  message: string;
}

export interface NormalizedGuestTripPoi {
  sourceProvider: "openstreetmap";
  sourceId: string;
  sourceType: string;
  status: TripPoiRecord["status"];
  dayNumber: number | null;
  suggestionRank: number;
  name: string;
  category: string;
  summary: string | null;
  lat: number;
  lon: number;
  rawPayload: Record<string, unknown>;
}

export interface GuestTripImportRpcPoi {
  source_provider: "openstreetmap";
  source_id: string;
  source_type: string;
  status: TripPoiRecord["status"];
  day_number: number | null;
  suggestion_rank: number;
  name: string;
  category: string;
  summary: string | null;
  lat: number;
  lon: number;
  raw_payload: Record<string, unknown>;
}

export interface NormalizedGuestTripImport {
  ok: true;
  tripId: string;
  saveKey: string;
  trip: {
    cityQuery: string;
    cityName: string;
    cityCountry: string | null;
    cityDisplayName: string;
    cityProvider: "openstreetmap";
    citySourceId: string;
    citySourceType: string;
    cityLat: number;
    cityLon: number;
    startDate: string;
    endDate: string;
  };
  tripDays: { dayNumber: number; tripDate: string }[];
  pois: NormalizedGuestTripPoi[];
}

export type GuestTripImportResult = NormalizedGuestTripImport | GuestTripImportError;

interface NormalizeOptions {
  persistedTripId: string;
  now?: Date;
}

function failure(code: GuestTripImportErrorCode, message: string): GuestTripImportError {
  return { ok: false, code, message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function isFiniteCoordinate(value: number, maximum: number) {
  return Number.isFinite(value) && Math.abs(value) <= maximum;
}

function readDayNumber(dayId: string | null, dayCount: number) {
  if (!dayId) {
    return null;
  }

  const match = GUEST_DAY_PATTERN.exec(dayId);
  const dayNumber = match ? Number(match[1]) : NaN;
  return Number.isInteger(dayNumber) && dayNumber >= 1 && dayNumber <= dayCount ? dayNumber : null;
}

function normalizedCustomPayload(rawPayload: Record<string, unknown>) {
  const optionalString = (key: string) => (typeof rawPayload[key] === "string" ? rawPayload[key] : null);
  const tags = isRecord(rawPayload.tags) ? rawPayload.tags : {};

  return {
    origin: "user_created",
    customPlace: true,
    displayName: optionalString("sourceDisplayName"),
    query: optionalString("query"),
    sourceClass: optionalString("sourceClass"),
    sourceCategory: optionalString("sourceCategory"),
    countryName: optionalString("countryName"),
    tags,
  } satisfies Record<string, unknown>;
}

function normalizePoi(
  poi: TripPoiRecord,
  tripId: string,
  dayCount: number,
): NormalizedGuestTripPoi | GuestTripImportError {
  const dayNumber = poi.status === "planned" ? readDayNumber(poi.dayId, dayCount) : null;
  if (poi.status === "planned" && dayNumber === null) {
    return failure("invalid_assignment", "A planned attraction references an unknown demo day.");
  }

  if (poi.status !== "planned" && poi.dayId !== null) {
    return failure("invalid_assignment", "Only planned attractions may reference a trip day.");
  }

  const isCustom = poi.isCustom || poi.sourceId.startsWith("guest/") || poi.rawPayload.origin === "user_created";
  let sourceId = poi.sourceId;
  let rawPayload = poi.rawPayload;

  if (isCustom) {
    const originalSourceId = poi.sourceId.startsWith("guest/") ? poi.sourceId.slice("guest/".length) : "";
    if (!originalSourceId) {
      return failure("invalid_snapshot", "A custom attraction is missing its source identity.");
    }

    const place: PlaceSuggestion = {
      query: typeof poi.rawPayload.query === "string" ? poi.rawPayload.query : poi.name,
      displayName:
        typeof poi.rawPayload.sourceDisplayName === "string"
          ? poi.rawPayload.sourceDisplayName
          : (poi.summary ?? poi.name),
      name: poi.name,
      countryName: typeof poi.rawPayload.countryName === "string" ? poi.rawPayload.countryName : null,
      lat: poi.lat,
      lon: poi.lon,
      sourceId: originalSourceId,
      sourceType: poi.sourceType,
      sourceClass: typeof poi.rawPayload.sourceClass === "string" ? poi.rawPayload.sourceClass : "place",
      sourceCategory: typeof poi.rawPayload.sourceCategory === "string" ? poi.rawPayload.sourceCategory : poi.category,
    };
    sourceId = buildCustomSourceId(tripId, place);
    rawPayload = normalizedCustomPayload(poi.rawPayload);
  }

  const summary = poi.summary?.trim();

  return {
    sourceProvider: "openstreetmap",
    sourceId,
    sourceType: poi.sourceType.trim(),
    status: poi.status,
    dayNumber,
    suggestionRank: poi.suggestionRank,
    name: poi.name.trim(),
    category: poi.category.trim(),
    summary: summary && summary.length > 0 ? summary : null,
    lat: poi.lat,
    lon: poi.lon,
    rawPayload,
  };
}

export function normalizeGuestTripImport(input: unknown, options: NormalizeOptions): GuestTripImportResult {
  if (!isUuid(options.persistedTripId)) {
    return failure("invalid_snapshot", "The persisted trip identity is invalid.");
  }

  let serializedInput: string;
  try {
    serializedInput = JSON.stringify(input);
  } catch {
    return failure("invalid_snapshot", "The guest snapshot could not be read.");
  }

  if (new TextEncoder().encode(serializedInput).byteLength > MAX_GUEST_TRIP_STORAGE_BYTES) {
    return failure("invalid_snapshot", "The guest snapshot is too large to import.");
  }

  if (!isGuestTripEnvelope(input)) {
    return failure("invalid_snapshot", "The guest snapshot is missing or corrupt.");
  }

  const now = options.now ?? new Date();
  const expiresAt = Date.parse(input.saveIntent?.expiresAt ?? "");
  const startedAt = Date.parse(input.saveIntent?.startedAt ?? "");
  if (!input.saveIntent || !Number.isFinite(expiresAt) || !Number.isFinite(startedAt)) {
    return failure("invalid_snapshot", "Save must be started before the guest snapshot can be imported.");
  }

  if (expiresAt <= now.getTime()) {
    return failure("expired_intent", "The guest save intent has expired. Start Save again in the original browser.");
  }

  if (expiresAt - startedAt > GUEST_SAVE_INTENT_TTL_MS || startedAt > now.getTime() + 5 * 60 * 1000) {
    return failure("invalid_snapshot", "The guest save intent is invalid.");
  }

  const demo = buildGuestDemoState();
  const seenSources = new Set<string>();
  const normalizedPois: NormalizedGuestTripPoi[] = [];

  for (const poi of input.pois) {
    if (!isFiniteCoordinate(poi.lat, 90) || !isFiniteCoordinate(poi.lon, 180)) {
      return failure("invalid_snapshot", "An attraction contains invalid coordinates.");
    }

    const normalized = normalizePoi(poi, options.persistedTripId, demo.tripDays.length);
    if ("code" in normalized) {
      return normalized;
    }

    const sourceKey = `${normalized.sourceProvider}:${normalized.sourceId}`;
    if (seenSources.has(sourceKey)) {
      return failure("invalid_snapshot", "The guest snapshot contains duplicate attraction identities.");
    }
    seenSources.add(sourceKey);
    normalizedPois.push(normalized);
  }

  return {
    ok: true,
    tripId: options.persistedTripId,
    saveKey: input.snapshotId,
    trip: {
      cityQuery: DEMO_CITY.query,
      cityName: demo.trip.cityName,
      cityCountry: demo.trip.cityCountry,
      cityDisplayName: demo.trip.cityDisplayName,
      cityProvider: "openstreetmap",
      citySourceId: DEMO_CITY.sourceId,
      citySourceType: DEMO_CITY.sourceType,
      cityLat: demo.trip.cityLat,
      cityLon: demo.trip.cityLon,
      startDate: demo.trip.startDate,
      endDate: demo.trip.endDate,
    },
    tripDays: demo.tripDays.map(({ dayNumber, tripDate }) => ({ dayNumber, tripDate })),
    pois: normalizedPois,
  };
}

export function toGuestTripImportRpcPois(pois: NormalizedGuestTripPoi[]): GuestTripImportRpcPoi[] {
  return pois.map((poi) => ({
    source_provider: poi.sourceProvider,
    source_id: poi.sourceId,
    source_type: poi.sourceType,
    status: poi.status,
    day_number: poi.dayNumber,
    suggestion_rank: poi.suggestionRank,
    name: poi.name,
    category: poi.category,
    summary: poi.summary,
    lat: poi.lat,
    lon: poi.lon,
    raw_payload: poi.rawPayload,
  }));
}
