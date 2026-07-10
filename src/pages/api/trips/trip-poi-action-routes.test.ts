import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("trip POI action route contracts", () => {
  it("routes removal through the authenticated shared transition service", () => {
    const source = readFileSync(resolve("src/pages/api/trips/[tripId]/pois/[poiId]/remove.ts"), "utf8");

    expect(source).toContain("export const POST: APIRoute");
    expect(source).toContain("if (!context.locals.user)");
    expect(source).toContain("if (!tripId || !poiId)");
    expect(source).toContain("if (!supabase)");
    expect(source).toContain("transitionTripPoi(createTripPoiMutationStore(supabase)");
    expect(source).toContain('kind: "removed"');
    expect(source).toContain("status: result.status");
    expect(source).toContain("Response.json({ poi: result.poi })");
  });
});
