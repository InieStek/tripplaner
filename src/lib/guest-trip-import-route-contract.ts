import { MAX_GUEST_TRIP_STORAGE_BYTES } from "./guest-trip-state";

export interface GuestTripImportPersistenceError {
  code?: string;
  message?: string;
  details?: string;
}

export function hasOversizedGuestTripImportBody(headers: Headers) {
  const contentLength = Number(headers.get("content-length"));
  return Number.isFinite(contentLength) && contentLength > MAX_GUEST_TRIP_STORAGE_BYTES;
}

export function isGuestTripImportSaveKeyConflict(error: GuestTripImportPersistenceError) {
  return (
    error.code === "23505" &&
    [error.message, error.details].some((value) => value?.includes("trips_user_id_client_save_key_key"))
  );
}
