import { useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { buildTripMapBounds } from "@/lib/trip-map";
import type { StaticMapPoint, TripMapBounds, TripMapViewport } from "@/lib/trip-map";

const DARK_TILE_URL = "https://cartodb-basemaps-a.global.ssl.fastly.net/dark_all/{z}/{x}/{y}.png";

interface Props {
  centerPoint: StaticMapPoint;
  poiPoints: StaticMapPoint[];
  viewport: TripMapViewport | null;
  onViewportChange: (viewport: TripMapViewport) => void;
  aspectClass?: string;
  fitPadding?: number;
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
) {
  markersLayer.clearLayers();
  points.forEach((point, index) => {
    const icon = leaflet.divIcon({
      className: "trip-map-div-icon",
      html: `
        <div class="flex h-10 w-10 items-center justify-center rounded-full border text-[11px] font-semibold shadow-lg shadow-black/30 ${getMarkerTone(point.kind)}">
          ${getMarkerLabel(point.kind, index)}
        </div>
      `,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });

    leaflet
      .marker([point.lat, point.lon], { icon })
      .addTo(markersLayer)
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
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<import("leaflet").LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number | null>(null);
  const points = useMemo(() => [centerPoint, ...poiPoints], [centerPoint, poiPoints]);
  const bounds = useMemo<TripMapBounds>(() => buildTripMapBounds(centerPoint, poiPoints), [centerPoint, poiPoints]);
  const boundsKey = useMemo(() => JSON.stringify(bounds), [bounds]);
  const viewportRef = useRef<TripMapViewport | null>(viewport);
  const onViewportChangeRef = useRef(onViewportChange);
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
        zoomControl: true,
        scrollWheelZoom: true,
        dragging: true,
        touchZoom: true,
        doubleClickZoom: true,
        boxZoom: true,
        keyboard: true,
        preferCanvas: true,
      });

      leaflet
        .tileLayer(DARK_TILE_URL, {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
          maxZoom: 19,
        })
        .addTo(map);

      const markersLayer = leaflet.layerGroup().addTo(map);
      mapRef.current = map;
      markersRef.current = markersLayer;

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
      setIsReady(true);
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
    };
  }, []);

  useEffect(() => {
    const leaflet = leafletRef.current;
    const map = mapRef.current;
    const markersLayer = markersRef.current;

    if (!leaflet || !map || !markersLayer) {
      return;
    }

    renderMarkers(leaflet, markersLayer, points);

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
  }, [boundsKey, points, viewport]);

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
      <div ref={containerRef} className="absolute inset-0" />

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.12),transparent_55%)]" />

      <div
        aria-live="polite"
        className="absolute top-3 right-3 z-20 flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/80 px-3 py-2 text-[11px] font-medium text-blue-100/80 shadow-lg shadow-black/20 backdrop-blur"
      >
        <span>{isReady ? `Zoom ${zoomLevel ?? "..."}` : "Loading dark map..."}</span>
        <button
          type="button"
          className="rounded-full border border-cyan-300/25 bg-cyan-300/10 px-2 py-1 text-cyan-100 transition-colors hover:bg-cyan-300/20"
          aria-label="Recenter map"
          onClick={handleReset}
        >
          Recenter
        </button>
      </div>
    </div>
  );
}
