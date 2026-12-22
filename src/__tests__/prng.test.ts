import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../core/prng';

describe('createSeededRng', () => {
  it('produces identical sequences for the same seed', () => {
    const a = createSeededRng(1337);
    const b = createSeededRng(1337);

    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());

    expect(seqA).toEqual(seqB);
  });

  it('produces distinct sequences for different seeds', () => {
    const a = createSeededRng(101);
    const b = createSeededRng(202);

    expect(a.next()).not.toBe(b.next());
  });

  it('returns uniform values in [0, 1) and respects range bounds', () => {
    const rng = createSeededRng(42);

    for (let i = 0; i < 500; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);

      const ranged = rng.range(-5, 12);
      expect(ranged).toBeGreaterThanOrEqual(-5);
      expect(ranged).toBeLessThan(12);
    }
  });

  it('generates finite Gaussian samples centered near 0', () => {
    const rng = createSeededRng(999);
    const count = 2000;
    let sum = 0;

    for (let i = 0; i < count; i++) {
      const sample = rng.gaussian();
      expect(Number.isFinite(sample)).toBe(true);
      sum += sample;
    }

    const mean = sum / count;
    expect(Math.abs(mean)).toBeLessThan(0.12);
  });
});
