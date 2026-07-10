import { describe, expect, it } from "vitest";
import { hasOversizedGuestTripImportBody, isGuestTripImportSaveKeyConflict } from "./guest-trip-import-route-contract";

describe("guest trip import route contract", () => {
  it("rejects only declared bodies larger than the bounded guest snapshot", () => {
    expect(hasOversizedGuestTripImportBody(new Headers({ "content-length": String(512 * 1024 + 1) }))).toBe(true);
    expect(hasOversizedGuestTripImportBody(new Headers({ "content-length": String(512 * 1024) }))).toBe(false);
    expect(hasOversizedGuestTripImportBody(new Headers())).toBe(false);
  });

  it("maps only the owner/save-key uniqueness constraint to a state conflict", () => {
    expect(
      isGuestTripImportSaveKeyConflict({
        code: "23505",
        message: 'duplicate key value violates unique constraint "trips_user_id_client_save_key_key"',
      }),
    ).toBe(true);
    expect(isGuestTripImportSaveKeyConflict({ code: "23505", message: "other_unique_constraint" })).toBe(false);
    expect(isGuestTripImportSaveKeyConflict({ code: "22001" })).toBe(false);
  });
});
