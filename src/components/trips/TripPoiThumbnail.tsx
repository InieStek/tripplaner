import { useState } from "react";
import { MapPin } from "lucide-react";
import type { TripPoiRecord } from "@/types";
import {
  getTripPoiDisplayAccentClass,
  getTripPoiDisplayGroup,
  getTripPoiDisplayGroupLabel,
  getTripPoiThumbnailUrl,
} from "@/components/trips/trip-poi-display";

interface Props {
  poi: TripPoiRecord;
  compact?: boolean;
}

export default function TripPoiThumbnail({ poi, compact = false }: Props) {
  const group = getTripPoiDisplayGroup(poi);
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(null);
  const [loadedThumbnailUrl, setLoadedThumbnailUrl] = useState<string | null>(null);
  const thumbnailUrl = getTripPoiThumbnailUrl(poi);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/10 ${
        compact ? "aspect-[4/3]" : "aspect-[16/10]"
      } bg-slate-950/80`}
    >
      {thumbnailUrl && failedThumbnailUrl !== thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
          onLoad={() => {
            setLoadedThumbnailUrl(thumbnailUrl);
          }}
          onError={() => {
            setFailedThumbnailUrl(thumbnailUrl);
            setLoadedThumbnailUrl(null);
          }}
        />
      ) : null}

      {!thumbnailUrl || loadedThumbnailUrl !== thumbnailUrl ? (
        <div className="absolute inset-0 animate-pulse bg-white/[0.06]" data-thumbnail-skeleton />
      ) : null}
      <div className={`absolute inset-0 bg-gradient-to-br ${getTripPoiDisplayAccentClass(group)}`} />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(255,255,255,0.3),transparent_28%),radial-gradient(circle_at_82%_72%,rgba(14,165,233,0.34),transparent_42%)]" />

      {!thumbnailUrl || loadedThumbnailUrl !== thumbnailUrl ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <MapPin className="size-10 text-white/85 drop-shadow-[0_8px_18px_rgba(15,23,42,0.7)]" />
        </div>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 p-3">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[11px] tracking-[0.2em] text-white/75 uppercase">
              {getTripPoiDisplayGroupLabel(group)}
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-white">{poi.name}</p>
          </div>
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-slate-950/75 text-xs font-semibold text-cyan-100 shadow-lg shadow-black/20">
            <MapPin className="size-3.5" />
          </div>
        </div>
      </div>
    </div>
  );
}
