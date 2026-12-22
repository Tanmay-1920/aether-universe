import { describe, expect, it } from 'vitest';
import { QUALITY_CONFIGS, resolveQualityTier } from '../core/deviceTier';

describe('resolveQualityTier', () => {
  it('selects high tier for capable desktop devices', () => {
    expect(
      resolveQualityTier({
        isMobile: false,
        hardwareConcurrency: 12,
        deviceMemory: 16,
        maxTextureSize: 16384,
      })
    ).toBe('high');
  });

  it('selects medium tier for mid-range desktops and high-spec mobile devices', () => {
    expect(
      resolveQualityTier({
        isMobile: false,
        hardwareConcurrency: 4,
        deviceMemory: 8,
        maxTextureSize: 8192,
      })
    ).toBe('medium');

    expect(
      resolveQualityTier({
        isMobile: true,
        hardwareConcurrency: 8,
        deviceMemory: 8,
        maxTextureSize: 8192,
      })
    ).toBe('medium');
  });

  it('selects low tier for constrained hardware, small textures, or standard mobile', () => {
    expect(
      resolveQualityTier({
        isMobile: true,
        hardwareConcurrency: 4,
        deviceMemory: 4,
      })
    ).toBe('low');

    expect(
      resolveQualityTier({
        isMobile: false,
        hardwareConcurrency: 16,
        maxTextureSize: 2048,
      })
    ).toBe('low');

    expect(
      resolveQualityTier({
        isMobile: false,
        hardwareConcurrency: 8,
        deviceMemory: 2,
      })
    ).toBe('low');
  });

  it('maintains strictly descending particle budgets across tiers', () => {
    expect(QUALITY_CONFIGS.high.galaxyParticles).toBeGreaterThan(
      QUALITY_CONFIGS.medium.galaxyParticles
    );
    expect(QUALITY_CONFIGS.medium.galaxyParticles).toBeGreaterThan(
      QUALITY_CONFIGS.low.galaxyParticles
    );
    expect(QUALITY_CONFIGS.high.dprCap).toBeGreaterThanOrEqual(
      QUALITY_CONFIGS.medium.dprCap
    );
    expect(QUALITY_CONFIGS.medium.dprCap).toBeGreaterThanOrEqual(
      QUALITY_CONFIGS.low.dprCap
    );
  });
});
