import { describe, expect, it } from "vitest";
import {
  GUEST_SAVE_INTENT_TTL_MS,
  applyGuestPoiTarget,
  buildGuestDemoState,
  buildNovemberGuestDemoState,
  createGuestCustomPoi,
  createGuestTripEnvelope,
} from "./guest-trip-state";
import { normalizeGuestTripImport, toGuestTripImportRpcPois } from "./guest-trip-import";

const SNAPSHOT_ID = "11111111-1111-4111-8111-111111111111";
const PERSISTED_TRIP_ID = "22222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-07-10T08:00:00.000Z");

function buildImportEnvelope() {
  const demo = buildGuestDemoState();
  const planned = demo.pois.find((poi) => poi.status === "planned");
  if (!planned) {
    throw new Error("Demo fixture is missing a planned POI");
  }

  const removed = applyGuestPoiTarget(planned, { kind: "removed" });
  const custom = createGuestCustomPoi(
    demo.trip.id,
    {
      query: "DUMBO",
      displayName: "DUMBO, Brooklyn, New York, United States",
      name: "DUMBO",
      countryName: "United States",
      lat: 40.7033,
      lon: -73.9881,
      sourceId: "demo-dumbo",
      sourceType: "node",
      sourceClass: "place",
      sourceCategory: "neighbourhood",
    },
    { kind: "planned", dayId: demo.tripDays[1].id },
    50,
  );
  const envelope = createGuestTripEnvelope([...demo.pois.filter((poi) => poi.id !== planned.id), removed, custom], {
    now: NOW,
    createSnapshotId: () => SNAPSHOT_ID,
  });

  return {
    ...envelope,
    saveIntent: {
      startedAt: NOW.toISOString(),
      expiresAt: new Date(NOW.getTime() + GUEST_SAVE_INTENT_TTL_MS).toISOString(),
    },
  };
}

describe("guest trip import normalization", () => {
  it("preserves a fixture's city and dates while excluding display-only stay context", () => {
    const fixture = buildNovemberGuestDemoState();
    const envelope = createGuestTripEnvelope(fixture.pois, {
      now: NOW,
      createSnapshotId: () => SNAPSHOT_ID,
      trip: fixture.trip,
    });
    const result = normalizeGuestTripImport(
      {
        ...envelope,
        saveIntent: {
          startedAt: NOW.toISOString(),
          expiresAt: new Date(NOW.getTime() + GUEST_SAVE_INTENT_TTL_MS).toISOString(),
        },
      },
      { persistedTripId: PERSISTED_TRIP_ID, now: NOW },
    );

    expect(result).toMatchObject({
      ok: true,
      trip: { cityName: "New York City", startDate: "2026-11-11", endDate: "2026-11-18" },
    });
    expect(JSON.stringify(result)).not.toContain("The Capital Hotel");
  });

  it("normalizes the complete canonical snapshot and remaps guest days", () => {
    const result = normalizeGuestTripImport(buildImportEnvelope(), {
      persistedTripId: PERSISTED_TRIP_ID,
      now: NOW,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.message);
    }

    expect(result.saveKey).toBe(SNAPSHOT_ID);
    expect(result.tripId).toBe(PERSISTED_TRIP_ID);
    expect(result.trip.cityDisplayName).toContain("New York City");
    expect(result.tripDays).toHaveLength(5);
    expect(new Set(result.pois.map((poi) => poi.status))).toEqual(
      new Set(["suggested", "bucket_list", "planned", "removed"]),
    );
    expect(result.pois.filter((poi) => poi.status === "planned").every((poi) => poi.dayNumber !== null)).toBe(true);

    const custom = result.pois.find((poi) => poi.rawPayload.origin === "user_created");
    expect(custom).toMatchObject({
      sourceId: "custom:22222222-2222-4222-8222-222222222222:node:demo-dumbo:4070330:-7398810",
      sourceProvider: "openstreetmap",
      dayNumber: 2,
    });
  });

  it("ignores client trip and persisted IDs while preserving the stable save key", () => {
    const envelope = buildImportEnvelope();
    envelope.savedTripId = "33333333-3333-4333-8333-333333333333";
    envelope.pois = envelope.pois.map((poi) => ({ ...poi, tripId: "attacker-trip-id", id: "attacker-poi-id" }));

    const result = normalizeGuestTripImport(envelope, {
      persistedTripId: PERSISTED_TRIP_ID,
      now: NOW,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.message);
    }

    expect(result.saveKey).toBe(SNAPSHOT_ID);
    expect(result.tripId).toBe(PERSISTED_TRIP_ID);
    expect(result.pois.every((poi) => !("tripId" in poi) && !("id" in poi))).toBe(true);
  });

  it("rejects expired intents, unknown days, duplicates, malformed versions, and invalid bounds", () => {
    const expired = buildImportEnvelope();
    expired.saveIntent = {
      startedAt: new Date(NOW.getTime() - GUEST_SAVE_INTENT_TTL_MS).toISOString(),
      expiresAt: new Date(NOW.getTime() - 1).toISOString(),
    };
    expect(normalizeGuestTripImport(expired, { persistedTripId: PERSISTED_TRIP_ID, now: NOW })).toMatchObject({
      ok: false,
      code: "expired_intent",
    });

    const unknownDay = buildImportEnvelope();
    unknownDay.pois = unknownDay.pois.map((poi, index) => (index === 0 ? { ...poi, dayId: "guest-day-99" } : poi));
    expect(normalizeGuestTripImport(unknownDay, { persistedTripId: PERSISTED_TRIP_ID, now: NOW })).toMatchObject({
      ok: false,
      code: "invalid_assignment",
    });

    const duplicate = buildImportEnvelope();
    duplicate.pois = [...duplicate.pois, { ...duplicate.pois[0], id: "duplicate-poi" }];
    expect(normalizeGuestTripImport(duplicate, { persistedTripId: PERSISTED_TRIP_ID, now: NOW })).toMatchObject({
      ok: false,
      code: "invalid_snapshot",
    });

    const malformed = { ...buildImportEnvelope(), version: 99 as 1 };
    expect(normalizeGuestTripImport(malformed, { persistedTripId: PERSISTED_TRIP_ID, now: NOW })).toMatchObject({
      ok: false,
      code: "invalid_snapshot",
    });

    const invalidBounds = buildImportEnvelope();
    invalidBounds.pois = invalidBounds.pois.map((poi, index) => (index === 0 ? { ...poi, lat: 91 } : poi));
    expect(normalizeGuestTripImport(invalidBounds, { persistedTripId: PERSISTED_TRIP_ID, now: NOW })).toMatchObject({
      ok: false,
      code: "invalid_snapshot",
    });
  });
});

describe("guest trip import RPC serialization", () => {
  it("serializes normalized POIs to the snake_case RPC contract", () => {
    expect(
      toGuestTripImportRpcPois([
        {
          sourceProvider: "openstreetmap",
          sourceId: "node/1",
          sourceType: "node",
          status: "planned",
          dayNumber: 2,
          suggestionRank: 4,
          name: "Museum",
          category: "museum",
          summary: null,
          lat: 40.7,
          lon: -74,
          rawPayload: { source: "test" },
        },
      ]),
    ).toEqual([
      {
        source_provider: "openstreetmap",
        source_id: "node/1",
        source_type: "node",
        status: "planned",
        day_number: 2,
        suggestion_rank: 4,
        name: "Museum",
        category: "museum",
        summary: null,
        lat: 40.7,
        lon: -74,
        raw_payload: { source: "test" },
      },
    ]);
  });
});
