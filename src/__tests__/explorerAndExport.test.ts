import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildStarMapNodes,
  computeWarpIntensity,
  getNextNebulaTheme,
  NEBULA_THEME_ORDER,
} from '../core/explorer';
import {
  createDefaultSolarSystem,
  exportSolarSystemJson,
  importSolarSystemJson,
} from '../core/universeEditor';
import { useAetherStore } from '../store/useAetherStore';

describe('Milestone 5 explorer helpers & JSON export/import', () => {
  beforeEach(() => {
    useAetherStore.setState({
      appMode: 'galaxy',
      nebulaTheme: 'deep-void',
      hyperspaceActive: false,
      hyperspaceDestination: null,
      flybyPlanetId: null,
      cinematicMode: false,
      starMapOpen: false,
      audioEnabled: false,
      audioMuted: false,
      audioVolume: 0.45,
      universeSystem: createDefaultSolarSystem(),
    });
  });

  it('computes smooth bounded warp intensity curve', () => {
    expect(computeWarpIntensity(0)).toBe(0);
    expect(computeWarpIntensity(0.5)).toBe(1);
    expect(computeWarpIntensity(1)).toBe(0);
    expect(computeWarpIntensity(-2)).toBe(0);
    expect(computeWarpIntensity(5)).toBe(0);
  });

  it('cycles through all three nebula themes', () => {
    let theme = NEBULA_THEME_ORDER[0];
    const seen = new Set<string>([theme]);
    for (let i = 0; i < 3; i++) {
      theme = getNextNebulaTheme(theme);
      seen.add(theme);
    }
    expect(seen.size).toBe(3);
  });

  it('builds star map nodes including saved systems', () => {
    const sys = createDefaultSolarSystem();
    const nodes = buildStarMapNodes([sys]);
    expect(nodes.length).toBeGreaterThanOrEqual(4);
    expect(nodes.some((n) => n.kind === 'galaxy')).toBe(true);
    expect(nodes.some((n) => n.kind === 'forge')).toBe(true);
    expect(nodes.some((n) => n.systemId === sys.id)).toBe(true);
  });

  it('exports and imports versioned solar system JSON safely', () => {
    const sys = createDefaultSolarSystem();
    const json = exportSolarSystemJson(sys);
    const result = importSolarSystemJson(json);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.system.name).toBe(sys.name);
      expect(result.system.planets.length).toBe(sys.planets.length);
      expect(result.system.star.radius).toBe(sys.star.radius);
    }
  });

  it('rejects malformed or incompatible solar system imports safely', () => {
    expect(importSolarSystemJson('').ok).toBe(false);
    expect(importSolarSystemJson('{bad json').ok).toBe(false);
    expect(importSolarSystemJson('{"format":"unknown","version":1}').ok).toBe(false);
    expect(importSolarSystemJson('{"format":"aether-solar-system","version":99,"system":{}}').ok).toBe(false);
    expect(importSolarSystemJson('{"hello":"world"}').ok).toBe(false);
  });

  it('manages hyperspace, flyby, cinematic mode, star map, and audio store state', () => {
    const store = useAetherStore.getState();

    store.startHyperspaceTravel({
      mode: 'editor',
      themeId: 'violet-veil',
      label: 'Helios System',
    });
    expect(useAetherStore.getState().hyperspaceActive).toBe(true);
    store.completeHyperspaceTravel();
    expect(useAetherStore.getState().hyperspaceActive).toBe(false);
    expect(useAetherStore.getState().appMode).toBe('editor');
    expect(useAetherStore.getState().nebulaTheme).toBe('violet-veil');

    const firstPlanetId = useAetherStore.getState().universeSystem.planets[0].id;
    store.startPlanetFlyby(firstPlanetId);
    expect(useAetherStore.getState().flybyPlanetId).toBe(firstPlanetId);
    store.stopPlanetFlyby();
    expect(useAetherStore.getState().flybyPlanetId).toBeNull();

    store.setCinematicMode(true);
    expect(useAetherStore.getState().cinematicMode).toBe(true);
    store.setCinematicMode(false);

    store.setAudioVolume(2.5);
    expect(useAetherStore.getState().audioVolume).toBe(1);
    store.setAudioVolume(-1);
    expect(useAetherStore.getState().audioVolume).toBe(0);
  });
});
