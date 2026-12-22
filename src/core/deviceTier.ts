export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityConfig {
  tier: QualityTier;
  label: string;
  galaxyParticles: number;
  dustParticles: number;
  backgroundStars: number;
  coreWisps: number;
  trailParticles: number;
  trailLength: number;
  dprCap: number;
  enableMouseRipple: boolean;
}

export interface DeviceCapabilities {
  isMobile: boolean;
  hardwareConcurrency: number;
  deviceMemory?: number;
  maxTextureSize?: number;
}

export const QUALITY_CONFIGS: Record<QualityTier, QualityConfig> = {
  high: {
    tier: 'high',
    label: 'High',
    galaxyParticles: 52000,
    dustParticles: 11000,
    backgroundStars: 7200,
    coreWisps: 1100,
    trailParticles: 760,
    trailLength: 18,
    dprCap: 2,
    enableMouseRipple: true,
  },
  medium: {
    tier: 'medium',
    label: 'Balanced',
    galaxyParticles: 28000,
    dustParticles: 6000,
    backgroundStars: 4400,
    coreWisps: 650,
    trailParticles: 460,
    trailLength: 14,
    dprCap: 1.5,
    enableMouseRipple: true,
  },
  low: {
    tier: 'low',
    label: 'Efficient',
    galaxyParticles: 14000,
    dustParticles: 2800,
    backgroundStars: 2400,
    coreWisps: 360,
    trailParticles: 240,
    trailLength: 10,
    dprCap: 1.25,
    enableMouseRipple: false,
  },
};

export function resolveQualityTier(capabilities: DeviceCapabilities): QualityTier {
  const { isMobile, hardwareConcurrency, deviceMemory, maxTextureSize } = capabilities;

  if (maxTextureSize !== undefined && maxTextureSize > 0 && maxTextureSize < 4096) {
    return 'low';
  }

  if (deviceMemory !== undefined && deviceMemory > 0 && deviceMemory <= 2) {
    return 'low';
  }

  if (isMobile) {
    if (hardwareConcurrency >= 8 && (deviceMemory === undefined || deviceMemory >= 6)) {
      return 'medium';
    }
    return 'low';
  }

  if (hardwareConcurrency <= 2) {
    return 'low';
  }

  if (hardwareConcurrency <= 4 || (deviceMemory !== undefined && deviceMemory <= 4)) {
    return 'medium';
  }

  return 'high';
}

export function detectDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isMobile: false,
      hardwareConcurrency: 4,
    };
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const isTouchMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent) ||
    (window.matchMedia?.('(pointer: coarse)').matches && window.innerWidth < 900);

  return {
    isMobile: Boolean(isTouchMobile),
    hardwareConcurrency: nav.hardwareConcurrency || 4,
    deviceMemory: nav.deviceMemory,
  };
}

export interface WebGLSupportResult {
  supported: boolean;
  version: 2 | 1 | 0;
  maxTextureSize?: number;
  reason?: string;
}

export function detectWebGLSupport(): WebGLSupportResult {
  if (typeof document === 'undefined') {
    return { supported: false, version: 0, reason: 'No document context available.' };
  }

  try {
    const canvas = document.createElement('canvas');
    const attributes: WebGLContextAttributes = {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    };

    const gl2 = canvas.getContext('webgl2', attributes);
    if (gl2) {
      const maxTextureSize = gl2.getParameter(gl2.MAX_TEXTURE_SIZE) as number;
      gl2.getExtension('WEBGL_lose_context')?.loseContext();
      return { supported: true, version: 2, maxTextureSize };
    }

    const gl1 =
      canvas.getContext('webgl', attributes) ||
      (canvas.getContext('experimental-webgl', attributes) as WebGLRenderingContext | null);

    if (gl1) {
      const maxTextureSize = gl1.getParameter(gl1.MAX_TEXTURE_SIZE) as number;
      gl1.getExtension('WEBGL_lose_context')?.loseContext();
      return { supported: true, version: 1, maxTextureSize };
    }

    return {
      supported: false,
      version: 0,
      reason: 'WebGL rendering context could not be initialized on this device.',
    };
  } catch (error) {
    return {
      supported: false,
      version: 0,
      reason:
        error instanceof Error
          ? error.message
          : 'Unexpected error while probing WebGL support.',
    };
  }
}
