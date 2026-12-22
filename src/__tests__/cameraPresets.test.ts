import { describe, expect, it } from 'vitest';
import {
  CAMERA_PRESETS,
  getPresetById,
  getResponsiveCameraPosition,
} from '../core/cameraPresets';

describe('cameraPresets', () => {
  it('contains unique preset IDs and valid finite vectors', () => {
    const ids = new Set(CAMERA_PRESETS.map((preset) => preset.id));
    expect(ids.size).toBe(CAMERA_PRESETS.length);

    for (const preset of CAMERA_PRESETS) {
      expect(preset.position.every(Number.isFinite)).toBe(true);
      expect(preset.target.every(Number.isFinite)).toBe(true);
      expect(preset.fov).toBeGreaterThan(20);
      expect(preset.fov).toBeLessThan(90);
    }
  });

  it('retrieves requested preset by id', () => {
    expect(getPresetById('core').label).toBe('Core');
    expect(getPresetById('zenith').id).toBe('zenith');
  });

  it('pulls camera further back on portrait viewports than widescreen viewports', () => {
    const base: [number, number, number] = [10, 8, 20];
    const wide = getResponsiveCameraPosition(base, 16 / 9);
    const portrait = getResponsiveCameraPosition(base, 390 / 844);

    const wideDist = Math.hypot(...wide);
    const portraitDist = Math.hypot(...portrait);

    expect(wideDist).toBeCloseTo(Math.hypot(...base), 5);
    expect(portraitDist).toBeGreaterThan(wideDist * 1.4);
  });
});
