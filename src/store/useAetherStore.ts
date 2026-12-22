import { create } from 'zustand';
import type { CameraPresetId } from '../core/cameraPresets';
import type { QualityTier } from '../core/deviceTier';
import {
  clampRadius,
  clampStrength,
  createBinaryPairWells,
  createGravityWell,
  DEFAULT_WELL_RADIUS,
  DEFAULT_WELL_STRENGTH,
  MAX_GRAVITY_WELLS,
  type GravityWell,
} from '../core/gravity';
import type { GalaxySectorId } from '../core/sectors';
import {
  clampPlanetConfig,
  deleteSavedPlanet,
  deriveNextSeed,
  generatePlanetConfig,
  loadSavedPlanets,
  savePlanetConfig,
  type PlanetConfig,
  type PlanetType,
} from '../core/planetForge';

import {
  addMoonToPlanet,
  addPlanetToSystem,
  clampSolarSystem,
  clampStar,
  createDefaultSolarSystem,
  deleteSavedSystem,
  importSolarSystemJson,
  loadSavedSystems,
  removeMoonFromPlanet,
  removePlanetFromSystem,
  saveSolarSystem,
  updatePlanetInSystem,
  type CentralStar,
  type ImportSystemResult,
  type OrbitingPlanet,
  type SolarSystemConfig,
} from '../core/universeEditor';
import {
  getNextNebulaTheme,
  type NebulaThemeId,
  type StarMapNode,
} from '../core/explorer';

export type AppMode = 'galaxy' | 'forge' | 'editor';
export type ActivePanel = 'none' | 'tune' | 'gravity' | 'sectors';
export type PlacementMode = 'none' | 'well' | 'blackhole';
export type PhysicsBackend = 'gpu' | 'cpu';

export interface HyperspaceDestination {
  mode: AppMode;
  systemId?: string;
  themeId?: NebulaThemeId;
  label: string;
}

export interface AetherState {
  cameraPreset: CameraPresetId;
  cameraTransitionId: number;
  qualityTier: QualityTier;
  isSceneReady: boolean;
  introComplete: boolean;
  reducedMotion: boolean;
  isControlsOpen: boolean;
  activePanel: ActivePanel;
  isPaused: boolean;
  rotationSpeed: number;
  coreIntensity: number;

  // Milestone 2: Interactive Gravity Engine & Sectors
  gravityWells: GravityWell[];
  selectedWellId: string | null;
  placementMode: PlacementMode;
  defaultStrength: number;
  defaultRadius: number;
  blackHoleMode: boolean;
  activeSectorId: GalaxySectorId | null;

  // Milestone 2.5: Persistent Particle Dynamics & Trails
  showTrails: boolean;
  physicsBackend: PhysicsBackend;
  simResetId: number;

  // Milestone 3: Planet Forge
  appMode: AppMode;
  planetConfig: PlanetConfig;
  savedPlanets: PlanetConfig[];

  // Milestone 4: Universe Editor
  universeSystem: SolarSystemConfig;
  savedSystems: SolarSystemConfig[];
  selectedBodyId: string | null;

  // Milestone 5: Cinematic Universe Explorer
  nebulaTheme: NebulaThemeId;
  hyperspaceActive: boolean;
  hyperspaceId: number;
  hyperspaceDestination: HyperspaceDestination | null;
  flybyPlanetId: string | null;
  cinematicMode: boolean;
  starMapOpen: boolean;
  audioEnabled: boolean;
  audioMuted: boolean;
  audioVolume: number;

  setCameraPreset: (preset: CameraPresetId) => void;
  retriggerCameraPreset: () => void;
  setQualityTier: (tier: QualityTier) => void;
  setSceneReady: (ready: boolean) => void;
  setIntroComplete: (complete: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setControlsOpen: (open: boolean) => void;
  toggleControls: () => void;
  setActivePanel: (panel: ActivePanel) => void;
  togglePanel: (panel: Exclude<ActivePanel, 'none'>) => void;
  togglePaused: () => void;
  setRotationSpeed: (speed: number) => void;
  setCoreIntensity: (intensity: number) => void;

  // Gravity & Sector actions
  addGravityWell: (
    position: [number, number, number],
    options?: { isBlackHole?: boolean; strength?: number; radius?: number; label?: string }
  ) => GravityWell | null;
  removeGravityWell: (id: string) => void;
  updateGravityWell: (
    id: string,
    patch: Partial<Pick<GravityWell, 'strength' | 'radius' | 'isBlackHole' | 'label'>>
  ) => void;
  clearGravityWells: () => void;
  selectGravityWell: (id: string | null) => void;
  setPlacementMode: (mode: PlacementMode) => void;
  setDefaultStrength: (strength: number) => void;
  setDefaultRadius: (radius: number) => void;
  spawnBinaryPreset: () => void;
  toggleBlackHoleMode: () => void;
  setBlackHoleMode: (enabled: boolean) => void;
  selectSector: (sectorId: GalaxySectorId) => void;
  clearActiveSector: () => void;

  // Persistent particle simulation actions
  toggleTrails: () => void;
  setShowTrails: (show: boolean) => void;
  setPhysicsBackend: (backend: PhysicsBackend) => void;
  resetSimulation: () => void;

  // Planet Forge actions
  setAppMode: (mode: AppMode) => void;
  toggleAppMode: () => void;
  updatePlanetConfig: (patch: Partial<PlanetConfig>) => void;
  setPlanetType: (type: PlanetType) => void;
  regeneratePlanet: (seed?: number) => void;
  randomizePlanet: () => void;
  saveCurrentPlanet: () => void;
  loadSavedPlanet: (id: string) => void;
  removeSavedPlanet: (id: string) => void;

  // Universe Editor actions
  selectBody: (id: string | null) => void;
  updateSystemName: (name: string) => void;
  updateSystemStar: (patch: Partial<CentralStar>) => void;
  addPlanetToUniverse: (planetConfig: PlanetConfig, orbitRadius?: number) => void;
  updateUniversePlanet: (planetId: string, patch: Partial<Omit<OrbitingPlanet, 'id'>>) => void;
  removeUniversePlanet: (planetId: string) => void;
  addMoonToUniversePlanet: (planetId: string) => void;
  removeMoonFromUniversePlanet: (planetId: string, moonId: string) => void;
  saveCurrentSystem: () => void;
  loadSavedSystem: (id: string) => void;
  removeSavedSystem: (id: string) => void;
  resetUniverseSystem: () => void;
  importSystemFromJson: (raw: string) => ImportSystemResult;

  // Milestone 5 actions
  setNebulaTheme: (theme: NebulaThemeId) => void;
  cycleNebulaTheme: () => void;
  startHyperspaceTravel: (destination: HyperspaceDestination) => void;
  travelToStarMapNode: (node: StarMapNode) => void;
  completeHyperspaceTravel: () => void;
  cancelHyperspaceTravel: () => void;
  startPlanetFlyby: (planetId: string) => void;
  stopPlanetFlyby: () => void;
  setCinematicMode: (enabled: boolean) => void;
  toggleCinematicMode: () => void;
  setStarMapOpen: (open: boolean) => void;
  toggleStarMap: () => void;
  setAudioEnabled: (enabled: boolean) => void;
  toggleAudioEnabled: () => void;
  setAudioMuted: (muted: boolean) => void;
  toggleAudioMuted: () => void;
  setAudioVolume: (volume: number) => void;

  resetExperience: () => void;
}

export const INITIAL_MOTION_DEFAULTS = {
  rotationSpeed: 1,
  coreIntensity: 1,
  isPaused: false,
} as const;

let nextWellSequence = 1;

export const useAetherStore = create<AetherState>((set, get) => ({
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
  defaultStrength: DEFAULT_WELL_STRENGTH,
  defaultRadius: DEFAULT_WELL_RADIUS,
  blackHoleMode: false,
  activeSectorId: null,

  showTrails: true,
  physicsBackend: 'cpu',
  simResetId: 0,

  appMode: 'galaxy',
  planetConfig: generatePlanetConfig(42026, 'terrestrial'),
  savedPlanets: loadSavedPlanets(),

  universeSystem: createDefaultSolarSystem(),
  savedSystems: loadSavedSystems(),
  selectedBodyId: 'body-aether-terra',

  nebulaTheme: 'deep-void',
  hyperspaceActive: false,
  hyperspaceId: 0,
  hyperspaceDestination: null,
  flybyPlanetId: null,
  cinematicMode: false,
  starMapOpen: false,
  audioEnabled: false,
  audioMuted: false,
  audioVolume: 0.45,

  setCameraPreset: (preset) =>
    set((state) => ({
      cameraPreset: preset,
      activeSectorId: null,
      cameraTransitionId: state.cameraTransitionId + 1,
    })),

  retriggerCameraPreset: () =>
    set((state) => ({
      cameraTransitionId: state.cameraTransitionId + 1,
    })),

  setQualityTier: (tier) => set({ qualityTier: tier }),

  setSceneReady: (ready) => set({ isSceneReady: ready }),

  setIntroComplete: (complete) => set({ introComplete: complete }),

  setReducedMotion: (reduced) => set({ reducedMotion: reduced }),

  setControlsOpen: (open) =>
    set({
      isControlsOpen: open,
      activePanel: open ? 'tune' : 'none',
    }),

  toggleControls: () =>
    set((state) => {
      const next = !state.isControlsOpen;
      return {
        isControlsOpen: next,
        activePanel: next ? 'tune' : 'none',
      };
    }),

  setActivePanel: (panel) =>
    set({
      activePanel: panel,
      isControlsOpen: panel === 'tune',
    }),

  togglePanel: (panel) =>
    set((state) => {
      const next = state.activePanel === panel ? 'none' : panel;
      return {
        activePanel: next,
        isControlsOpen: next === 'tune',
      };
    }),

  togglePaused: () => set((state) => ({ isPaused: !state.isPaused })),

  setRotationSpeed: (speed) =>
    set({
      rotationSpeed: Math.max(0, Math.min(2.5, speed)),
    }),

  setCoreIntensity: (intensity) =>
    set({
      coreIntensity: Math.max(0.4, Math.min(1.8, intensity)),
    }),

  addGravityWell: (position, options) => {
    const state = get();
    if (state.gravityWells.length >= MAX_GRAVITY_WELLS) {
      return null;
    }

    const seq = nextWellSequence++;
    const well = createGravityWell(
      {
        id: `well-${seq}`,
        position,
        strength: options?.strength ?? state.defaultStrength,
        radius: options?.radius ?? state.defaultRadius,
        isBlackHole: options?.isBlackHole ?? state.placementMode === 'blackhole',
        label: options?.label,
      },
      seq
    );

    set({
      gravityWells: [...state.gravityWells, well],
      selectedWellId: well.id,
      placementMode: 'none',
    });
    return well;
  },

  removeGravityWell: (id) =>
    set((state) => {
      const nextWells = state.gravityWells.filter((well) => well.id !== id);
      const nextSelected =
        state.selectedWellId === id
          ? (nextWells[nextWells.length - 1]?.id ?? null)
          : state.selectedWellId;
      return {
        gravityWells: nextWells,
        selectedWellId: nextSelected,
      };
    }),

  updateGravityWell: (id, patch) =>
    set((state) => ({
      gravityWells: state.gravityWells.map((well) => {
        if (well.id !== id) return well;
        return {
          ...well,
          strength: patch.strength !== undefined ? clampStrength(patch.strength) : well.strength,
          radius: patch.radius !== undefined ? clampRadius(patch.radius) : well.radius,
          isBlackHole: patch.isBlackHole !== undefined ? patch.isBlackHole : well.isBlackHole,
          label: patch.label ?? well.label,
        };
      }),
    })),

  clearGravityWells: () =>
    set({
      gravityWells: [],
      selectedWellId: null,
      placementMode: 'none',
    }),

  selectGravityWell: (id) => set({ selectedWellId: id }),

  setPlacementMode: (mode) =>
    set((state) => ({
      placementMode: state.placementMode === mode ? 'none' : mode,
    })),

  setDefaultStrength: (strength) =>
    set({
      defaultStrength: clampStrength(strength),
    }),

  setDefaultRadius: (radius) =>
    set({
      defaultRadius: clampRadius(radius),
    }),

  spawnBinaryPreset: () =>
    set((state) => {
      const binary = createBinaryPairWells(state.defaultStrength, state.defaultRadius);
      return {
        gravityWells: binary,
        selectedWellId: binary[0].id,
        placementMode: 'none',
      };
    }),

  toggleBlackHoleMode: () =>
    set((state) => ({
      blackHoleMode: !state.blackHoleMode,
    })),

  setBlackHoleMode: (enabled) => set({ blackHoleMode: enabled }),

  selectSector: (sectorId) =>
    set((state) => ({
      activeSectorId: sectorId,
      cameraTransitionId: state.cameraTransitionId + 1,
    })),

  clearActiveSector: () =>
    set((state) => ({
      activeSectorId: null,
      cameraPreset: 'overview',
      cameraTransitionId: state.cameraTransitionId + 1,
    })),

  toggleTrails: () => set((state) => ({ showTrails: !state.showTrails })),

  setShowTrails: (show) => set({ showTrails: show }),

  setPhysicsBackend: (backend) => set({ physicsBackend: backend }),

  resetSimulation: () =>
    set((state) => ({
      simResetId: state.simResetId + 1,
    })),

  setAppMode: (mode) =>
    set({
      appMode: mode,
      placementMode: 'none',
    }),

  toggleAppMode: () =>
    set((state) => ({
      appMode: state.appMode === 'galaxy' ? 'forge' : 'galaxy',
      placementMode: 'none',
    })),

  updatePlanetConfig: (patch) =>
    set((state) => ({
      planetConfig: clampPlanetConfig({
        ...state.planetConfig,
        ...patch,
      }),
    })),

  setPlanetType: (type) =>
    set((state) => ({
      planetConfig: generatePlanetConfig(state.planetConfig.seed, type, Date.now()),
    })),

  regeneratePlanet: (seed) =>
    set((state) => ({
      planetConfig: generatePlanetConfig(
        seed ?? deriveNextSeed(state.planetConfig.seed),
        state.planetConfig.type,
        Date.now()
      ),
    })),

  randomizePlanet: () =>
    set((state) => ({
      planetConfig: generatePlanetConfig(
        deriveNextSeed(state.planetConfig.seed + Math.floor(Date.now() % 997)),
        undefined,
        Date.now()
      ),
    })),

  saveCurrentPlanet: () =>
    set((state) => {
      const next = savePlanetConfig(
        { ...state.planetConfig, createdAt: Date.now() },
        state.savedPlanets
      );
      return { savedPlanets: next };
    }),

  loadSavedPlanet: (id) =>
    set((state) => {
      const found = state.savedPlanets.find((p) => p.id === id);
      if (!found) return state;
      return { planetConfig: clampPlanetConfig(found) };
    }),

  removeSavedPlanet: (id) =>
    set((state) => ({
      savedPlanets: deleteSavedPlanet(id, state.savedPlanets),
    })),

  selectBody: (id) => set({ selectedBodyId: id }),

  updateSystemName: (name) =>
    set((state) => ({
      universeSystem: clampSolarSystem({
        ...state.universeSystem,
        name,
      }),
    })),

  updateSystemStar: (patch) =>
    set((state) => ({
      universeSystem: {
        ...state.universeSystem,
        star: clampStar({
          ...state.universeSystem.star,
          ...patch,
        }),
      },
    })),

  addPlanetToUniverse: (planetConfig, orbitRadius) =>
    set((state) => {
      const next = addPlanetToSystem(state.universeSystem, planetConfig, orbitRadius);
      const added = next.planets[next.planets.length - 1];
      return {
        universeSystem: next,
        selectedBodyId: added?.id ?? state.selectedBodyId,
      };
    }),

  updateUniversePlanet: (planetId, patch) =>
    set((state) => ({
      universeSystem: updatePlanetInSystem(state.universeSystem, planetId, patch),
    })),

  removeUniversePlanet: (planetId) =>
    set((state) => {
      const next = removePlanetFromSystem(state.universeSystem, planetId);
      const nextSelected =
        state.selectedBodyId === planetId
          ? (next.planets[0]?.id ?? 'star')
          : state.selectedBodyId;
      return {
        universeSystem: next,
        selectedBodyId: nextSelected,
      };
    }),

  addMoonToUniversePlanet: (planetId) =>
    set((state) => ({
      universeSystem: addMoonToPlanet(state.universeSystem, planetId),
    })),

  removeMoonFromUniversePlanet: (planetId, moonId) =>
    set((state) => ({
      universeSystem: removeMoonFromPlanet(state.universeSystem, planetId, moonId),
    })),

  saveCurrentSystem: () =>
    set((state) => ({
      savedSystems: saveSolarSystem(
        { ...state.universeSystem, createdAt: Date.now() },
        state.savedSystems
      ),
    })),

  loadSavedSystem: (id) =>
    set((state) => {
      const found = state.savedSystems.find((s) => s.id === id);
      if (!found) return state;
      const cloned = clampSolarSystem(found);
      return {
        universeSystem: cloned,
        selectedBodyId: cloned.planets[0]?.id ?? 'star',
      };
    }),

  removeSavedSystem: (id) =>
    set((state) => ({
      savedSystems: deleteSavedSystem(id, state.savedSystems),
    })),

  resetUniverseSystem: () => {
    const fresh = createDefaultSolarSystem();
    set({
      universeSystem: fresh,
      selectedBodyId: fresh.planets[1]?.id ?? 'star',
      flybyPlanetId: null,
    });
  },

  importSystemFromJson: (raw) => {
    const result = importSolarSystemJson(raw);
    if (!result.ok) return result;
    const saved = saveSolarSystem(result.system, get().savedSystems);
    set({
      universeSystem: result.system,
      savedSystems: saved,
      selectedBodyId: result.system.planets[0]?.id ?? 'star',
      flybyPlanetId: null,
    });
    return result;
  },

  setNebulaTheme: (theme) => set({ nebulaTheme: theme }),

  cycleNebulaTheme: () =>
    set((state) => ({
      nebulaTheme: getNextNebulaTheme(state.nebulaTheme),
    })),

  startHyperspaceTravel: (destination) =>
    set((state) => ({
      hyperspaceActive: true,
      hyperspaceId: state.hyperspaceId + 1,
      hyperspaceDestination: destination,
      starMapOpen: false,
      activePanel: 'none',
      isControlsOpen: false,
      placementMode: 'none',
      flybyPlanetId: null,
    })),

  travelToStarMapNode: (node) => {
    const mode: AppMode =
      node.kind === 'galaxy' ? 'galaxy' : node.kind === 'forge' ? 'forge' : 'editor';
    get().startHyperspaceTravel({
      mode,
      systemId: node.systemId,
      themeId: node.themeId,
      label: node.label,
    });
  },

  completeHyperspaceTravel: () =>
    set((state) => {
      const dest = state.hyperspaceDestination;
      if (!dest) {
        return { hyperspaceActive: false, hyperspaceDestination: null };
      }

      let nextSystem = state.universeSystem;
      let nextSelected = state.selectedBodyId;
      if (dest.mode === 'editor' && dest.systemId) {
        if (dest.systemId === 'system-helios-default') {
          nextSystem = createDefaultSolarSystem();
          nextSelected = nextSystem.planets[1]?.id ?? 'star';
        } else {
          const found = state.savedSystems.find((s) => s.id === dest.systemId);
          if (found) {
            nextSystem = clampSolarSystem(found);
            nextSelected = nextSystem.planets[0]?.id ?? 'star';
          }
        }
      }

      return {
        hyperspaceActive: false,
        hyperspaceDestination: null,
        appMode: dest.mode,
        nebulaTheme: dest.themeId ?? state.nebulaTheme,
        universeSystem: nextSystem,
        selectedBodyId: nextSelected,
        flybyPlanetId: null,
        cameraPreset: dest.mode === 'galaxy' ? 'overview' : state.cameraPreset,
        cameraTransitionId:
          dest.mode === 'galaxy' ? state.cameraTransitionId + 1 : state.cameraTransitionId,
      };
    }),

  cancelHyperspaceTravel: () =>
    set({
      hyperspaceActive: false,
      hyperspaceDestination: null,
    }),

  startPlanetFlyby: (planetId) =>
    set((state) => {
      const exists = state.universeSystem.planets.some((p) => p.id === planetId);
      if (!exists) return state;
      return {
        appMode: 'editor',
        selectedBodyId: planetId,
        flybyPlanetId: planetId,
        activePanel: 'none',
        isControlsOpen: false,
      };
    }),

  stopPlanetFlyby: () => set({ flybyPlanetId: null }),

  setCinematicMode: (enabled) =>
    set((state) => ({
      cinematicMode: enabled,
      activePanel: enabled ? 'none' : state.activePanel,
      isControlsOpen: enabled ? false : state.isControlsOpen,
      starMapOpen: enabled ? false : state.starMapOpen,
      placementMode: enabled ? 'none' : state.placementMode,
    })),

  toggleCinematicMode: () => {
    get().setCinematicMode(!get().cinematicMode);
  },

  setStarMapOpen: (open) =>
    set((state) => ({
      starMapOpen: open,
      activePanel: open ? 'none' : state.activePanel,
      isControlsOpen: open ? false : state.isControlsOpen,
      placementMode: open ? 'none' : state.placementMode,
    })),

  toggleStarMap: () => {
    get().setStarMapOpen(!get().starMapOpen);
  },

  setAudioEnabled: (enabled) => set({ audioEnabled: enabled }),

  toggleAudioEnabled: () =>
    set((state) => ({
      audioEnabled: !state.audioEnabled,
      audioMuted: !state.audioEnabled ? false : state.audioMuted,
    })),

  setAudioMuted: (muted) => set({ audioMuted: muted }),

  toggleAudioMuted: () => set((state) => ({ audioMuted: !state.audioMuted })),

  setAudioVolume: (volume) =>
    set({
      audioVolume: Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.45)),
    }),

  resetExperience: () =>
    set((state) => ({
      cameraPreset: 'overview',
      activeSectorId: null,
      cameraTransitionId: state.cameraTransitionId + 1,
      isPaused: INITIAL_MOTION_DEFAULTS.isPaused,
      rotationSpeed: INITIAL_MOTION_DEFAULTS.rotationSpeed,
      coreIntensity: INITIAL_MOTION_DEFAULTS.coreIntensity,
      placementMode: 'none',
      simResetId: state.simResetId + 1,
    })),
}));
