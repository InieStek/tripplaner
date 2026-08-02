import { Minus, Plus, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { buildTripMapBounds } from "@/lib/trip-map";
import type { StaticMapPoint, TripMapBounds, TripMapViewport } from "@/lib/trip-map";

interface MapTileProvider {
  url: string;
  attribution: string;
  subdomains: string;
}

const MAP_TILE_PROVIDERS: readonly MapTileProvider[] = [
  {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
  },
  {
    url: "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
  },
];

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function shortLabel(value: string) {
  return value.length > 28 ? `${value.slice(0, 25)}...` : value;
}

interface Props {
  centerPoint: StaticMapPoint;
  poiPoints: StaticMapPoint[];
  viewport: TripMapViewport | null;
  onViewportChange: (viewport: TripMapViewport) => void;
  aspectClass?: string;
  fitPadding?: number;
  selectedMarkerId: string | null;
  onSelectedMarkerChange: (markerId: string | null) => void;
}

function getMarkerTone(kind: StaticMapPoint["kind"]) {
  switch (kind) {
    case "city":
      return "border-cyan-300/70 bg-cyan-300 text-slate-950";
    case "planned":
      return "border-emerald-200/75 bg-emerald-300 text-slate-950";
    case "planned_custom":
      return "border-cyan-200/80 bg-cyan-300 text-slate-950 ring-2 ring-cyan-100/35";
    case "bucket_list_custom":
      return "border-fuchsia-200/80 bg-fuchsia-300 text-slate-950 ring-2 ring-fuchsia-100/30";
    case "suggested":
      return "border-sky-200/75 bg-sky-300 text-slate-950";
    default:
      return "border-amber-200/75 bg-amber-300 text-slate-950";
  }
}

function getMarkerLabel(kind: StaticMapPoint["kind"], index: number) {
  if (kind === "city") {
    return "C";
  }

  if (kind === "planned_custom" || kind === "bucket_list_custom") {
    return "+";
  }

  return String(index);
}

function renderMarkers(
  leaflet: typeof import("leaflet"),
  markersLayer: import("leaflet").LayerGroup,
  points: StaticMapPoint[],
  selectedMarkerId: string | null,
  onSelectedMarkerChange: (markerId: string | null) => void,
) {
  markersLayer.clearLayers();
  points.forEach((point, index) => {
    const isSelected = point.id === selectedMarkerId;
    const icon = leaflet.divIcon({
      className: "trip-map-div-icon",
      html: `
        <div class="trip-map-marker ${isSelected ? "is-selected" : ""}" role="img" aria-label="${escapeHtml(point.label)}">
          <span class="trip-map-marker-dot ${getMarkerTone(point.kind)}">${getMarkerLabel(point.kind, index)}</span>
          <span class="trip-map-marker-label">${escapeHtml(shortLabel(point.label))}</span>
        </div>
      `,
      iconSize: [220, 40],
      iconAnchor: [20, 20],
    });

    const marker = leaflet
      .marker([point.lat, point.lon], {
        icon,
        keyboard: true,
        title: point.label,
        zIndexOffset: isSelected ? 1000 : 0,
      })
      .addTo(markersLayer);

    marker
      .on("click keypress", () => {
        onSelectedMarkerChange(point.id);
      })
      .on("mouseover focus", () => {
        marker.setZIndexOffset(1000);
      })
      .on("mouseout blur", () => {
        marker.setZIndexOffset(isSelected ? 1000 : 0);
      })
      .bindTooltip(point.label, { direction: "top", offset: [0, -12], opacity: 1, sticky: true });
  });
}

function getMapViewport(map: import("leaflet").Map): Pick<TripMapViewport, "center" | "zoom"> {
  const center = map.getCenter();
  return {
    center: [center.lat, center.lng],
    zoom: map.getZoom(),
  };
}

function isSameViewport(map: import("leaflet").Map, viewport: TripMapViewport) {
  const center = map.getCenter();
  return (
    Math.abs(center.lat - viewport.center[0]) < 1e-6 &&
    Math.abs(center.lng - viewport.center[1]) < 1e-6 &&
    map.getZoom() === viewport.zoom
  );
}

export default function TripInteractiveMapSurface({
  centerPoint,
  poiPoints,
  viewport,
  onViewportChange,
  aspectClass = "aspect-[760/420]",
  fitPadding = 64,
  selectedMarkerId,
  onSelectedMarkerChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<import("leaflet").LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [hasTileLayerError, setHasTileLayerError] = useState(false);
  const [isTileLayerUnavailable, setIsTileLayerUnavailable] = useState(false);
  const [activeTileProviderIndex, setActiveTileProviderIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState<number | null>(null);
  const points = useMemo(() => [centerPoint, ...poiPoints], [centerPoint, poiPoints]);
  const bounds = useMemo<TripMapBounds>(() => buildTripMapBounds(centerPoint, poiPoints), [centerPoint, poiPoints]);
  const boundsKey = useMemo(() => JSON.stringify(bounds), [bounds]);
  const pointsRef = useRef(points);
  const viewportRef = useRef<TripMapViewport | null>(viewport);
  const onViewportChangeRef = useRef(onViewportChange);
  const onSelectedMarkerChangeRef = useRef(onSelectedMarkerChange);
  const selectedMarkerIdRef = useRef(selectedMarkerId);
  const programmaticViewportRef = useRef(false);
  const lastAutoFitBoundsKeyRef = useRef<string | null>(null);
  const boundsRef = useRef(bounds);
  const boundsKeyRef = useRef(boundsKey);
  const fitPaddingRef = useRef(fitPadding);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  useEffect(() => {
    onViewportChangeRef.current = onViewportChange;
  }, [onViewportChange]);

  useEffect(() => {
    onSelectedMarkerChangeRef.current = onSelectedMarkerChange;
  }, [onSelectedMarkerChange]);

  useEffect(() => {
    selectedMarkerIdRef.current = selectedMarkerId;
  }, [selectedMarkerId]);

  useEffect(() => {
    pointsRef.current = points;
    boundsRef.current = bounds;
    boundsKeyRef.current = boundsKey;
    fitPaddingRef.current = fitPadding;
  }, [bounds, boundsKey, fitPadding, points]);

  useEffect(() => {
    let cancelled = false;

    async function setupMap() {
      const leaflet = await import("leaflet");
      leafletRef.current = leaflet;

      if (cancelled || !containerRef.current || mapRef.current) {
        return;
      }

      const map = leaflet.map(containerRef.current, {
        zoomControl: false,
        scrollWheelZoom: true,
        dragging: true,
        touchZoom: true,
        doubleClickZoom: true,
        boxZoom: true,
        keyboard: true,
        preferCanvas: true,
      });

      const addTileProvider = (providerIndex: number) => {
        if (providerIndex >= MAP_TILE_PROVIDERS.length) {
          setIsTileLayerUnavailable(true);
          setIsReady(true);
          return;
        }

        const provider = MAP_TILE_PROVIDERS[providerIndex];

        const tileLayer = leaflet.tileLayer(provider.url, {
          attribution: provider.attribution,
          detectRetina: true,
          maxZoom: 19,
          subdomains: provider.subdomains,
        });

        tileLayer.once("load", () => {
          setActiveTileProviderIndex(providerIndex);
          setIsTileLayerUnavailable(false);
          setIsReady(true);
        });
        tileLayer.once("tileerror", () => {
          tileLayer.removeFrom(map);
          setHasTileLayerError(true);
          addTileProvider(providerIndex + 1);
        });
        tileLayer.addTo(map);
      };

      addTileProvider(0);

      const markersLayer = leaflet.layerGroup().addTo(map);
      mapRef.current = map;
      markersRef.current = markersLayer;
      renderMarkers(leaflet, markersLayer, pointsRef.current, selectedMarkerIdRef.current, (markerId) => {
        onSelectedMarkerChangeRef.current(markerId);
      });

      const updateViewport = () => {
        if (programmaticViewportRef.current) {
          return;
        }

        const currentViewport = getMapViewport(map);
        onViewportChangeRef.current({
          ...currentViewport,
          mode: "manual",
        });
        setZoomLevel(currentViewport.zoom);
      };

      const initialViewport = viewportRef.current;
      if (initialViewport) {
        programmaticViewportRef.current = true;
        map.setView(initialViewport.center, initialViewport.zoom, { animate: false });
        map.once("moveend", () => {
          setZoomLevel(map.getZoom());
          setTimeout(() => {
            programmaticViewportRef.current = false;
          }, 0);
        });
        if (initialViewport.mode === "auto") {
          lastAutoFitBoundsKeyRef.current = boundsKeyRef.current;
        }
      } else {
        programmaticViewportRef.current = true;
        map.fitBounds(leaflet.latLngBounds(boundsRef.current), {
          padding: [fitPaddingRef.current, fitPaddingRef.current],
          animate: false,
        });
        map.once("moveend", () => {
          const currentViewport = getMapViewport(map);
          lastAutoFitBoundsKeyRef.current = boundsKeyRef.current;
          onViewportChangeRef.current({
            ...currentViewport,
            mode: "auto",
          });
          setZoomLevel(currentViewport.zoom);
          setTimeout(() => {
            programmaticViewportRef.current = false;
          }, 0);
        });
      }

      map.on("moveend", updateViewport);
      requestAnimationFrame(() => {
        map.invalidateSize({ animate: false });
      });
    }

    void setupMap();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = null;
      leafletRef.current = null;
      programmaticViewportRef.current = false;
      lastAutoFitBoundsKeyRef.current = null;
      setIsReady(false);
      setHasTileLayerError(false);
      setIsTileLayerUnavailable(false);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const map = mapRef.current;
    if (!container || !map) {
      return;
    }

    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, [isReady]);

  useEffect(() => {
    const leaflet = leafletRef.current;
    const map = mapRef.current;
    const markersLayer = markersRef.current;

    if (!leaflet || !map || !markersLayer) {
      return;
    }

    renderMarkers(leaflet, markersLayer, points, selectedMarkerId, (markerId) => {
      onSelectedMarkerChangeRef.current(markerId);
    });

    if (viewport?.mode === "auto" && lastAutoFitBoundsKeyRef.current !== boundsKey) {
      programmaticViewportRef.current = true;
      map.fitBounds(leaflet.latLngBounds(boundsRef.current), {
        padding: [fitPaddingRef.current, fitPaddingRef.current],
        animate: false,
      });
      map.once("moveend", () => {
        const currentViewport = getMapViewport(map);
        lastAutoFitBoundsKeyRef.current = boundsKeyRef.current;
        onViewportChangeRef.current({
          ...currentViewport,
          mode: "auto",
        });
        setZoomLevel(currentViewport.zoom);
        setTimeout(() => {
          programmaticViewportRef.current = false;
        }, 0);
      });
      return;
    }

    if (viewport && !isSameViewport(map, viewport)) {
      programmaticViewportRef.current = true;
      map.setView(viewport.center, viewport.zoom, { animate: false });
      map.once("moveend", () => {
        setZoomLevel(map.getZoom());
        setTimeout(() => {
          programmaticViewportRef.current = false;
        }, 0);
      });
      return;
    }

    if (!viewport && lastAutoFitBoundsKeyRef.current !== boundsKey) {
      programmaticViewportRef.current = true;
      map.fitBounds(leaflet.latLngBounds(boundsRef.current), {
        padding: [fitPaddingRef.current, fitPaddingRef.current],
        animate: false,
      });
      map.once("moveend", () => {
        const currentViewport = getMapViewport(map);
        lastAutoFitBoundsKeyRef.current = boundsKeyRef.current;
        onViewportChangeRef.current({
          ...currentViewport,
          mode: "auto",
        });
        setZoomLevel(currentViewport.zoom);
        setTimeout(() => {
          programmaticViewportRef.current = false;
        }, 0);
      });
      return;
    }

    setZoomLevel(map.getZoom());
  }, [boundsKey, points, selectedMarkerId, viewport]);

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    map.setZoom(map.getZoom() + delta);
  };

  const handleReset = () => {
    void (async () => {
      const leaflet = leafletRef.current ?? (await import("leaflet"));
      leafletRef.current = leaflet;

      const map = mapRef.current;

      if (!map) {
        return;
      }

      programmaticViewportRef.current = true;
      map.fitBounds(leaflet.latLngBounds(boundsRef.current), {
        padding: [fitPaddingRef.current, fitPaddingRef.current],
        animate: false,
      });
      map.once("moveend", () => {
        const currentViewport = getMapViewport(map);
        lastAutoFitBoundsKeyRef.current = boundsKeyRef.current;
        onViewportChangeRef.current({
          ...currentViewport,
          mode: "auto",
        });
        setZoomLevel(currentViewport.zoom);
        setTimeout(() => {
          programmaticViewportRef.current = false;
        }, 0);
      });
    })();
  };

  return (
    <div className={`relative w-full overflow-hidden ${aspectClass}`} aria-label="Interactive trip map">
      <style>{`
        .trip-leaflet-map .leaflet-pane,
        .trip-leaflet-map .leaflet-tile-pane,
        .trip-leaflet-map .leaflet-map-pane,
        .trip-leaflet-map .leaflet-tile-container {
          position: absolute;
        }

        .trip-leaflet-map .leaflet-tile {
          max-width: none !important;
          max-height: none !important;
          opacity: 1 !important;
          visibility: visible !important;
        }

        .trip-leaflet-map .leaflet-marker-pane,
        .trip-leaflet-map .leaflet-tooltip-pane,
        .trip-leaflet-map .leaflet-popup-pane {
          z-index: 650;
        }
      `}</style>

      <div
        className={`pointer-events-none absolute inset-0 z-10 bg-slate-950 transition-opacity ${isReady ? "opacity-0" : "opacity-100"}`}
      >
        <div className="absolute inset-4 animate-pulse rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_18%_18%,rgba(34,211,238,0.14),transparent_30%),linear-gradient(135deg,#0f172a,#020617)]" />
        <div className="absolute top-6 left-6 rounded-full border border-white/10 bg-slate-950/85 px-3 py-2 text-xs font-medium text-blue-100/75 backdrop-blur">
          Loading dark city map
        </div>
      </div>

      <div
        ref={containerRef}
        className={`trip-leaflet-map absolute inset-0 z-0 bg-slate-950 ${isTileLayerUnavailable ? "opacity-0" : "opacity-100"}`}
      />

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.12),transparent_55%)]" />

      {isTileLayerUnavailable ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[linear-gradient(135deg,rgba(8,18,32,0.96),rgba(15,23,42,0.92))] p-6 text-center">
          <div className="max-w-md rounded-2xl border border-white/10 bg-white/5 p-5 shadow-lg shadow-black/30 backdrop-blur">
            <p className="text-sm font-medium text-white">Map tiles are unavailable right now.</p>
            <p className="mt-2 text-sm leading-6 text-blue-100/65">
              The planner kept your day and place state intact, but the street layer could not be loaded from any
              provider. Try recentering later or reopen the fullscreen map.
            </p>
          </div>
        </div>
      ) : null}

      <div className="absolute top-3 right-3 z-20 flex items-start gap-2">
        <div
          aria-live="polite"
          className="rounded-full border border-white/10 bg-slate-950/80 px-3 py-2 text-[11px] font-medium text-blue-100/80 shadow-lg shadow-black/20 backdrop-blur"
        >
          <span>{isReady ? `Zoom ${zoomLevel ?? "..."}` : "Loading map..."}</span>
          {hasTileLayerError && !isTileLayerUnavailable && activeTileProviderIndex > 0 ? (
            <span className="ml-2 text-amber-100">using dark backup tiles</span>
          ) : null}
        </div>
        <div className="flex overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-lg shadow-black/20 backdrop-blur-md">
          <button
            type="button"
            className="flex size-9 items-center justify-center text-blue-100 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
            aria-label="Zoom in"
            disabled={!isReady}
            onClick={() => {
              handleZoom(1);
            }}
          >
            <Plus className="size-4" />
          </button>
          <button
            type="button"
            className="flex size-9 items-center justify-center border-l border-white/10 text-blue-100 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
            aria-label="Zoom out"
            disabled={!isReady}
            onClick={() => {
              handleZoom(-1);
            }}
          >
            <Minus className="size-4" />
          </button>
          <button
            type="button"
            className="flex size-9 items-center justify-center border-l border-white/10 text-cyan-100 transition-colors hover:bg-cyan-300/10 hover:text-cyan-50"
            aria-label="Recenter map"
            disabled={!isReady}
            onClick={handleReset}
          >
            <RotateCcw className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
