import React from 'react';

/**
 * Color variant classification for particles
 */
export type ParticleColorVariant = 'primary' | 'secondary' | 'subtle';

/**
 * Pre-computed particle data cached across frames
 */
export interface GlobeParticle {
  /** Latitude in radians (-pi/2 to pi/2) */
  lat: number;
  /** Longitude in radians (-pi to pi) */
  lon: number;
  /** Latitude in degrees (-90 to 90) */
  latDeg: number;
  /** Longitude in degrees (-180 to 180) */
  lonDeg: number;
  /** Pre-calculated sine of latitude */
  sinLat: number;
  /** Pre-calculated cosine of latitude */
  cosLat: number;
  /** True if particle is on land, false if in ocean */
  isLand: boolean;
  /** Subtle color variant (primary, secondary, subtle) */
  variant: ParticleColorVariant;
  /** Subtle individual size multiplier (0.85 - 1.15) */
  sizeFactor: number;
  /** Subtle individual opacity multiplier (0.8 - 1.1) */
  opacityFactor: number;
}

/**
 * Projected 2D screen particle ready for rendering
 */
export interface ProjectedParticle {
  /** Screen X coordinate in CSS pixels */
  x: number;
  /** Screen Y coordinate in CSS pixels */
  y: number;
  /** Depth value (z-coordinate, 0 at horizon to 1 at front center) */
  z: number;
  /** Calculated screen radius in CSS pixels */
  radius: number;
  /** Calculated screen opacity (0 - 1) */
  opacity: number;
  /** CSS color string */
  color: string;
}

/**
 * Bounding box for fast spatial rejection [minLon, minLat, maxLon, maxLat]
 */
export type BoundingBox = [number, number, number, number];

/**
 * Polygon structure with precomputed bounding box
 */
export interface LandPolygon {
  bbox: BoundingBox;
  exterior: [number, number][];
  holes: [number, number][][];
}

/**
 * Orbital ring configuration
 */
export interface OrbitConfig {
  /** Whether orbital rings are rendered */
  show: boolean;
  /** Color mode: 'gradient' or 'monochrome' */
  colorMode: 'gradient' | 'monochrome';
  /** Base opacity of rings (0 to 1) */
  opacity: number;
  /** Stroke width in CSS pixels */
  strokeWidth: number;
  /** Scale factor relative to globe radius (default ~1.25) */
  scale: number;
  /** Inclination angles in degrees for [Ring1, Ring2] */
  inclinations: [number, number];
  /** Planar roll angles in degrees for [Ring1, Ring2] (default [-32, 32] forming the X-cross) */
  rollAngles: [number, number];
  /** Whether orbital rings rotate subtly */
  animate: boolean;
  /** Whether subtle orbital satellite nodes circle along each ring */
  circling: boolean;
  /** Speed of subtle orbital drift (radians per second) */
  speed: number;
  /** Ring 1 gradient start color */
  ring1ColorStart: string;
  /** Ring 1 gradient end color */
  ring1ColorEnd: string;
  /** Ring 2 gradient start color */
  ring2ColorStart: string;
  /** Ring 2 gradient end color */
  ring2ColorEnd: string;
}

/**
 * Color palette configuration for the globe
 */
export interface GlobeColorPalette {
  oceanPrimary: string;
  oceanSecondary: string;
  oceanSubtle: string;
  landPrimary: string;
  landSecondary: string;
  landSubtle: string;
}

/**
 * Public props for the ParticleGlobe component
 */
export interface ParticleGlobeProps {
  // Dimensions & Positioning
  /** CSS width of the globe container. Default: '100%' */
  width?: number | string;
  /** CSS height of the globe container. Default: '500px' */
  height?: number | string;
  /** Additional CSS class name for container */
  className?: string;
  /** Additional inline styles for container */
  style?: React.CSSProperties;
  /** Scale factor for the globe relative to container half-extent. Default: 0.72 */
  globeScale?: number;
  /** Horizontal offset of the globe center in CSS pixels (positive = right). Default: 0 */
  globeOffsetX?: number;
  /** Vertical offset of the globe center in CSS pixels (positive = down). Default: 0 */
  globeOffsetY?: number;

  // Globe Configuration
  /** Particle density multiplier (0.3 to 2.5). Default: 1.0 (~3200 total particles) */
  particleDensity?: number;
  /** Base particle radius in CSS pixels. Default: 1.5 */
  particleSize?: number;
  /** Continuous horizontal rotation speed (revolutions per minute, or relative multiplier). Default: 0.35 */
  rotationSpeed?: number;
  /** Rotation direction. 'counterclockwise' mimics natural Earth eastward rotation. Default: 'counterclockwise' */
  rotationDirection?: 'clockwise' | 'counterclockwise';
  /** Initial rotation angle in degrees. Default: 0 */
  initialRotation?: number;

  // Colors & Appearance
  /** Ocean primary particle color. Default: '#174B9A' */
  oceanColor?: string;
  /** Ocean secondary particle color. Default: '#245DAA' */
  oceanSecondaryColor?: string;
  /** Ocean subtle particle color. Default: '#6F91C5' */
  oceanSubtleColor?: string;
  /** Land primary particle color. Default: '#D6AD32' */
  landColor?: string;
  /** Land secondary particle color. Default: '#E4C45F' */
  landSecondaryColor?: string;
  /** Land subtle particle color. Default: '#B99128' */
  landSubtleColor?: string;
  /** Base ocean particle opacity. Default: 0.70 */
  oceanOpacity?: number;
  /** Base land particle opacity. Default: 0.88 */
  landOpacity?: number;

  // Orbital Ring System
  /** Whether to show the two orbital rings. Default: true */
  showOrbits?: boolean;
  /** Color mode for orbital rings: 'gradient' or 'monochrome'. Default: 'gradient' */
  orbitColorMode?: 'gradient' | 'monochrome';
  /** Opacity of orbital rings (0 to 1). Default: 0.35 */
  orbitOpacity?: number;
  /** Stroke width of orbital rings in CSS pixels. Default: 1.2 */
  orbitStrokeWidth?: number;
  /** Scale factor of orbital rings relative to globe radius. Default: 1.25 */
  orbitScale?: number;
  /** Custom inclination angles [Ring1, Ring2] in degrees. Default: [28, 28] */
  orbitInclination?: [number, number];
  /** Custom roll angles [Ring1, Ring2] in degrees for the X-cross formation. Default: [-32, 32] */
  orbitRoll?: [number, number];
  /** Whether the orbital rings animate with a subtle drift or circling motion. Default: true */
  orbitAnimation?: boolean;
  /** Whether subtle orbital satellite nodes circle along the X-rings around the globe. Default: true */
  orbitCircling?: boolean;
  /** Subtle orbital drift speed multiplier. Default: 0.05 */
  orbitSpeed?: number;
  /** Ring 1 gradient start color. Default: '#174B9A' */
  orbit1ColorStart?: string;
  /** Ring 1 gradient end color. Default: '#D6AD32' */
  orbit1ColorEnd?: string;
  /** Ring 2 gradient start color. Default: '#D6AD32' */
  orbit2ColorStart?: string;
  /** Ring 2 gradient end color. Default: '#174B9A' */
  orbit2ColorEnd?: string;

  // Animation & Performance
  /** Whether the globe animation is running. Default: true */
  animate?: boolean;
  /** Automatically pause animation when the browser tab is hidden. Default: true */
  autoPause?: boolean;
  /** Behavior when the user has enabled prefers-reduced-motion: 'pause' | 'slow' | 'ignore'. Default: 'pause' */
  reducedMotionBehavior?: 'pause' | 'slow' | 'ignore';
  /** Maximum rendering frame rate (e.g. 60, 30, or undefined for unconstrained). Default: 60 */
  frameRateLimit?: number;

  // Background & Atmosphere
  /** Background color or CSS value for container. Default: 'transparent' */
  background?: string;
  /** Whether to render a subtle dark spherical atmosphere disk. Default: true */
  atmosphereEnabled?: boolean;
  /** Opacity of the subtle atmosphere / globe disk (0 to 1). Default: 0.25 */
  atmosphereOpacity?: number;
  /** Atmosphere subtle glow color. Default: '#174B9A' */
  atmosphereColor?: string;

  // Accessibility & Callbacks
  /** Accessible label for the canvas element. Default: 'Interactive 2D animated particle globe' */
  ariaLabel?: string;
  /** Callback fired when canvas and geographic data are initialized and ready */
  onReady?: () => void;
  /** Callback fired if an initialization error occurs */
  onError?: (error: Error) => void;
}
