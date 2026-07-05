import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("tripplanner redesign phase 1 contracts", () => {
  it("exposes a public demo path from the landing page", () => {
    const welcomeSource = readFileSync(resolve("src/components/Welcome.astro"), "utf8");

    expect(welcomeSource).toContain('const demoTripHref = "/trips/new?mode=demo";');
    expect(welcomeSource).toContain("Public demo is open. Saving a real trip still requires sign-in");
    expect(welcomeSource).not.toContain('withNext("/auth/signin", "/trips/new?mode=demo")');
  });

  it("frames the new trip page around demo-first exploration", () => {
    const newTripSource = readFileSync(resolve("src/pages/trips/new.astro"), "utf8");

    expect(newTripSource).toContain("Public demo access is open. You can explore it without logging in.");
    expect(newTripSource).toContain("Explore the NYC demo before you sign in");
    expect(newTripSource).toContain("The demo is open to everyone.");
    expect(newTripSource).toContain("Demo snapshot");
  });

  it("keeps the save flow auth-gated", () => {
    const tripsApiSource = readFileSync(resolve("src/pages/api/trips.ts"), "utf8");
    const middlewareSource = readFileSync(resolve("src/middleware.ts"), "utf8");
    const googleAuthSource = readFileSync(resolve("src/pages/api/auth/google.ts"), "utf8");
    const emailAuthSource = readFileSync(resolve("src/pages/api/auth/signin.ts"), "utf8");

    expect(tripsApiSource).toContain(
      'return context.redirect("/auth/signin?error=Sign%20in%20to%20start%20planning");',
    );
    expect(tripsApiSource).toContain("if (!context.locals.user) {");
    expect(middlewareSource).toContain('context.url.pathname !== "/trips/new"');
    expect(middlewareSource).not.toContain('const PROTECTED_ROUTES = ["/dashboard", "/trips"];');
    expect(googleAuthSource).toContain("getAuthBaseUrl(context.url)");
    expect(emailAuthSource).toContain("getAuthBaseUrl(context.url)");
  });

  it("updates the auth screens to explain that sign-in is for saving", () => {
    const signInSource = readFileSync(resolve("src/pages/auth/signin.astro"), "utf8");
    const signUpSource = readFileSync(resolve("src/pages/auth/signup.astro"), "utf8");
    const dashboardSource = readFileSync(resolve("src/pages/dashboard.astro"), "utf8");

    expect(signInSource).toContain("You can explore the demo without logging in.");
    expect(signUpSource).toContain("The demo is public.");
    expect(dashboardSource).toContain("Demo access is public.");
  });

  it("loads the redesigned font stack and dark theme metadata", () => {
    const layoutSource = readFileSync(resolve("src/layouts/Layout.astro"), "utf8");

    expect(layoutSource).toContain('meta name="theme-color" content="#050816"');
    expect(layoutSource).toContain("fonts.googleapis.com");
    expect(layoutSource).toContain("Plus+Jakarta+Sans");
  });
});
