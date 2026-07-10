import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface Props {
  isPending: boolean;
  onConfirm: () => void;
  poiName: string;
}

export default function TripPoiRemoveDialog({ isPending, onConfirm, poiName }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) {
          setOpen(nextOpen);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={isPending}
          className="rounded-full border border-red-300/30 bg-red-300/10 px-3 text-red-100 hover:bg-red-300/20 hover:text-red-50"
        >
          <Trash2 className="size-4" />
          Remove from day
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove {poiName} from this day?</DialogTitle>
          <DialogDescription>
            The place will disappear from the schedule and map. You can add it to the trip again later.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              className="rounded-2xl border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"
            >
              Keep planned
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            className="rounded-2xl"
            onClick={() => {
              onConfirm();
              setOpen(false);
            }}
          >
            Remove attraction
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
