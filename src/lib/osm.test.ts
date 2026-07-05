import { describe, expect, it } from "vitest";
import { getPlaceNameFromDisplayName } from "./osm-place-name";

describe("getPlaceNameFromDisplayName", () => {
  it("keeps the place label instead of collapsing to the city name", () => {
    expect(
      getPlaceNameFromDisplayName("One World Trade Center, Financial District, Manhattan, New York, United States"),
    ).toBe("One World Trade Center");
  });
});
