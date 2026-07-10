import { describe, expect, it } from "vitest";
import { getAuthBaseUrl, sanitizeNextPath, withNext } from "./auth-redirect";

describe("auth redirect paths", () => {
  it.each([
    ["/", "/"],
    ["/dashboard", "/dashboard"],
    ["/trips/new?mode=demo&save=pending#resume", "/trips/new?mode=demo&save=pending#resume"],
    ["/trips/new?q=Central%20Park#map", "/trips/new?q=Central%20Park#map"],
    ["/trips/../dashboard", "/dashboard"],
  ])("preserves canonical same-origin paths: %s", (input, expected) => {
    expect(sanitizeNextPath(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "dashboard",
    "https://evil.example/path",
    "//evil.example/path",
    "///evil.example/path",
    "/\\evil.example/path",
    "/%5cevil.example/path",
    "/%255cevil.example/path",
    "/%2f%2fevil.example/path",
    "/%252f%252fevil.example/path",
    "/%25252f%25252fevil.example/path",
    "/safe\u0000path",
    "/%0d%0aLocation%3Ahttps%3A%2F%2Fevil.example",
    "/broken%escape",
  ])("rejects hostile or malformed paths: %s", (input) => {
    expect(sanitizeNextPath(input)).toBeNull();
  });

  it("embeds only a sanitized next path", () => {
    expect(withNext("/auth/signin", "/trips/new?mode=demo&save=pending")).toBe(
      "/auth/signin?next=%2Ftrips%2Fnew%3Fmode%3Ddemo%26save%3Dpending",
    );
    expect(withNext("/auth/signin", "//evil.example")).toBe("/auth/signin");
  });

  it("keeps local auth callbacks on the local origin", () => {
    expect(getAuthBaseUrl(new URL("http://localhost:4321/auth/signin"))).toBe("http://localhost:4321");
    expect(getAuthBaseUrl(new URL("http://127.0.0.1:4321/auth/signin"))).toBe("http://127.0.0.1:4321");
  });
});
