import { describe, expect, it } from 'vitest';
import {
  applyGravityField,
  clampRadius,
  clampStrength,
  clampWellPosition,
  computeWellDisplacement,
  createBinaryPairWells,
  createGravityWell,
  MAX_WELL_PLACEMENT_RADIUS,
  MAX_WELL_RADIUS,
  MAX_WELL_STRENGTH,
  MIN_WELL_RADIUS,
  MIN_WELL_STRENGTH,
} from '../core/gravity';

describe('gravity physics core', () => {
  it('clamps well strength, influence radius, and radial placement bounds', () => {
    expect(clampStrength(99)).toBe(MAX_WELL_STRENGTH);
    expect(clampStrength(-5)).toBe(MIN_WELL_STRENGTH);
    expect(clampRadius(50)).toBe(MAX_WELL_RADIUS);
    expect(clampRadius(0.1)).toBe(MIN_WELL_RADIUS);

    const clamped = clampWellPosition([30, 5, 40]);
    expect(clamped[1]).toBe(0);
    expect(Math.hypot(clamped[0], clamped[2])).toBeCloseTo(MAX_WELL_PLACEMENT_RADIUS, 4);
  });

  it('creates deterministic well records with sensible defaults', () => {
    const well = createGravityWell({ id: 'w-1', position: [3, 0, -4] }, 1);
    expect(well.label).toBe('Well 1');
    expect(well.isBlackHole).toBe(false);
    expect(well.position).toEqual([3, 0, -4]);

    const bh = createGravityWell(
      { id: 'bh-1', position: [-2, 0, 2], isBlackHole: true },
      2
    );
    expect(bh.label).toBe('Singularity 2');
    expect(bh.isBlackHole).toBe(true);
  });

  it('leaves particles unaffected outside a well influence radius', () => {
    const well = createGravityWell({
      id: 'w-far',
      position: [0, 0, 0],
      radius: 4,
      strength: 2,
    }, 1);

    const res = computeWellDisplacement([10, 0, 0], well, 0, 1);
    expect(res.dx).toBe(0);
    expect(res.dy).toBe(0);
    expect(res.dz).toBe(0);
    expect(res.energy).toBe(0);
    expect(res.visibility).toBe(1);
  });

  it('curves nearby particles inward and tangentially toward gravity wells', () => {
    const well = createGravityWell({
      id: 'w-near',
      position: [0, 0, 0],
      radius: 6,
      strength: 1.5,
    }, 1);

    const pos: [number, number, number] = [3, 0.5, 0];
    const res = computeWellDisplacement(pos, well, 1.2, 1);

    // Pulls inward along -X, curves tangentially along Z, flattens Y toward plane.
    expect(res.dx).toBeLessThan(0);
    expect(Math.abs(res.dz)).toBeGreaterThan(0);
    expect(res.dy).toBeLessThan(0);
    expect(res.energy).toBeGreaterThan(0);
    expect(res.visibility).toBe(1);
  });

  it('applies stronger deflection and event-horizon fading for black-hole wells', () => {
    const standard = createGravityWell({
      id: 'std',
      position: [0, 0, 0],
      radius: 6,
      strength: 1.5,
      isBlackHole: false,
    }, 1);
    const blackHole = createGravityWell({
      id: 'bh',
      position: [0, 0, 0],
      radius: 6,
      strength: 1.5,
      isBlackHole: true,
    }, 2);

    const nearEdge = computeWellDisplacement([2.2, 0, 0], standard, 0.5);
    const nearEdgeBH = computeWellDisplacement([2.2, 0, 0], blackHole, 0.5);

    expect(Math.hypot(nearEdgeBH.dx, nearEdgeBH.dz)).toBeGreaterThan(
      Math.hypot(nearEdge.dx, nearEdge.dz)
    );
    expect(nearEdgeBH.energy).toBeGreaterThan(nearEdge.energy);

    // Very close inside event horizon should fade visibility smoothly.
    const swallowed = computeWellDisplacement([0.3, 0, 0], blackHole, 0.5);
    expect(swallowed.visibility).toBeLessThan(0.2);
  });

  it('superposes multiple wells deterministically', () => {
    const binary = createBinaryPairWells(1.4, 6);
    const sampleA = applyGravityField([-5, 0.2, -2], binary, 0.8);
    const sampleB = applyGravityField([-5, 0.2, -2], binary, 0.8);

    expect(sampleA).toEqual(sampleB);
    expect(sampleA.position[0]).not.toBe(-5);

    const untouched = applyGravityField([12, 0, 12], [], 0.8);
    expect(untouched.position).toEqual([12, 0, 12]);
    expect(untouched.energy).toBe(0);
    expect(untouched.visibility).toBe(1);
  });
});
