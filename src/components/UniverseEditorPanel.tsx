import { useRef, useState } from 'react';
import { PLANET_TYPE_META } from '../core/planetForge';
import {
  exportSolarSystemJson,
  MAX_MOONS_PER_PLANET,
  MAX_SYSTEM_PLANETS,
  STAR_COLORS,
  SYSTEM_LIMITS,
} from '../core/universeEditor';
import { useAetherStore } from '../store/useAetherStore';

export function UniverseEditorPanel() {
  const system = useAetherStore((state) => state.universeSystem);
  const selectedBodyId = useAetherStore((state) => state.selectedBodyId);
  const savedSystems = useAetherStore((state) => state.savedSystems);
  const forgePlanet = useAetherStore((state) => state.planetConfig);
  const savedPlanets = useAetherStore((state) => state.savedPlanets);
  const isPaused = useAetherStore((state) => state.isPaused);

  const selectBody = useAetherStore((state) => state.selectBody);
  const updateSystemStar = useAetherStore((state) => state.updateSystemStar);
  const addPlanetToUniverse = useAetherStore((state) => state.addPlanetToUniverse);
  const updateUniversePlanet = useAetherStore((state) => state.updateUniversePlanet);
  const removeUniversePlanet = useAetherStore((state) => state.removeUniversePlanet);
  const addMoonToUniversePlanet = useAetherStore((state) => state.addMoonToUniversePlanet);
  const removeMoonFromUniversePlanet = useAetherStore((state) => state.removeMoonFromUniversePlanet);
  const saveCurrentSystem = useAetherStore((state) => state.saveCurrentSystem);
  const loadSavedSystem = useAetherStore((state) => state.loadSavedSystem);
  const removeSavedSystem = useAetherStore((state) => state.removeSavedSystem);
  const resetUniverseSystem = useAetherStore((state) => state.resetUniverseSystem);
  const importSystemFromJson = useAetherStore((state) => state.importSystemFromJson);
  const startPlanetFlyby = useAetherStore((state) => state.startPlanetFlyby);
  const flybyPlanetId = useAetherStore((state) => state.flybyPlanetId);
  const stopPlanetFlyby = useAetherStore((state) => state.stopPlanetFlyby);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [ioStatus, setIoStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleExport = () => {
    try {
      const json = exportSolarSystemJson(system);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = system.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) || 'system';
      link.href = url;
      link.download = `aether-${slug}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setIoStatus({ kind: 'ok', text: 'Exported JSON.' });
    } catch {
      setIoStatus({ kind: 'err', text: 'Export failed.' });
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = importSystemFromJson(text);
      if (result.ok) {
        setIoStatus({ kind: 'ok', text: `Imported ${result.system.name}.` });
      } else {
        setIoStatus({ kind: 'err', text: result.error });
      }
    } catch {
      setIoStatus({ kind: 'err', text: 'Could not read file.' });
    }
  };

  const selectedPlanet =
    selectedBodyId && selectedBodyId !== 'star'
      ? (system.planets.find((p) => p.id === selectedBodyId) ?? null)
      : null;
  const isStarSelected = selectedBodyId === 'star' || !selectedPlanet;

  return (
    <aside
      id="aether-editor-panel"
      className="aether-drawer aether-forge-drawer"
      aria-label="Universe Editor controls"
      data-testid="editor-panel"
    >
      <div className="aether-drawer-header">
        <span className="aether-eyebrow">
          Universe Editor · {system.planets.length}/{MAX_SYSTEM_PLANETS}
        </span>
        <button
          type="button"
          className="aether-text-btn"
          onClick={resetUniverseSystem}
          data-testid="editor-reset-btn"
        >
          Reset
        </button>
      </div>

      <div className="aether-forge-title-row">
        <div>
          <div className="aether-forge-name" data-testid="editor-system-name">
            {system.name}
          </div>
          <div className="aether-forge-sub">
            Simplified Orbital Simulation · {isPaused ? 'Paused' : 'Live'}
          </div>
        </div>
        <button
          type="button"
          className="aether-mini-btn aether-forge-save-btn"
          onClick={saveCurrentSystem}
          data-testid="editor-save-btn"
        >
          Save
        </button>
      </div>

      {/* Export / Import JSON */}
      <div className="aether-tier-group aether-two-col">
        <button
          type="button"
          className="aether-tier-btn"
          onClick={handleExport}
          data-testid="editor-export-btn"
          title="Export solar system as JSON"
        >
          Export JSON
        </button>
        <button
          type="button"
          className="aether-tier-btn"
          onClick={() => fileInputRef.current?.click()}
          data-testid="editor-import-btn"
          title="Import solar system JSON file"
        >
          Import JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={handleImportFile}
          data-testid="editor-import-input"
        />
      </div>
      {ioStatus && (
        <p
          className={`aether-drawer-note${ioStatus.kind === 'err' ? ' is-error-note' : ''}`}
          role="status"
          data-testid="editor-io-status"
        >
          {ioStatus.text}
        </p>
      )}

      {/* Add current Planet Forge world into the solar system */}
      <button
        type="button"
        className="aether-tier-btn aether-full-btn"
        onClick={() => addPlanetToUniverse(forgePlanet)}
        disabled={system.planets.length >= MAX_SYSTEM_PLANETS}
        data-testid="editor-add-forge-btn"
      >
        + Place {forgePlanet.name} ({PLANET_TYPE_META[forgePlanet.type].shortLabel})
      </button>

      {savedPlanets.length > 0 && system.planets.length < MAX_SYSTEM_PLANETS && (
        <div className="aether-editor-saved-pills">
          {savedPlanets.slice(0, 3).map((sp) => (
            <button
              key={sp.id}
              type="button"
              className="aether-mini-btn"
              onClick={() => addPlanetToUniverse(sp)}
              title={`Place saved planet ${sp.name}`}
            >
              + {sp.name.split(' ')[0]}
            </button>
          ))}
        </div>
      )}

      {/* Celestial bodies list */}
      <ul className="aether-well-list" aria-label="Celestial bodies" data-testid="editor-body-list">
        <li className={`aether-well-item${isStarSelected ? ' is-selected' : ''}`}>
          <button
            type="button"
            className="aether-well-select"
            onClick={() => selectBody('star')}
            data-testid="editor-select-star"
          >
            <span
              className="aether-sector-dot"
              style={{
                backgroundColor: system.star.color,
                boxShadow: `0 0 8px ${system.star.color}`,
              }}
              aria-hidden="true"
            />
            <span className="aether-well-name">{system.star.name}</span>
            <span className="aether-mono aether-sector-code">Star</span>
          </button>
        </li>
        {system.planets.map((planet) => (
          <li
            key={planet.id}
            className={`aether-well-item${selectedPlanet?.id === planet.id ? ' is-selected' : ''}`}
          >
            <button
              type="button"
              className="aether-well-select"
              onClick={() => selectBody(planet.id)}
              data-testid={`editor-select-${planet.id}`}
            >
              <span className="aether-well-dot" aria-hidden="true" />
              <span className="aether-well-name">{planet.name}</span>
              <span className="aether-mono aether-sector-code">
                {planet.orbitRadius.toFixed(1)}u
              </span>
            </button>
            <button
              type="button"
              className="aether-mini-btn aether-remove-btn"
              onClick={() => removeUniversePlanet(planet.id)}
              aria-label={`Remove ${planet.name}`}
              data-testid={`editor-remove-${planet.id}`}
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      {/* Selected Body Inspector */}
      {isStarSelected ? (
        <div className="aether-editor-inspector">
          <div className="aether-control-row aether-editor-inspector-title">
            <span>Central Star</span>
            <span className="aether-mono">{system.star.radius.toFixed(2)}u</span>
          </div>
          <div className="aether-forge-atmo-row">
            {STAR_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`aether-forge-atmo-btn${system.star.color === c.hex ? ' is-active' : ''}`}
                onClick={() => updateSystemStar({ color: c.hex })}
                title={`${c.label} star`}
              >
                <span
                  className="aether-forge-swatch"
                  style={{ backgroundColor: c.hex, boxShadow: `0 0 8px ${c.hex}` }}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
          <label className="aether-control">
            <span className="aether-control-row">
              <span>Star Size</span>
              <span className="aether-mono">{system.star.radius.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={SYSTEM_LIMITS.starRadius.min}
              max={SYSTEM_LIMITS.starRadius.max}
              step="0.05"
              value={system.star.radius}
              onChange={(e) => updateSystemStar({ radius: parseFloat(e.target.value) })}
            />
          </label>
          <label className="aether-control">
            <span className="aether-control-row">
              <span>Star Glow</span>
              <span className="aether-mono">{Math.round(system.star.intensity * 100)}%</span>
            </span>
            <input
              type="range"
              min={SYSTEM_LIMITS.starIntensity.min}
              max={SYSTEM_LIMITS.starIntensity.max}
              step="0.05"
              value={system.star.intensity}
              onChange={(e) => updateSystemStar({ intensity: parseFloat(e.target.value) })}
            />
          </label>
          <label className="aether-control">
            <span className="aether-control-row">
              <span>Position X</span>
              <span className="aether-mono">{system.star.position[0].toFixed(1)}u</span>
            </span>
            <input
              type="range"
              min={SYSTEM_LIMITS.starOffset.min}
              max={SYSTEM_LIMITS.starOffset.max}
              step="0.2"
              value={system.star.position[0]}
              onChange={(e) =>
                updateSystemStar({
                  position: [
                    parseFloat(e.target.value),
                    system.star.position[1],
                    system.star.position[2],
                  ],
                })
              }
            />
          </label>
        </div>
      ) : (
        <div className="aether-editor-inspector">
          <div className="aether-control-row aether-editor-inspector-title">
            <span>{selectedPlanet.name}</span>
            <button
              type="button"
              className={`aether-mini-btn${flybyPlanetId === selectedPlanet.id ? ' is-active' : ''}`}
              onClick={() =>
                flybyPlanetId === selectedPlanet.id
                  ? stopPlanetFlyby()
                  : startPlanetFlyby(selectedPlanet.id)
              }
              data-testid="editor-flyby-btn"
              title="Fly camera close to this planet"
            >
              {flybyPlanetId === selectedPlanet.id ? 'Exit Flyby' : 'Flyby'}
            </button>
          </div>

          <label className="aether-control">
            <span className="aether-control-row">
              <span>Orbit Distance</span>
              <span className="aether-mono">{selectedPlanet.orbitRadius.toFixed(1)}u</span>
            </span>
            <input
              type="range"
              min={SYSTEM_LIMITS.orbitRadius.min}
              max={SYSTEM_LIMITS.orbitRadius.max}
              step="0.1"
              value={selectedPlanet.orbitRadius}
              onChange={(e) =>
                updateUniversePlanet(selectedPlanet.id, {
                  orbitRadius: parseFloat(e.target.value),
                })
              }
              data-testid="editor-orbit-slider"
            />
          </label>

          <label className="aether-control">
            <span className="aether-control-row">
              <span>Planet Size</span>
              <span className="aether-mono">{selectedPlanet.size.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={SYSTEM_LIMITS.planetSize.min}
              max={SYSTEM_LIMITS.planetSize.max}
              step="0.02"
              value={selectedPlanet.size}
              onChange={(e) =>
                updateUniversePlanet(selectedPlanet.id, {
                  size: parseFloat(e.target.value),
                })
              }
            />
          </label>

          <label className="aether-control">
            <span className="aether-control-row">
              <span>Orbit Speed</span>
              <span className="aether-mono">{selectedPlanet.orbitSpeed.toFixed(2)}×</span>
            </span>
            <input
              type="range"
              min={SYSTEM_LIMITS.orbitSpeed.min}
              max={SYSTEM_LIMITS.orbitSpeed.max}
              step="0.05"
              value={selectedPlanet.orbitSpeed}
              onChange={(e) =>
                updateUniversePlanet(selectedPlanet.id, {
                  orbitSpeed: parseFloat(e.target.value),
                })
              }
            />
          </label>

          <div className="aether-tier-group aether-two-col">
            <button
              type="button"
              className={`aether-tier-btn${selectedPlanet.planetConfig.ringEnabled ? ' is-active' : ''}`}
              onClick={() =>
                updateUniversePlanet(selectedPlanet.id, {
                  planetConfig: {
                    ...selectedPlanet.planetConfig,
                    ringEnabled: !selectedPlanet.planetConfig.ringEnabled,
                  },
                })
              }
              data-testid="editor-ring-toggle"
            >
              Rings: {selectedPlanet.planetConfig.ringEnabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              className="aether-tier-btn"
              onClick={() => addMoonToUniversePlanet(selectedPlanet.id)}
              disabled={selectedPlanet.moons.length >= MAX_MOONS_PER_PLANET}
              data-testid="editor-add-moon-btn"
            >
              + Moon ({selectedPlanet.moons.length})
            </button>
          </div>

          {selectedPlanet.moons.length > 0 && (
            <ul className="aether-well-list" aria-label="Moons">
              {selectedPlanet.moons.map((moon) => (
                <li key={moon.id} className="aether-well-item">
                  <span className="aether-well-name">{moon.name}</span>
                  <button
                    type="button"
                    className="aether-mini-btn aether-remove-btn"
                    onClick={() => removeMoonFromUniversePlanet(selectedPlanet.id, moon.id)}
                    aria-label={`Remove moon ${moon.name}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Saved Systems Library */}
      {savedSystems.length > 0 && (
        <div className="aether-control">
          <span className="aether-control-row">
            <span>Saved Systems</span>
            <span className="aether-mono">{savedSystems.length}</span>
          </span>
          <ul className="aether-well-list" aria-label="Saved solar systems" data-testid="editor-saved-list">
            {savedSystems.map((sys) => (
              <li key={sys.id} className="aether-well-item">
                <button
                  type="button"
                  className="aether-well-select"
                  onClick={() => loadSavedSystem(sys.id)}
                >
                  <span className="aether-well-name">{sys.name}</span>
                  <span className="aether-mono aether-sector-code">
                    {sys.planets.length}p
                  </span>
                </button>
                <button
                  type="button"
                  className="aether-mini-btn aether-remove-btn"
                  onClick={() => removeSavedSystem(sys.id)}
                  aria-label={`Delete system ${sys.name}`}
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
