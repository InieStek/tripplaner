import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("guest trip import route contracts", () => {
  it("requires the verified session and uses the SSR client", () => {
    const source = readFileSync(resolve("src/pages/api/trips/import-demo.ts"), "utf8");

    expect(source).toContain("if (!context.locals.user)");
    expect(source).toContain("createClient(context.request.headers, context.cookies)");
    expect(source).toContain('return jsonError("Authentication is required to save this trip.", 401');
    expect(source).toContain('return jsonError("Supabase is not configured.", 503');
  });

  it("normalizes the snapshot before calling the owner-derived atomic RPC", () => {
    const source = readFileSync(resolve("src/pages/api/trips/import-demo.ts"), "utf8");

    expect(source).toContain("normalizeGuestTripImport(payload");
    expect(source).toContain('supabase.rpc("import_guest_trip_atomically"');
    expect(source).toContain("p_save_key: normalized.saveKey");
    expect(source).toContain("toGuestTripImportRpcPois(normalized.pois)");
    expect(source).toContain("crypto.randomUUID()");
    expect(source).not.toContain("userId");
    expect(source).not.toContain("service_role");
  });

  it("rejects declared oversized payloads before parsing JSON and narrows save-key conflicts", () => {
    const source = readFileSync(resolve("src/pages/api/trips/import-demo.ts"), "utf8");

    expect(source).toContain("hasOversizedGuestTripImportBody(context.request.headers)");
    expect(source).toContain("isGuestTripImportSaveKeyConflict(result.error)");
  });

  it("keeps the documented JSON error mapping", () => {
    const source = readFileSync(resolve("src/pages/api/trips/import-demo.ts"), "utf8");

    expect(source).toContain("400, normalized.code");
    expect(source).toContain('409, "state_conflict"');
    expect(source).toContain('500, "persistence_failure"');
    expect(source).toContain("return Response.json({ tripId: persistedTripId });");
  });
});
