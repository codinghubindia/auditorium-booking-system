import { GlobeParticle, ProjectedParticle, GlobeColorPalette } from './ParticleGlobe.types';

export interface ProjectionOptions {
  particles: GlobeParticle[];
  rotationAngle: number; // in radians
  centerX: number;
  centerY: number;
  globeRadius: number;
  baseParticleSize: number;
  palette: GlobeColorPalette;
  oceanOpacity: number;
  landOpacity: number;
}

/**
 * Reusable projection buffer to eliminate garbage collection pressure
 */
let projectedPool: ProjectedParticle[] = [];

/**
 * Projects 3D spherical particles onto a 2D canvas plane using orthographic projection.
 * Performs hemisphere culling (hides far-side particles) and calculates spherical depth cueing.
 *
 * Returns a slice of the reusable pool containing only visible particles.
 */
export function projectParticles(options: ProjectionOptions): ProjectedParticle[] {
  const {
    particles,
    rotationAngle,
    centerX,
    centerY,
    globeRadius,
    baseParticleSize,
    palette,
    oceanOpacity,
    landOpacity,
  } = options;

  const count = particles.length;

  // Ensure pool capacity
  if (projectedPool.length < count) {
    const start = projectedPool.length;
    projectedPool.length = count;
    for (let i = start; i < count; i++) {
      projectedPool[i] = {
        x: 0,
        y: 0,
        z: 0,
        radius: 1,
        opacity: 1,
        color: '',
      };
    }
  }

  let visibleCount = 0;
  const sinRot = Math.sin(rotationAngle);
  const cosRot = Math.cos(rotationAngle);

  for (let i = 0; i < count; i++) {
    const p = particles[i];

    // Orthographic projection with horizontal rotation around polar Y axis
    // Longitude angle after rotation: lambda = p.lon + rotationAngle
    // Using angle addition formulas:
    // sin(lon + rot) = sinLon * cosRot + cosLon * sinRot
    // cos(lon + rot) = cosLon * cosRot - sinLon * sinRot
    const sinLon = Math.sin(p.lon);
    const cosLon = Math.cos(p.lon);

    const sinRotatedLon = sinLon * cosRot + cosLon * sinRot;
    const cosRotatedLon = cosLon * cosRot - sinLon * sinRot;

    // Unit sphere coordinates after rotation:
    // x: right-handed, East is positive (right on screen)
    // y: North is positive (up on screen)
    // z: depth facing camera, positive is front hemisphere
    const xUnit = p.cosLat * sinRotatedLon;
    const yUnit = p.sinLat;
    const zUnit = p.cosLat * cosRotatedLon;

    // Strict hemisphere culling: hide particles on the far side of Earth
    if (zUnit <= 0.005) {
      continue;
    }

    // 2D Screen coordinates
    const sx = centerX + xUnit * globeRadius;
    const sy = centerY - yUnit * globeRadius;

    // Spherical depth cueing:
    // zUnit is 1.0 at front center, approaching 0.0 at horizon/limb
    // Size compression near limb simulates 3D foreshortening
    const depthSizeFactor = 0.78 + 0.22 * zUnit;
    const radius = Math.max(0.6, baseParticleSize * p.sizeFactor * depthSizeFactor);

    // Subtle edge attenuation gives a refined, smooth spherical falloff
    const depthOpacityFactor = 0.55 + 0.45 * Math.sqrt(zUnit);
    const baseOpacity = p.isLand ? landOpacity : oceanOpacity;
    const opacity = Math.min(1.0, Math.max(0.05, baseOpacity * p.opacityFactor * depthOpacityFactor));

    // Resolve color based on land/ocean classification and subtle variant
    let color: string;
    if (p.isLand) {
      if (p.variant === 'secondary') {
        color = palette.landSecondary;
      } else if (p.variant === 'subtle') {
        color = palette.landSubtle;
      } else {
        color = palette.landPrimary;
      }
    } else {
      if (p.variant === 'secondary') {
        color = palette.oceanSecondary;
      } else if (p.variant === 'subtle') {
        color = palette.oceanSubtle;
      } else {
        color = palette.oceanPrimary;
      }
    }

    const item = projectedPool[visibleCount++];
    item.x = sx;
    item.y = sy;
    item.z = zUnit;
    item.radius = radius;
    item.opacity = opacity;
    item.color = color;
  }

  // Return visible slice
  return projectedPool.slice(0, visibleCount);
}
