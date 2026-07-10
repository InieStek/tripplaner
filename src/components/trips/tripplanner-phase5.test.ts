import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanner phase 5 source contracts", () => {
  it("routes demo planner interactions through guest mode and a save-gated dialog", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const guestDialogSource = readFileSync(resolve("src/components/trips/GuestSaveDialog.tsx"), "utf8");
    const newTripPageSource = readFileSync(resolve("src/pages/trips/new.astro"), "utf8");

    expect(shellSource).toContain("guestMode?: {");
    expect(shellSource).toContain("readGuestTripEnvelope");
    expect(shellSource).toContain("writeGuestTripEnvelope");
    expect(shellSource).toContain("startGuestSaveIntent");
    expect(shellSource).toContain("applyGuestPoiTarget");
    expect(shellSource).toContain("createGuestCustomPoi");
    expect(shellSource).toContain("setIsGuestSaveDialogOpen(true);");
    expect(shellSource).toContain("Save this trip");
    expect(shellSource).toContain("saveAuthenticatedGuestTrip");
    expect(shellSource).toContain('fetch("/api/trips/import-demo"');
    expect(shellSource).toContain("markGuestTripSaved");
    expect(shellSource).toContain("window.location.assign(`/trips/${payload.tripId}`)");
    expect(guestDialogSource).toContain('withNext("/auth/signin", nextPath)');
    expect(guestDialogSource).toContain('withNext("/auth/signup", nextPath)');
    expect(newTripPageSource).toContain("buildGuestDemoState()");
    expect(newTripPageSource).toContain("GUEST_DEMO_STORAGE_KEY");
    expect(newTripPageSource).toContain('const demoSaveNextPath = "/trips/new?mode=demo&save=pending";');
    expect(newTripPageSource).toContain("nextPath: demoSaveNextPath");
    expect(newTripPageSource).toContain("authenticated: isAuthenticated");
    expect(newTripPageSource).toContain("savePending");
  });

  it("mounts a global client toast provider for auth feedback", () => {
    const layoutSource = readFileSync(resolve("src/layouts/Layout.astro"), "utf8");
    const providerSource = readFileSync(resolve("src/components/ClientToastProvider.tsx"), "utf8");

    expect(layoutSource).toContain('import ClientToastProvider from "@/components/ClientToastProvider";');
    expect(layoutSource).toContain("<ClientToastProvider client:load />");
    expect(providerSource).toContain("Toaster");
    expect(providerSource).toContain('position="top-right"');
  });
});
