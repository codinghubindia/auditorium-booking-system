import React, { useState } from 'react';
import { ParticleGlobe } from './components/ParticleGlobe';
import './App.css';

type DemoMode = 'default' | 'minimal' | 'positioning' | 'static' | 'custom-colors' | 'studio';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<DemoMode>('default');

  // Interactive Studio State
  const [studioScale, setStudioScale] = useState<number>(0.74);
  const [studioDensity, setStudioDensity] = useState<number>(1.0);
  const [studioParticleSize, setStudioParticleSize] = useState<number>(1.5);
  const [studioSpeed, setStudioSpeed] = useState<number>(0.35);
  const [studioDirection, setStudioDirection] = useState<'counterclockwise' | 'clockwise'>('counterclockwise');
  const [studioAnimate, setStudioAnimate] = useState<boolean>(true);
  const [studioShowOrbits, setStudioShowOrbits] = useState<boolean>(true);
  const [studioOrbitOpacity, setStudioOrbitOpacity] = useState<number>(0.35);
  const [studioOrbitScale, setStudioOrbitScale] = useState<number>(1.25);
  const [studioOrbitAngle, setStudioOrbitAngle] = useState<number>(28);
  const [studioOrbitCircling, setStudioOrbitCircling] = useState<boolean>(true);
  const [studioOrbitAnimation, setStudioOrbitAnimation] = useState<boolean>(true);
  const [studioAtmosphere, setStudioAtmosphere] = useState<boolean>(true);
  const [studioAtmosphereOpacity, setStudioAtmosphereOpacity] = useState<number>(0.25);
  const [studioOceanColor, setStudioOceanColor] = useState<string>('#174B9A');
  const [studioLandColor, setStudioLandColor] = useState<string>('#D6AD32');
  const [studioOffsetX, setStudioOffsetX] = useState<number>(0);
  const [studioOffsetY, setStudioOffsetY] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const getStudioCode = () => {
    return `<ParticleGlobe
  width="100%"
  height="500px"
  globeScale={${studioScale}}
  globeOffsetX={${studioOffsetX}}
  globeOffsetY={${studioOffsetY}}
  particleDensity={${studioDensity}}
  particleSize={${studioParticleSize}}
  rotationSpeed={${studioSpeed}}
  rotationDirection="${studioDirection}"
  animate={${studioAnimate}}
  oceanColor="${studioOceanColor}"
  landColor="${studioLandColor}"
  showOrbits={${studioShowOrbits}}
  orbitOpacity={${studioOrbitOpacity}}
  orbitScale={${studioOrbitScale}}
  orbitRoll={[-${studioOrbitAngle}, ${studioOrbitAngle}]}
  orbitCircling={${studioOrbitCircling}}
  orbitAnimation={${studioOrbitAnimation}}
  atmosphereEnabled={${studioAtmosphere}}
  atmosphereOpacity={${studioAtmosphereOpacity}}
  background="transparent"
/>`;
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(getStudioCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="demo-root">
      {/* Top Institutional Header */}
      <header className="demo-header">
        <div className="demo-header-inner">
          <div className="demo-brand">
            <span className="demo-brand-tag">HTML CANVAS 2D</span>
            <h1 className="demo-title">ParticleGlobe</h1>
            <p className="demo-subtitle">
              Plug-and-play, geographically accurate 2D animated spherical Earth visualization.
            </p>
          </div>
          <div className="demo-header-meta">
            <div className="meta-badge">
              <span className="meta-dot"></span>
              <span>Pure Canvas 2D</span>
            </div>
            <div className="meta-badge">
              <span>Natural Earth 110m</span>
            </div>
            <div className="meta-badge">
              <span>Zero 3D/WebGL Deps</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="demo-nav" aria-label="Demonstration showcases">
          <button
            className={`demo-tab-btn ${activeTab === 'default' ? 'active' : ''}`}
            onClick={() => setActiveTab('default')}
          >
            Demo 1: Default Globe
          </button>
          <button
            className={`demo-tab-btn ${activeTab === 'minimal' ? 'active' : ''}`}
            onClick={() => setActiveTab('minimal')}
          >
            Demo 2: Minimal Globe
          </button>
          <button
            className={`demo-tab-btn ${activeTab === 'positioning' ? 'active' : ''}`}
            onClick={() => setActiveTab('positioning')}
          >
            Demo 3: Custom Positioning
          </button>
          <button
            className={`demo-tab-btn ${activeTab === 'static' ? 'active' : ''}`}
            onClick={() => setActiveTab('static')}
          >
            Demo 4: Static Globe
          </button>
          <button
            className={`demo-tab-btn ${activeTab === 'custom-colors' ? 'active' : ''}`}
            onClick={() => setActiveTab('custom-colors')}
          >
            Demo 5: Custom Colors
          </button>
          <button
            className={`demo-tab-btn studio-tab-btn ${activeTab === 'studio' ? 'active' : ''}`}
            onClick={() => setActiveTab('studio')}
          >
            Interactive Studio
          </button>
        </nav>
      </header>

      {/* Main Showcase Stage */}
      <main className="demo-main">
        {/* DEMO 1: DEFAULT GLOBE */}
        {activeTab === 'default' && (
          <div className="showcase-card">
            <div className="showcase-intro">
              <div className="showcase-info">
                <h2>Demo 1: Default Institutional Globe</h2>
                <p>
                  Institutional navy blue oceans (<code className="code-pill">#174B9A</code>), muted warm golden continents (<code className="code-pill">#D6AD32</code>),
                  two inclined blue-gold orbital rings in an iconic 'X' crossed formation circling the globe, and smooth horizontal rotation. Orthographic projection with far-side hemisphere culling.
                </p>
              </div>
              <div className="showcase-tags">
                <span className="spec-badge">Density: 1.0 (~3,200 pts)</span>
                <span className="spec-badge">Orbits: Active</span>
                <span className="spec-badge">Rotation: ~72s / rev</span>
              </div>
            </div>

            <div className="globe-viewport default-viewport">
              <ParticleGlobe
                width="100%"
                height="540px"
                globeScale={0.74}
                rotationSpeed={0.35}
                particleDensity={1.0}
                particleSize={1.5}
                oceanColor="#174B9A"
                landColor="#D6AD32"
                showOrbits={true}
                orbitOpacity={0.35}
                orbitStrokeWidth={1.2}
                animate={true}
                background="transparent"
              />
            </div>

            <div className="code-preview">
              <div className="code-preview-header">
                <span>React Component Code</span>
              </div>
              <pre className="code-block">
{`<ParticleGlobe
  width="100%"
  height="540px"
  globeScale={0.74}
  rotationSpeed={0.35}
  particleDensity={1.0}
  particleSize={1.5}
  oceanColor="#174B9A"
  landColor="#D6AD32"
  showOrbits={true}
  orbitOpacity={0.35}
  animate={true}
/>`}
              </pre>
            </div>
          </div>
        )}

        {/* DEMO 2: MINIMAL GLOBE */}
        {activeTab === 'minimal' && (
          <div className="showcase-card">
            <div className="showcase-intro">
              <div className="showcase-info">
                <h2>Demo 2: Minimalist Clean Globe</h2>
                <p>
                  Orbital rings removed (<code className="code-pill">showOrbits={'{false}'}</code>), reduced particle density (<code className="code-pill">particleDensity={'{0.65}'}</code>),
                  and subtle gentle rotation for refined secondary layouts, sidebars, or minimal dark dashboards.
                </p>
              </div>
              <div className="showcase-tags">
                <span className="spec-badge">Density: 0.65 (~2,000 pts)</span>
                <span className="spec-badge">Orbits: None</span>
                <span className="spec-badge">Rotation: Gentle (0.22)</span>
              </div>
            </div>

            <div className="globe-viewport minimal-viewport">
              <ParticleGlobe
                width="100%"
                height="500px"
                globeScale={0.70}
                rotationSpeed={0.22}
                particleDensity={0.65}
                particleSize={1.4}
                oceanColor="#174B9A"
                landColor="#D6AD32"
                showOrbits={false}
                animate={true}
                background="transparent"
              />
            </div>

            <div className="code-preview">
              <div className="code-preview-header">
                <span>React Component Code</span>
              </div>
              <pre className="code-block">
{`<ParticleGlobe
  width="100%"
  height="500px"
  globeScale={0.70}
  rotationSpeed={0.22}
  particleDensity={0.65}
  particleSize={1.4}
  showOrbits={false}
  animate={true}
/>`}
              </pre>
            </div>
          </div>
        )}

        {/* DEMO 3: CUSTOM POSITIONING */}
        {activeTab === 'positioning' && (
          <div className="showcase-card">
            <div className="showcase-intro">
              <div className="showcase-info">
                <h2>Demo 3: Hero Layout with Offset Positioning</h2>
                <p>
                  Demonstrates the globe offset toward the right (<code className="code-pill">globeOffsetX={'{160}'}</code>) with a smaller scale (<code className="code-pill">globeScale={'{0.62}'}</code>).
                  The parent container holds hero editorial typography on the left while the globe anchors the visual weight on the right.
                </p>
              </div>
              <div className="showcase-tags">
                <span className="spec-badge">Offset X: +160px</span>
                <span className="spec-badge">Scale: 0.62</span>
                <span className="spec-badge">Layout: Hero Split</span>
              </div>
            </div>

            <div className="globe-viewport hero-split-viewport">
              {/* Left Hero Editorial Content */}
              <div className="hero-content">
                <span className="hero-eyebrow">GLOBAL OBSERVATION INITIATIVE</span>
                <h3 className="hero-headline">Continuous Earth Monitoring System</h3>
                <p className="hero-text">
                  Processing planetary-scale spatial indices and continental telemetry with high-fidelity orthographic projections in pure Canvas 2D.
                </p>
                <div className="hero-actions">
                  <button className="btn-primary">View Global Data</button>
                  <button className="btn-secondary">Export Report</button>
                </div>
              </div>

              {/* Offset Globe */}
              <ParticleGlobe
                width="100%"
                height="520px"
                globeScale={0.62}
                globeOffsetX={160}
                globeOffsetY={0}
                rotationSpeed={0.30}
                particleDensity={0.9}
                particleSize={1.5}
                showOrbits={true}
                orbitOpacity={0.30}
                animate={true}
                background="transparent"
              />
            </div>

            <div className="code-preview">
              <div className="code-preview-header">
                <span>React Component Code</span>
              </div>
              <pre className="code-block">
{`<div className="hero-container" style={{ position: 'relative' }}>
  <div className="hero-text-content">
    {/* Headline and descriptions */}
  </div>

  <ParticleGlobe
    width="100%"
    height="520px"
    globeScale={0.62}
    globeOffsetX={160}
    rotationSpeed={0.30}
    particleDensity={0.9}
    showOrbits={true}
    background="transparent"
  />
</div>`}
              </pre>
            </div>
          </div>
        )}

        {/* DEMO 4: STATIC GLOBE */}
        {activeTab === 'static' && (
          <div className="showcase-card">
            <div className="showcase-intro">
              <div className="showcase-info">
                <h2>Demo 4: Static Globe (Zero CPU Overhead)</h2>
                <p>
                  Animation is completely disabled (<code className="code-pill">animate={'{false}'}</code>) with initial rotation set to show the Americas and Atlantic (<code className="code-pill">initialRotation={'{45}'}</code>).
                  The component renders exactly one crisp frame with zero continuous requestAnimationFrame execution.
                </p>
              </div>
              <div className="showcase-tags">
                <span className="spec-badge">Animation: Disabled</span>
                <span className="spec-badge">RAF Loops: 0</span>
                <span className="spec-badge">CPU Usage: 0.0%</span>
              </div>
            </div>

            <div className="globe-viewport static-viewport">
              <ParticleGlobe
                width="100%"
                height="500px"
                globeScale={0.72}
                initialRotation={45}
                particleDensity={1.1}
                particleSize={1.6}
                showOrbits={true}
                orbitOpacity={0.32}
                animate={false}
                background="transparent"
              />
            </div>

            <div className="code-preview">
              <div className="code-preview-header">
                <span>React Component Code</span>
              </div>
              <pre className="code-block">
{`<ParticleGlobe
  width="100%"
  height="500px"
  globeScale={0.72}
  initialRotation={45}
  particleDensity={1.1}
  particleSize={1.6}
  showOrbits={true}
  animate={false}
/>`}
              </pre>
            </div>
          </div>
        )}

        {/* DEMO 5: CUSTOM COLORS */}
        {activeTab === 'custom-colors' && (
          <div className="showcase-card">
            <div className="showcase-intro">
              <div className="showcase-info">
                <h2>Demo 5: Custom Palette & Aesthetic</h2>
                <p>
                  Demonstrating theme adaptability with a deep midnight emerald ocean (<code className="code-pill">#0F4C5C</code>) and warm champagne rose-gold continents (<code className="code-pill">#E5B887</code>)
                  with softened orbital ring opacity.
                </p>
              </div>
              <div className="showcase-tags">
                <span className="spec-badge">Ocean: Midnight Emerald</span>
                <span className="spec-badge">Land: Champagne Gold</span>
                <span className="spec-badge">Orbit Opacity: 0.40</span>
              </div>
            </div>

            <div className="globe-viewport custom-colors-viewport">
              <ParticleGlobe
                width="100%"
                height="520px"
                globeScale={0.74}
                rotationSpeed={0.32}
                particleDensity={1.05}
                particleSize={1.5}
                oceanColor="#0F4C5C"
                oceanSecondaryColor="#19647E"
                oceanSubtleColor="#468297"
                landColor="#E5B887"
                landSecondaryColor="#F0D0AA"
                landSubtleColor="#C49A6C"
                showOrbits={true}
                orbitOpacity={0.40}
                orbit1ColorStart="#0F4C5C"
                orbit1ColorEnd="#E5B887"
                orbit2ColorStart="#E5B887"
                orbit2ColorEnd="#0F4C5C"
                animate={true}
                background="transparent"
              />
            </div>

            <div className="code-preview">
              <div className="code-preview-header">
                <span>React Component Code</span>
              </div>
              <pre className="code-block">
{`<ParticleGlobe
  width="100%"
  height="520px"
  globeScale={0.74}
  rotationSpeed={0.32}
  oceanColor="#0F4C5C"
  oceanSecondaryColor="#19647E"
  oceanSubtleColor="#468297"
  landColor="#E5B887"
  landSecondaryColor="#F0D0AA"
  landSubtleColor="#C49A6C"
  showOrbits={true}
  orbitOpacity={0.40}
  orbit1ColorStart="#0F4C5C"
  orbit1ColorEnd="#E5B887"
  orbit2ColorStart="#E5B887"
  orbit2ColorEnd="#0F4C5C"
  animate={true}
/>`}
              </pre>
            </div>
          </div>
        )}

        {/* DEMO 6: INTERACTIVE STUDIO */}
        {activeTab === 'studio' && (
          <div className="showcase-card studio-card">
            <div className="studio-layout">
              {/* Controls Column */}
              <div className="studio-controls-panel">
                <div className="panel-header">
                  <h3>Configuration Controls</h3>
                  <button className="btn-copy-code" onClick={handleCopyCode}>
                    {copied ? '✓ Copied JSX!' : 'Copy React JSX'}
                  </button>
                </div>

                {/* Section: Globe Sizing & Scale */}
                <div className="control-group">
                  <div className="control-group-title">Globe Sizing & Offset</div>
                  <label className="control-field">
                    <span>Globe Scale: {studioScale.toFixed(2)}</span>
                    <input
                      type="range"
                      min="0.3"
                      max="0.95"
                      step="0.02"
                      value={studioScale}
                      onChange={(e) => setStudioScale(parseFloat(e.target.value))}
                    />
                  </label>
                  <label className="control-field">
                    <span>Offset X (px): {studioOffsetX}</span>
                    <input
                      type="range"
                      min="-250"
                      max="250"
                      step="10"
                      value={studioOffsetX}
                      onChange={(e) => setStudioOffsetX(parseInt(e.target.value, 10))}
                    />
                  </label>
                  <label className="control-field">
                    <span>Offset Y (px): {studioOffsetY}</span>
                    <input
                      type="range"
                      min="-150"
                      max="150"
                      step="10"
                      value={studioOffsetY}
                      onChange={(e) => setStudioOffsetY(parseInt(e.target.value, 10))}
                    />
                  </label>
                </div>

                {/* Section: Particle Parameters */}
                <div className="control-group">
                  <div className="control-group-title">Particles & Density</div>
                  <label className="control-field">
                    <span>Density Multiplier: {studioDensity.toFixed(2)} (~{Math.round(3200 * studioDensity)} pts)</span>
                    <input
                      type="range"
                      min="0.3"
                      max="2.0"
                      step="0.05"
                      value={studioDensity}
                      onChange={(e) => setStudioDensity(parseFloat(e.target.value))}
                    />
                  </label>
                  <label className="control-field">
                    <span>Particle Size (px): {studioParticleSize.toFixed(1)}</span>
                    <input
                      type="range"
                      min="0.8"
                      max="3.0"
                      step="0.1"
                      value={studioParticleSize}
                      onChange={(e) => setStudioParticleSize(parseFloat(e.target.value))}
                    />
                  </label>
                </div>

                {/* Section: Rotation & Animation */}
                <div className="control-group">
                  <div className="control-group-title">Rotation & Animation</div>
                  <label className="control-checkbox">
                    <input
                      type="checkbox"
                      checked={studioAnimate}
                      onChange={(e) => setStudioAnimate(e.target.checked)}
                    />
                    <span>Animate Rotation</span>
                  </label>
                  <label className="control-field">
                    <span>Speed Multiplier: {studioSpeed.toFixed(2)}</span>
                    <input
                      type="range"
                      min="0.05"
                      max="1.5"
                      step="0.05"
                      value={studioSpeed}
                      onChange={(e) => setStudioSpeed(parseFloat(e.target.value))}
                    />
                  </label>
                  <label className="control-field">
                    <span>Direction</span>
                    <select
                      value={studioDirection}
                      onChange={(e) => setStudioDirection(e.target.value as any)}
                    >
                      <option value="counterclockwise">Eastward (Natural Earth)</option>
                      <option value="clockwise">Westward (Clockwise)</option>
                    </select>
                  </label>
                </div>

                {/* Section: Orbital Rings */}
                <div className="control-group">
                  <div className="control-group-title">Orbital Rings</div>
                  <label className="control-checkbox">
                    <input
                      type="checkbox"
                      checked={studioShowOrbits}
                      onChange={(e) => setStudioShowOrbits(e.target.checked)}
                    />
                    <span>Show Orbital Rings</span>
                  </label>
                  {studioShowOrbits && (
                    <>
                      <label className="control-field">
                        <span>Orbit Opacity: {studioOrbitOpacity.toFixed(2)}</span>
                        <input
                          type="range"
                          min="0.05"
                          max="0.80"
                          step="0.05"
                          value={studioOrbitOpacity}
                          onChange={(e) => setStudioOrbitOpacity(parseFloat(e.target.value))}
                        />
                      </label>
                      <label className="control-field">
                        <span>Orbit Scale: {studioOrbitScale.toFixed(2)}</span>
                        <input
                          type="range"
                          min="1.05"
                          max="1.50"
                          step="0.05"
                          value={studioOrbitScale}
                          onChange={(e) => setStudioOrbitScale(parseFloat(e.target.value))}
                        />
                      </label>
                      <label className="control-field">
                        <span>X-Cross Angle: ±{studioOrbitAngle}°</span>
                        <input
                          type="range"
                          min="15"
                          max="60"
                          step="1"
                          value={studioOrbitAngle}
                          onChange={(e) => setStudioOrbitAngle(parseInt(e.target.value, 10))}
                        />
                      </label>
                      <label className="control-checkbox">
                        <input
                          type="checkbox"
                          checked={studioOrbitCircling}
                          onChange={(e) => setStudioOrbitCircling(e.target.checked)}
                        />
                        <span>Circling Orbital Satellites</span>
                      </label>
                      <label className="control-checkbox">
                        <input
                          type="checkbox"
                          checked={studioOrbitAnimation}
                          onChange={(e) => setStudioOrbitAnimation(e.target.checked)}
                        />
                        <span>Subtle Ring Drift</span>
                      </label>
                    </>
                  )}
                </div>

                {/* Section: Palette & Atmosphere */}
                <div className="control-group">
                  <div className="control-group-title">Palette & Atmosphere</div>
                  <div className="color-row">
                    <label className="color-field">
                      <span>Ocean Primary</span>
                      <div className="color-input-wrapper">
                        <input
                          type="color"
                          value={studioOceanColor}
                          onChange={(e) => setStudioOceanColor(e.target.value)}
                        />
                        <span>{studioOceanColor}</span>
                      </div>
                    </label>
                    <label className="color-field">
                      <span>Land Primary</span>
                      <div className="color-input-wrapper">
                        <input
                          type="color"
                          value={studioLandColor}
                          onChange={(e) => setStudioLandColor(e.target.value)}
                        />
                        <span>{studioLandColor}</span>
                      </div>
                    </label>
                  </div>
                  <label className="control-checkbox">
                    <input
                      type="checkbox"
                      checked={studioAtmosphere}
                      onChange={(e) => setStudioAtmosphere(e.target.checked)}
                    />
                    <span>Atmospheric Disk & Limb Glow</span>
                  </label>
                  {studioAtmosphere && (
                    <label className="control-field">
                      <span>Atmosphere Opacity: {studioAtmosphereOpacity.toFixed(2)}</span>
                      <input
                        type="range"
                        min="0.05"
                        max="0.60"
                        step="0.05"
                        value={studioAtmosphereOpacity}
                        onChange={(e) => setStudioAtmosphereOpacity(parseFloat(e.target.value))}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Live Canvas Viewport Column */}
              <div className="studio-viewport-col">
                <div className="globe-viewport studio-viewport">
                  <ParticleGlobe
                    width="100%"
                    height="580px"
                    globeScale={studioScale}
                    globeOffsetX={studioOffsetX}
                    globeOffsetY={studioOffsetY}
                    particleDensity={studioDensity}
                    particleSize={studioParticleSize}
                    rotationSpeed={studioSpeed}
                    rotationDirection={studioDirection}
                    animate={studioAnimate}
                    oceanColor={studioOceanColor}
                    landColor={studioLandColor}
                    showOrbits={studioShowOrbits}
                    orbitOpacity={studioOrbitOpacity}
                    orbitScale={studioOrbitScale}
                    orbitRoll={[-studioOrbitAngle, studioOrbitAngle]}
                    orbitCircling={studioOrbitCircling}
                    orbitAnimation={studioOrbitAnimation}
                    atmosphereEnabled={studioAtmosphere}
                    atmosphereOpacity={studioAtmosphereOpacity}
                    background="transparent"
                  />
                </div>

                <div className="code-preview">
                  <div className="code-preview-header">
                    <span>Generated React Component JSX</span>
                    <button className="btn-copy-sm" onClick={handleCopyCode}>
                      {copied ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="code-block">{getStudioCode()}</pre>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Institutional Footer */}
      <footer className="demo-footer">
        <p>
          ParticleGlobe • Designed for institutional and scientific applications • Built with React, TypeScript &amp; HTML Canvas 2D
        </p>
      </footer>
    </div>
  );
};

export default App;
