import { LandPolygon, BoundingBox } from './ParticleGlobe.types';

/**
 * Converts degrees to radians
 */
export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Converts radians to degrees
 */
export function radToDeg(radians: number): number {
  return (radians * 180) / Math.PI;
}

/**
 * Normalizes longitude to [-180, 180] degrees
 */
export function normalizeLongitudeDeg(lon: number): number {
  let normalized = (lon + 180) % 360;
  if (normalized < 0) normalized += 360;
  return normalized - 180;
}

/**
 * Computes bounding box [minLon, minLat, maxLon, maxLat] for a coordinate ring
 */
export function computeRingBoundingBox(ring: [number, number][]): BoundingBox {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;

  for (let i = 0; i < ring.length; i++) {
    const pt = ring[i];
    const lon = pt[0];
    const lat = pt[1];

    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  return [minLon, minLat, maxLon, maxLat];
}

/**
 * Standard ray-casting point-in-polygon algorithm
 * Determines if point (lon, lat) is strictly inside a closed polygon ring
 */
export function isPointInRing(lon: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  const n = ring.length;

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    // Check if ray crosses the line segment (yj, yi)
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;

    if (intersect) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Parses a GeoJSON FeatureCollection or Geometry into optimized LandPolygon array
 */
export function parseGeoJSONPolygons(geojson: any): LandPolygon[] {
  const result: LandPolygon[] = [];

  if (!geojson) return result;

  // Extract raw polygon coordinate arrays from FeatureCollection or Geometry
  const rawPolygons: [number, number][][][] = [];

  if (geojson.type === 'FeatureCollection' && Array.isArray(geojson.features)) {
    for (const feature of geojson.features) {
      if (!feature || !feature.geometry) continue;
      extractGeometryPolygons(feature.geometry, rawPolygons);
    }
  } else if (geojson.type === 'Feature' && geojson.geometry) {
    extractGeometryPolygons(geojson.geometry, rawPolygons);
  } else if (geojson.type === 'MultiPolygon' || geojson.type === 'Polygon') {
    extractGeometryPolygons(geojson, rawPolygons);
  }

  for (let i = 0; i < rawPolygons.length; i++) {
    const polyRings = rawPolygons[i];
    if (!polyRings || polyRings.length === 0 || polyRings[0].length < 3) continue;

    const exterior = polyRings[0];
    const bbox = computeRingBoundingBox(exterior);
    const holes = polyRings.slice(1);

    result.push({
      bbox,
      exterior,
      holes,
    });
  }

  return result;
}

function extractGeometryPolygons(geometry: any, output: [number, number][][][]): void {
  if (geometry.type === 'Polygon' && Array.isArray(geometry.coordinates)) {
    output.push(geometry.coordinates);
  } else if (geometry.type === 'MultiPolygon' && Array.isArray(geometry.coordinates)) {
    for (const poly of geometry.coordinates) {
      if (Array.isArray(poly)) {
        output.push(poly);
      }
    }
  }
}

/**
 * Determines whether a geographical coordinate (lon, lat in degrees) falls inside any land polygon.
 * Uses bounding-box pre-filtering for O(1) average rejection before ray-casting.
 */
export function isPointInLand(lonDeg: number, latDeg: number, landPolygons: LandPolygon[]): boolean {
  const lon = normalizeLongitudeDeg(lonDeg);
  const lat = latDeg;

  for (let i = 0; i < landPolygons.length; i++) {
    const poly = landPolygons[i];
    const bbox = poly.bbox;

    // Fast bounding-box rejection
    if (lon < bbox[0] || lon > bbox[2] || lat < bbox[1] || lat > bbox[3]) {
      continue;
    }

    // Check if inside exterior ring
    if (isPointInRing(lon, lat, poly.exterior)) {
      // Check if inside any interior hole (e.g. Caspian Sea, inland lakes)
      let inHole = false;
      for (let h = 0; h < poly.holes.length; h++) {
        if (isPointInRing(lon, lat, poly.holes[h])) {
          inHole = true;
          break;
        }
      }

      if (!inHole) {
        return true;
      }
    }
  }

  return false;
}
