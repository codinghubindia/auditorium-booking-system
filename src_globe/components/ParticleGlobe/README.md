# ParticleGlobe

A high-performance, plug-and-play **2D Animated Particle Globe** component for React and TypeScript.

Renders a geographically recognizable spherical Earth using small circular particles on the HTML Canvas 2D API, complete with dual inclined orbital rings, orthographic projection, and depth-based size/opacity cueing.

Designed with an elegant, minimal, and institutional aesthetic suitable for premium enterprise dashboards, scientific visualizations, editorial heroes, and global data products.

---

## Key Features

- **HTML Canvas 2D Native**: No Three.js, WebGL, WebGPU, SVG, or heavy 3D engine overhead.
- **Geographically Accurate**: Accurate continent boundaries derived from Natural Earth 110m land polygons.
- **Zero Runtime Network Requests**: Includes lightweight pre-processed GeoJSON locally (~75KB).
- **Uniform Spherical Distribution**: Uses the Fibonacci sphere algorithm to distribute particles without polar clustering.
- **Orthographic 3D Projection**: True spherical geometry with horizon culling (far side is hidden) and spherical depth cueing.
- **Dual Orbital Rings**: Two elegant, inclined elliptical rings with blue-to-gold linear gradients and front/rear 3D occlusion around the globe.
- **Responsive & DPR-Aware**: Automatically scales to parent container with devicePixelRatio scaling capped for optimal performance.
- **Accessibility & Battery Friendly**: Auto-pauses when browser tabs are hidden, and honors `prefers-reduced-motion`.
- **Completely Self-Contained**: Component-scoped CSS, no global CSS selectors or external CSS dependencies.

---

## Brand Palette

| Feature | Primary | Secondary | Subtle |
| :--- | :--- | :--- | :--- |
| **Ocean** | `#174B9A` (Institutional Navy) | `#245DAA` | `#6F91C5` |
| **Land** | `#D6AD32` (Muted Warm Gold) | `#E4C45F` | `#B99128` |
| **Orbit 1** | `#174B9A` &rarr; `#D6AD32` | — | — |
| **Orbit 2** | `#D6AD32` &rarr; `#174B9A` | — | — |

---

## Installation

### Copy Component Folder
Copy the `src/components/ParticleGlobe` directory into your project:

```bash
cp -r src/components/ParticleGlobe /path/to/your/react-app/src/components/
```

### Peer Dependencies
Only standard React is required:
```json
{
  "dependencies": {
    "react": "^18.0.0 || ^19.0.0",
    "react-dom": "^18.0.0 || ^19.0.0"
  }
}
```

---

## Quick Start

```tsx
import React from 'react';
import { ParticleGlobe } from './components/ParticleGlobe';

export const GlobalHero: React.FC = () => {
  return (
    <div style={{ width: '100%', height: '500px' }}>
      <ParticleGlobe
        globeScale={0.72}
        rotationSpeed={0.35}
        showOrbits={true}
        animate={true}
      />
    </div>
  );
};
```

---

## Component API Reference

### Props

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| **Dimensions & Positioning** | | | |
| `width` | `number \| string` | `'100%'` | CSS container width. |
| `height` | `number \| string` | `'500px'` | CSS container height. |
| `className` | `string` | `''` | Additional CSS class name for container. |
| `style` | `React.CSSProperties` | `undefined` | Additional inline styles for container. |
| `globeScale` | `number` | `0.72` | Scale of the globe relative to container half-extent. |
| `globeOffsetX` | `number` | `0` | Center horizontal offset in CSS pixels (positive = right). |
| `globeOffsetY` | `number` | `0` | Center vertical offset in CSS pixels (positive = down). |
| **Globe Configuration** | | | |
| `particleDensity` | `number` | `1.0` | Multiplier for particle count (1.0 &approx; 3,200 points). |
| `particleSize` | `number` | `1.5` | Base particle radius in CSS pixels. |
| `rotationSpeed` | `number` | `0.35` | Rotation speed (~72 seconds per full revolution at 0.35). |
| `rotationDirection` | `'counterclockwise' \| 'clockwise'` | `'counterclockwise'` | Natural Earth eastward rotation is counterclockwise from above North Pole. |
| `initialRotation` | `number` | `0` | Initial longitude rotation in degrees. |
| **Colors & Palette** | | | |
| `oceanColor` | `string` | `'#174B9A'` | Primary color for ocean particles. |
| `oceanSecondaryColor`| `string` | `'#245DAA'` | Secondary color for ocean particles. |
| `oceanSubtleColor` | `string` | `'#6F91C5'` | Subtle accent color for ocean particles. |
| `landColor` | `string` | `'#D6AD32'` | Primary color for continental land particles. |
| `landSecondaryColor` | `string` | `'#E4C45F'` | Secondary color for continental land particles. |
| `landSubtleColor` | `string` | `'#B99128'` | Subtle accent color for continental land particles. |
| `oceanOpacity` | `number` | `0.70` | Base opacity for ocean particles (0 to 1). |
| `landOpacity` | `number` | `0.88` | Base opacity for land particles (0 to 1). |
| **Orbital Rings** | | | |
| `showOrbits` | `boolean` | `true` | Whether to display the two elliptical orbital rings. |
| `orbitColorMode` | `'gradient' \| 'monochrome'` | `'gradient'` | Ring color style. |
| `orbitOpacity` | `number` | `0.35` | Stroke opacity for orbital rings (0 to 1). |
| `orbitStrokeWidth` | `number` | `1.2` | Stroke width in CSS pixels. |
| `orbitScale` | `number` | `1.25` | Scale of orbits relative to globe radius. |
| `orbitInclination` | `[number, number]` | `[-22, 34]` | Custom inclination angles for [Ring 1, Ring 2] in degrees. |
| `orbitAnimation` | `boolean` | `false` | Enables very subtle precession drift of rings. |
| `orbitSpeed` | `number` | `0.05` | Drift speed multiplier when `orbitAnimation` is enabled. |
| `orbit1ColorStart` | `string` | `'#174B9A'` | Ring 1 gradient start color. |
| `orbit1ColorEnd` | `string` | `'#D6AD32'` | Ring 1 gradient end color. |
| `orbit2ColorStart` | `string` | `'#D6AD32'` | Ring 2 gradient start color. |
| `orbit2ColorEnd` | `string` | `'#174B9A'` | Ring 2 gradient end color. |
| **Animation & Performance** | | | |
| `animate` | `boolean` | `true` | When `false`, renders a static globe with 0 CPU animation overhead. |
| `autoPause` | `boolean` | `true` | Pauses animation when the document tab is hidden. |
| `reducedMotionBehavior` | `'pause' \| 'slow' \| 'ignore'` | `'pause'` | Respects `prefers-reduced-motion`. |
| `frameRateLimit` | `number` | `60` | Caps rendering frame rate to preserve battery. |
| **Atmosphere & Background** | | | |
| `background` | `string` | `'transparent'`| Canvas background fill style. |
| `atmosphereEnabled` | `boolean` | `true` | Renders a subtle dark backing sphere and soft limb glow. |
| `atmosphereOpacity` | `number` | `0.25` | Opacity of the atmospheric backdrop. |
| `atmosphereColor` | `string` | `'#174B9A'` | Color of atmospheric limb gradient. |
| **Accessibility & Events** | | | |
| `ariaLabel` | `string` | `'...'` | Accessibility label for the canvas element. |
| `onReady` | `() => void` | `undefined` | Callback fired when data and canvas are ready. |
| `onError` | `(err: Error) => void` | `undefined`| Callback fired if initialization fails. |

---

## Realistic Usage Examples

### 1. Minimalist Dark Dashboard Widget
```tsx
import React from 'react';
import { ParticleGlobe } from './components/ParticleGlobe';

export const DashboardGlobeWidget = () => (
  <div className="card" style={{ width: '320px', height: '320px', background: '#0E1726', borderRadius: '12px' }}>
    <h4 style={{ padding: '16px', color: '#9AB0D1' }}>Global Node Distribution</h4>
    <ParticleGlobe
      width="100%"
      height="240px"
      globeScale={0.70}
      particleDensity={0.65}
      particleSize={1.4}
      rotationSpeed={0.25}
      showOrbits={false}
      atmosphereOpacity={0.15}
    />
  </div>
);
```

### 2. Editorial Hero Banner with Offset Positioning
```tsx
import React from 'react';
import { ParticleGlobe } from './components/ParticleGlobe';

export const HeroSection = () => (
  <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', minHeight: '600px', background: '#080D1A' }}>
    <div style={{ padding: '64px', alignSelf: 'center' }}>
      <h1 style={{ fontSize: '42px', color: '#FFFFFF' }}>Planetary Climate Intelligence</h1>
      <p style={{ color: '#9AB0D1', marginTop: '16px' }}>
        Synthesizing continental biosphere indicators into unified global forecasts.
      </p>
    </div>

    {/* Globe is offset +120px to the right to anchor the layout */}
    <ParticleGlobe
      width="100%"
      height="600px"
      globeScale={0.65}
      globeOffsetX={120}
      particleDensity={1.0}
      rotationSpeed={0.30}
      showOrbits={true}
      orbitOpacity={0.35}
    />
  </section>
);
```

### 3. Static High-Resolution Print / PDF Export
```tsx
import React from 'react';
import { ParticleGlobe } from './components/ParticleGlobe';

export const StaticReportFigure = () => (
  <div style={{ width: '480px', height: '480px' }}>
    <ParticleGlobe
      width="100%"
      height="480px"
      globeScale={0.75}
      initialRotation={-30}
      particleDensity={1.2}
      particleSize={1.6}
      animate={false}
      showOrbits={true}
    />
  </div>
);
```

---

## Performance Optimizations

1. **Precomputed Coordinates & Trigonometry**:
   Sine and cosine of latitude are precomputed during initialization. Rotation only calculates $\sin(\lambda + \theta)$ and $\cos(\lambda + \theta)$ per particle.
2. **Ray-Casting Point-in-Polygon with BBox Pre-Filtering**:
   Continent classification occurs once at initialization. 125 bounding boxes reject 98% of ray-casting checks, classifying 3,200 points in &lt;15ms.
3. **Reusable Projection Pool**:
   Screen coordinate projection reuses pre-allocated object memory pools, eliminating frame-by-frame garbage collection pauses.
4. **Visibility & Motion Throttling**:
   Automatically stops animation loops when tabs are hidden (`document.hidden`) or when reduced-motion preferences are enabled.
5. **DPR Capping**:
   Automatically scales for Retina displays but caps at `2.0` to avoid fill-rate bottlenecks on 4K/5K displays.

---

## Dataset Attribution & Licensing

Geographic land boundary data is derived from [Natural Earth](https://www.naturalearthdata.com/) 1:110m Physical Land Polygons.
- **License**: Public Domain (Free for personal, commercial, and institutional use without restrictions).

---

## Browser Support

- Chrome / Chromium 80+
- Firefox 75+
- Safari 13.1+
- Edge 80+
- iOS Safari & Android Chrome
