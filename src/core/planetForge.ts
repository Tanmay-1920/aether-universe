import { createSeededRng } from './prng';

export type PlanetType =
  | 'terrestrial'
  | 'ocean'
  | 'volcanic'
  | 'frozen'
  | 'gas-giant';

export type AtmosphereColorId = 'blue' | 'cyan' | 'violet';

export const PLANET_TYPES: readonly PlanetType[] = [
  'terrestrial',
  'ocean',
  'volcanic',
  'frozen',
  'gas-giant',
] as const;

export const ATMOSPHERE_COLORS: Record<
  AtmosphereColorId,
  { id: AtmosphereColorId; label: string; hex: string; rgb: [number, number, number] }
> = {
  blue: { id: 'blue', label: 'Blue', hex: '#38bdf8', rgb: [0.22, 0.74, 0.97] },
  cyan: { id: 'cyan', label: 'Cyan', hex: '#22d3ee', rgb: [0.13, 0.83, 0.93] },
  violet: { id: 'violet', label: 'Violet', hex: '#8b5cf6', rgb: [0.55, 0.36, 0.96] },
};

export interface PlanetTypeMeta {
  type: PlanetType;
  label: string;
  shortLabel: string;
  description: string;
  index: number;
  defaultAtmosphere: AtmosphereColorId;
  defaultRingColor: string;
}

export const PLANET_TYPE_META: Record<PlanetType, PlanetTypeMeta> = {
  terrestrial: {
    type: 'terrestrial',
    label: 'Terrestrial',
    shortLabel: 'Earth',
    description: 'Continents, oceans, alpine ridges, and cloud bands.',
    index: 0,
    defaultAtmosphere: 'blue',
    defaultRingColor: '#93c5fd',
  },
  ocean: {
    type: 'ocean',
    label: 'Ocean',
    shortLabel: 'Ocean',
    description: 'Deep pelagic seas with luminous turquoise shelves and archipelagos.',
    index: 1,
    defaultAtmosphere: 'cyan',
    defaultRingColor: '#67e8f9',
  },
  volcanic: {
    type: 'volcanic',
    label: 'Volcanic',
    shortLabel: 'Lava',
    description: 'Basalt crusts, impact craters, and glowing molten fissures.',
    index: 2,
    defaultAtmosphere: 'violet',
    defaultRingColor: '#c084fc',
  },
  frozen: {
    type: 'frozen',
    label: 'Frozen',
    shortLabel: 'Ice',
    description: 'Glacial plains, cryo-fractured basins, and crisp polar sheen.',
    index: 3,
    defaultAtmosphere: 'cyan',
    defaultRingColor: '#bae6fd',
  },
  'gas-giant': {
    type: 'gas-giant',
    label: 'Gas Giant',
    shortLabel: 'Giant',
    description: 'Turbulent zonal storm bands, vortices, and sweeping ring systems.',
    index: 4,
    defaultAtmosphere: 'violet',
    defaultRingColor: '#a5b4fc',
  },
};

export const PLANET_LIMITS = {
  terrainScale: { min: 0.6, max: 3.2 },
  continentHeight: { min: 0.1, max: 1.0 },
  oceanLevel: { min: 0.0, max: 0.9 },
  atmosphereIntensity: { min: 0.0, max: 1.5 },
  cloudCoverage: { min: 0.0, max: 1.0 },
  ringInnerRadius: { min: 1.25, max: 1.85 },
  ringWidth: { min: 0.3, max: 1.6 },
  ringOpacity: { min: 0.1, max: 0.95 },
  ringTilt: { min: -0.55, max: 0.55 },
  rotationSpeed: { min: 0.0, max: 2.0 },
} as const;

export const MAX_SAVED_PLANETS = 12;
export const PLANET_STORAGE_KEY = 'aether_saved_planets_v1';

export interface PlanetConfig {
  id: string;
  name: string;
  seed: number;
  type: PlanetType;
  terrainScale: number;
  continentHeight: number;
  oceanLevel: number;
  atmosphereColor: AtmosphereColorId;
  atmosphereIntensity: number;
  cloudCoverage: number;
  ringEnabled: boolean;
  ringInnerRadius: number;
  ringWidth: number;
  ringOpacity: number;
  ringTilt: number;
  ringColor: string;
  rotationSpeed: number;
  createdAt: number;
}

const NAME_PREFIXES = [
  'Aethel',
  'Cygnus',
  'Vela',
  'Helios',
  'Kaelos',
  'Nyx',
  'Lyra',
  'Solis',
  'Oreon',
  'Thalass',
  'Zephyr',
  'Astra',
  'Erebus',
  'Caelum',
  'Vesper',
  'Riven',
];

const NAME_SUFFIXES = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VII',
  'IX',
  'Prime',
  'Minor',
  'B',
  'C',
  'Nova',
];

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 104729;
  const n = Math.abs(Math.floor(seed)) % 999999;
  return n === 0 ? 1 : n;
}

export function deriveNextSeed(currentSeed: number): number {
  const s = normalizeSeed(currentSeed);
  // Deterministic LCG step gives a crisp, varied seed sequence without Math.random.
  return normalizeSeed((s * 1664525 + 1013904223) >>> 0);
}

export function generatePlanetName(seed: number): string {
  const rng = createSeededRng(normalizeSeed(seed) + 7919);
  const prefix = NAME_PREFIXES[Math.floor(rng.next() * NAME_PREFIXES.length)];
  const suffix = NAME_SUFFIXES[Math.floor(rng.next() * NAME_SUFFIXES.length)];
  return `${prefix} ${suffix}`;
}

export function clampPlanetConfig(config: PlanetConfig): PlanetConfig {
  const validType: PlanetType = PLANET_TYPES.includes(config.type)
    ? config.type
    : 'terrestrial';
  const validAtmo: AtmosphereColorId =
    config.atmosphereColor in ATMOSPHERE_COLORS
      ? config.atmosphereColor
      : PLANET_TYPE_META[validType].defaultAtmosphere;
  const seed = normalizeSeed(config.seed);

  return {
    ...config,
    id: typeof config.id === 'string' && config.id.length > 0 ? config.id : `planet-${validType}-${seed}`,
    name: typeof config.name === 'string' && config.name.trim().length > 0
      ? config.name.trim().slice(0, 32)
      : generatePlanetName(seed),
    seed,
    type: validType,
    terrainScale: clamp(config.terrainScale, PLANET_LIMITS.terrainScale.min, PLANET_LIMITS.terrainScale.max, 1.7),
    continentHeight: clamp(config.continentHeight, PLANET_LIMITS.continentHeight.min, PLANET_LIMITS.continentHeight.max, 0.6),
    oceanLevel: clamp(config.oceanLevel, PLANET_LIMITS.oceanLevel.min, PLANET_LIMITS.oceanLevel.max, 0.48),
    atmosphereColor: validAtmo,
    atmosphereIntensity: clamp(config.atmosphereIntensity, PLANET_LIMITS.atmosphereIntensity.min, PLANET_LIMITS.atmosphereIntensity.max, 0.9),
    cloudCoverage: clamp(config.cloudCoverage, PLANET_LIMITS.cloudCoverage.min, PLANET_LIMITS.cloudCoverage.max, 0.45),
    ringEnabled: Boolean(config.ringEnabled),
    ringInnerRadius: clamp(config.ringInnerRadius, PLANET_LIMITS.ringInnerRadius.min, PLANET_LIMITS.ringInnerRadius.max, 1.42),
    ringWidth: clamp(config.ringWidth, PLANET_LIMITS.ringWidth.min, PLANET_LIMITS.ringWidth.max, 0.85),
    ringOpacity: clamp(config.ringOpacity, PLANET_LIMITS.ringOpacity.min, PLANET_LIMITS.ringOpacity.max, 0.65),
    ringTilt: clamp(config.ringTilt, PLANET_LIMITS.ringTilt.min, PLANET_LIMITS.ringTilt.max, 0.24),
    ringColor: /^#[0-9a-fA-F]{6}$/.test(config.ringColor)
      ? config.ringColor
      : PLANET_TYPE_META[validType].defaultRingColor,
    rotationSpeed: clamp(config.rotationSpeed, PLANET_LIMITS.rotationSpeed.min, PLANET_LIMITS.rotationSpeed.max, 0.45),
    createdAt: Number.isFinite(config.createdAt) ? config.createdAt : 0,
  };
}

/**
 * Generates a deterministic planet configuration for the given seed and optional type.
 * Same seed + same type always produces the exact same planet.
 */
export function generatePlanetConfig(
  rawSeed: number,
  forcedType?: PlanetType,
  createdAt = 0
): PlanetConfig {
  const seed = normalizeSeed(rawSeed);
  const rng = createSeededRng(seed);

  const type =
    forcedType ?? PLANET_TYPES[Math.floor(rng.next() * PLANET_TYPES.length)];
  const meta = PLANET_TYPE_META[type];
  const name = generatePlanetName(seed);

  const atmoRoll = rng.next();
  let atmosphereColor: AtmosphereColorId = meta.defaultAtmosphere;
  if (atmoRoll > 0.72) atmosphereColor = 'violet';
  else if (atmoRoll > 0.48) atmosphereColor = 'cyan';
  else if (atmoRoll > 0.24) atmosphereColor = 'blue';

  // Type-tuned defaults so every archetype looks unmistakable immediately.
  let terrainScale = rng.range(1.3, 2.35);
  let continentHeight = rng.range(0.45, 0.82);
  let oceanLevel = rng.range(0.38, 0.56);
  let atmosphereIntensity = rng.range(0.75, 1.15);
  let cloudCoverage = rng.range(0.35, 0.62);
  let ringEnabled = rng.next() > 0.58;
  let ringInnerRadius = rng.range(1.38, 1.62);
  let ringWidth = rng.range(0.55, 1.05);
  let ringOpacity = rng.range(0.48, 0.78);
  let ringTilt = rng.range(-0.32, 0.32);

  switch (type) {
    case 'terrestrial':
      terrainScale = rng.range(1.35, 2.25);
      continentHeight = rng.range(0.52, 0.86);
      oceanLevel = rng.range(0.42, 0.55);
      atmosphereColor = atmoRoll > 0.75 ? 'cyan' : 'blue';
      atmosphereIntensity = rng.range(0.8, 1.15);
      cloudCoverage = rng.range(0.35, 0.62);
      break;
    case 'ocean':
      terrainScale = rng.range(1.4, 2.1);
      continentHeight = rng.range(0.25, 0.52);
      oceanLevel = rng.range(0.62, 0.78);
      atmosphereColor = atmoRoll > 0.45 ? 'cyan' : 'blue';
      atmosphereIntensity = rng.range(0.9, 1.25);
      cloudCoverage = rng.range(0.4, 0.72);
      break;
    case 'volcanic':
      terrainScale = rng.range(1.6, 2.65);
      continentHeight = rng.range(0.65, 0.96);
      oceanLevel = rng.range(0.28, 0.46); // Lava fissure threshold
      atmosphereColor = 'violet';
      atmosphereIntensity = rng.range(0.55, 0.95);
      cloudCoverage = rng.range(0.05, 0.22); // Subtle ash haze
      ringEnabled = rng.next() > 0.65;
      break;
    case 'frozen':
      terrainScale = rng.range(1.45, 2.45);
      continentHeight = rng.range(0.4, 0.78);
      oceanLevel = rng.range(0.22, 0.48); // Frozen basin cracks
      atmosphereColor = atmoRoll > 0.6 ? 'blue' : 'cyan';
      atmosphereIntensity = rng.range(0.7, 1.1);
      cloudCoverage = rng.range(0.12, 0.35);
      ringEnabled = rng.next() > 0.4;
      break;
    case 'gas-giant':
      terrainScale = rng.range(1.8, 2.95);
      continentHeight = rng.range(0.5, 0.9); // Band turbulence contrast
      oceanLevel = rng.range(0.35, 0.65);
      atmosphereColor = atmoRoll > 0.55 ? 'violet' : 'blue';
      atmosphereIntensity = rng.range(0.85, 1.35);
      cloudCoverage = rng.range(0.45, 0.75);
      ringEnabled = true; // Gas giants showcase signature rings by default
      ringInnerRadius = rng.range(1.36, 1.54);
      ringWidth = rng.range(0.85, 1.35);
      ringOpacity = rng.range(0.6, 0.88);
      ringTilt = rng.range(0.16, 0.34);
      break;
  }

  return clampPlanetConfig({
    id: `planet-${type}-${seed}`,
    name,
    seed,
    type,
    terrainScale: Math.round(terrainScale * 100) / 100,
    continentHeight: Math.round(continentHeight * 100) / 100,
    oceanLevel: Math.round(oceanLevel * 100) / 100,
    atmosphereColor,
    atmosphereIntensity: Math.round(atmosphereIntensity * 100) / 100,
    cloudCoverage: Math.round(cloudCoverage * 100) / 100,
    ringEnabled,
    ringInnerRadius: Math.round(ringInnerRadius * 100) / 100,
    ringWidth: Math.round(ringWidth * 100) / 100,
    ringOpacity: Math.round(ringOpacity * 100) / 100,
    ringTilt: Math.round(ringTilt * 100) / 100,
    ringColor: meta.defaultRingColor,
    rotationSpeed: 0.42,
    createdAt,
  });
}

/**
 * Curated preset configs for instant showcase of all five distinct planet archetypes.
 */
export function createDefaultShowcasePlanets(): Record<PlanetType, PlanetConfig> {
  return {
    terrestrial: generatePlanetConfig(42026, 'terrestrial'),
    ocean: generatePlanetConfig(73109, 'ocean'),
    volcanic: generatePlanetConfig(91817, 'volcanic'),
    frozen: generatePlanetConfig(33541, 'frozen'),
    'gas-giant': generatePlanetConfig(58211, 'gas-giant'),
  };
}

/**
 * Pure deterministic value noise helper matching Planet Forge shaders for Node tests.
 */
function hash3(x: number, y: number, z: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 0.013) * 43758.5453123;
  return n - Math.floor(n);
}

export function samplePlanetElevation(
  x: number,
  y: number,
  z: number,
  config: PlanetConfig
): number {
  const len = Math.hypot(x, y, z) || 1;
  const nx = (x / len) * config.terrainScale;
  const ny = (y / len) * config.terrainScale;
  const nz = (z / len) * config.terrainScale;

  let value = 0;
  let amp = 0.55;
  let freq = 1;

  for (let i = 0; i < 4; i++) {
    const h = hash3(nx * freq, ny * freq, nz * freq, config.seed);
    value += h * amp;
    freq *= 2.02;
    amp *= 0.5;
  }

  return Math.max(0, Math.min(1, value * (0.65 + config.continentHeight * 0.55)));
}

export interface KeyValueStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getSafeStorage(explicit?: KeyValueStorageLike): KeyValueStorageLike | null {
  if (explicit) return explicit;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSavedPlanets(storage?: KeyValueStorageLike): PlanetConfig[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(PLANET_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is PlanetConfig => Boolean(entry && typeof entry === 'object'))
      .slice(0, MAX_SAVED_PLANETS)
      .map((entry) => clampPlanetConfig(entry));
  } catch {
    return [];
  }
}

export function persistSavedPlanets(
  planets: readonly PlanetConfig[],
  storage?: KeyValueStorageLike
): boolean {
  const store = getSafeStorage(storage);
  if (!store) return false;
  try {
    const trimmed = planets.slice(0, MAX_SAVED_PLANETS).map(clampPlanetConfig);
    store.setItem(PLANET_STORAGE_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    return false;
  }
}

export function savePlanetConfig(
  config: PlanetConfig,
  existing: readonly PlanetConfig[],
  storage?: KeyValueStorageLike
): PlanetConfig[] {
  const normalized = clampPlanetConfig({
    ...config,
    id: `planet-${config.type}-${config.seed}`,
  });
  const withoutDup = existing.filter((p) => p.id !== normalized.id);
  const next = [normalized, ...withoutDup].slice(0, MAX_SAVED_PLANETS);
  persistSavedPlanets(next, storage);
  return next;
}

export function deleteSavedPlanet(
  id: string,
  existing: readonly PlanetConfig[],
  storage?: KeyValueStorageLike
): PlanetConfig[] {
  const next = existing.filter((p) => p.id !== id);
  persistSavedPlanets(next, storage);
  return next;
}
