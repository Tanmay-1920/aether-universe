import { createSeededRng } from './prng';
import type { GalaxySector } from './sectors';

export interface GalaxyParams {
  arms: number;
  radius: number;
  spin: number;
  randomness: number;
  randomnessPower: number;
  coreTightness: number;
}

export const DEFAULT_GALAXY_PARAMS: GalaxyParams = {
  arms: 4,
  radius: 17.5,
  spin: 1.5,
  randomness: 0.44,
  randomnessPower: 2.35,
  coreTightness: 1.28,
};

export interface GalaxyBuffers {
  positions: Float32Array;
  colors: Float32Array;
  scales: Float32Array;
  /** [phase, twinkleSpeed, radialDrift] */
  attributes: Float32Array;
  /** Normalized radius in [0, 1] used by shaders for differential rotation */
  radii: Float32Array;
  count: number;
}

export interface DustBuffers {
  positions: Float32Array;
  colors: Float32Array;
  scales: Float32Array;
  phases: Float32Array;
  alphas: Float32Array;
  radii: Float32Array;
  count: number;
}

export interface StarfieldBuffers {
  positions: Float32Array;
  colors: Float32Array;
  scales: Float32Array;
  phases: Float32Array;
  count: number;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const int = parseInt(clean, 16);
  return {
    r: ((int >> 16) & 255) / 255,
    g: ((int >> 8) & 255) / 255,
    b: (int & 255) / 255,
  };
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    r: a.r + (b.r - a.r) * clamped,
    g: a.g + (b.g - a.g) * clamped,
    b: a.b + (b.b - a.b) * clamped,
  };
}

const PALETTE = {
  coreWhite: hexToRgb('#f5faff'),
  coreCyan: hexToRgb('#8dd8ff'),
  electricBlue: hexToRgb('#2f80ff'),
  indigo: hexToRgb('#6366f1'),
  violet: hexToRgb('#9333ea'),
  magentaViolet: hexToRgb('#a855f7'),
  deepViolet: hexToRgb('#4c1d95'),
  midnightNavy: hexToRgb('#1a2356'),
  starIce: hexToRgb('#dbeafe'),
  starWarm: hexToRgb('#e9e5ff'),
  starBlue: hexToRgb('#93c5fd'),
};

export interface GenerateGalaxyOptions {
  count: number;
  seed?: number;
  params?: Partial<GalaxyParams>;
}

/**
 * Generates a deterministic spiral galaxy as typed arrays ready for BufferGeometry.
 */
export function generateGalaxyBuffers({
  count,
  seed = 42026,
  params = {},
}: GenerateGalaxyOptions): GalaxyBuffers {
  const safeCount = Math.max(0, Math.floor(count));
  const cfg: GalaxyParams = { ...DEFAULT_GALAXY_PARAMS, ...params };
  const rng = createSeededRng(seed);

  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const scales = new Float32Array(safeCount);
  const attributes = new Float32Array(safeCount * 3);
  const radii = new Float32Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const i3 = i * 3;
    const roll = rng.next();
    const isHaloScatter = roll < 0.08;
    const isInnerBulge = !isHaloScatter && roll < 0.28;

    let radius: number;
    let finalAngle: number;
    let rFinal: number;
    let verticalJitter: number;

    if (isInnerBulge) {
      // Smooth oblate spheroidal galactic bulge (no vertical pole artifact).
      const u = Math.pow(rng.next(), 0.58);
      const theta = rng.range(0, Math.PI * 2);
      const phi = Math.acos(rng.range(-1, 1));
      const bulgeRadius = 3.9;
      rFinal = u * bulgeRadius * Math.max(0.28, Math.sin(phi));
      radius = rFinal;
      finalAngle = theta;
      // Flatten Y strongly relative to XZ so the nucleus reads as a serene lenticular bulge.
      verticalJitter = u * bulgeRadius * Math.cos(phi) * 0.24;
    } else {
      const rawR = Math.pow(rng.next(), isHaloScatter ? 0.92 : cfg.coreTightness);
      radius = isHaloScatter
        ? (0.14 + rawR * 1.04) * cfg.radius
        : (0.08 + rawR * 0.92) * cfg.radius;
      const radialNormTmp = Math.min(1, radius / cfg.radius);

      const armIndex = i % cfg.arms;
      const baseBranchAngle = (armIndex / cfg.arms) * Math.PI * 2;
      const spinAngle =
        radius * cfg.spin * 0.24 + Math.log(1 + radius * 0.85) * 0.92;

      const spreadScale = Math.pow(radialNormTmp, 0.78) * cfg.randomness * cfg.radius * 0.34;
      const jitter = (power: number) =>
        Math.pow(rng.next(), power) * (rng.next() < 0.5 ? 1 : -1);

      const innerBlend = Math.max(0, 1 - radialNormTmp / 0.16);
      // Tighten spiral arm lanes slightly so the 4 arms pop with higher cosmic contrast.
      const angularOffset = isHaloScatter
        ? rng.range(0, Math.PI * 2)
        : jitter(cfg.randomnessPower + 0.25) * (0.30 + radialNormTmp * 0.56) * 0.96 +
          rng.gaussian() * innerBlend * 0.58;

      finalAngle = baseBranchAngle + spinAngle + angularOffset;
      const radialOffset = isHaloScatter
        ? rng.range(-1.2, 1.2)
        : jitter(2.25) * spreadScale * 0.45;
      rFinal = Math.max(0.22, radius + radialOffset);

      // Clamped oblate disk thickness flaring gently toward outer arms.
      const diskStd = isHaloScatter
        ? 0.95
        : 0.14 + radialNormTmp * 0.42 + 0.38 * Math.exp(-rFinal * rFinal * 0.16);
      const rawG = Math.max(-2.4, Math.min(2.4, rng.gaussian()));
      verticalJitter = rawG * diskStd;
    }

    const radialNorm = Math.min(1, rFinal / cfg.radius);

    positions[i3] = Math.cos(finalAngle) * rFinal;
    positions[i3 + 1] = verticalJitter;
    positions[i3 + 2] = Math.sin(finalAngle) * rFinal;

    // Rich cosmic palette: pearlescent cyan-white core -> electric blue -> indigo -> royal violet ribbons.
    let color: RGB;
    const armRibbonTint = i % cfg.arms % 2 === 0 ? PALETTE.electricBlue : PALETTE.magentaViolet;
    if (radialNorm < 0.12) {
      color = lerpRgb(PALETTE.coreWhite, PALETTE.coreCyan, radialNorm / 0.12);
    } else if (radialNorm < 0.34) {
      color = lerpRgb(
        PALETTE.coreCyan,
        PALETTE.electricBlue,
        (radialNorm - 0.12) / 0.22
      );
    } else if (radialNorm < 0.68) {
      const armTint = rng.next() < 0.6 ? armRibbonTint : PALETTE.indigo;
      color = lerpRgb(
        PALETTE.electricBlue,
        armTint,
        (radialNorm - 0.34) / 0.34
      );
    } else {
      color = lerpRgb(
        PALETTE.violet,
        rng.next() < 0.52 ? PALETTE.deepViolet : PALETTE.midnightNavy,
        (radialNorm - 0.68) / 0.32
      );
    }

    // Occasional bright cyan-white star along spiral arms.
    const isBeacon = !isHaloScatter && !isInnerBulge && rng.next() < 0.026;
    if (isBeacon) {
      color = lerpRgb(color, PALETTE.coreWhite, 0.65);
    }

    const brightness = isHaloScatter
      ? rng.range(0.28, 0.58)
      : isInnerBulge
        ? rng.range(0.42, 0.72)
        : rng.range(0.68, 1.05);
    colors[i3] = Math.min(1, color.r * brightness);
    colors[i3 + 1] = Math.min(1, color.g * brightness);
    colors[i3 + 2] = Math.min(1, color.b * brightness);

    const baseScale = isBeacon
      ? rng.range(2.2, 3.3)
      : isInnerBulge
        ? rng.range(0.38, 1.05)
        : 0.42 + Math.pow(rng.next(), 2.95) * 1.95;
    scales[i] = baseScale;

    attributes[i3] = rng.range(0, Math.PI * 2); // twinkle phase
    attributes[i3 + 1] = rng.range(0.6, 2.4); // twinkle speed
    attributes[i3 + 2] = rng.range(-1, 1); // vertical breathing / radial drift seed

    radii[i] = radialNorm;
  }

  return { positions, colors, scales, attributes, radii, count: safeCount };
}

/**
 * Generates soft volumetric-style luminous gas and nebula dust particles
 * aligned with the galaxy spiral arms.
 */
export function generateDustBuffers({
  count,
  seed = 90017,
  params = {},
}: GenerateGalaxyOptions): DustBuffers {
  const safeCount = Math.max(0, Math.floor(count));
  const cfg: GalaxyParams = { ...DEFAULT_GALAXY_PARAMS, ...params };
  const rng = createSeededRng(seed);

  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const scales = new Float32Array(safeCount);
  const phases = new Float32Array(safeCount);
  const alphas = new Float32Array(safeCount);
  const radii = new Float32Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const i3 = i * 3;
    const rawR = Math.pow(rng.next(), 1.15);
    const radius = (0.04 + rawR * 0.96) * cfg.radius * 0.96;
    const radialNorm = Math.min(1, radius / cfg.radius);

    const armIndex = i % cfg.arms;
    const branchAngle = (armIndex / cfg.arms) * Math.PI * 2;
    const spinAngle = radius * cfg.spin * 0.24 + Math.log(1 + radius * 0.85) * 0.92;
    // Tighter gaussian lane width produces vivid luminous nebula ribbons tracing each arm.
    const angularJitter = rng.gaussian() * (0.16 + radialNorm * 0.11);
    const angle = branchAngle + spinAngle + angularJitter;

    positions[i3] = Math.cos(angle) * radius;
    positions[i3 + 1] = Math.max(-1.4, Math.min(1.4, rng.gaussian())) * (0.20 + (1 - radialNorm) * 0.16);
    positions[i3 + 2] = Math.sin(angle) * radius;

    const alternateRibbon = armIndex % 2 === 1;
    const tint =
      radialNorm < 0.22
        ? lerpRgb(PALETTE.coreCyan, PALETTE.electricBlue, radialNorm / 0.22)
        : radialNorm < 0.62
          ? lerpRgb(
              alternateRibbon ? PALETTE.indigo : PALETTE.electricBlue,
              alternateRibbon ? PALETTE.magentaViolet : PALETTE.violet,
              (radialNorm - 0.22) / 0.4
            )
          : lerpRgb(PALETTE.violet, PALETTE.deepViolet, (radialNorm - 0.62) / 0.38);

    colors[i3] = tint.r;
    colors[i3 + 1] = tint.g;
    colors[i3 + 2] = tint.b;

    scales[i] = rng.range(3.6, 8.2) * (0.82 + radialNorm * 0.72);
    phases[i] = rng.range(0, Math.PI * 2);
    // Keep inner dust softer so additive layering never clips the core flat white,
    // while giving outer spiral arms rich blue-indigo-violet nebula ribbons.
    const centerAtten = Math.min(1, 0.24 + radialNorm * 2.55);
    alphas[i] = rng.range(0.068, 0.135) * centerAtten * (1 - radialNorm * 0.22);
    radii[i] = radialNorm;
  }

  return { positions, colors, scales, phases, alphas, radii, count: safeCount };
}

export interface GenerateStarfieldOptions {
  count: number;
  seed?: number;
  minRadius?: number;
  maxRadius?: number;
}

/**
 * Generates distant ambient stars distributed across a deep spherical shell.
 */
export function generateStarfieldBuffers({
  count,
  seed = 77313,
  minRadius = 48,
  maxRadius = 155,
}: GenerateStarfieldOptions): StarfieldBuffers {
  const safeCount = Math.max(0, Math.floor(count));
  const rng = createSeededRng(seed);

  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const scales = new Float32Array(safeCount);
  const phases = new Float32Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const i3 = i * 3;
    const u = rng.next();
    const v = rng.next();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    const radius = rng.range(minRadius, maxRadius);

    positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i3 + 1] = radius * Math.cos(phi);
    positions[i3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const toneRoll = rng.next();
    let tint: RGB;
    if (toneRoll < 0.48) {
      tint = PALETTE.starIce;
    } else if (toneRoll < 0.78) {
      tint = PALETTE.starBlue;
    } else {
      tint = PALETTE.starWarm;
    }

    const lum = rng.range(0.55, 1.0);
    colors[i3] = tint.r * lum;
    colors[i3 + 1] = tint.g * lum;
    colors[i3 + 2] = tint.b * lum;

    scales[i] = 0.55 + Math.pow(rng.next(), 3.2) * 2.6;
    phases[i] = rng.range(0, Math.PI * 2);
  }

  return { positions, colors, scales, phases, count: safeCount };
}

export function areAllValuesFinite(buffer: Float32Array): boolean {
  for (let i = 0; i < buffer.length; i++) {
    if (!Number.isFinite(buffer[i])) return false;
  }
  return true;
}

/**
 * Generates localized star cluster points centered around a selectable galaxy sector.
 */
export function generateSectorClusterBuffers(
  sector: GalaxySector,
  seed: number
): StarfieldBuffers {
  const safeCount = Math.max(0, Math.floor(sector.starCount));
  const rng = createSeededRng(seed);
  const baseColor = hexToRgb(sector.color);

  const positions = new Float32Array(safeCount * 3);
  const colors = new Float32Array(safeCount * 3);
  const scales = new Float32Array(safeCount);
  const phases = new Float32Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const i3 = i * 3;
    const r = Math.pow(rng.next(), 1.55) * sector.clusterRadius;
    const theta = rng.range(0, Math.PI * 2);
    const phi = Math.acos(rng.range(-1, 1));

    positions[i3] = Math.sin(phi) * Math.cos(theta) * r;
    positions[i3 + 1] = Math.cos(phi) * r * 0.42;
    positions[i3 + 2] = Math.sin(phi) * Math.sin(theta) * r;

    const mixWhite = Math.pow(1 - Math.min(1, r / sector.clusterRadius), 2.0) * 0.55;
    const col = lerpRgb(baseColor, PALETTE.coreWhite, mixWhite);
    const lum = rng.range(0.75, 1.0);
    colors[i3] = col.r * lum;
    colors[i3 + 1] = col.g * lum;
    colors[i3 + 2] = col.b * lum;

    scales[i] = 0.8 + Math.pow(rng.next(), 2.2) * 2.4;
    phases[i] = rng.range(0, Math.PI * 2);
  }

  return { positions, colors, scales, phases, count: safeCount };
}
