import { LockKeyhole, Sparkles } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { withNext } from "@/lib/auth-redirect";

interface Props {
  nextPath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStartAuthentication: () => { ok: true } | { ok: false; error: string };
}

export default function GuestSaveDialog({ nextPath, open, onOpenChange, onStartAuthentication }: Props) {
  const [saveError, setSaveError] = useState<string | null>(null);

  function handleAuthenticationClick(event: MouseEvent<HTMLAnchorElement>) {
    const result = onStartAuthentication();
    if (!result.ok) {
      event.preventDefault();
      setSaveError(result.error);
      return;
    }

    setSaveError(null);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-100">
              <LockKeyhole className="size-5" />
            </span>
            <div>
              <DialogTitle>Save this trip to your account</DialogTitle>
              <DialogDescription>
                The demo stays editable without login. Sign in only when you want to keep a version tied to your
                account.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-blue-100/70">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 size-4 text-cyan-300" />
            <p>Your current demo edits stay in this browser, so you can come back after authentication.</p>
          </div>
        </div>

        {saveError ? (
          <p role="alert" className="rounded-2xl border border-red-300/25 bg-red-400/10 p-4 text-sm text-red-100">
            {saveError}
          </p>
        ) : null}

        <DialogFooter className="sm:grid sm:grid-cols-2">
          <Button asChild className="rounded-2xl">
            <a href={withNext("/auth/signin", nextPath)} onClick={handleAuthenticationClick}>
              Sign in to save
            </a>
          </Button>
          <Button
            asChild
            variant="outline"
            className="rounded-2xl border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"
          >
            <a href={withNext("/auth/signup", nextPath)} onClick={handleAuthenticationClick}>
              Create account
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
