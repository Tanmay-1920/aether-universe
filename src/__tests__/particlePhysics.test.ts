import { describe, expect, it } from 'vitest';
import { createBinaryPairWells, createGravityWell } from '../core/gravity';
import {
  buildTrailLineSegments,
  computeCircularOrbitSpeed,
  computeEquilibriumVelocity,
  computeGravitationalAcceleration,
  createParticleSimState,
  createTrailBufferState,
  recordTrailSample,
  resetParticleSim,
  resetTrailBuffer,
  stepParticleSim,
} from '../core/particlePhysics';

describe('persistent particle physics core', () => {
  it('computes finite tangential equilibrium velocities matching circular orbit speed', () => {
    const r = 8;
    const expectedSpeed = computeCircularOrbitSpeed(r);
    const [vx, vy, vz] = computeEquilibriumVelocity(r, 0, 0);

    expect(vx).toBeCloseTo(0, 6);
    expect(vy).toBeCloseTo(0, 6);
    expect(vz).toBeCloseTo(expectedSpeed, 6);
    expect(expectedSpeed).toBeGreaterThan(0);
  });

  it('maintains coherent orbital radius when no external gravity wells are active', () => {
    const initialPositions = new Float32Array([9, 0, 0]);
    const radii = new Float32Array([0.5]);
    const state = createParticleSimState(initialPositions, radii);

    const startR = Math.hypot(state.positions[0], state.positions[2]);
    for (let i = 0; i < 60; i++) {
      stepParticleSim(state, { dt: 0.03, wells: [], blackHoleMode: false });
    }
    const endR = Math.hypot(state.positions[0], state.positions[2]);

    // Particle should have orbited noticeably in angle while remaining near circular radius.
    expect(state.positions[2]).toBeGreaterThan(0.5);
    expect(Math.abs(endR - startR)).toBeLessThan(0.6);
    expect(Number.isFinite(state.velocities[0])).toBe(true);
    expect(Number.isFinite(state.velocities[2])).toBe(true);
  });

  it('accelerates particles continuously toward multiple interacting gravity sources', () => {
    const binary = createBinaryPairWells(1.8, 7.0);
    const accNearAlpha = computeGravitationalAcceleration(-4.0, 0, -2.6, binary, false);
    // Cygnus A is at (-6.4, 0, -2.6), so particle at x=-4.0 should accelerate strongly in -X.
    expect(accNearAlpha.ax).toBeLessThan(0);
    expect(accNearAlpha.energy).toBeGreaterThan(0);

    const singleWell = createGravityWell({
      id: 'w1',
      position: [10, 0, 0],
      strength: 2.0,
      radius: 6,
      isBlackHole: false,
    }, 1);

    const state = createParticleSimState(new Float32Array([7.5, 0, 0]), new Float32Array([0.45]));
    const initialVx = state.velocities[0];

    for (let i = 0; i < 20; i++) {
      stepParticleSim(state, { dt: 0.025, wells: [singleWell], blackHoleMode: false });
    }

    // Persistent velocity should accumulate positive X acceleration toward well at x=10.
    expect(state.velocities[0]).toBeGreaterThan(initialVx + 0.5);
    expect(state.positions[0]).toBeGreaterThan(7.5);
  });

  it('freezes completely on pause (dt=0 / motionScale=0) and resets cleanly', () => {
    const state = createParticleSimState(
      new Float32Array([6, 0.2, -3, -4, -0.1, 8]),
      new Float32Array([0.4, 0.5])
    );

    const well = createGravityWell({
      id: 'w-reset',
      position: [5, 0, -1],
      strength: 1.8,
      radius: 6,
    }, 1);

    for (let i = 0; i < 15; i++) {
      stepParticleSim(state, { dt: 0.03, wells: [well], blackHoleMode: false });
    }

    const pausedSnapshotPos = new Float32Array(state.positions);
    const pausedSnapshotVel = new Float32Array(state.velocities);

    // Pause step (motionScale = 0) must leave positions and velocities bit-exact.
    stepParticleSim(state, { dt: 0.05, wells: [well], blackHoleMode: false, motionScale: 0 });
    expect(state.positions).toEqual(pausedSnapshotPos);
    expect(state.velocities).toEqual(pausedSnapshotVel);

    // Reset must restore initial positions & equilibrium velocities exactly.
    resetParticleSim(state);
    expect(state.positions).toEqual(state.basePositions);
    expect(state.velocities).toEqual(state.baseVelocities);
  });

  it('records persistent trails, skips respawn jumps, and clears cleanly on reset', () => {
    const startPos = new Float32Array([5, 0, 0]);
    const trails = createTrailBufferState(1, 5, startPos);

    recordTrailSample(trails, new Float32Array([5.5, 0, 0.5]), new Float32Array([1.2]));
    recordTrailSample(trails, new Float32Array([6.0, 0, 1.0]), new Float32Array([1.5]));

    const outPos = new Float32Array(1 * 4 * 2 * 3);
    const outCol = new Float32Array(1 * 4 * 2 * 3);
    buildTrailLineSegments(trails, outPos, outCol, 1.0);

    // Most recent segment should connect (5.5, 0, 0.5) -> (6.0, 0, 1.0).
    expect(outPos[0]).toBeCloseTo(5.5, 5);
    expect(outPos[3]).toBeCloseTo(6.0, 5);
    expect(outCol[5]).toBeGreaterThan(0);

    // Large respawn jump (> 6 units) must collapse segment color to 0 (no cross-galaxy streak).
    recordTrailSample(trails, new Float32Array([-12, 0, 0]), new Float32Array([1.0]));
    buildTrailLineSegments(trails, outPos, outCol, 1.0);
    expect(outCol[0]).toBe(0);
    expect(outCol[3]).toBe(0);

    // Reset clears history cleanly.
    resetTrailBuffer(trails, startPos);
    expect(trails.validSamples).toBe(1);
    expect(trails.head).toBe(0);
  });

  it('respawns particles swallowed by a black hole event horizon with finite values', () => {
    const bh = createGravityWell({
      id: 'bh-eat',
      position: [4, 0, 0],
      strength: 2.0,
      radius: 6,
      isBlackHole: true,
    }, 1);

    const state = createParticleSimState(new Float32Array([4.1, 0, 0]), new Float32Array([0.2]));
    const check = computeGravitationalAcceleration(4.1, 0, 0, [bh], false);
    expect(check.swallowed).toBe(true);

    stepParticleSim(state, { dt: 0.03, wells: [bh], blackHoleMode: false });
    expect(Number.isFinite(state.positions[0])).toBe(true);
    expect(Number.isFinite(state.velocities[0])).toBe(true);
  });
});
