import { describe, expect, it } from "vitest";
import { isOtpDisabledAuthError, isOtpDisabledAuthMessage, normalizeEmailOtpType } from "./auth-otp";

describe("normalizeEmailOtpType", () => {
  it("keeps supported email auth types", () => {
    expect(normalizeEmailOtpType("magiclink")).toBe("magiclink");
    expect(normalizeEmailOtpType("email")).toBe("email");
    expect(normalizeEmailOtpType("signup")).toBe("signup");
  });

  it("rejects unsupported values", () => {
    expect(normalizeEmailOtpType("sms")).toBeNull();
    expect(normalizeEmailOtpType("")).toBeNull();
    expect(normalizeEmailOtpType(null)).toBeNull();
  });

  it("detects disabled OTP responses", () => {
    expect(isOtpDisabledAuthMessage("Anonymous sign-ins and otpotp are disabled")).toBe(true);
    expect(isOtpDisabledAuthError({ status: 422, message: "unsupported" })).toBe(true);
    expect(isOtpDisabledAuthError({ status: 400, message: "otpotp disabled" })).toBe(true);
    expect(isOtpDisabledAuthError({ status: 400, message: "plain auth error" })).toBe(false);
  });
});
