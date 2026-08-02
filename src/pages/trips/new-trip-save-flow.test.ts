import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("new trip demo save flow source contracts", () => {
  it("passes authenticated return state without importing automatically", () => {
    const source = readFileSync(resolve("src/pages/trips/new.astro"), "utf8");

    expect(source).toContain("const isAuthenticated = Boolean(Astro.locals.user);");
    expect(source).toContain('const savePending = Astro.url.searchParams.get("save") === "pending";');
    expect(source).toContain(
      'const demoNextPath = isNovemberDemo ? "/trips/new?mode=demo&demo=november" : "/trips/new?mode=demo";',
    );
    expect(source).toContain("const demoSaveNextPath = `${demoNextPath}&save=pending`;");
    expect(source).toContain("authenticated: isAuthenticated");
    expect(source).toContain("savePending,");
    expect(source).not.toContain("import-demo");
  });
});
