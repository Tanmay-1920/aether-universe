import { describe, expect, it } from 'vitest';
import { generatePlanetConfig, type KeyValueStorageLike } from '../core/planetForge';
import {
  addMoonToPlanet,
  addPlanetToSystem,
  computeOrbitalAngularSpeed,
  computeOrbitPosition,
  createDefaultSolarSystem,
  deleteSavedSystem,
  loadSavedSystems,
  MAX_MOONS_PER_PLANET,
  MAX_SYSTEM_PLANETS,
  removeMoonFromPlanet,
  removePlanetFromSystem,
  saveSolarSystem,
  updatePlanetInSystem,
} from '../core/universeEditor';

function createMemoryStorage(): KeyValueStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('universe editor deterministic core', () => {
  it('computes deterministic circular and inclined orbital positions', () => {
    const p0 = computeOrbitPosition(10, 0, 0, [0, 0, 0]);
    expect(p0[0]).toBeCloseTo(10, 6);
    expect(p0[1]).toBeCloseTo(0, 6);
    expect(p0[2]).toBeCloseTo(0, 6);

    const p90 = computeOrbitPosition(10, Math.PI / 2, 0.2, [1, 0, -2]);
    expect(p90[0]).toBeCloseTo(1, 5);
    expect(p90[1]).toBeCloseTo(10 * Math.sin(0.2), 5);
    expect(p90[2]).toBeCloseTo(-2 + 10 * Math.cos(0.2), 5);

    // Inner orbits spin faster than outer orbits under simplified Kepler-inspired scaling.
    expect(computeOrbitalAngularSpeed(4)).toBeGreaterThan(computeOrbitalAngularSpeed(14));
  });

  it('builds a valid starter solar system with central star, planets, and moons', () => {
    const system = createDefaultSolarSystem();
    expect(system.star.radius).toBeGreaterThan(0.5);
    expect(system.planets.length).toBeGreaterThanOrEqual(4);
    const totalMoons = system.planets.reduce((sum, p) => sum + p.moons.length, 0);
    expect(totalMoons).toBeGreaterThanOrEqual(3);
  });

  it('adds, updates, caps, and removes planets cleanly', () => {
    let system = createDefaultSolarSystem();
    const initialCount = system.planets.length;

    const custom = generatePlanetConfig(77777, 'frozen');
    system = addPlanetToSystem(system, custom, 18.0);
    expect(system.planets.length).toBe(initialCount + 1);

    const added = system.planets[system.planets.length - 1];
    expect(added.orbitRadius).toBeCloseTo(18.0, 2);

    system = updatePlanetInSystem(system, added.id, { orbitRadius: 99, size: 0.9 });
    const updated = system.planets.find((p) => p.id === added.id)!;
    expect(updated.orbitRadius).toBeLessThanOrEqual(22.0);
    expect(updated.size).toBe(0.9);

    for (let i = 0; i < MAX_SYSTEM_PLANETS + 2; i++) {
      system = addPlanetToSystem(system, generatePlanetConfig(100 + i, 'ocean'));
    }
    expect(system.planets.length).toBe(MAX_SYSTEM_PLANETS);

    system = removePlanetFromSystem(system, added.id);
    expect(system.planets.some((p) => p.id === added.id)).toBe(false);
  });

  it('adds, caps, and removes moons on orbiting planets', () => {
    let system = createDefaultSolarSystem();
    const targetId = system.planets[0].id;

    for (let i = 0; i < MAX_MOONS_PER_PLANET + 2; i++) {
      system = addMoonToPlanet(system, targetId);
    }
    const afterAdd = system.planets.find((p) => p.id === targetId)!;
    expect(afterAdd.moons.length).toBe(MAX_MOONS_PER_PLANET);

    const moonToDrop = afterAdd.moons[0].id;
    system = removeMoonFromPlanet(system, targetId, moonToDrop);
    const afterRemove = system.planets.find((p) => p.id === targetId)!;
    expect(afterRemove.moons.length).toBe(MAX_MOONS_PER_PLANET - 1);
  });

  it('saves, restores, and deletes solar systems locally', () => {
    const storage = createMemoryStorage();
    const system = createDefaultSolarSystem();

    let saved = saveSolarSystem(system, [], storage);
    expect(saved).toHaveLength(1);
    expect(loadSavedSystems(storage)[0].planets.length).toBe(system.planets.length);

    saved = deleteSavedSystem(saved[0].id, saved, storage);
    expect(saved).toHaveLength(0);
    expect(loadSavedSystems(storage)).toHaveLength(0);
  });
});
