import { useState } from "react";
import type * as React from "react";
import { KeyRound, Mail, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { PasswordToggle } from "@/components/auth/PasswordToggle";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { Button } from "@/components/ui/button";
import { isOtpDisabledAuthMessage, isOtpRateLimitedAuthMessage } from "@/lib/auth-otp";

interface Props {
  serverError?: string | null;
  nextPath?: string | null;
}

type AuthMode = "otp" | "password";

const OTP_DISABLED_MESSAGE = "One-time code sign-in is currently disabled. Use password sign-in instead.";
const OTP_RATE_LIMITED_MESSAGE =
  "Email sign-in is temporarily rate-limited. Use password sign-in instead or try again later.";

export default function SignUpForm({ serverError, nextPath }: Props) {
  const [authMode, setAuthMode] = useState<AuthMode>(isOtpDisabledAuthMessage(serverError) ? "password" : "otp");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  function validate() {
    const next: typeof errors = {};

    if (!email.trim()) {
      next.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = "Enter a valid email address";
    }

    if (authMode === "password" && password.trim().length < 8) {
      next.password = "Password must be at least 8 characters";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function clearError(field: keyof typeof errors) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  async function handleSubmit(event: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    setClientError(null);

    if (isSubmitting || !validate()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const form = new FormData(event.currentTarget);
      form.set("authMode", authMode);

      const response = await fetch(event.currentTarget.action, {
        method: "POST",
        headers: {
          Accept: "application/json",
        },
        body: form,
      });
      const payload = (await response.json()) as {
        error?: string;
        fallbackToPassword?: boolean;
        redirectTo?: string;
      };

      if (!response.ok) {
        if (payload.fallbackToPassword) {
          setAuthMode("password");
          toast.error(isOtpRateLimitedAuthMessage(payload.error) ? OTP_RATE_LIMITED_MESSAGE : OTP_DISABLED_MESSAGE);
        }

        setClientError(payload.error ?? "We could not create your account right now.");
        return;
      }

      if (payload.redirectTo) {
        window.location.assign(payload.redirectTo);
      }
    } catch (error) {
      setClientError(error instanceof Error ? error.message : "We could not create your account right now.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const effectiveServerError = clientError ?? (isOtpDisabledAuthMessage(serverError) ? null : serverError);

  return (
    <form method="POST" action="/api/auth/signup" className="space-y-4" onSubmit={handleSubmit} noValidate>
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
      <FormField
        id="email"
        type="email"
        label="Email"
        value={email}
        onChange={(value) => {
          setEmail(value);
          clearError("email");
          setClientError(null);
        }}
        placeholder="you@example.com"
        error={errors.email}
        icon={<Mail className="size-4" />}
      />

      {authMode === "password" ? (
        <FormField
          id="password"
          type={isPasswordVisible ? "text" : "password"}
          label="Password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            clearError("password");
            setClientError(null);
          }}
          placeholder="Create a password"
          error={errors.password}
          icon={<KeyRound className="size-4" />}
          endContent={
            <PasswordToggle
              visible={isPasswordVisible}
              onToggle={() => {
                setIsPasswordVisible((current) => !current);
              }}
            />
          }
        />
      ) : null}

      <ServerError message={effectiveServerError} />

      <SubmitButton
        pendingText={authMode === "password" ? "Creating account..." : "Sending link..."}
        icon={authMode === "password" ? <KeyRound className="size-4" /> : <UserPlus className="size-4" />}
        pendingOverride={isSubmitting}
      >
        {authMode === "password" ? "Create account with password" : "Email me a Magic Link"}
      </SubmitButton>

      <div className="flex items-center justify-between gap-3 text-xs text-blue-100/55">
        <span>{authMode === "otp" ? "Magic Link signup is the default." : "Password signup is active."}</span>
        <button
          type="button"
          className="text-cyan-100 transition-colors hover:text-white"
          onClick={() => {
            setAuthMode((current) => (current === "otp" ? "password" : "otp"));
            setClientError(null);
          }}
        >
          {authMode === "otp" ? "Use password instead" : "Back to Magic Link"}
        </button>
      </div>

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-white/10" />
        </div>
        <div className="relative flex justify-center">
          <span className="px-2 text-xs tracking-[0.2em] text-blue-100/50 uppercase">or</span>
        </div>
      </div>

      <Button
        asChild
        variant="outline"
        className="w-full rounded-2xl border-white/20 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(15,23,42,0.5))] text-white shadow-[0_18px_44px_-30px_rgba(15,23,42,0.95)] hover:bg-white/10 hover:text-white"
      >
        <a href={nextPath ? `/api/auth/google?next=${encodeURIComponent(nextPath)}` : "/api/auth/google"}>
          Continue with Google
        </a>
      </Button>
    </form>
  );
}
