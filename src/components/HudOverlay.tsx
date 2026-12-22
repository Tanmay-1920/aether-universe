import { useEffect, useRef } from 'react';
import { createAmbientAudioController, type AmbientAudioController } from '../core/ambientAudio';
import { CAMERA_PRESETS, getPresetById } from '../core/cameraPresets';
import { QUALITY_CONFIGS, type QualityTier } from '../core/deviceTier';
import { NEBULA_THEME_ORDER, NEBULA_THEMES } from '../core/explorer';
import {
  MAX_GRAVITY_WELLS,
  MAX_WELL_RADIUS,
  MAX_WELL_STRENGTH,
  MIN_WELL_RADIUS,
  MIN_WELL_STRENGTH,
} from '../core/gravity';
import { GALAXY_SECTORS, getSectorById } from '../core/sectors';
import { PLANET_TYPE_META } from '../core/planetForge';
import { useAetherStore } from '../store/useAetherStore';
import { PlanetForgePanel } from './PlanetForgePanel';
import { StarMapOverlay } from './StarMapOverlay';
import { UniverseEditorPanel } from './UniverseEditorPanel';

const QUALITY_ORDER: QualityTier[] = ['high', 'medium', 'low'];

export function HudOverlay() {
  const cameraPreset = useAetherStore((state) => state.cameraPreset);
  const activeSectorId = useAetherStore((state) => state.activeSectorId);
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const isSceneReady = useAetherStore((state) => state.isSceneReady);
  const reducedMotion = useAetherStore((state) => state.reducedMotion);
  const activePanel = useAetherStore((state) => state.activePanel);
  const isPaused = useAetherStore((state) => state.isPaused);
  const rotationSpeed = useAetherStore((state) => state.rotationSpeed);
  const coreIntensity = useAetherStore((state) => state.coreIntensity);

  const gravityWells = useAetherStore((state) => state.gravityWells);
  const selectedWellId = useAetherStore((state) => state.selectedWellId);
  const placementMode = useAetherStore((state) => state.placementMode);
  const defaultStrength = useAetherStore((state) => state.defaultStrength);
  const defaultRadius = useAetherStore((state) => state.defaultRadius);
  const blackHoleMode = useAetherStore((state) => state.blackHoleMode);
  const showTrails = useAetherStore((state) => state.showTrails);
  const physicsBackend = useAetherStore((state) => state.physicsBackend);
  const appMode = useAetherStore((state) => state.appMode);
  const planetConfig = useAetherStore((state) => state.planetConfig);
  const universeSystem = useAetherStore((state) => state.universeSystem);

  const nebulaTheme = useAetherStore((state) => state.nebulaTheme);
  const hyperspaceActive = useAetherStore((state) => state.hyperspaceActive);
  const hyperspaceId = useAetherStore((state) => state.hyperspaceId);
  const hyperspaceDestination = useAetherStore((state) => state.hyperspaceDestination);
  const flybyPlanetId = useAetherStore((state) => state.flybyPlanetId);
  const cinematicMode = useAetherStore((state) => state.cinematicMode);
  const starMapOpen = useAetherStore((state) => state.starMapOpen);
  const audioEnabled = useAetherStore((state) => state.audioEnabled);
  const audioMuted = useAetherStore((state) => state.audioMuted);
  const audioVolume = useAetherStore((state) => state.audioVolume);

  const audioRef = useRef<AmbientAudioController | null>(null);
  const lastHyperspaceAudioIdRef = useRef(0);

  const setCameraPreset = useAetherStore((state) => state.setCameraPreset);
  const setQualityTier = useAetherStore((state) => state.setQualityTier);
  const togglePanel = useAetherStore((state) => state.togglePanel);
  const setActivePanel = useAetherStore((state) => state.setActivePanel);
  const togglePaused = useAetherStore((state) => state.togglePaused);
  const setRotationSpeed = useAetherStore((state) => state.setRotationSpeed);
  const setCoreIntensity = useAetherStore((state) => state.setCoreIntensity);

  const setPlacementMode = useAetherStore((state) => state.setPlacementMode);
  const removeGravityWell = useAetherStore((state) => state.removeGravityWell);
  const updateGravityWell = useAetherStore((state) => state.updateGravityWell);
  const clearGravityWells = useAetherStore((state) => state.clearGravityWells);
  const selectGravityWell = useAetherStore((state) => state.selectGravityWell);
  const setDefaultStrength = useAetherStore((state) => state.setDefaultStrength);
  const setDefaultRadius = useAetherStore((state) => state.setDefaultRadius);
  const spawnBinaryPreset = useAetherStore((state) => state.spawnBinaryPreset);
  const toggleBlackHoleMode = useAetherStore((state) => state.toggleBlackHoleMode);
  const toggleTrails = useAetherStore((state) => state.toggleTrails);
  const resetSimulation = useAetherStore((state) => state.resetSimulation);
  const toggleAppMode = useAetherStore((state) => state.toggleAppMode);
  const setAppMode = useAetherStore((state) => state.setAppMode);
  const selectSector = useAetherStore((state) => state.selectSector);
  const clearActiveSector = useAetherStore((state) => state.clearActiveSector);
  const setNebulaTheme = useAetherStore((state) => state.setNebulaTheme);
  const cancelHyperspaceTravel = useAetherStore((state) => state.cancelHyperspaceTravel);
  const stopPlanetFlyby = useAetherStore((state) => state.stopPlanetFlyby);
  const setCinematicMode = useAetherStore((state) => state.setCinematicMode);
  const toggleCinematicMode = useAetherStore((state) => state.toggleCinematicMode);
  const setStarMapOpen = useAetherStore((state) => state.setStarMapOpen);
  const toggleStarMap = useAetherStore((state) => state.toggleStarMap);
  const toggleAudioEnabled = useAetherStore((state) => state.toggleAudioEnabled);
  const toggleAudioMuted = useAetherStore((state) => state.toggleAudioMuted);
  const setAudioVolume = useAetherStore((state) => state.setAudioVolume);
  const resetExperience = useAetherStore((state) => state.resetExperience);

  const activePreset = getPresetById(cameraPreset);
  const activeSector = getSectorById(activeSectorId);
  const activeQuality = QUALITY_CONFIGS[qualityTier];
  const selectedWell =
    gravityWells.find((well) => well.id === selectedWellId) ?? null;

  const strengthValue = selectedWell ? selectedWell.strength : defaultStrength;
  const radiusValue = selectedWell ? selectedWell.radius : defaultRadius;
  const isForge = appMode === 'forge';
  const isEditor = appMode === 'editor';
  const isGalaxy = appMode === 'galaxy';
  const subtitleLabel = isForge
    ? `Planet Forge · ${planetConfig.name}`
    : isEditor
      ? `Universe Editor · ${universeSystem.name}`
      : activeSector
        ? `${activeSector.code} · ${activeSector.name}`
        : `Deep Field · ${activePreset.label}`;
  const coordsLabel = isForge
    ? `${PLANET_TYPE_META[planetConfig.type].label} · Seed #${planetConfig.seed}`
    : isEditor
      ? `Simplified Orbits · ${universeSystem.planets.length} Worlds`
      : activeSector
        ? activeSector.coordinates
        : activePreset.coordinates;

  // Procedural Web Audio lifecycle — strictly opt-in and safely disposed on unmount.
  useEffect(() => {
    const controller = createAmbientAudioController();
    audioRef.current = controller;
    return () => {
      controller.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const controller = audioRef.current;
    if (!controller) return;
    if (audioEnabled && !audioMuted) {
      if (!controller.isRunning()) controller.start(audioVolume);
      else controller.setVolume(audioVolume);
    } else {
      controller.stop();
    }
  }, [audioEnabled, audioMuted, audioVolume]);

  useEffect(() => {
    if (
      hyperspaceActive &&
      hyperspaceId !== lastHyperspaceAudioIdRef.current &&
      audioEnabled &&
      !audioMuted
    ) {
      lastHyperspaceAudioIdRef.current = hyperspaceId;
      audioRef.current?.playTravelWhoosh(audioVolume);
    }
  }, [hyperspaceActive, hyperspaceId, audioEnabled, audioMuted, audioVolume]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (event.key === 'Escape') {
        if (hyperspaceActive) {
          cancelHyperspaceTravel();
          return;
        }
        if (cinematicMode) {
          setCinematicMode(false);
          return;
        }
        if (starMapOpen) {
          setStarMapOpen(false);
          return;
        }
        if (flybyPlanetId) {
          stopPlanetFlyby();
          return;
        }
      }
      if (event.key === 'm' || event.key === 'M') {
        toggleStarMap();
        return;
      }
      if (event.key === 'c' || event.key === 'C') {
        toggleCinematicMode();
        return;
      }
      if (event.key === 'p' || event.key === 'P') {
        setAppMode(isForge ? 'galaxy' : 'forge');
        return;
      }
      if (event.key === 'e' || event.key === 'E') {
        setAppMode(isEditor ? 'galaxy' : 'editor');
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        togglePaused();
        return;
      }
      if (!isGalaxy) {
        if (event.key === 'Escape') setAppMode('galaxy');
        return;
      }

      if (event.key === '1') setCameraPreset('overview');
      else if (event.key === '2') setCameraPreset('core');
      else if (event.key === '3') setCameraPreset('rim');
      else if (event.key === '4') setCameraPreset('zenith');
      else if (event.key === 'r' || event.key === 'R') {
        resetExperience();
      } else if (event.key === 'b' || event.key === 'B') {
        toggleBlackHoleMode();
      } else if (event.key === 'g' || event.key === 'G') {
        togglePanel('gravity');
      } else if (event.key === 's' || event.key === 'S') {
        togglePanel('sectors');
      } else if (event.key === 'Escape') {
        setPlacementMode('none');
        setActivePanel('none');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    cancelHyperspaceTravel,
    cinematicMode,
    flybyPlanetId,
    hyperspaceActive,
    isEditor,
    isForge,
    isGalaxy,
    resetExperience,
    setActivePanel,
    setAppMode,
    setCameraPreset,
    setCinematicMode,
    setPlacementMode,
    setStarMapOpen,
    starMapOpen,
    stopPlanetFlyby,
    toggleBlackHoleMode,
    toggleCinematicMode,
    togglePanel,
    togglePaused,
    toggleStarMap,
  ]);

  const handleStrengthChange = (value: number) => {
    if (selectedWell) {
      updateGravityWell(selectedWell.id, { strength: value });
    } else {
      setDefaultStrength(value);
    }
  };

  const handleRadiusChange = (value: number) => {
    if (selectedWell) {
      updateGravityWell(selectedWell.id, { radius: value });
    } else {
      setDefaultRadius(value);
    }
  };

  const handleCaptureScreenshot = () => {
    window.dispatchEvent(new CustomEvent('aether:capture-screenshot'));
  };

  if (cinematicMode) {
    return (
      <div className={`aether-hud aether-hud-cinematic${isSceneReady ? ' is-ready' : ''}`} data-testid="cinematic-hud">
        <div className="aether-cinematic-bar">
          <span className="aether-eyebrow">AETHER · Cinematic</span>
          <button
            type="button"
            className="aether-mini-btn"
            onClick={togglePaused}
            data-testid="cinematic-pause-btn"
          >
            {isPaused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            className="aether-mini-btn"
            onClick={handleCaptureScreenshot}
            data-testid="cinematic-capture-btn"
            title="Capture PNG screenshot"
          >
            Snapshot
          </button>
          <button
            type="button"
            className="aether-mini-btn is-active"
            onClick={() => setCinematicMode(false)}
            data-testid="cinematic-exit-btn"
          >
            Exit (Esc)
          </button>
        </div>
      </div>
    );
  }

  const flybyPlanetName = flybyPlanetId
    ? universeSystem.planets.find((p) => p.id === flybyPlanetId)?.name ?? 'Planet'
    : null;

  return (
    <div
      className={`aether-hud${isSceneReady ? ' is-ready' : ''}`}
      data-testid="hud-overlay"
    >
      {/* Top Bar */}
      <header className="aether-topbar">
        <button
          type="button"
          className="aether-brand"
          onClick={() => {
            setAppMode('galaxy');
            setCameraPreset('overview');
          }}
          aria-label="AETHER — Return to overview"
        >
          <span className="aether-brand-sigil" aria-hidden="true" />
          <span className="aether-brand-text">
            <span className="aether-brand-title">AETHER</span>
            <span className="aether-brand-sub">{subtitleLabel}</span>
          </span>
        </button>

        <div className="aether-actions" aria-label="Simulation controls">
          <button
            type="button"
            className={`aether-icon-btn${starMapOpen ? ' is-active' : ''}`}
            onClick={toggleStarMap}
            aria-pressed={starMapOpen}
            aria-label="Open Star Map"
            data-testid="toggle-starmap"
            title="Star Map (M)"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <circle cx="6" cy="14" r="1.8" fill="currentColor" />
              <circle cx="13" cy="7" r="1.8" fill="currentColor" />
              <circle cx="18" cy="15" r="1.8" fill="currentColor" />
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                opacity="0.7"
                d="M7.5 12.6L11.5 8.4M14.2 8.6L16.9 13.4"
              />
            </svg>
            <span className="aether-btn-label">Map</span>
          </button>

          <button
            type="button"
            className={`aether-icon-btn${isForge ? ' is-active' : ''}`}
            onClick={toggleAppMode}
            aria-pressed={isForge}
            aria-label={isForge ? 'Return to galaxy view' : 'Open Planet Forge'}
            data-testid="toggle-forge"
            title="Planet Forge (P)"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <ellipse
                cx="12"
                cy="12"
                rx="10"
                ry="3.2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                transform="rotate(-16 12 12)"
              />
            </svg>
            <span className="aether-btn-label">{isForge ? 'Galaxy' : 'Forge'}</span>
          </button>

          <button
            type="button"
            className={`aether-icon-btn${isEditor ? ' is-active' : ''}`}
            onClick={() => setAppMode(isEditor ? 'galaxy' : 'editor')}
            aria-pressed={isEditor}
            aria-label={isEditor ? 'Return to galaxy view' : 'Open Universe Editor'}
            data-testid="toggle-editor"
            title="Universe Editor (E)"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <circle cx="12" cy="12" r="2.6" fill="currentColor" />
              <circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.8" />
              <circle cx="19.2" cy="12" r="1.6" fill="currentColor" />
            </svg>
            <span className="aether-btn-label">{isEditor ? 'Galaxy' : 'Editor'}</span>
          </button>

          {isGalaxy && (
            <>
              <button
                type="button"
                className={`aether-icon-btn aether-bh-btn${blackHoleMode ? ' is-active is-singularity' : ''}`}
                onClick={toggleBlackHoleMode}
                aria-label={blackHoleMode ? 'Disable black hole mode' : 'Enable black hole mode'}
                aria-pressed={blackHoleMode}
                data-testid="toggle-blackhole"
                title="Black Hole Mode (B)"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <circle cx="12" cy="12" r="4.2" fill="currentColor" />
                  <ellipse
                    cx="12"
                    cy="12"
                    rx="9.2"
                    ry="3.6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    transform="rotate(-18 12 12)"
                  />
                </svg>
                <span className="aether-btn-label">Singularity</span>
              </button>

              <button
                type="button"
                className={`aether-icon-btn${activePanel === 'gravity' ? ' is-active' : ''}`}
                onClick={() => togglePanel('gravity')}
                aria-expanded={activePanel === 'gravity'}
                aria-controls="aether-gravity-panel"
                aria-label="Toggle gravity controls"
                data-testid="toggle-gravity"
                title="Gravity Wells (G)"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <circle cx="12" cy="12" r="2.6" fill="currentColor" />
                  <circle cx="12" cy="12" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
                  <circle cx="12" cy="12" r="9.6" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.55" />
                </svg>
                <span className="aether-btn-label">
                  Gravity{gravityWells.length > 0 ? ` (${gravityWells.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                className={`aether-icon-btn${activePanel === 'sectors' ? ' is-active' : ''}`}
                onClick={() => togglePanel('sectors')}
                aria-expanded={activePanel === 'sectors'}
                aria-controls="aether-sectors-panel"
                aria-label="Toggle galaxy sectors"
                data-testid="toggle-sectors"
                title="Star Clusters & Sectors (S)"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    d="M12 3v4m0 10v4M3 12h4m10 0h4"
                  />
                  <circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                <span className="aether-btn-label">Sectors</span>
              </button>
            </>
          )}

          <button
            type="button"
            className={`aether-icon-btn${audioEnabled && !audioMuted ? ' is-active' : ''}`}
            onClick={() => (audioEnabled ? toggleAudioMuted() : toggleAudioEnabled())}
            aria-pressed={audioEnabled && !audioMuted}
            aria-label={audioEnabled && !audioMuted ? 'Mute ambient audio' : 'Enable ambient audio'}
            data-testid="toggle-audio"
            title={audioEnabled && !audioMuted ? 'Mute audio' : 'Enable ambient audio'}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
                d="M5 10h3.5l4-3.5v11L8.5 14H5z"
              />
              {audioEnabled && !audioMuted ? (
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  d="M15.8 9.2a4 4 0 0 1 0 5.6M18.4 6.8a7.4 7.4 0 0 1 0 10.4"
                />
              ) : (
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  d="M16 9.5l4.5 5M20.5 9.5L16 14.5"
                />
              )}
            </svg>
            <span className="aether-btn-label">Audio</span>
          </button>

          <button
            type="button"
            className="aether-icon-btn"
            onClick={toggleCinematicMode}
            aria-label="Enter cinematic mode"
            data-testid="toggle-cinematic"
            title="Cinematic Mode (C)"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <rect x="4" y="6" width="16" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path fill="currentColor" d="M10.2 9.4l4.6 2.6-4.6 2.6z" />
            </svg>
            <span className="aether-btn-label">Cinema</span>
          </button>

          <button
            type="button"
            className={`aether-icon-btn${isPaused ? ' is-active' : ''}`}
            onClick={togglePaused}
            aria-label={isPaused ? 'Resume motion' : 'Pause motion'}
            aria-pressed={isPaused}
            title={isPaused ? 'Resume (Space)' : 'Pause (Space)'}
          >
            {isPaused ? (
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path fill="currentColor" d="M8 5.5v13l10-6.5z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path fill="currentColor" d="M7 5h3.2v14H7zm6.8 0H17v14h-3.2z" />
              </svg>
            )}
            <span className="aether-btn-label">{isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          {isGalaxy && (
            <button
              type="button"
              className={`aether-icon-btn${activePanel === 'tune' ? ' is-active' : ''}`}
              onClick={() => togglePanel('tune')}
              aria-expanded={activePanel === 'tune'}
              aria-controls="aether-tune-panel"
              aria-label="Toggle cosmic tuning panel"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  d="M4 7h9m4 0h3M4 17h3m4 0h9M15 4.5v5M9 14.5v5"
                />
              </svg>
              <span className="aether-btn-label">Tune</span>
            </button>
          )}
        </div>
      </header>

      {/* Active Planet Forge Panel */}
      {isForge && !hyperspaceActive && <PlanetForgePanel />}

      {/* Active Universe Editor Panel */}
      {isEditor && !flybyPlanetId && !hyperspaceActive && <UniverseEditorPanel />}

      {/* Active Star Map Modal */}
      {starMapOpen && <StarMapOverlay />}

      {/* Active Hyperspace Travel Banner */}
      {hyperspaceActive && (
        <div
          className="aether-placement-banner"
          role="status"
          aria-live="polite"
          data-testid="hyperspace-banner"
        >
          <span>Jumping to {hyperspaceDestination?.label ?? 'destination'}…</span>
          <button
            type="button"
            className="aether-text-btn"
            onClick={cancelHyperspaceTravel}
            data-testid="hyperspace-skip-btn"
          >
            Skip
          </button>
        </div>
      )}

      {/* Active Planet Flyby Return Banner */}
      {isEditor && !hyperspaceActive && flybyPlanetName && (
        <div
          className="aether-placement-banner"
          role="status"
          aria-live="polite"
          data-testid="flyby-banner"
        >
          <span>Orbiting {flybyPlanetName}</span>
          <button
            type="button"
            className="aether-text-btn"
            onClick={stopPlanetFlyby}
            data-testid="flyby-return-btn"
          >
            Return to System
          </button>
        </div>
      )}

      {/* Active Placement Banner */}
      {isGalaxy && placementMode !== 'none' && (
        <div
          className="aether-placement-banner"
          role="status"
          aria-live="polite"
          data-testid="placement-banner"
        >
          <span>
            Click anywhere on the galaxy plane to place a{' '}
            {placementMode === 'blackhole' ? 'mini black hole' : 'gravity well'}
          </span>
          <button
            type="button"
            className="aether-text-btn"
            onClick={() => setPlacementMode('none')}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Gravity Engine Drawer */}
      {isGalaxy && activePanel === 'gravity' && (
        <aside
          id="aether-gravity-panel"
          className="aether-drawer"
          aria-label="Gravity well controls"
          data-testid="gravity-panel"
        >
          <div className="aether-drawer-header">
            <span className="aether-eyebrow">
              Gravity Engine · {gravityWells.length}/{MAX_GRAVITY_WELLS}
            </span>
            {gravityWells.length > 0 && (
              <button
                type="button"
                className="aether-text-btn"
                onClick={clearGravityWells}
                data-testid="clear-wells"
              >
                Clear
              </button>
            )}
          </div>

          <div className="aether-tier-group aether-two-col">
            <button
              type="button"
              className={`aether-tier-btn${placementMode === 'well' ? ' is-active' : ''}`}
              onClick={() => setPlacementMode('well')}
              disabled={gravityWells.length >= MAX_GRAVITY_WELLS}
              data-testid="place-well-btn"
            >
              + Gravity Well
            </button>
            <button
              type="button"
              className={`aether-tier-btn${placementMode === 'blackhole' ? ' is-active is-violet' : ''}`}
              onClick={() => setPlacementMode('blackhole')}
              disabled={gravityWells.length >= MAX_GRAVITY_WELLS}
              data-testid="place-blackhole-btn"
            >
              + Black Hole
            </button>
          </div>

          <button
            type="button"
            className="aether-tier-btn aether-full-btn"
            onClick={spawnBinaryPreset}
            data-testid="spawn-binary-btn"
          >
            Spawn Binary Pair
          </button>

          <div className="aether-tier-group aether-two-col">
            <button
              type="button"
              className={`aether-tier-btn${showTrails ? ' is-active' : ''}`}
              onClick={toggleTrails}
              aria-pressed={showTrails}
              data-testid="toggle-trails-btn"
            >
              Trails: {showTrails ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              className="aether-tier-btn"
              onClick={resetSimulation}
              data-testid="reset-sim-btn"
            >
              Reset Orbits
            </button>
          </div>

          <label className="aether-control">
            <span className="aether-control-row">
              <span>{selectedWell ? `${selectedWell.label} Strength` : 'Strength'}</span>
              <span className="aether-mono">{strengthValue.toFixed(2)}×</span>
            </span>
            <input
              type="range"
              min={MIN_WELL_STRENGTH}
              max={MAX_WELL_STRENGTH}
              step="0.05"
              value={strengthValue}
              onChange={(event) => handleStrengthChange(parseFloat(event.target.value))}
              data-testid="gravity-strength-slider"
            />
          </label>

          <label className="aether-control">
            <span className="aether-control-row">
              <span>{selectedWell ? `${selectedWell.label} Radius` : 'Influence Radius'}</span>
              <span className="aether-mono">{radiusValue.toFixed(1)} u</span>
            </span>
            <input
              type="range"
              min={MIN_WELL_RADIUS}
              max={MAX_WELL_RADIUS}
              step="0.2"
              value={radiusValue}
              onChange={(event) => handleRadiusChange(parseFloat(event.target.value))}
              data-testid="gravity-radius-slider"
            />
          </label>

          {gravityWells.length > 0 ? (
            <ul className="aether-well-list" aria-label="Active gravity sources">
              {gravityWells.map((well) => (
                <li
                  key={well.id}
                  className={`aether-well-item${well.id === selectedWellId ? ' is-selected' : ''}`}
                >
                  <button
                    type="button"
                    className="aether-well-select"
                    onClick={() => selectGravityWell(well.id)}
                  >
                    <span
                      className={`aether-well-dot${well.isBlackHole ? ' is-bh' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="aether-well-name">{well.label}</span>
                  </button>
                  <button
                    type="button"
                    className="aether-mini-btn"
                    onClick={() =>
                      updateGravityWell(well.id, { isBlackHole: !well.isBlackHole })
                    }
                    title="Switch between gravity well and black hole"
                    aria-label={`Convert ${well.label} to ${well.isBlackHole ? 'well' : 'black hole'}`}
                  >
                    {well.isBlackHole ? 'BH' : 'GW'}
                  </button>
                  <button
                    type="button"
                    className="aether-mini-btn aether-remove-btn"
                    onClick={() => removeGravityWell(well.id)}
                    aria-label={`Remove ${well.label}`}
                    data-testid={`remove-well-${well.id}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="aether-drawer-note">
              Place a well to curve nearby stars into persistent orbital trajectories.
            </p>
          )}

          <p className="aether-drawer-note" data-testid="physics-backend-label">
            Integrator · {physicsBackend === 'gpu' ? 'GPU Ping-Pong' : 'CPU Fallback'} ·{' '}
            {isPaused ? 'Paused' : 'Live'}
          </p>
        </aside>
      )}

      {/* Selectable Star Clusters & Sectors Drawer */}
      {isGalaxy && activePanel === 'sectors' && (
        <aside
          id="aether-sectors-panel"
          className="aether-drawer"
          aria-label="Galaxy sectors"
          data-testid="sectors-panel"
        >
          <div className="aether-drawer-header">
            <span className="aether-eyebrow">Star Clusters &amp; Sectors</span>
            {activeSector && (
              <button
                type="button"
                className="aether-text-btn"
                onClick={clearActiveSector}
              >
                Overview
              </button>
            )}
          </div>

          <ul className="aether-sector-list">
            {GALAXY_SECTORS.map((sector) => {
              const isSelected = activeSectorId === sector.id;
              return (
                <li key={sector.id}>
                  <button
                    type="button"
                    className={`aether-sector-card${isSelected ? ' is-active' : ''}`}
                    onClick={() => selectSector(sector.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    data-testid={`sector-${sector.id}`}
                  >
                    <span className="aether-sector-top">
                      <span
                        className="aether-sector-dot"
                        style={{ backgroundColor: sector.color, boxShadow: `0 0 10px ${sector.color}` }}
                        aria-hidden="true"
                      />
                      <span className="aether-sector-name">{sector.name}</span>
                      <span className="aether-mono aether-sector-code">{sector.code}</span>
                    </span>
                    <span className="aether-sector-desc">{sector.description}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      )}

      {/* Expandable Tune Drawer */}
      {isGalaxy && activePanel === 'tune' && (
        <aside
          id="aether-tune-panel"
          className="aether-drawer"
          aria-label="Universe parameters"
          data-testid="tune-panel"
        >
          <div className="aether-drawer-header">
            <span className="aether-eyebrow">Field Parameters</span>
            <button
              type="button"
              className="aether-text-btn"
              onClick={resetExperience}
            >
              Reset
            </button>
          </div>

          <label className="aether-control">
            <span className="aether-control-row">
              <span>Rotation</span>
              <span className="aether-mono">
                {reducedMotion ? 'Reduced' : `${rotationSpeed.toFixed(1)}×`}
              </span>
            </span>
            <input
              type="range"
              min="0"
              max="2.5"
              step="0.1"
              value={rotationSpeed}
              onChange={(event) => setRotationSpeed(parseFloat(event.target.value))}
              disabled={reducedMotion}
            />
          </label>

          <label className="aether-control">
            <span className="aether-control-row">
              <span>Core Luminosity</span>
              <span className="aether-mono">{Math.round(coreIntensity * 100)}%</span>
            </span>
            <input
              type="range"
              min="0.4"
              max="1.8"
              step="0.05"
              value={coreIntensity}
              onChange={(event) => setCoreIntensity(parseFloat(event.target.value))}
            />
          </label>

          <div className="aether-control">
            <span className="aether-control-row">
              <span>Nebula Environment</span>
            </span>
            <div className="aether-tier-group" role="radiogroup" aria-label="Nebula environment">
              {NEBULA_THEME_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={nebulaTheme === id}
                  className={`aether-tier-btn${nebulaTheme === id ? ' is-active' : ''}`}
                  onClick={() => setNebulaTheme(id)}
                >
                  {NEBULA_THEMES[id].label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <label className="aether-control">
            <span className="aether-control-row">
              <span>Ambient Audio</span>
              <span className="aether-mono">
                {!audioEnabled ? 'Off' : audioMuted ? 'Muted' : `${Math.round(audioVolume * 100)}%`}
              </span>
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={audioVolume}
              onChange={(event) => setAudioVolume(parseFloat(event.target.value))}
              data-testid="audio-volume-slider"
            />
          </label>

          <div className="aether-control">
            <span className="aether-control-row">
              <span>Particle Density</span>
              <span className="aether-mono">
                {(
                  activeQuality.galaxyParticles +
                  activeQuality.dustParticles +
                  activeQuality.backgroundStars
                ).toLocaleString()}
              </span>
            </span>
            <div className="aether-tier-group" role="radiogroup" aria-label="Render quality">
              {QUALITY_ORDER.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  role="radio"
                  aria-checked={qualityTier === tier}
                  className={`aether-tier-btn${qualityTier === tier ? ' is-active' : ''}`}
                  onClick={() => setQualityTier(tier)}
                >
                  {QUALITY_CONFIGS[tier].label}
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* Bottom Navigation & Quiet Metadata */}
      <footer className="aether-bottombar">
        <div className="aether-meta-left" aria-live="polite">
          <span className="aether-coordinates">{coordsLabel}</span>
          <span className="aether-hint">
            {isForge
              ? 'Drag to inspect · Scroll to zoom · P to exit Forge'
              : isEditor
                ? 'Drag planets to move orbits · Scroll to zoom · E to exit'
                : 'Drag to orbit · Scroll to zoom · Move to ripple'}
          </span>
        </div>

        {isGalaxy && (
          <nav className="aether-nav" aria-label="Camera viewpoints">
            {CAMERA_PRESETS.map((preset, index) => {
              const isActive = !activeSector && cameraPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`aether-nav-btn${isActive ? ' is-active' : ''}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => setCameraPreset(preset.id)}
                  data-testid={`nav-${preset.id}`}
                  title={`${preset.description} (${index + 1})`}
                >
                  <span className="aether-nav-index">0{index + 1}</span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        <div className="aether-meta-right">
          {isGalaxy && blackHoleMode && (
            <span className="aether-motion-badge is-bh-badge">Singularity</span>
          )}
          {reducedMotion && (
            <span className="aether-motion-badge" data-testid="reduced-motion-badge">
              Reduced motion
            </span>
          )}
          <span className="aether-quality-tag">{activeQuality.label}</span>
        </div>
      </footer>
    </div>
  );
}
