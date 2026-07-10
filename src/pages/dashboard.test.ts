import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("dashboard source contracts", () => {
  it("queries only the current owner and renders newest-first trip links", () => {
    const source = readFileSync(resolve("src/pages/dashboard.astro"), "utf8");

    expect(source).toContain('from("trips")');
    expect(source).toContain('.eq("user_id", user?.id ?? "")');
    expect(source).toContain('.order("created_at", { ascending: false })');
    expect(source).toContain("formatTripDateRange(trip.start_date, trip.end_date)");
    expect(source).toContain("href={`/trips/${trip.id}`}");
    expect(source).toContain("No saved trips yet");
    expect(source).toContain("We could not load your saved trips right now");
  });

  it("keeps dashboard and persisted trip routes behind session and owner checks", () => {
    const middlewareSource = readFileSync(resolve("src/middleware.ts"), "utf8");
    const tripPageSource = readFileSync(resolve("src/pages/trips/[tripId].astro"), "utf8");

    expect(middlewareSource).toContain('const PROTECTED_ROUTES = ["/dashboard"]');
    expect(middlewareSource).toContain('context.url.pathname.startsWith("/trips/")');
    expect(middlewareSource).toContain('withNext("/auth/signin"');
    expect(tripPageSource).toContain('.eq("user_id", Astro.locals.user.id)');
  });
});
