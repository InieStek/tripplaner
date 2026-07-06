export interface StaticMapPoint {
  id: string;
  label: string;
  lat: number;
  lon: number;
  kind: "city" | "planned" | "planned_custom" | "bucket_list" | "bucket_list_custom" | "suggested";
}

export interface StaticTripMap {
  width: number;
  height: number;
  zoom: number;
  tiles: {
    x: number;
    y: number;
    left: number;
    top: number;
    url: string;
  }[];
  markers: {
    id: string;
    label: string;
    kind: "city" | "planned" | "planned_custom" | "bucket_list" | "bucket_list_custom" | "suggested";
    left: number;
    top: number;
  }[];
}

export type TripMapBounds = [[number, number], [number, number]];

export type TripMapViewportMode = "auto" | "manual";

export interface TripMapViewport {
  center: [number, number];
  zoom: number;
  mode: TripMapViewportMode;
}

const TILE_SIZE = 256;
const DARK_TILE_URL = "https://cartodb-basemaps-a.global.ssl.fastly.net/dark_all/{z}/{x}/{y}.png";

function project(lat: number, lon: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lon + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale,
  };
}

function collectTripMapPoints(centerPoint: StaticMapPoint, poiPoints: StaticMapPoint[]) {
  return poiPoints.length > 0 ? [centerPoint, ...poiPoints] : [centerPoint];
}

export function buildTripMapBounds(
  centerPoint: StaticMapPoint,
  poiPoints: StaticMapPoint[],
  options: { paddingRatio?: number; minPadding?: number } = {},
): TripMapBounds {
  const paddingRatio = options.paddingRatio ?? 0.12;
  const minPadding = options.minPadding ?? 0.01;
  const points = collectTripMapPoints(centerPoint, poiPoints);
  const latitudes = points.map((point) => point.lat);
  const longitudes = points.map((point) => point.lon);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLon = Math.min(...longitudes);
  const maxLon = Math.max(...longitudes);
  const latSpan = Math.max(maxLat - minLat, minPadding);
  const lonSpan = Math.max(maxLon - minLon, minPadding);
  const latPadding = Math.max(latSpan * paddingRatio, minPadding);
  const lonPadding = Math.max(lonSpan * paddingRatio, minPadding);

  return [
    [minLat - latPadding, minLon - lonPadding],
    [maxLat + latPadding, maxLon + lonPadding],
  ];
}

export function buildStaticTripMap(
  centerPoint: StaticMapPoint,
  poiPoints: StaticMapPoint[],
  options: { width?: number; height?: number; minZoom?: number; maxZoom?: number; padding?: number } = {},
): StaticTripMap {
  const width = options.width ?? 760;
  const height = options.height ?? 420;
  const minZoom = options.minZoom ?? 3;
  const maxZoom = options.maxZoom ?? 14;
  const padding = options.padding ?? 72;
  const points = collectTripMapPoints(centerPoint, poiPoints);

  let zoom = maxZoom;
  let projected = points.map((point) => project(point.lat, point.lon, zoom));

  while (zoom > minZoom) {
    const xs = projected.map((point) => point.x);
    const ys = projected.map((point) => point.y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);

    if (spanX + padding * 2 <= width && spanY + padding * 2 <= height) {
      break;
    }

    zoom -= 1;
    projected = points.map((point) => project(point.lat, point.lon, zoom));
  }

  const xs = projected.map((point) => point.x);
  const ys = projected.map((point) => point.y);
  const center = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  const topLeft = {
    x: center.x - width / 2,
    y: center.y - height / 2,
  };

  const minTileX = Math.floor(topLeft.x / TILE_SIZE);
  const maxTileX = Math.floor((topLeft.x + width) / TILE_SIZE);
  const minTileY = Math.floor(topLeft.y / TILE_SIZE);
  const maxTileY = Math.floor((topLeft.y + height) / TILE_SIZE);

  const tiles: StaticTripMap["tiles"] = [];
  for (let x = minTileX; x <= maxTileX; x += 1) {
    for (let y = minTileY; y <= maxTileY; y += 1) {
      tiles.push({
        x,
        y,
        left: x * TILE_SIZE - topLeft.x,
        top: y * TILE_SIZE - topLeft.y,
        url: DARK_TILE_URL.replace("{z}", String(zoom)).replace("{x}", String(x)).replace("{y}", String(y)),
      });
    }
  }

  const markers = points.map((point) => {
    const projectedPoint = project(point.lat, point.lon, zoom);
    return {
      id: point.id,
      label: point.label,
      kind: point.kind,
      left: projectedPoint.x - topLeft.x,
      top: projectedPoint.y - topLeft.y,
    };
  });

  return {
    width,
    height,
    zoom,
    tiles,
    markers,
  };
}
