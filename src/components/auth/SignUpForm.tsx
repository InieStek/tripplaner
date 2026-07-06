import { useState } from "react";
import type * as React from "react";
import { Mail, UserPlus } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { Button } from "@/components/ui/button";

interface Props {
  serverError?: string | null;
  nextPath?: string | null;
}

export default function SignUpForm({ serverError, nextPath }: Props) {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ email?: string }>({});

  function validate() {
    const next: typeof errors = {};

    if (!email.trim()) {
      next.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = "Enter a valid email address";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function clearError(field: keyof typeof errors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    if (!validate()) {
      e.preventDefault();
    }
  }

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
        }}
        placeholder="you@example.com"
        error={errors.email}
        icon={<Mail className="size-4" />}
      />

      <ServerError message={serverError} />

      <SubmitButton pendingText="Sending link..." icon={<UserPlus className="size-4" />}>
        Email me a Magic Link
      </SubmitButton>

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
