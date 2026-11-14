import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  ParticleGlobeProps,
  GlobeColorPalette,
  OrbitConfig,
  LandPolygon,
} from './ParticleGlobe.types';
import { parseGeoJSONPolygons, degToRad } from './geographicUtils';
import { generateGlobeParticles } from './particleGenerator';
import { projectParticles } from './projection';
import { renderCanvasFrame } from './canvasRenderer';
import { AnimationController } from './animationController';
import landGeoJson from './data/landData';
import './ParticleGlobe.css';

// Default Institutional Brand Palette
const DEFAULT_PALETTE: GlobeColorPalette = {
  oceanPrimary: '#174B9A',
  oceanSecondary: '#245DAA',
  oceanSubtle: '#6F91C5',
  landPrimary: '#D6AD32',
  landSecondary: '#E4C45F',
  landSubtle: '#B99128',
};

// Cached parsed land polygons so multiple globe instances don't re-parse GeoJSON
let cachedLandPolygons: LandPolygon[] | null = null;

function getParsedLandPolygons(): LandPolygon[] {
  if (!cachedLandPolygons) {
    cachedLandPolygons = parseGeoJSONPolygons(landGeoJson);
  }
  return cachedLandPolygons;
}

/**
 * ParticleGlobe
 *
 * A reusable, production-ready 2D animated particle globe component
 * rendering a geographically accurate Earth with HTML Canvas 2D.
 */
export const ParticleGlobe: React.FC<ParticleGlobeProps> = ({
  // Dimensions & Positioning
  width = '100%',
  height = '500px',
  className = '',
  style,
  globeScale = 0.72,
  globeOffsetX = 0,
  globeOffsetY = 0,

  // Globe Configuration
  particleDensity = 1.0,
  particleSize = 1.5,
  rotationSpeed = 0.35,
  rotationDirection = 'counterclockwise',
  initialRotation = 78,

  // Colors & Appearance
  oceanColor,
  oceanSecondaryColor,
  oceanSubtleColor,
  landColor,
  landSecondaryColor,
  landSubtleColor,
  oceanOpacity = 0.70,
  landOpacity = 0.88,

  // Orbital Ring System
  showOrbits = true,
  orbitColorMode = 'gradient',
  orbitOpacity = 0.40,
  orbitStrokeWidth = 1.4,
  orbitScale = 1.25,
  orbitInclination = [28, 28],
  orbitRoll = [-28, 28],
  orbitAnimation = true,
  orbitCircling = true,
  orbitSpeed = 0.05,
  orbit1ColorStart,
  orbit1ColorEnd,
  orbit2ColorStart,
  orbit2ColorEnd,

  // Animation & Performance
  animate = true,
  autoPause = true,
  reducedMotionBehavior = 'pause',
  frameRateLimit = 60,

  // Background & Atmosphere
  background = 'transparent',
  atmosphereEnabled = true,
  atmosphereOpacity = 0.25,
  atmosphereColor,

  // Accessibility & Callbacks
  ariaLabel = 'Interactive 2D animated particle globe',
  onReady,
  onError,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasError, setHasError] = useState(false);

  // Mutable animation state references to avoid unnecessary re-renders
  const rotationAngleRef = useRef<number>(degToRad(initialRotation));
  const timeSecondsRef = useRef<number>(0);
  const animControllerRef = useRef<AnimationController | null>(null);
  const dimensionsRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 0,
    height: 0,
    dpr: 1,
  });

  // Compose active color palette
  const activePalette = useMemo<GlobeColorPalette>(() => {
    return {
      oceanPrimary: oceanColor || DEFAULT_PALETTE.oceanPrimary,
      oceanSecondary: oceanSecondaryColor || DEFAULT_PALETTE.oceanSecondary,
      oceanSubtle: oceanSubtleColor || DEFAULT_PALETTE.oceanSubtle,
      landPrimary: landColor || DEFAULT_PALETTE.landPrimary,
      landSecondary: landSecondaryColor || DEFAULT_PALETTE.landSecondary,
      landSubtle: landSubtleColor || DEFAULT_PALETTE.landSubtle,
    };
  }, [
    oceanColor,
    oceanSecondaryColor,
    oceanSubtleColor,
    landColor,
    landSecondaryColor,
    landSubtleColor,
  ]);

  // Compose orbital configuration
  const activeOrbitConfig = useMemo<OrbitConfig>(() => {
    return {
      show: showOrbits,
      colorMode: orbitColorMode,
      opacity: orbitOpacity,
      strokeWidth: orbitStrokeWidth,
      scale: orbitScale,
      inclinations: orbitInclination,
      rollAngles: orbitRoll,
      animate: orbitAnimation,
      circling: orbitCircling,
      speed: orbitSpeed,
      ring1ColorStart: orbit1ColorStart || activePalette.oceanPrimary,
      ring1ColorEnd: orbit1ColorEnd || activePalette.landPrimary,
      ring2ColorStart: orbit2ColorStart || activePalette.landPrimary,
      ring2ColorEnd: orbit2ColorEnd || activePalette.oceanPrimary,
    };
  }, [
    showOrbits,
    orbitColorMode,
    orbitOpacity,
    orbitStrokeWidth,
    orbitScale,
    orbitInclination,
    orbitRoll,
    orbitAnimation,
    orbitCircling,
    orbitSpeed,
    orbit1ColorStart,
    orbit1ColorEnd,
    orbit2ColorStart,
    orbit2ColorEnd,
    activePalette,
  ]);

  // Get cached geographical land polygons
  const landPolygons = useMemo(() => {
    try {
      return getParsedLandPolygons();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      onError?.(error);
      setHasError(true);
      return [];
    }
  }, [onError]);

  // Generate particles based on density (cached across frames)
  const particles = useMemo(() => {
    if (landPolygons.length === 0) return [];
    try {
      return generateGlobeParticles(landPolygons, particleDensity);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      onError?.(error);
      setHasError(true);
      return [];
    }
  }, [landPolygons, particleDensity, onError]);

  // Render a single frame
  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: containerWidth, height: containerHeight, dpr } = dimensionsRef.current;
    if (containerWidth <= 0 || containerHeight <= 0) return;

    // Calculate globe geometry
    const minExtent = Math.min(containerWidth, containerHeight);
    const globeRadius = Math.max(10, (minExtent / 2) * globeScale);
    const centerX = containerWidth / 2 + globeOffsetX;
    const centerY = containerHeight / 2 + globeOffsetY;

    // Project 3D particles to 2D
    const projectedParticles = projectParticles({
      particles,
      rotationAngle: rotationAngleRef.current,
      centerX,
      centerY,
      globeRadius,
      baseParticleSize: particleSize,
      palette: activePalette,
      oceanOpacity,
      landOpacity,
    });

    // Render pipeline
    renderCanvasFrame({
      ctx,
      width: containerWidth,
      height: containerHeight,
      dpr,
      centerX,
      centerY,
      globeRadius,
      projectedParticles,
      orbitConfig: activeOrbitConfig,
      timeSeconds: timeSecondsRef.current,
      atmosphereEnabled,
      atmosphereOpacity,
      atmosphereColor: atmosphereColor || activePalette.oceanPrimary,
      background,
    });
  }, [
    particles,
    globeScale,
    globeOffsetX,
    globeOffsetY,
    particleSize,
    activePalette,
    oceanOpacity,
    landOpacity,
    activeOrbitConfig,
    atmosphereEnabled,
    atmosphereOpacity,
    atmosphereColor,
    background,
  ]);

  // Setup ResizeObserver and Canvas dimensions
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateDimensions = () => {
      const rect = container.getBoundingClientRect();
      const cssWidth = Math.max(0, Math.floor(rect.width));
      const cssHeight = Math.max(0, Math.floor(rect.height));

      // Device Pixel Ratio capped at 2 for performance on ultra-high-res screens
      const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

      dimensionsRef.current = {
        width: cssWidth,
        height: cssHeight,
        dpr,
      };

      // Set hardware pixel buffer dimensions
      canvas.width = cssWidth * dpr;
      canvas.height = cssHeight * dpr;

      // Draw immediately on resize
      drawFrame();
    };

    updateDimensions();

    const resizeObserver = new ResizeObserver(() => {
      updateDimensions();
    });

    resizeObserver.observe(container);

    onReady?.();

    return () => {
      resizeObserver.disconnect();
    };
  }, [drawFrame, onReady]);

  // Setup animation loop controller
  useEffect(() => {
    if (!animate) {
      animControllerRef.current?.stop();
      drawFrame();
      return;
    }

    // Angular velocity: 0.35 default speed maps to ~72 seconds per full revolution
    const speedRadPerSec = rotationSpeed * 0.25;
    const dirFactor = rotationDirection === 'clockwise' ? -1 : 1;

    const controller = new AnimationController({
      autoPause,
      reducedMotionBehavior,
      frameRateLimit,
      onTick: (deltaSeconds, totalTime) => {
        rotationAngleRef.current += speedRadPerSec * deltaSeconds * dirFactor;
        timeSecondsRef.current = totalTime;
        drawFrame();
      },
    });

    animControllerRef.current = controller;
    controller.start();

    return () => {
      controller.destroy();
      animControllerRef.current = null;
    };
  }, [
    animate,
    rotationSpeed,
    rotationDirection,
    autoPause,
    reducedMotionBehavior,
    frameRateLimit,
    drawFrame,
  ]);

  // Redraw when non-animated visual props change
  useEffect(() => {
    if (!animate) {
      drawFrame();
    }
  }, [animate, drawFrame]);

  if (hasError) {
    return (
      <div
        className={`particle-globe-container ${className}`}
        style={{ width, height, background, ...style }}
        role="region"
        aria-label={ariaLabel}
      >
        <div className="particle-globe-fallback">
          <span>Unable to render particle globe</span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`particle-globe-container ${className}`}
      style={{
        width,
        height,
        background,
        ...style,
      }}
    >
      <canvas
        ref={canvasRef}
        className="particle-globe-canvas"
        role="img"
        aria-label={ariaLabel}
      />
    </div>
  );
};

export default ParticleGlobe;
