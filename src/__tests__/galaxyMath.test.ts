import { describe, expect, it } from 'vitest';
import {
  areAllValuesFinite,
  DEFAULT_GALAXY_PARAMS,
  generateDustBuffers,
  generateGalaxyBuffers,
  generateStarfieldBuffers,
} from '../core/galaxyMath';

describe('galaxyMath', () => {
  it('generates deterministic galaxy buffers with matching dimensions', () => {
    const first = generateGalaxyBuffers({ count: 600, seed: 12345 });
    const second = generateGalaxyBuffers({ count: 600, seed: 12345 });

    expect(first.count).toBe(600);
    expect(first.positions.length).toBe(600 * 3);
    expect(first.colors.length).toBe(600 * 3);
    expect(first.scales.length).toBe(600);
    expect(first.attributes.length).toBe(600 * 3);
    expect(first.radii.length).toBe(600);

    expect(Array.from(first.positions)).toEqual(Array.from(second.positions));
    expect(Array.from(first.colors)).toEqual(Array.from(second.colors));
    expect(areAllValuesFinite(first.positions)).toBe(true);
    expect(areAllValuesFinite(first.colors)).toBe(true);
    expect(areAllValuesFinite(first.scales)).toBe(true);
    expect(areAllValuesFinite(first.attributes)).toBe(true);
    expect(areAllValuesFinite(first.radii)).toBe(true);
  });

  it('clamps galaxy colors to [0, 1] and normalized radii to [0, 1]', () => {
    const galaxy = generateGalaxyBuffers({ count: 800, seed: 777 });

    for (let i = 0; i < galaxy.colors.length; i++) {
      expect(galaxy.colors[i]).toBeGreaterThanOrEqual(0);
      expect(galaxy.colors[i]).toBeLessThanOrEqual(1);
    }

    for (let i = 0; i < galaxy.radii.length; i++) {
      expect(galaxy.radii[i]).toBeGreaterThanOrEqual(0);
      expect(galaxy.radii[i]).toBeLessThanOrEqual(1);
    }

    // Core particles should stay well inside the configured galaxy radius on average.
    const maxRadius = Math.max(
      ...Array.from({ length: galaxy.count }, (_, i) => {
        const x = galaxy.positions[i * 3];
        const z = galaxy.positions[i * 3 + 2];
        return Math.hypot(x, z);
      })
    );
    expect(maxRadius).toBeLessThan(DEFAULT_GALAXY_PARAMS.radius * 1.5);
  });

  it('forms an oblate bulge near the center without a vertical spike artifact', () => {
    const galaxy = generateGalaxyBuffers({ count: 5000, seed: 42026 });
    let innerCount = 0;
    let maxInnerY = 0;
    let sumInnerY = 0;

    for (let i = 0; i < galaxy.count; i++) {
      const x = galaxy.positions[i * 3];
      const y = galaxy.positions[i * 3 + 1];
      const z = galaxy.positions[i * 3 + 2];
      const rXZ = Math.hypot(x, z);
      if (rXZ < 1.5) {
        innerCount++;
        const absY = Math.abs(y);
        sumInnerY += absY;
        if (absY > maxInnerY) maxInnerY = absY;
      }
    }

    expect(innerCount).toBeGreaterThan(20);
    expect(sumInnerY / innerCount).toBeLessThan(0.95);
    expect(maxInnerY).toBeLessThan(2.6);
  });

  it('handles zero or negative particle counts safely', () => {
    const empty = generateGalaxyBuffers({ count: -10 });
    expect(empty.count).toBe(0);
    expect(empty.positions.length).toBe(0);
  });

  it('generates finite dust nebula buffers with bounded alpha', () => {
    const dust = generateDustBuffers({ count: 350, seed: 909 });

    expect(dust.count).toBe(350);
    expect(dust.positions.length).toBe(350 * 3);
    expect(areAllValuesFinite(dust.positions)).toBe(true);
    expect(areAllValuesFinite(dust.colors)).toBe(true);
    expect(areAllValuesFinite(dust.alphas)).toBe(true);

    for (let i = 0; i < dust.alphas.length; i++) {
      expect(dust.alphas[i]).toBeGreaterThan(0);
      expect(dust.alphas[i]).toBeLessThan(0.2);
    }
  });

  it('places deep starfield particles within the requested spherical shell', () => {
    const minRadius = 50;
    const maxRadius = 120;
    const field = generateStarfieldBuffers({
      count: 400,
      seed: 555,
      minRadius,
      maxRadius,
    });

    expect(field.count).toBe(400);
    expect(areAllValuesFinite(field.positions)).toBe(true);

    for (let i = 0; i < field.count; i++) {
      const r = Math.hypot(
        field.positions[i * 3],
        field.positions[i * 3 + 1],
        field.positions[i * 3 + 2]
      );
      expect(r).toBeGreaterThanOrEqual(minRadius - 0.01);
      expect(r).toBeLessThanOrEqual(maxRadius + 0.01);
    }
  });
});
