import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanner phase 5 source contracts", () => {
  it("routes demo planner interactions through guest mode and a save-gated dialog", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const guestDialogSource = readFileSync(resolve("src/components/trips/GuestSaveDialog.tsx"), "utf8");
    const newTripPageSource = readFileSync(resolve("src/pages/trips/new.astro"), "utf8");

    expect(shellSource).toContain("guestMode?: {");
    expect(shellSource).toContain("readGuestTripPois");
    expect(shellSource).toContain("writeGuestTripPois");
    expect(shellSource).toContain("applyGuestPoiTarget");
    expect(shellSource).toContain("createGuestCustomPoi");
    expect(shellSource).toContain("setIsGuestSaveDialogOpen(true);");
    expect(shellSource).toContain("Save this trip");
    expect(guestDialogSource).toContain('withNext("/auth/signin", nextPath)');
    expect(guestDialogSource).toContain('withNext("/auth/signup", nextPath)');
    expect(newTripPageSource).toContain("buildGuestDemoState()");
    expect(newTripPageSource).toContain("GUEST_DEMO_STORAGE_KEY");
    expect(newTripPageSource).toContain(
      "guestMode={{ enabled: true, nextPath: demoNextPath, storageKey: GUEST_DEMO_STORAGE_KEY }}",
    );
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
