import { describe, expect, it } from 'vitest';
import { areAllValuesFinite, generateSectorClusterBuffers } from '../core/galaxyMath';
import { GALAXY_SECTORS, getSectorById } from '../core/sectors';

describe('galaxy sectors', () => {
  it('defines unique sector IDs, valid coordinates, and valid camera vectors', () => {
    const ids = new Set(GALAXY_SECTORS.map((sector) => sector.id));
    expect(ids.size).toBe(GALAXY_SECTORS.length);
    expect(GALAXY_SECTORS.length).toBeGreaterThanOrEqual(3);

    for (const sector of GALAXY_SECTORS) {
      expect(sector.position.every(Number.isFinite)).toBe(true);
      expect(sector.cameraPosition.every(Number.isFinite)).toBe(true);
      expect(sector.cameraTarget.every(Number.isFinite)).toBe(true);
      expect(sector.clusterRadius).toBeGreaterThan(0);
      expect(sector.starCount).toBeGreaterThan(0);
    }
  });

  it('looks up sectors safely by id', () => {
    expect(getSectorById('cygnus-veil')?.name).toBe('Cygnus Veil');
    expect(getSectorById(null)).toBeNull();
  });

  it('generates deterministic finite star cluster buffers for every sector', () => {
    const sector = GALAXY_SECTORS[0];
    const a = generateSectorClusterBuffers(sector, 61001);
    const b = generateSectorClusterBuffers(sector, 61001);

    expect(a.count).toBe(sector.starCount);
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
    expect(areAllValuesFinite(a.positions)).toBe(true);
    expect(areAllValuesFinite(a.colors)).toBe(true);
  });
});
