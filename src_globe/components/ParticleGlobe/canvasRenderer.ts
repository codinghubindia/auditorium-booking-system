import { ProjectedParticle, OrbitConfig } from './ParticleGlobe.types';
import { renderOrbitLayer } from './orbitRenderer';

export interface CanvasRenderPipelineOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  centerX: number;
  centerY: number;
  globeRadius: number;
  projectedParticles: ProjectedParticle[];
  orbitConfig: OrbitConfig;
  timeSeconds: number;
  atmosphereEnabled: boolean;
  atmosphereOpacity: number;
  atmosphereColor: string;
  globeBaseColor?: string;
  background?: string;
}

/**
 * Executes a complete frame rendering pass for the Particle Globe.
 * Coordinates background, atmospheric halo, rear orbits, particles, and front orbits.
 */
export function renderCanvasFrame(options: CanvasRenderPipelineOptions): void {
  const {
    ctx,
    width,
    height,
    dpr,
    centerX,
    centerY,
    globeRadius,
    projectedParticles,
    orbitConfig,
    timeSeconds,
    atmosphereEnabled,
    atmosphereOpacity,
    atmosphereColor,
    globeBaseColor = 'rgba(10, 25, 50, 0.4)',
    background,
  } = options;

  // Set transform for High-DPI screens
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Clear previous frame
  ctx.clearRect(0, 0, width, height);

  // Optional background fill
  if (background && background !== 'transparent') {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }

  // 1. Render subtle atmospheric disk and limb glow
  if (atmosphereEnabled && atmosphereOpacity > 0.001 && globeRadius > 0) {
    renderAtmosphere(
      ctx,
      centerX,
      centerY,
      globeRadius,
      atmosphereOpacity,
      atmosphereColor,
      globeBaseColor
    );
  }

  // 2. Render rear orbital segments (passing behind the globe)
  renderOrbitLayer({
    ctx,
    centerX,
    centerY,
    globeRadius,
    config: orbitConfig,
    timeSeconds,
    layer: 'rear',
  });

  // 3. Render globe particles (both land and ocean)
  renderParticles(ctx, projectedParticles);

  // 4. Render front orbital segments (passing in front of the globe)
  renderOrbitLayer({
    ctx,
    centerX,
    centerY,
    globeRadius,
    config: orbitConfig,
    timeSeconds,
    layer: 'front',
  });
}

/**
 * Draws a subtle, institutional-grade atmospheric backdrop and limb gradient
 */
function renderAtmosphere(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
  opacity: number,
  glowColor: string,
  baseColor: string
): void {
  ctx.save();

  // Subtle interior dark backing disk to give globe solid depth
  ctx.globalAlpha = Math.min(1.0, opacity * 0.7);
  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();

  // Soft atmospheric rim gradient around the silhouette
  const rimGradient = ctx.createRadialGradient(
    centerX,
    centerY,
    radius * 0.88,
    centerX,
    centerY,
    radius * 1.04
  );
  rimGradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rimGradient.addColorStop(0.7, glowColor);
  rimGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.globalAlpha = Math.min(1.0, opacity * 0.45);
  ctx.fillStyle = rimGradient;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 1.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws all visible hemisphere particles with depth-adjusted size and opacity
 */
function renderParticles(
  ctx: CanvasRenderingContext2D,
  particles: ProjectedParticle[]
): void {
  const count = particles.length;
  if (count === 0) return;

  ctx.save();

  for (let i = 0; i < count; i++) {
    const p = particles[i];

    ctx.globalAlpha = p.opacity;
    ctx.fillStyle = p.color;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
