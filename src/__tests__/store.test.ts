import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_GRAVITY_WELLS } from '../core/gravity';
import { generatePlanetConfig } from '../core/planetForge';
import { INITIAL_MOTION_DEFAULTS, useAetherStore } from '../store/useAetherStore';

describe('useAetherStore', () => {
  beforeEach(() => {
    useAetherStore.setState({
      cameraPreset: 'overview',
      cameraTransitionId: 0,
      qualityTier: 'high',
      isSceneReady: false,
      introComplete: false,
      reducedMotion: false,
      isControlsOpen: false,
      activePanel: 'none',
      isPaused: INITIAL_MOTION_DEFAULTS.isPaused,
      rotationSpeed: INITIAL_MOTION_DEFAULTS.rotationSpeed,
      coreIntensity: INITIAL_MOTION_DEFAULTS.coreIntensity,
      gravityWells: [],
      selectedWellId: null,
      placementMode: 'none',
      defaultStrength: 1.25,
      defaultRadius: 5.6,
      blackHoleMode: false,
      activeSectorId: null,
      showTrails: true,
      physicsBackend: 'cpu',
      simResetId: 0,
      appMode: 'galaxy',
      planetConfig: generatePlanetConfig(42026, 'terrestrial'),
      savedPlanets: [],
    });
  });

  it('updates camera preset and increments transition counter', () => {
    useAetherStore.getState().setCameraPreset('core');
    const state = useAetherStore.getState();

    expect(state.cameraPreset).toBe('core');
    expect(state.cameraTransitionId).toBe(1);
  });

  it('clamps rotation speed and core intensity to safe bounds', () => {
    const store = useAetherStore.getState();
    store.setRotationSpeed(9);
    expect(useAetherStore.getState().rotationSpeed).toBe(2.5);

    store.setRotationSpeed(-1);
    expect(useAetherStore.getState().rotationSpeed).toBe(0);

    store.setCoreIntensity(4);
    expect(useAetherStore.getState().coreIntensity).toBe(1.8);

    store.setCoreIntensity(0.1);
    expect(useAetherStore.getState().coreIntensity).toBe(0.4);
  });

  it('toggles pause and controls panel cleanly', () => {
    const store = useAetherStore.getState();
    store.togglePaused();
    store.toggleControls();

    expect(useAetherStore.getState().isPaused).toBe(true);
    expect(useAetherStore.getState().isControlsOpen).toBe(true);
  });

  it('resets camera and motion values back to defaults', () => {
    const store = useAetherStore.getState();
    store.setCameraPreset('rim');
    store.setRotationSpeed(2.2);
    store.setCoreIntensity(1.6);
    store.togglePaused();

    store.resetExperience();

    const state = useAetherStore.getState();
    expect(state.cameraPreset).toBe('overview');
    expect(state.isPaused).toBe(false);
    expect(state.rotationSpeed).toBe(1);
    expect(state.coreIntensity).toBe(1);
    expect(state.cameraTransitionId).toBe(2);
  });

  it('adds, updates, caps, and removes gravity wells safely', () => {
    const store = useAetherStore.getState();
    const added = store.addGravityWell([4, 0, -2], { isBlackHole: true, strength: 1.8 });
    expect(added).not.toBeNull();
    expect(useAetherStore.getState().gravityWells.length).toBe(1);
    expect(useAetherStore.getState().selectedWellId).toBe(added!.id);

    store.updateGravityWell(added!.id, { strength: 99, radius: 0.5 });
    const updated = useAetherStore.getState().gravityWells[0];
    expect(updated.strength).toBe(3.0);
    expect(updated.radius).toBe(2.0);

    for (let i = 0; i < MAX_GRAVITY_WELLS + 2; i++) {
      store.addGravityWell([i, 0, 0]);
    }
    expect(useAetherStore.getState().gravityWells.length).toBe(MAX_GRAVITY_WELLS);

    store.removeGravityWell(added!.id);
    expect(useAetherStore.getState().gravityWells.length).toBe(MAX_GRAVITY_WELLS - 1);

    store.clearGravityWells();
    expect(useAetherStore.getState().gravityWells.length).toBe(0);
    expect(useAetherStore.getState().selectedWellId).toBeNull();
  });

  it('supports binary preset, black-hole mode, and galaxy sector selection', () => {
    const store = useAetherStore.getState();
    store.spawnBinaryPreset();
    expect(useAetherStore.getState().gravityWells.length).toBe(2);

    store.toggleBlackHoleMode();
    expect(useAetherStore.getState().blackHoleMode).toBe(true);

    store.selectSector('violet-nursery');
    expect(useAetherStore.getState().activeSectorId).toBe('violet-nursery');

    store.setCameraPreset('core');
    expect(useAetherStore.getState().activeSectorId).toBeNull();
  });

  it('toggles trails, tracks physics backend, and increments simResetId on reset', () => {
    const store = useAetherStore.getState();
    expect(store.showTrails).toBe(true);
    store.toggleTrails();
    expect(useAetherStore.getState().showTrails).toBe(false);

    store.setPhysicsBackend('gpu');
    expect(useAetherStore.getState().physicsBackend).toBe('gpu');

    const beforeReset = useAetherStore.getState().simResetId;
    store.resetSimulation();
    expect(useAetherStore.getState().simResetId).toBe(beforeReset + 1);

    store.resetExperience();
    expect(useAetherStore.getState().simResetId).toBe(beforeReset + 2);
  });

  it('switches to Planet Forge, regenerates planets, saves, restores, and removes them', () => {
    const store = useAetherStore.getState();
    store.toggleAppMode();
    expect(useAetherStore.getState().appMode).toBe('forge');

    store.setPlanetType('volcanic');
    const volcanic = useAetherStore.getState().planetConfig;
    expect(volcanic.type).toBe('volcanic');

    store.saveCurrentPlanet();
    expect(useAetherStore.getState().savedPlanets).toHaveLength(1);

    store.setPlanetType('gas-giant');
    expect(useAetherStore.getState().planetConfig.type).toBe('gas-giant');

    store.loadSavedPlanet(volcanic.id);
    expect(useAetherStore.getState().planetConfig.type).toBe('volcanic');

    store.removeSavedPlanet(volcanic.id);
    expect(useAetherStore.getState().savedPlanets).toHaveLength(0);

    const prevSeed = useAetherStore.getState().planetConfig.seed;
    store.regeneratePlanet();
    expect(useAetherStore.getState().planetConfig.seed).not.toBe(prevSeed);
  });

  it('manages Universe Editor star, planets, moons, and saved systems', () => {
    const store = useAetherStore.getState();
    store.setAppMode('editor');
    expect(useAetherStore.getState().appMode).toBe('editor');

    const startCount = useAetherStore.getState().universeSystem.planets.length;
    store.addPlanetToUniverse(generatePlanetConfig(55555, 'ocean'));
    const afterAdd = useAetherStore.getState().universeSystem.planets;
    expect(afterAdd.length).toBe(startCount + 1);

    const addedId = afterAdd[afterAdd.length - 1].id;
    store.addMoonToUniversePlanet(addedId);
    expect(
      useAetherStore.getState().universeSystem.planets.find((p) => p.id === addedId)?.moons.length
    ).toBe(1);

    store.saveCurrentSystem();
    expect(useAetherStore.getState().savedSystems.length).toBeGreaterThanOrEqual(1);

    store.removeUniversePlanet(addedId);
    expect(useAetherStore.getState().universeSystem.planets.length).toBe(startCount);

    store.updateSystemStar({ radius: 1.8 });
    expect(useAetherStore.getState().universeSystem.star.radius).toBe(1.8);
  });
});
