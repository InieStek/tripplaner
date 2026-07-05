export interface CitySuggestion {
  query: string;
  displayName: string;
  cityName: string;
  countryName: string | null;
  lat: number;
  lon: number;
  sourceId: string;
  sourceType: string;
  sourceClass: string;
  sourceCategory: string;
}

export interface PlaceSuggestion {
  query: string;
  displayName: string;
  name: string;
  countryName: string | null;
  lat: number;
  lon: number;
  sourceId: string;
  sourceType: string;
  sourceClass: string;
  sourceCategory: string;
}

export interface SuggestedPoi {
  sourceId: string;
  sourceType: string;
  sourceProvider: "openstreetmap";
  name: string;
  category: string;
  summary: string | null;
  lat: number;
  lon: number;
  suggestionRank: number;
  rawPayload: Record<string, unknown>;
}

export interface TripDraft {
  id: string;
  cityName: string;
  cityCountry: string | null;
  cityDisplayName: string;
  cityLat: number;
  cityLon: number;
  startDate: string;
  endDate: string;
  status: "draft";
  poiFetchStatus: "pending" | "succeeded" | "failed";
  poiFetchError: string | null;
}

export interface TripDay {
  id: string;
  dayNumber: number;
  tripDate: string;
}

export interface TripPoiRecord extends SuggestedPoi {
  id: string;
  tripId: string;
  status: "suggested" | "bucket_list" | "planned" | "removed";
  dayId: string | null;
  isCustom: boolean;
}
