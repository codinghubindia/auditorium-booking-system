import { OrbitConfig } from './ParticleGlobe.types';

export interface OrbitRenderOptions {
  ctx: CanvasRenderingContext2D;
  centerX: number;
  centerY: number;
  globeRadius: number;
  config: OrbitConfig;
  timeSeconds: number;
  /** Whether we are rendering rear segments (pass behind globe) or front segments (pass in front) */
  layer: 'rear' | 'front';
}

interface OrbitDefinition {
  semiMajorScale: number;
  semiMinorScale: number;
  rollDeg: number; // planar tilt in screen XY plane
  colorStart: string;
  colorEnd: string;
}

const RING_SAMPLES = 144;

/**
 * Draws the dual elliptical orbital rings exactly matching the reference logo architecture:
 * - Two symmetrical rings crossing in a crisp, elegant 'X' centered on the globe.
 * - Ring 1: Slanted diagonally (upper-left lobe to lower-right lobe, crossing lower-left to upper-right in front).
 * - Ring 2: Slanted diagonally (lower-left lobe to upper-right lobe, crossing upper-left to lower-right in front).
 * - Rear segments: Deep institutional navy passing behind the globe with the 4 outer lobes visible in space.
 * - Front segments: Luminous gradient with bright white/gold core crossing over the continents and oceans.
 * - Smooth continuous circling motion around the globe.
 */
export function renderOrbitLayer(options: OrbitRenderOptions): void {
  const { ctx, centerX, centerY, globeRadius, config, timeSeconds, layer } = options;

  if (!config.show || config.opacity <= 0.001) {
    return;
  }

  // Exact geometric parameters derived from the reference institutional emblem:
  // Semi-major axis a ~ 1.36 * R, Semi-minor axis b ~ 0.45 * R, roll = +/-28 deg
  const majorScale = (config.scale || 1.25) * 1.08; // ~1.35x globe radius
  const minorScale = majorScale * 0.33; // ~0.45x globe radius

  const roll1 = config.rollAngles ? config.rollAngles[0] : -28;
  const roll2 = config.rollAngles ? config.rollAngles[1] : 28;

  const orbits: OrbitDefinition[] = [
    // Ring 1: Slanted at -28 deg
    {
      semiMajorScale: majorScale,
      semiMinorScale: minorScale,
      rollDeg: roll1,
      colorStart: config.ring1ColorStart,
      colorEnd: config.ring1ColorEnd,
    },
    // Ring 2: Slanted at +28 deg (mirrored across horizontal axis)
    {
      semiMajorScale: majorScale,
      semiMinorScale: minorScale,
      rollDeg: roll2,
      colorStart: config.ring2ColorStart,
      colorEnd: config.ring2ColorEnd,
    },
  ];

  for (let ringIdx = 0; ringIdx < orbits.length; ringIdx++) {
    renderSingleOrbit(
      ctx,
      centerX,
      centerY,
      globeRadius,
      orbits[ringIdx],
      config,
      timeSeconds,
      layer,
      ringIdx
    );
  }
}

function renderSingleOrbit(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  globeRadius: number,
  orbit: OrbitDefinition,
  config: OrbitConfig,
  timeSeconds: number,
  layer: 'rear' | 'front',
  ringIdx: number
): void {
  const a = globeRadius * orbit.semiMajorScale;
  const b = globeRadius * orbit.semiMinorScale;

  // Inclination out of screen plane satisfying cos(i) = b / a
  const cosInc = Math.min(1.0, b / a);
  const sinInc = Math.sqrt(Math.max(0, 1 - cosInc * cosInc));

  const rollRad = (orbit.rollDeg * Math.PI) / 180;
  const cosRoll = Math.cos(rollRad);
  const sinRoll = Math.sin(rollRad);

  // Major axis orientation coordinates for gradient mapping
  const gradStartX = centerX - a * cosRoll;
  const gradStartY = centerY - a * sinRoll;
  const gradEndX = centerX + a * cosRoll;
  const gradEndY = centerY + a * sinRoll;

  ctx.save();

  const globeRadiusSq = globeRadius * globeRadius;
  const step = (Math.PI * 2) / RING_SAMPLES;

  // Directional drift for subtle continuous ring rotation
  const drift = config.animate ? timeSeconds * config.speed * (ringIdx === 0 ? 0.2 : -0.2) : 0;

  if (layer === 'rear') {
    // REAR LAYER: Draw the 4 outer lobes looping in space behind the globe
    ctx.lineWidth = config.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = orbit.colorStart; // Deep institutional navy
    ctx.globalAlpha = Math.max(0, Math.min(1, config.opacity * 0.85));

    let pathActive = false;

    for (let s = 0; s <= RING_SAMPLES; s++) {
      const t = s * step + drift;
      const u = a * Math.cos(t);
      const v = b * Math.sin(t);
      const z = a * Math.sin(t) * sinInc;

      const sx = centerX + (u * cosRoll - v * sinRoll);
      const sy = centerY + (u * sinRoll + v * cosRoll);

      const isRear = z < 0;
      const distSq = (sx - centerX) * (sx - centerX) + (sy - centerY) * (sy - centerY);
      const isVisibleOutside = isRear && distSq >= globeRadiusSq;

      if (isVisibleOutside) {
        if (!pathActive) {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          pathActive = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      } else {
        if (pathActive) {
          ctx.stroke();
          pathActive = false;
        }
      }
    }

    if (pathActive) {
      ctx.stroke();
    }
  } else {
    // FRONT LAYER: Draw the luminous front arcs crossing in an 'X' across the globe face

    // 1. Subtle dark contrast under-stroke to ensure crisp outline over light land particles
    ctx.lineWidth = config.strokeWidth + 1.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(7, 18, 43, 0.45)';
    ctx.globalAlpha = Math.min(1.0, config.opacity * 0.9);

    let pathActive = false;

    for (let s = 0; s <= RING_SAMPLES; s++) {
      const t = s * step + drift;
      const u = a * Math.cos(t);
      const v = b * Math.sin(t);
      const z = a * Math.sin(t) * sinInc;

      const sx = centerX + (u * cosRoll - v * sinRoll);
      const sy = centerY + (u * sinRoll + v * cosRoll);

      if (z >= 0) {
        if (!pathActive) {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          pathActive = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      } else {
        if (pathActive) {
          ctx.stroke();
          pathActive = false;
        }
      }
    }

    if (pathActive) {
      ctx.stroke();
    }

    // 2. Main luminous front stroke (with bright white/gold central highlight matching the logo)
    const frontGrad = ctx.createLinearGradient(gradStartX, gradStartY, gradEndX, gradEndY);
    frontGrad.addColorStop(0, orbit.colorStart); // Navy at outer edges
    frontGrad.addColorStop(0.35, '#FFFFFF'); // Luminous white highlight near intersection
    frontGrad.addColorStop(0.5, '#F4D35E'); // Radiant warm gold at center intersection
    frontGrad.addColorStop(0.65, '#FFFFFF'); // Luminous white highlight
    frontGrad.addColorStop(1, orbit.colorStart); // Navy at outer edges

    ctx.lineWidth = config.strokeWidth;
    ctx.strokeStyle = frontGrad;
    ctx.globalAlpha = Math.min(1.0, config.opacity * 1.3);

    pathActive = false;

    for (let s = 0; s <= RING_SAMPLES; s++) {
      const t = s * step + drift;
      const u = a * Math.cos(t);
      const v = b * Math.sin(t);
      const z = a * Math.sin(t) * sinInc;

      const sx = centerX + (u * cosRoll - v * sinRoll);
      const sy = centerY + (u * sinRoll + v * cosRoll);

      if (z >= 0) {
        if (!pathActive) {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          pathActive = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      } else {
        if (pathActive) {
          ctx.stroke();
          pathActive = false;
        }
      }
    }

    if (pathActive) {
      ctx.stroke();
    }
  }

  // 3. Circling orbital satellite / node that travels continuously along each ring
  if (config.circling) {
    const angularSpeed = config.speed * 3.6 + 0.20; // smooth ~25-30s per full cycle
    const dir = ringIdx === 0 ? 1 : -1;
    const phaseOffset = ringIdx * Math.PI * 0.55;
    const tOrb = timeSeconds * angularSpeed * dir + phaseOffset;

    const uOrb = a * Math.cos(tOrb);
    const vOrb = b * Math.sin(tOrb);
    const zOrb = a * Math.sin(tOrb) * sinInc;

    const sx = centerX + (uOrb * cosRoll - vOrb * sinRoll);
    const sy = centerY + (uOrb * sinRoll + vOrb * cosRoll);

    const isFront = zOrb >= 0;
    const distSq = (sx - centerX) * (sx - centerX) + (sy - centerY) * (sy - centerY);
    const isVisibleRear = !isFront && distSq >= globeRadiusSq;

    const shouldDrawNode = layer === 'front' ? isFront : isVisibleRear;

    if (shouldDrawNode) {
      const nodeColor = layer === 'front' ? '#FFFFFF' : orbit.colorStart;
      const baseAlpha = layer === 'front' ? Math.min(1.0, config.opacity * 1.6) : config.opacity * 0.7;

      // Outer soft aura
      ctx.globalAlpha = baseAlpha * 0.35;
      ctx.fillStyle = layer === 'front' ? '#F4D35E' : orbit.colorStart;
      ctx.beginPath();
      ctx.arc(sx, sy, config.strokeWidth * 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Core particle
      ctx.globalAlpha = baseAlpha;
      ctx.fillStyle = nodeColor;
      ctx.beginPath();
      ctx.arc(sx, sy, config.strokeWidth * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
