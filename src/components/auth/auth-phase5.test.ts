import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Auth phase 5 source contracts", () => {
  it("switches OTP forms to password mode after the disabled-OTP failure path", () => {
    const signInSource = readFileSync(resolve("src/components/auth/SignInForm.tsx"), "utf8");
    const signUpSource = readFileSync(resolve("src/components/auth/SignUpForm.tsx"), "utf8");

    expect(signInSource).toContain('type AuthMode = "otp" | "password";');
    expect(signInSource).toContain('form.set("authMode", authMode);');
    expect(signInSource).toContain("fallbackToPassword");
    expect(signInSource).toContain("isOtpRateLimitedAuthMessage");
    expect(signInSource).toContain('setAuthMode("password");');
    expect(signInSource).toContain("OTP_DISABLED_MESSAGE");
    expect(signInSource).toContain("PasswordToggle");
    expect(signUpSource).toContain('type AuthMode = "otp" | "password";');
    expect(signUpSource).toContain('form.set("authMode", authMode);');
    expect(signUpSource).toContain("fallbackToPassword");
    expect(signUpSource).toContain("isOtpRateLimitedAuthMessage");
    expect(signUpSource).toContain('setAuthMode("password");');
    expect(signUpSource).toContain("OTP_DISABLED_MESSAGE");
  });

  it("supports both redirect and JSON auth responses on the server", () => {
    const signInApiSource = readFileSync(resolve("src/pages/api/auth/signin.ts"), "utf8");
    const signUpApiSource = readFileSync(resolve("src/pages/api/auth/signup.ts"), "utf8");

    expect(signInApiSource).toContain("wantsJson");
    expect(signInApiSource).toContain("signInWithPassword");
    expect(signInApiSource).toContain("fallbackToPassword: isOtpDisabledAuthError(error)");
    expect(signInApiSource).toContain('redirectTo: "/auth/check-email?mode=signin"');
    expect(signUpApiSource).toContain("wantsJson");
    expect(signUpApiSource).toContain("supabase.auth.signUp");
    expect(signUpApiSource).toContain("fallbackToPassword: isOtpDisabledAuthError(error)");
    expect(signUpApiSource).toContain('const redirectTo = data.session ? successRedirect : "/auth/confirm-email";');
  });
});
