const EMAIL_OTP_TYPES = new Set(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

export function normalizeEmailOtpType(input: string | null) {
  if (!input) {
    return null;
  }

  return EMAIL_OTP_TYPES.has(input) ? input : null;
}

export function isOtpDisabledAuthMessage(input: string | null | undefined) {
  return typeof input === "string" && input.toLowerCase().includes("otpotp");
}

export function isOtpRateLimitedAuthMessage(input: string | null | undefined) {
  if (typeof input !== "string") {
    return false;
  }

  const normalized = input.toLowerCase();
  return normalized.includes("rate limit") || normalized.includes("too many") || normalized.includes("429");
}

export function isOtpDisabledAuthError(error: unknown) {
  if (!error || typeof error !== "object") {
    return false;
  }

  const maybeError = error as { status?: unknown; message?: unknown };
  return (
    maybeError.status === 422 ||
    maybeError.status === 429 ||
    isOtpRateLimitedAuthMessage(typeof maybeError.message === "string" ? maybeError.message : null) ||
    isOtpDisabledAuthMessage(typeof maybeError.message === "string" ? maybeError.message : null)
  );
}
