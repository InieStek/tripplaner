import type { CitySuggestion, SuggestedPoi, TripDay, TripDraft, TripPoiRecord } from "@/types";

export const DEMO_CITY: CitySuggestion = {
  query: "New York City",
  displayName: "New York City, New York, United States",
  cityName: "New York City",
  countryName: "United States",
  lat: 40.7127281,
  lon: -74.0060152,
  sourceId: "175905",
  sourceType: "relation",
  sourceClass: "boundary",
  sourceCategory: "administrative",
};

export function getDefaultDemoDates(today = new Date()) {
  const start = new Date(today);
  start.setDate(start.getDate() + 14);

  const end = new Date(start);
  end.setDate(end.getDate() + 4);

  return {
    startDate: toIsoDate(start),
    endDate: toIsoDate(end),
  };
}

export function toIsoDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function buildTripDays(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const days: Pick<TripDay, "dayNumber" | "tripDate">[] = [];

  for (let cursor = new Date(start), dayNumber = 1; cursor <= end; dayNumber += 1) {
    days.push({
      dayNumber,
      tripDate: toIsoDate(cursor),
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return days;
}

export function validateDateRange(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "Choose a valid start and end date.";
  }

  if (end < start) {
    return "End date must be on or after the start date.";
  }

  const tripLength = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (tripLength > 30) {
    return "Trip length is limited to 30 days in this first planner slice.";
  }

  return null;
}

export function parseCitySelection(input: string) {
  const parsed = JSON.parse(input) as Partial<CitySuggestion>;

  if (
    typeof parsed.query !== "string" ||
    typeof parsed.displayName !== "string" ||
    typeof parsed.cityName !== "string" ||
    typeof parsed.lat !== "number" ||
    typeof parsed.lon !== "number" ||
    typeof parsed.sourceId !== "string" ||
    typeof parsed.sourceType !== "string" ||
    typeof parsed.sourceClass !== "string" ||
    typeof parsed.sourceCategory !== "string"
  ) {
    throw new Error("Choose a city from the autocomplete suggestions.");
  }

  return {
    query: parsed.query,
    displayName: parsed.displayName,
    cityName: parsed.cityName,
    countryName: typeof parsed.countryName === "string" ? parsed.countryName : null,
    lat: parsed.lat,
    lon: parsed.lon,
    sourceId: parsed.sourceId,
    sourceType: parsed.sourceType,
    sourceClass: parsed.sourceClass,
    sourceCategory: parsed.sourceCategory,
  } satisfies CitySuggestion;
}

export function formatTripDateRange(startDate: string, endDate: string) {
  const formatter = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return `${formatter.format(new Date(`${startDate}T00:00:00Z`))} - ${formatter.format(
    new Date(`${endDate}T00:00:00Z`),
  )}`;
}

export function mapTripDraft(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    cityName: String(row.city_name),
    cityCountry: typeof row.city_country === "string" ? row.city_country : null,
    cityDisplayName: String(row.city_display_name),
    cityLat: Number(row.city_lat),
    cityLon: Number(row.city_lon),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    status: row.status === "draft" ? "draft" : "draft",
    poiFetchStatus:
      row.poi_fetch_status === "failed" || row.poi_fetch_status === "pending" ? row.poi_fetch_status : "succeeded",
    poiFetchError: typeof row.poi_fetch_error === "string" ? row.poi_fetch_error : null,
  } satisfies TripDraft;
}

export function mapTripDay(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    dayNumber: Number(row.day_number),
    tripDate: String(row.trip_date),
  } satisfies TripDay;
}

export function mapTripPoi(row: Record<string, unknown>) {
  const dayId = typeof row.day_id === "string" || typeof row.day_id === "number" ? String(row.day_id) : null;
  const rawPayload =
    typeof row.raw_payload === "object" && row.raw_payload ? (row.raw_payload as Record<string, unknown>) : {};

  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    dayId,
    status:
      row.status === "planned" || row.status === "removed" || row.status === "bucket_list" ? row.status : "suggested",
    sourceId: String(row.source_id),
    sourceType: String(row.source_type),
    sourceProvider: "openstreetmap",
    name: String(row.name),
    category: String(row.category),
    summary: typeof row.summary === "string" ? row.summary : null,
    lat: Number(row.lat),
    lon: Number(row.lon),
    suggestionRank: Number(row.suggestion_rank),
    rawPayload,
    isCustom: rawPayload.origin === "user_created",
  } satisfies TripPoiRecord;
}

export function toTripPoiInsert(tripId: string, pois: SuggestedPoi[]) {
  return pois.map((poi) => ({
    trip_id: tripId,
    source_provider: poi.sourceProvider,
    source_id: poi.sourceId,
    source_type: poi.sourceType,
    status: "suggested",
    suggestion_rank: poi.suggestionRank,
    name: poi.name,
    category: poi.category,
    summary: poi.summary,
    lat: poi.lat,
    lon: poi.lon,
    raw_payload: poi.rawPayload,
  }));
}
