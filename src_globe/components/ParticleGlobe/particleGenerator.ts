import { GlobeParticle, LandPolygon, ParticleColorVariant } from './ParticleGlobe.types';
import { isPointInLand, radToDeg } from './geographicUtils';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~2.39996323 radians
const BASE_PARTICLE_COUNT = 3200;

// Internal cache for generated particles by density multiplier
const particleCache = new Map<number, GlobeParticle[]>();

/**
 * Fast deterministic integer hash for reproducible pseudo-random values
 */
function hashInt(seed: number): number {
  let h = (seed ^ 0x61c88647) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Generates uniformly distributed spherical points using the Fibonacci sphere algorithm,
 * and classifies each point as land or ocean using the provided geographical polygons.
 *
 * All results are cached and reused across animation frames.
 */
export function generateGlobeParticles(
  landPolygons: LandPolygon[],
  densityMultiplier: number = 1.0
): GlobeParticle[] {
  // Quantize density to avoid cache churn on float noise
  const quantizedDensity = Math.max(0.2, Math.min(3.0, Math.round(densityMultiplier * 20) / 20));

  if (particleCache.has(quantizedDensity)) {
    return particleCache.get(quantizedDensity)!;
  }

  const targetCount = Math.round(BASE_PARTICLE_COUNT * quantizedDensity);
  const particles: GlobeParticle[] = new Array(targetCount);

  for (let i = 0; i < targetCount; i++) {
    // Fibonacci sphere uniform spherical distribution
    // y goes from ~1 (North Pole) down to ~-1 (South Pole)
    const y = 1 - (2 * i + 1) / targetCount;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));

    // Azimuthal angle incremented by golden angle
    const theta = i * GOLDEN_ANGLE;

    // 3D coordinates on unit sphere
    const x = Math.sin(theta) * radiusAtY;
    const z = Math.cos(theta) * radiusAtY;

    // Convert to spherical latitude & longitude
    // Latitude: [-pi/2, pi/2], with North Pole at +pi/2
    const lat = Math.asin(Math.max(-1, Math.min(1, y)));
    // Longitude: atan2(x, z) maps [-pi, pi]
    const lon = Math.atan2(x, z);

    const latDeg = radToDeg(lat);
    const lonDeg = radToDeg(lon);

    // Classify using geographical land boundaries
    const isLand = isPointInLand(lonDeg, latDeg, landPolygons);

    // Deterministic visual variation hash
    const h = hashInt(i);
    const mod10 = h % 10;
    let variant: ParticleColorVariant = 'primary';
    if (mod10 >= 6 && mod10 < 9) {
      variant = 'secondary';
    } else if (mod10 >= 9) {
      variant = 'subtle';
    }

    // Subtle individual variation for organic, premium feel (restrained within ~10%)
    const sizeFactor = 0.92 + 0.16 * ((h % 100) / 100);
    const opacityFactor = 0.90 + 0.15 * (((h >>> 8) % 100) / 100);

    particles[i] = {
      lat,
      lon,
      latDeg,
      lonDeg,
      sinLat: y, // exact
      cosLat: radiusAtY, // exact
      isLand,
      variant,
      sizeFactor,
      opacityFactor,
    };
  }

  particleCache.set(quantizedDensity, particles);
  return particles;
}

/**
 * Clears cached particles (used in testing or if data changes)
 */
export function clearParticleCache(): void {
  particleCache.clear();
}
