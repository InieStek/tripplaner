import { describe, expect, it } from "vitest";
import { getPlaceNameFromDisplayName } from "./osm-place-name";
import { getPoiRank } from "./poi-rank";

describe("getPlaceNameFromDisplayName", () => {
  it("keeps the place label instead of collapsing to the city name", () => {
    expect(
      getPlaceNameFromDisplayName("One World Trade Center, Financial District, Manhattan, New York, United States"),
    ).toBe("One World Trade Center");
  });
});

describe("getPoiRank", () => {
  it("prefers notable landmark signals over generic parks", () => {
    const iconicSquare = getPoiRank({
      place: "square",
      wikidata: "Q123",
    });
    const genericPark = getPoiRank({
      leisure: "park",
    });

    expect(iconicSquare).toBeGreaterThan(genericPark);
  });

  it("boosts named towers so skyline landmarks do not sink below filler results", () => {
    const tower = getPoiRank({
      man_made: "tower",
      wikidata: "Q456",
    });
    const memorial = getPoiRank({
      historic: "memorial",
    });

    expect(tower).toBeGreaterThan(memorial);
  });
});
