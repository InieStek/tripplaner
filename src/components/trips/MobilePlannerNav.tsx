import { Blocks, MapPinned, NotebookText } from "lucide-react";
import { Button } from "@/components/ui/button";

export type MobilePlannerView = "plan" | "discover" | "map";

interface Props {
  activeView: MobilePlannerView;
  onViewChange: (view: MobilePlannerView) => void;
}

const NAV_ITEMS = [
  { icon: NotebookText, label: "Plan", value: "plan" },
  { icon: Blocks, label: "Discover", value: "discover" },
  { icon: MapPinned, label: "Map", value: "map" },
] as const;

export default function MobilePlannerNav({ activeView, onViewChange }: Props) {
  return (
    <nav
      className="fixed inset-x-3 bottom-3 z-40 pb-[env(safe-area-inset-bottom)] xl:hidden"
      aria-label="Planner mobile navigation"
    >
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-slate-950/88 p-2 shadow-2xl shadow-black/35 backdrop-blur-xl">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.value;

          return (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant={isActive ? "default" : "ghost"}
              className={`min-h-11 rounded-xl px-3 text-xs sm:text-sm ${
                isActive
                  ? "bg-cyan-400 text-slate-950 hover:bg-cyan-300"
                  : "border border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"
              }`}
              aria-pressed={isActive}
              onClick={() => {
                onViewChange(item.value);
              }}
            >
              <Icon className="size-4" />
              {item.label}
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
