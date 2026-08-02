import { describe, expect, it } from "vitest";
import {
  GUEST_SAVE_INTENT_TTL_MS,
  GUEST_TRIP_STATE_VERSION,
  MAX_GUEST_TRIP_POIS,
  applyGuestPoiTarget,
  buildGuestDemoState,
  buildNovemberGuestDemoState,
  clearGuestTripEnvelope,
  createGuestCustomPoi,
  createGuestTripEnvelope,
  markGuestTripSaved,
  readGuestTripEnvelope,
  resetGuestTripEnvelope,
  startGuestSaveIntent,
  writeGuestTripEnvelope,
  type GuestTripStorage,
} from "./guest-trip-state";
import { buildTripPlanningSnapshot } from "./trip-workspace";

const SNAPSHOT_ID = "11111111-1111-4111-8111-111111111111";
const SAVED_TRIP_ID = "22222222-2222-4222-8222-222222222222";
const STARTED_AT = new Date("2026-07-10T08:00:00.000Z");

class MemoryStorage implements GuestTripStorage {
  private readonly values = new Map<string, string>();

  constructor(initialValues: Record<string, string> = {}) {
    Object.entries(initialValues).forEach(([key, value]) => this.values.set(key, value));
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  removeItem(key: string) {
    this.values.delete(key);
  }
}

describe("guest trip state", () => {
  it("builds a usable local demo planner state", () => {
    const state = buildGuestDemoState();

    expect(state.trip.id).toBe("guest-demo-nyc");
    expect(state.tripDays).toHaveLength(5);
    expect(state.pois.some((poi) => poi.status === "planned")).toBe(true);
    expect(state.pois.some((poi) => poi.status === "bucket_list")).toBe(true);
    expect(state.pois.some((poi) => poi.status === "suggested")).toBe(true);
  });

  it("builds the November NYC review fixture without persisting stay context", () => {
    const state = buildNovemberGuestDemoState();

    expect(state.trip).toMatchObject({
      cityName: "New York City",
      startDate: "2026-11-11",
      endDate: "2026-11-18",
    });
    expect(state.tripDays).toHaveLength(8);
    expect(state.stayContext).toBe("The Capital Hotel");
    expect(state.pois.some((poi) => poi.name === "MoMA")).toBe(true);
    expect(state.pois.some((poi) => poi.name === "Central Park")).toBe(true);
  });

  it("updates guest POIs locally without persisted API state", () => {
    const state = buildGuestDemoState();
    const suggestedPoi = state.pois.find((poi) => poi.status === "suggested");
    const firstDay = state.tripDays[0];

    expect(suggestedPoi).toBeTruthy();
    expect(firstDay).toBeTruthy();

    if (!suggestedPoi) {
      throw new Error("Demo state is missing required fixtures");
    }

    const movedToBucket = applyGuestPoiTarget(suggestedPoi, { kind: "bucket_list" });
    expect(movedToBucket.status).toBe("bucket_list");
    expect(movedToBucket.dayId).toBeNull();

    const movedToDay = applyGuestPoiTarget(suggestedPoi, { kind: "planned", dayId: firstDay.id });
    expect(movedToDay.status).toBe("planned");
    expect(movedToDay.dayId).toBe(firstDay.id);
  });

  it("removes a guest POI from its day and map while retaining the canonical row", () => {
    const state = buildGuestDemoState();
    const plannedPoi = state.pois.find((poi) => poi.status === "planned" && poi.dayId);

    expect(plannedPoi).toBeTruthy();
    if (!plannedPoi?.dayId) {
      throw new Error("Demo state is missing a planned POI");
    }

    const removedPoi = applyGuestPoiTarget(plannedPoi, { kind: "removed" });
    const nextPois = state.pois.map((poi) => (poi.id === removedPoi.id ? removedPoi : poi));
    const snapshot = buildTripPlanningSnapshot(state.tripDays, nextPois, {
      activeDay: plannedPoi.dayId,
      showBucketListInAllDays: true,
    });

    expect(removedPoi).toMatchObject({
      id: plannedPoi.id,
      status: "removed",
      dayId: null,
    });
    expect(nextPois).toContainEqual(removedPoi);
    expect(snapshot.activeDay).toBe(plannedPoi.dayId);
    expect(snapshot.activeDaySection?.pois.map((poi) => poi.id)).not.toContain(plannedPoi.id);
    expect(snapshot.visibleMapPois.map((poi) => poi.id)).not.toContain(plannedPoi.id);
  });

  it("creates custom guest POIs with local user-created metadata", () => {
    const state = buildGuestDemoState();
    const customPoi = createGuestCustomPoi(
      state.trip.id,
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
      { kind: "bucket_list" },
      50,
    );

    expect(customPoi.isCustom).toBe(true);
    expect(customPoi.rawPayload.origin).toBe("user_created");
    expect(customPoi.status).toBe("bucket_list");
  });

  it("creates a bounded versioned envelope with a stable snapshot identity", () => {
    const state = buildGuestDemoState();
    const pois = state.pois;
    const envelope = createGuestTripEnvelope(pois, {
      now: STARTED_AT,
      createSnapshotId: () => SNAPSHOT_ID,
    });

    expect(envelope).toEqual({
      version: GUEST_TRIP_STATE_VERSION,
      snapshotId: SNAPSHOT_ID,
      updatedAt: STARTED_AT.toISOString(),
      trip: {
        cityQuery: "New York City",
        cityName: "New York City",
        cityCountry: "United States",
        cityDisplayName: "New York City, New York, United States",
        cityLat: 40.7127281,
        cityLon: -74.0060152,
        startDate: state.trip.startDate,
        endDate: state.trip.endDate,
      },
      pois,
      saveIntent: null,
      savedTripId: null,
    });
    expect(() =>
      createGuestTripEnvelope(
        Array.from({ length: MAX_GUEST_TRIP_POIS + 1 }, () => pois[0]),
        {
          createSnapshotId: () => SNAPSHOT_ID,
        },
      ),
    ).toThrow("invalid or exceed");
  });

  it("reads a legacy POI array and upgrades it on the next write", () => {
    const pois = buildGuestDemoState().pois;
    const storage = new MemoryStorage({ demo: JSON.stringify(pois) });
    const result = readGuestTripEnvelope("demo", {
      storage,
      now: STARTED_AT,
      createSnapshotId: () => SNAPSHOT_ID,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected a legacy guest snapshot");
    }

    expect(result.source).toBe("legacy");
    expect(result.envelope.snapshotId).toBe(SNAPSHOT_ID);
    expect(writeGuestTripEnvelope("demo", result.envelope, { storage }).ok).toBe(true);
    expect(JSON.parse(storage.getItem("demo") ?? "null")).toMatchObject({
      version: GUEST_TRIP_STATE_VERSION,
      snapshotId: SNAPSHOT_ID,
      pois,
    });
  });

  it("distinguishes missing, corrupt, oversized, and unavailable storage", () => {
    const missingStorage = new MemoryStorage();
    const corruptStorage = new MemoryStorage({ demo: "{not-json" });
    const oversizedStorage = new MemoryStorage({ demo: "x".repeat(512 * 1024 + 1) });
    const unavailableStorage: GuestTripStorage = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };

    expect(readGuestTripEnvelope("demo", { storage: missingStorage })).toEqual({ ok: false, reason: "missing" });
    expect(readGuestTripEnvelope("demo", { storage: corruptStorage })).toEqual({ ok: false, reason: "corrupt" });
    expect(readGuestTripEnvelope("demo", { storage: oversizedStorage })).toEqual({ ok: false, reason: "corrupt" });
    expect(readGuestTripEnvelope("demo", { storage: unavailableStorage })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(readGuestTripEnvelope("demo", { storage: null })).toEqual({ ok: false, reason: "unavailable" });
  });

  it("blocks auth intent when a write fails without mutating the current envelope", () => {
    const envelope = createGuestTripEnvelope(buildGuestDemoState().pois, {
      now: STARTED_AT,
      createSnapshotId: () => SNAPSHOT_ID,
    });
    const failingStorage: GuestTripStorage = {
      getItem: () => null,
      setItem() {
        throw new Error("quota exceeded");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };

    expect(startGuestSaveIntent("demo", envelope, { storage: failingStorage, now: STARTED_AT })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(envelope.saveIntent).toBeNull();
  });

  it("expires only the 24-hour intent and persists the edited snapshot", () => {
    const pois = buildGuestDemoState().pois;
    const storage = new MemoryStorage();
    const envelope = createGuestTripEnvelope(pois, {
      now: STARTED_AT,
      createSnapshotId: () => SNAPSHOT_ID,
    });
    const started = startGuestSaveIntent("demo", envelope, { storage, now: STARTED_AT });

    expect(started.ok).toBe(true);
    const afterExpiry = readGuestTripEnvelope("demo", {
      storage,
      now: new Date(STARTED_AT.getTime() + GUEST_SAVE_INTENT_TTL_MS + 1),
    });
    expect(afterExpiry.ok).toBe(true);
    if (!afterExpiry.ok) {
      throw new Error("Expected a valid expired envelope");
    }

    expect(afterExpiry.intentExpired).toBe(true);
    expect(afterExpiry.envelope.saveIntent).toBeNull();
    expect(afterExpiry.envelope.pois).toEqual(pois);
    expect(writeGuestTripEnvelope("demo", afterExpiry.envelope, { storage }).ok).toBe(true);
    const persisted = JSON.parse(storage.getItem("demo") ?? "null") as { saveIntent: unknown };
    expect(persisted.saveIntent).toBeNull();
  });

  it("marks a trip saved before cleanup and retains pending data when that write fails", () => {
    const storage = new MemoryStorage();
    const envelope = createGuestTripEnvelope(buildGuestDemoState().pois, {
      now: STARTED_AT,
      createSnapshotId: () => SNAPSHOT_ID,
    });
    const started = startGuestSaveIntent("demo", envelope, { storage, now: STARTED_AT });
    if (!started.ok) {
      throw new Error("Expected intent persistence to succeed");
    }

    const saved = markGuestTripSaved(started.envelope, SAVED_TRIP_ID, new Date(STARTED_AT.getTime() + 1_000));
    const failingStorage: GuestTripStorage = {
      getItem: (key) => storage.getItem(key),
      setItem() {
        throw new Error("quota exceeded");
      },
      removeItem(key) {
        storage.removeItem(key);
      },
    };
    expect(writeGuestTripEnvelope("demo", saved, { storage: failingStorage }).ok).toBe(false);

    const retained = JSON.parse(storage.getItem("demo") ?? "null") as {
      saveIntent: unknown;
      savedTripId: string | null;
    };
    expect(retained.saveIntent).not.toBeNull();
    expect(retained.savedTripId).toBeNull();

    expect(writeGuestTripEnvelope("demo", saved, { storage }).ok).toBe(true);
    expect(JSON.parse(storage.getItem("demo") ?? "null")).toMatchObject({
      saveIntent: null,
      savedTripId: SAVED_TRIP_ID,
    });
  });

  it("rejects payloads above the byte bound and supports reset plus clear", () => {
    const pois = buildGuestDemoState().pois;
    const storage = new MemoryStorage();
    const envelope = resetGuestTripEnvelope(pois, {
      now: STARTED_AT,
      createSnapshotId: () => SNAPSHOT_ID,
    });
    const oversizedEnvelope = {
      ...envelope,
      pois: [{ ...pois[0], rawPayload: { content: "x".repeat(512 * 1024) } }],
    };

    expect(writeGuestTripEnvelope("demo", oversizedEnvelope, { storage })).toEqual({
      ok: false,
      reason: "too_large",
    });
    expect(writeGuestTripEnvelope("demo", envelope, { storage }).ok).toBe(true);
    expect(clearGuestTripEnvelope("demo", { storage })).toBe(true);
    expect(storage.getItem("demo")).toBeNull();
  });
});
