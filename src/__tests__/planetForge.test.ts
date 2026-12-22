import { describe, expect, it } from 'vitest';
import {
  clampPlanetConfig,
  createDefaultShowcasePlanets,
  deleteSavedPlanet,
  deriveNextSeed,
  generatePlanetConfig,
  loadSavedPlanets,
  MAX_SAVED_PLANETS,
  PLANET_LIMITS,
  PLANET_TYPES,
  samplePlanetElevation,
  savePlanetConfig,
  type KeyValueStorageLike,
} from '../core/planetForge';

function createMemoryStorage(): KeyValueStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('planet forge deterministic core', () => {
  it('reproduces the exact same planet for the same seed and type', () => {
    const a = generatePlanetConfig(42026, 'terrestrial');
    const b = generatePlanetConfig(42026, 'terrestrial');
    expect(a).toEqual(b);

    const elevA = samplePlanetElevation(0.6, 0.3, -0.7, a);
    const elevB = samplePlanetElevation(0.6, 0.3, -0.7, b);
    expect(elevA).toBe(elevB);
    expect(elevA).toBeGreaterThanOrEqual(0);
    expect(elevA).toBeLessThanOrEqual(1);
  });

  it('generates distinct valid planets for all five required types', () => {
    const showcase = createDefaultShowcasePlanets();
    expect(Object.keys(showcase)).toHaveLength(PLANET_TYPES.length);

    for (const type of PLANET_TYPES) {
      const planet = showcase[type];
      expect(planet.type).toBe(type);
      expect(planet.name.length).toBeGreaterThan(2);
      expect(planet.terrainScale).toBeGreaterThanOrEqual(PLANET_LIMITS.terrainScale.min);
      expect(planet.terrainScale).toBeLessThanOrEqual(PLANET_LIMITS.terrainScale.max);
      expect(planet.ringOpacity).toBeGreaterThanOrEqual(PLANET_LIMITS.ringOpacity.min);
      expect(planet.ringOpacity).toBeLessThanOrEqual(PLANET_LIMITS.ringOpacity.max);
    }

    // Gas giants showcase signature rings by default; ocean worlds have higher sea level than volcanic.
    expect(showcase['gas-giant'].ringEnabled).toBe(true);
    expect(showcase.ocean.oceanLevel).toBeGreaterThan(showcase.volcanic.oceanLevel);
  });

  it('clamps out-of-range and invalid parameters safely', () => {
    const base = generatePlanetConfig(12345, 'frozen');
    const clamped = clampPlanetConfig({
      ...base,
      seed: -50,
      terrainScale: 99,
      continentHeight: -4,
      oceanLevel: Number.NaN,
      atmosphereIntensity: 10,
      cloudCoverage: -1,
      ringInnerRadius: 0.2,
      ringWidth: 20,
      ringOpacity: 5,
      ringTilt: 9,
      ringColor: 'not-a-hex',
      rotationSpeed: -2,
    });

    expect(clamped.seed).toBe(50);
    expect(clamped.terrainScale).toBe(PLANET_LIMITS.terrainScale.max);
    expect(clamped.continentHeight).toBe(PLANET_LIMITS.continentHeight.min);
    expect(Number.isFinite(clamped.oceanLevel)).toBe(true);
    expect(clamped.atmosphereIntensity).toBe(PLANET_LIMITS.atmosphereIntensity.max);
    expect(clamped.cloudCoverage).toBe(PLANET_LIMITS.cloudCoverage.min);
    expect(clamped.ringInnerRadius).toBe(PLANET_LIMITS.ringInnerRadius.min);
    expect(clamped.ringWidth).toBe(PLANET_LIMITS.ringWidth.max);
    expect(clamped.ringOpacity).toBe(PLANET_LIMITS.ringOpacity.max);
    expect(clamped.ringTilt).toBe(PLANET_LIMITS.ringTilt.max);
    expect(clamped.ringColor).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(clamped.rotationSpeed).toBe(PLANET_LIMITS.rotationSpeed.min);
  });

  it('regenerates varied worlds deterministically from sequential seeds', () => {
    const s1 = 42026;
    const s2 = deriveNextSeed(s1);
    const s3 = deriveNextSeed(s2);

    expect(s2).not.toBe(s1);
    expect(s3).not.toBe(s2);
    expect(deriveNextSeed(s1)).toBe(s2);

    const p1 = generatePlanetConfig(s1, 'terrestrial');
    const p2 = generatePlanetConfig(s2, 'terrestrial');
    expect(p1.seed).not.toBe(p2.seed);
  });

  it('saves, restores, deduplicates, caps, and deletes planet configs locally', () => {
    const storage = createMemoryStorage();
    const pA = generatePlanetConfig(101, 'terrestrial');
    const pB = generatePlanetConfig(202, 'volcanic');

    let saved = savePlanetConfig(pA, [], storage);
    saved = savePlanetConfig(pB, saved, storage);
    expect(saved).toHaveLength(2);
    expect(loadSavedPlanets(storage)).toHaveLength(2);

    // Saving same seed+type deduplicates cleanly.
    saved = savePlanetConfig(pA, saved, storage);
    expect(saved).toHaveLength(2);
    expect(saved[0].id).toBe(pA.id);

    // Delete works and persists.
    saved = deleteSavedPlanet(pB.id, saved, storage);
    expect(saved).toHaveLength(1);
    expect(loadSavedPlanets(storage)[0].id).toBe(pA.id);

    // Enforces MAX_SAVED_PLANETS cap.
    for (let i = 0; i < MAX_SAVED_PLANETS + 4; i++) {
      saved = savePlanetConfig(generatePlanetConfig(1000 + i, 'ocean'), saved, storage);
    }
    expect(saved).toHaveLength(MAX_SAVED_PLANETS);
  });
});
