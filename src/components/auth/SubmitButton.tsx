import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface SubmitButtonProps {
  pendingText: string;
  icon?: ReactNode;
  children: ReactNode;
  pendingOverride?: boolean;
}

export function SubmitButton({ pendingText, icon, children, pendingOverride }: SubmitButtonProps) {
  const pending = pendingOverride ?? false;

  return (
    <Button
      type="submit"
      disabled={pending}
      className="w-full rounded-2xl border border-cyan-200/20 bg-[linear-gradient(135deg,rgba(34,211,238,0.96),rgba(59,130,246,0.86))] px-4 py-3 font-semibold text-slate-950 shadow-[0_22px_50px_-26px_rgba(34,211,238,0.95)] transition-all hover:-translate-y-0.5 hover:from-cyan-300 hover:to-sky-300 disabled:translate-y-0 disabled:opacity-80"
    >
      {pending ? (
        <span className="flex items-center gap-2">
          <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          {pendingText}
        </span>
      ) : (
        <span className="flex items-center gap-2">
          {icon ?? null}
          {children}
        </span>
      )}
    </Button>
  );
}
