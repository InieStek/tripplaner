import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("TripPlanner phase 3 source contracts", () => {
  it("uses thumbnails and controlled disclosure for place cards", () => {
    const poiCardSource = readFileSync(resolve("src/components/trips/TripPlannerPoiCard.tsx"), "utf8");
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");

    expect(poiCardSource).toContain("TripPoiThumbnail");
    expect(poiCardSource).toContain("Accordion");
    expect(poiCardSource).toContain("AccordionTrigger");
    expect(poiCardSource).toContain("openDetailsValue");
    expect(shellSource).toContain("openDetailsByContext");
    expect(poiCardSource).toContain("getTripPoiDisplayGroupLabel");
    expect(poiCardSource).toContain("Category fallback art");
  });

  it("groups discovery cards and adds day preview thumbnails", () => {
    const discoverSource = readFileSync(resolve("src/components/trips/DiscoverPanel.tsx"), "utf8");
    const daySectionSource = readFileSync(resolve("src/components/trips/TripPlannerDaySection.tsx"), "utf8");
    const displaySource = readFileSync(resolve("src/components/trips/trip-poi-display.ts"), "utf8");
    const poiCardSource = readFileSync(resolve("src/components/trips/TripPlannerPoiCard.tsx"), "utf8");
    const thumbnailSource = readFileSync(resolve("src/components/trips/TripPoiThumbnail.tsx"), "utf8");

    expect(discoverSource).toContain("groupTripPoisByDisplayGroup");
    expect(discoverSource).toContain("bucketGroupFilter");
    expect(discoverSource).toContain("suggestedGroupFilter");
    expect(discoverSource).toContain("All");
    expect(discoverSource).toContain("const isBucketSectionOpen = sectionState.bucket;");
    expect(discoverSource).toContain("const isSuggestedSectionOpen = sectionState.suggested;");
    expect(discoverSource).toContain("overflow-x-auto");
    expect(discoverSource).toContain("whitespace-nowrap");
    expect(discoverSource).toContain("snap-x");
    expect(discoverSource).toContain("touch-pan-x");
    expect(discoverSource).toContain("overscroll-x-contain");
    expect(discoverSource).toContain("scrollByCard");
    expect(discoverSource).toContain("scrollCategories");
    expect(discoverSource).toContain("Scroll places left");
    expect(discoverSource).toContain("Scroll places right");
    expect(discoverSource).toContain("Scroll categories left");
    expect(discoverSource).toContain("Scroll categories right");
    expect(discoverSource).toContain("bg-slate-950/55");
    expect(discoverSource).toContain("backdrop-blur-md");
    expect(discoverSource).toContain("flex w-max gap-3");
    expect(discoverSource).toContain("px-4");
    expect(discoverSource).toContain("lg:w-[min(34vw,24rem)]");
    expect(discoverSource).toContain("2xl:w-[22rem]");
    expect(discoverSource).toContain('activeGroupFilter === "all" ? pois');
    expect(discoverSource).toContain("pois.map((poi)");
    expect(discoverSource).toContain("w-[min(78vw,22rem)]");
    expect(discoverSource).toContain('"viewpoint"');
    expect(discoverSource).toContain('"bridge"');
    expect(discoverSource).toContain('activeGroupFilter === "all" ? pois : grouped[activeGroupFilter]');
    expect(poiCardSource).toContain('className="aspect-[5/3]"');
    expect(poiCardSource).toContain("animate-pulse");
    expect(displaySource).not.toContain("images.unsplash.com");
    expect(thumbnailSource).toContain("getTripPoiDisplayAccentClass");
    expect(thumbnailSource).toContain("thumbnailUrl && failedThumbnailUrl !== thumbnailUrl");
    expect(daySectionSource).toContain("TripPoiThumbnail");
    expect(daySectionSource).toContain("previewPois?: TripPoiRecord[]");
  });
});
