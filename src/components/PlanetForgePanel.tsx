import {
  ATMOSPHERE_COLORS,
  PLANET_LIMITS,
  PLANET_TYPE_META,
  PLANET_TYPES,
  type AtmosphereColorId,
} from '../core/planetForge';
import { useAetherStore } from '../store/useAetherStore';

const ATMO_LIST: AtmosphereColorId[] = ['blue', 'cyan', 'violet'];

export function PlanetForgePanel() {
  const planetConfig = useAetherStore((state) => state.planetConfig);
  const savedPlanets = useAetherStore((state) => state.savedPlanets);
  const updatePlanetConfig = useAetherStore((state) => state.updatePlanetConfig);
  const setPlanetType = useAetherStore((state) => state.setPlanetType);
  const regeneratePlanet = useAetherStore((state) => state.regeneratePlanet);
  const randomizePlanet = useAetherStore((state) => state.randomizePlanet);
  const saveCurrentPlanet = useAetherStore((state) => state.saveCurrentPlanet);
  const loadSavedPlanet = useAetherStore((state) => state.loadSavedPlanet);
  const removeSavedPlanet = useAetherStore((state) => state.removeSavedPlanet);

  const meta = PLANET_TYPE_META[planetConfig.type];
  const isSaved = savedPlanets.some(
    (p) => p.type === planetConfig.type && p.seed === planetConfig.seed
  );

  return (
    <aside
      id="aether-forge-panel"
      className="aether-drawer aether-forge-drawer"
      aria-label="Planet Forge controls"
      data-testid="forge-panel"
    >
      <div className="aether-drawer-header">
        <span className="aether-eyebrow">Planet Forge</span>
        <span className="aether-mono aether-forge-seed" data-testid="forge-seed-label">
          #{planetConfig.seed}
        </span>
      </div>

      <div className="aether-forge-title-row">
        <div>
          <div className="aether-forge-name" data-testid="forge-planet-name">
            {planetConfig.name}
          </div>
          <div className="aether-forge-sub">{meta.label}</div>
        </div>
        <button
          type="button"
          className="aether-mini-btn aether-forge-save-btn"
          onClick={saveCurrentPlanet}
          data-testid="forge-save-btn"
          title="Save this planet locally"
        >
          {isSaved ? 'Saved' : 'Save'}
        </button>
      </div>

      {/* Archetype Selector */}
      <div
        className="aether-forge-types"
        role="radiogroup"
        aria-label="Planet type"
      >
        {PLANET_TYPES.map((type) => {
          const tMeta = PLANET_TYPE_META[type];
          const active = planetConfig.type === type;
          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={active}
              className={`aether-tier-btn aether-forge-type-btn${active ? ' is-active' : ''}`}
              onClick={() => setPlanetType(type)}
              data-testid={`planet-type-${type}`}
              title={tMeta.description}
            >
              {tMeta.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Seed Actions */}
      <div className="aether-tier-group aether-two-col">
        <button
          type="button"
          className="aether-tier-btn"
          onClick={() => regeneratePlanet()}
          data-testid="forge-new-seed-btn"
        >
          New Seed
        </button>
        <button
          type="button"
          className="aether-tier-btn"
          onClick={randomizePlanet}
          data-testid="forge-random-btn"
        >
          Randomize
        </button>
      </div>

      {/* Surface Controls */}
      <label className="aether-control">
        <span className="aether-control-row">
          <span>Terrain Scale</span>
          <span className="aether-mono">{planetConfig.terrainScale.toFixed(2)}</span>
        </span>
        <input
          type="range"
          min={PLANET_LIMITS.terrainScale.min}
          max={PLANET_LIMITS.terrainScale.max}
          step="0.05"
          value={planetConfig.terrainScale}
          onChange={(e) => updatePlanetConfig({ terrainScale: parseFloat(e.target.value) })}
          data-testid="forge-terrain-slider"
        />
      </label>

      <label className="aether-control">
        <span className="aether-control-row">
          <span>{planetConfig.type === 'gas-giant' ? 'Band Contrast' : 'Relief'}</span>
          <span className="aether-mono">{Math.round(planetConfig.continentHeight * 100)}%</span>
        </span>
        <input
          type="range"
          min={PLANET_LIMITS.continentHeight.min}
          max={PLANET_LIMITS.continentHeight.max}
          step="0.02"
          value={planetConfig.continentHeight}
          onChange={(e) => updatePlanetConfig({ continentHeight: parseFloat(e.target.value) })}
        />
      </label>

      <label className="aether-control">
        <span className="aether-control-row">
          <span>
            {planetConfig.type === 'volcanic'
              ? 'Lava Level'
              : planetConfig.type === 'gas-giant'
                ? 'Hue Shift'
                : 'Sea Level'}
          </span>
          <span className="aether-mono">{Math.round(planetConfig.oceanLevel * 100)}%</span>
        </span>
        <input
          type="range"
          min={PLANET_LIMITS.oceanLevel.min}
          max={PLANET_LIMITS.oceanLevel.max}
          step="0.02"
          value={planetConfig.oceanLevel}
          onChange={(e) => updatePlanetConfig({ oceanLevel: parseFloat(e.target.value) })}
        />
      </label>

      <label className="aether-control">
        <span className="aether-control-row">
          <span>Cloud Cover</span>
          <span className="aether-mono">{Math.round(planetConfig.cloudCoverage * 100)}%</span>
        </span>
        <input
          type="range"
          min={PLANET_LIMITS.cloudCoverage.min}
          max={PLANET_LIMITS.cloudCoverage.max}
          step="0.02"
          value={planetConfig.cloudCoverage}
          onChange={(e) => updatePlanetConfig({ cloudCoverage: parseFloat(e.target.value) })}
        />
      </label>

      {/* Atmosphere */}
      <div className="aether-control">
        <span className="aether-control-row">
          <span>Atmosphere</span>
          <span className="aether-mono">{Math.round(planetConfig.atmosphereIntensity * 100)}%</span>
        </span>
        <div className="aether-forge-atmo-row" role="radiogroup" aria-label="Atmosphere color">
          {ATMO_LIST.map((id) => {
            const atmo = ATMOSPHERE_COLORS[id];
            const active = planetConfig.atmosphereColor === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`aether-forge-atmo-btn${active ? ' is-active' : ''}`}
                onClick={() => updatePlanetConfig({ atmosphereColor: id })}
                data-testid={`forge-atmo-${id}`}
              >
                <span
                  className="aether-forge-swatch"
                  style={{ backgroundColor: atmo.hex, boxShadow: `0 0 8px ${atmo.hex}` }}
                  aria-hidden="true"
                />
                <span>{atmo.label}</span>
              </button>
            );
          })}
        </div>
        <input
          type="range"
          min={PLANET_LIMITS.atmosphereIntensity.min}
          max={PLANET_LIMITS.atmosphereIntensity.max}
          step="0.05"
          value={planetConfig.atmosphereIntensity}
          onChange={(e) => updatePlanetConfig({ atmosphereIntensity: parseFloat(e.target.value) })}
          aria-label="Atmosphere intensity"
        />
      </div>

      {/* Rings */}
      <div className="aether-control">
        <div className="aether-control-row">
          <span>Planetary Rings</span>
          <button
            type="button"
            className={`aether-mini-btn${planetConfig.ringEnabled ? ' is-active' : ''}`}
            onClick={() => updatePlanetConfig({ ringEnabled: !planetConfig.ringEnabled })}
            aria-pressed={planetConfig.ringEnabled}
            data-testid="forge-ring-toggle"
          >
            {planetConfig.ringEnabled ? 'On' : 'Off'}
          </button>
        </div>

        {planetConfig.ringEnabled && (
          <div className="aether-forge-ring-sliders">
            <label className="aether-control">
              <span className="aether-control-row">
                <span>Radius</span>
                <span className="aether-mono">{planetConfig.ringInnerRadius.toFixed(2)}</span>
              </span>
              <input
                type="range"
                min={PLANET_LIMITS.ringInnerRadius.min}
                max={PLANET_LIMITS.ringInnerRadius.max}
                step="0.02"
                value={planetConfig.ringInnerRadius}
                onChange={(e) =>
                  updatePlanetConfig({ ringInnerRadius: parseFloat(e.target.value) })
                }
              />
            </label>
            <label className="aether-control">
              <span className="aether-control-row">
                <span>Width</span>
                <span className="aether-mono">{planetConfig.ringWidth.toFixed(2)}</span>
              </span>
              <input
                type="range"
                min={PLANET_LIMITS.ringWidth.min}
                max={PLANET_LIMITS.ringWidth.max}
                step="0.05"
                value={planetConfig.ringWidth}
                onChange={(e) => updatePlanetConfig({ ringWidth: parseFloat(e.target.value) })}
              />
            </label>
            <label className="aether-control">
              <span className="aether-control-row">
                <span>Opacity</span>
                <span className="aether-mono">{Math.round(planetConfig.ringOpacity * 100)}%</span>
              </span>
              <input
                type="range"
                min={PLANET_LIMITS.ringOpacity.min}
                max={PLANET_LIMITS.ringOpacity.max}
                step="0.02"
                value={planetConfig.ringOpacity}
                onChange={(e) => updatePlanetConfig({ ringOpacity: parseFloat(e.target.value) })}
              />
            </label>
            <label className="aether-control">
              <span className="aether-control-row">
                <span>Axial Tilt</span>
                <span className="aether-mono">
                  {Math.round((planetConfig.ringTilt * 180) / Math.PI)}°
                </span>
              </span>
              <input
                type="range"
                min={PLANET_LIMITS.ringTilt.min}
                max={PLANET_LIMITS.ringTilt.max}
                step="0.02"
                value={planetConfig.ringTilt}
                onChange={(e) => updatePlanetConfig({ ringTilt: parseFloat(e.target.value) })}
              />
            </label>
          </div>
        )}
      </div>

      {/* Saved Worlds Library */}
      {savedPlanets.length > 0 && (
        <div className="aether-control">
          <span className="aether-control-row">
            <span>Saved Worlds</span>
            <span className="aether-mono">{savedPlanets.length}</span>
          </span>
          <ul className="aether-well-list" aria-label="Saved planets" data-testid="forge-saved-list">
            {savedPlanets.map((planet) => (
              <li
                key={planet.id}
                className={`aether-well-item${
                  planet.id === planetConfig.id ? ' is-selected' : ''
                }`}
              >
                <button
                  type="button"
                  className="aether-well-select"
                  onClick={() => loadSavedPlanet(planet.id)}
                >
                  <span className="aether-well-name">{planet.name}</span>
                  <span className="aether-mono aether-sector-code">
                    {PLANET_TYPE_META[planet.type].shortLabel}
                  </span>
                </button>
                <button
                  type="button"
                  className="aether-mini-btn aether-remove-btn"
                  onClick={() => removeSavedPlanet(planet.id)}
                  aria-label={`Delete ${planet.name}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
