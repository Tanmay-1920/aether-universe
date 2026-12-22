import {
  clampPlanetConfig,
  generatePlanetConfig,
  type KeyValueStorageLike,
  type PlanetConfig,
} from './planetForge';

export const MAX_SYSTEM_PLANETS = 8;
export const MAX_MOONS_PER_PLANET = 4;
export const MAX_SAVED_SYSTEMS = 8;
export const SYSTEM_STORAGE_KEY = 'aether_saved_systems_v1';
export const SYSTEM_EXPORT_SCHEMA_VERSION = 1;
export const SYSTEM_EXPORT_FORMAT = 'aether-solar-system';

export interface ExportedSolarSystemPayload {
  format: typeof SYSTEM_EXPORT_FORMAT;
  version: number;
  exportedAt: number;
  system: SolarSystemConfig;
}

/**
 * Serializes a solar system into a versioned JSON payload for local sharing/backup.
 */
export function exportSolarSystemJson(system: SolarSystemConfig): string {
  const payload: ExportedSolarSystemPayload = {
    format: SYSTEM_EXPORT_FORMAT,
    version: SYSTEM_EXPORT_SCHEMA_VERSION,
    exportedAt: Date.now(),
    system: clampSolarSystem(system),
  };
  return JSON.stringify(payload, null, 2);
}

export type ImportSystemResult =
  | { ok: true; system: SolarSystemConfig }
  | { ok: false; error: string };

/**
 * Safely parses and validates an exported solar-system JSON string.
 * Accepts both the versioned envelope (`aether-solar-system` v1) and a direct
 * SolarSystemConfig object for backward compatibility with local backups.
 */
export function importSolarSystemJson(raw: string): ImportSystemResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, error: 'File is empty.' };
  }
  if (raw.length > 512_000) {
    return { ok: false, error: 'File exceeds maximum allowed size (512 KB).' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Expected a JSON object.' };
  }

  const record = parsed as Record<string, unknown>;
  let candidate: unknown = record;

  if ('format' in record) {
    if (record.format !== SYSTEM_EXPORT_FORMAT) {
      return { ok: false, error: 'Unrecognized file format.' };
    }
    if (
      typeof record.version !== 'number' ||
      record.version > SYSTEM_EXPORT_SCHEMA_VERSION ||
      record.version < 1
    ) {
      return { ok: false, error: 'Unsupported save format version.' };
    }
    candidate = record.system;
  }

  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { ok: false, error: 'Missing solar system configuration.' };
  }

  const sys = candidate as Record<string, unknown>;
  if (!sys.star || typeof sys.star !== 'object' || !Array.isArray(sys.planets)) {
    return { ok: false, error: 'Solar system must include a central star and planets array.' };
  }

  const starRec = sys.star as Record<string, unknown>;
  const safePos =
    Array.isArray(starRec.position) && starRec.position.length === 3
      ? ([
          Number(starRec.position[0]),
          Number(starRec.position[1]),
          Number(starRec.position[2]),
        ] as [number, number, number])
      : ([0, 0, 0] as [number, number, number]);

  const sanitized = clampSolarSystem({
    id: typeof sys.id === 'string' && sys.id.trim() ? sys.id : `system-import-${Date.now()}`,
    name: typeof sys.name === 'string' && sys.name.trim() ? sys.name : 'Imported System',
    star: {
      name: typeof starRec.name === 'string' ? starRec.name : 'Star Core',
      position: safePos,
      radius: Number(starRec.radius ?? 1.4),
      color: typeof starRec.color === 'string' ? starRec.color : '#bae6fd',
      intensity: Number(starRec.intensity ?? 1.2),
    },
    planets: sys.planets
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .slice(0, MAX_SYSTEM_PLANETS)
      .map((p, idx) => {
        const cfg = (p.planetConfig && typeof p.planetConfig === 'object'
          ? p.planetConfig
          : {}) as Record<string, unknown>;
        return {
          id: typeof p.id === 'string' && p.id.trim() ? p.id : `body-import-${idx + 1}`,
          name: typeof p.name === 'string' && p.name.trim() ? p.name : `World ${idx + 1}`,
          planetConfig: clampPlanetConfig({
            ...generatePlanetConfig(Number(cfg.seed) || 42026 + idx * 17),
            ...(cfg as Partial<PlanetConfig>),
          }),
          orbitRadius: Number(p.orbitRadius ?? 4 + idx * 2.5),
          size: Number(p.size ?? 0.6),
          orbitSpeed: Number(p.orbitSpeed ?? 0.35),
          phase: Number(p.phase ?? idx * 1.1),
          inclination: Number(p.inclination ?? 0),
          moons: Array.isArray(p.moons)
            ? p.moons
                .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
                .slice(0, MAX_MOONS_PER_PLANET)
                .map((m, mIdx) => ({
                  id: typeof m.id === 'string' && m.id.trim() ? m.id : `moon-import-${idx}-${mIdx}`,
                  name: typeof m.name === 'string' && m.name.trim() ? m.name : `Moon ${mIdx + 1}`,
                  orbitRadius: Number(m.orbitRadius ?? 1.9 + mIdx * 0.4),
                  size: Number(m.size ?? 0.2),
                  orbitSpeed: Number(m.orbitSpeed ?? 1.4),
                  phase: Number(m.phase ?? mIdx * 1.5),
                  color: typeof m.color === 'string' ? m.color : '#cbd5e1',
                }))
            : [],
        };
      }),
    createdAt: Number.isFinite(Number(sys.createdAt)) ? Number(sys.createdAt) : Date.now(),
  });

  return { ok: true, system: sanitized };
}

export const STAR_COLORS = [
  { id: 'cyan', label: 'Cyan', hex: '#bae6fd' },
  { id: 'blue', label: 'Blue', hex: '#60a5fa' },
  { id: 'violet', label: 'Violet', hex: '#c084fc' },
  { id: 'gold', label: 'Gold', hex: '#fde68a' },
] as const;

export const SYSTEM_LIMITS = {
  starRadius: { min: 0.7, max: 2.8 },
  starIntensity: { min: 0.5, max: 2.0 },
  starOffset: { min: -6.0, max: 6.0 },
  orbitRadius: { min: 2.8, max: 22.0 },
  planetSize: { min: 0.28, max: 1.55 },
  orbitSpeed: { min: 0.0, max: 2.2 },
  inclination: { min: -0.35, max: 0.35 },
  moonOrbitRadius: { min: 1.55, max: 3.4 }, // Multiple of parent planet size
  moonSize: { min: 0.14, max: 0.36 }, // Multiple of parent planet size
} as const;

export interface CentralStar {
  name: string;
  position: [number, number, number];
  radius: number;
  color: string;
  intensity: number;
}

export interface MoonBody {
  id: string;
  name: string;
  orbitRadius: number;
  size: number;
  orbitSpeed: number;
  phase: number;
  color: string;
}

export interface OrbitingPlanet {
  id: string;
  name: string;
  planetConfig: PlanetConfig;
  orbitRadius: number;
  size: number;
  orbitSpeed: number;
  phase: number;
  inclination: number;
  moons: MoonBody[];
}

export interface SolarSystemConfig {
  id: string;
  name: string;
  star: CentralStar;
  planets: OrbitingPlanet[];
  createdAt: number;
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

/**
 * Simplified circular/inclined orbital position calculation around an origin.
 * Intentionally deterministic and visually readable rather than full N-body astrophysics.
 */
export function computeOrbitPosition(
  orbitRadius: number,
  angle: number,
  inclination = 0,
  origin: readonly [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const r = Math.max(0, Number.isFinite(orbitRadius) ? orbitRadius : 0);
  const theta = Number.isFinite(angle) ? angle : 0;
  const inc = clamp(inclination, -0.8, 0.8, 0);

  const flatX = Math.cos(theta) * r;
  const flatZ = Math.sin(theta) * r;
  const y = flatZ * Math.sin(inc);
  const z = flatZ * Math.cos(inc);

  return [origin[0] + flatX, origin[1] + y, origin[2] + z];
}

/**
 * Kepler-inspired simplified angular velocity (inner worlds orbit faster than outer worlds).
 */
export function computeOrbitalAngularSpeed(orbitRadius: number, speedScale = 1): number {
  const r = Math.max(1.5, orbitRadius);
  const base = 2.15 / Math.sqrt(r * r * r);
  return clamp(base * speedScale, 0, 2.2, 0.25);
}

export function clampStar(star: CentralStar): CentralStar {
  return {
    name: typeof star.name === 'string' && star.name.trim().length > 0
      ? star.name.trim().slice(0, 32)
      : 'Helios Core',
    position: [
      clamp(star.position[0], SYSTEM_LIMITS.starOffset.min, SYSTEM_LIMITS.starOffset.max, 0),
      clamp(star.position[1], -3.0, 3.0, 0),
      clamp(star.position[2], SYSTEM_LIMITS.starOffset.min, SYSTEM_LIMITS.starOffset.max, 0),
    ],
    radius: clamp(star.radius, SYSTEM_LIMITS.starRadius.min, SYSTEM_LIMITS.starRadius.max, 1.35),
    color: /^#[0-9a-fA-F]{6}$/.test(star.color) ? star.color : '#bae6fd',
    intensity: clamp(
      star.intensity,
      SYSTEM_LIMITS.starIntensity.min,
      SYSTEM_LIMITS.starIntensity.max,
      1.15
    ),
  };
}

export function clampMoon(moon: MoonBody): MoonBody {
  return {
    id: typeof moon.id === 'string' && moon.id.length > 0 ? moon.id : 'moon-1',
    name: typeof moon.name === 'string' && moon.name.trim().length > 0
      ? moon.name.trim().slice(0, 24)
      : 'Luna',
    orbitRadius: clamp(
      moon.orbitRadius,
      SYSTEM_LIMITS.moonOrbitRadius.min,
      SYSTEM_LIMITS.moonOrbitRadius.max,
      1.95
    ),
    size: clamp(moon.size, SYSTEM_LIMITS.moonSize.min, SYSTEM_LIMITS.moonSize.max, 0.2),
    orbitSpeed: clamp(moon.orbitSpeed, 0, 3.5, 1.4),
    phase: Number.isFinite(moon.phase) ? moon.phase : 0,
    color: /^#[0-9a-fA-F]{6}$/.test(moon.color) ? moon.color : '#cbd5e1',
  };
}

export function clampPlanetNode(planet: OrbitingPlanet): OrbitingPlanet {
  const safeConfig = clampPlanetConfig(planet.planetConfig);
  return {
    id: typeof planet.id === 'string' && planet.id.length > 0 ? planet.id : `sys-p-${safeConfig.seed}`,
    name: typeof planet.name === 'string' && planet.name.trim().length > 0
      ? planet.name.trim().slice(0, 32)
      : safeConfig.name,
    planetConfig: safeConfig,
    orbitRadius: clamp(
      planet.orbitRadius,
      SYSTEM_LIMITS.orbitRadius.min,
      SYSTEM_LIMITS.orbitRadius.max,
      8.0
    ),
    size: clamp(planet.size, SYSTEM_LIMITS.planetSize.min, SYSTEM_LIMITS.planetSize.max, 0.65),
    orbitSpeed: clamp(
      planet.orbitSpeed,
      SYSTEM_LIMITS.orbitSpeed.min,
      SYSTEM_LIMITS.orbitSpeed.max,
      0.35
    ),
    phase: Number.isFinite(planet.phase) ? planet.phase : 0,
    inclination: clamp(
      planet.inclination,
      SYSTEM_LIMITS.inclination.min,
      SYSTEM_LIMITS.inclination.max,
      0
    ),
    moons: Array.isArray(planet.moons)
      ? planet.moons.slice(0, MAX_MOONS_PER_PLANET).map(clampMoon)
      : [],
  };
}

export function clampSolarSystem(system: SolarSystemConfig): SolarSystemConfig {
  return {
    id: typeof system.id === 'string' && system.id.length > 0 ? system.id : 'system-helios',
    name: typeof system.name === 'string' && system.name.trim().length > 0
      ? system.name.trim().slice(0, 36)
      : 'Helios System',
    star: clampStar(system.star),
    planets: Array.isArray(system.planets)
      ? system.planets.slice(0, MAX_SYSTEM_PLANETS).map(clampPlanetNode)
      : [],
    createdAt: Number.isFinite(system.createdAt) ? system.createdAt : 0,
  };
}

let nextNodeSeq = 1;

export function createDefaultSolarSystem(): SolarSystemConfig {
  const volcanicCfg = generatePlanetConfig(91817, 'volcanic');
  volcanicCfg.ringEnabled = false;
  const terraCfg = generatePlanetConfig(42026, 'terrestrial');
  terraCfg.ringEnabled = false;
  const oceanCfg = generatePlanetConfig(73109, 'ocean');
  oceanCfg.ringEnabled = false;
  const giantCfg = generatePlanetConfig(58211, 'gas-giant');
  giantCfg.ringEnabled = true;

  return clampSolarSystem({
    id: 'system-helios-default',
    name: 'Helios System',
    star: {
      name: 'Helios Prime',
      position: [0, 0, 0],
      radius: 1.4,
      color: '#bae6fd',
      intensity: 1.2,
    },
    planets: [
      {
        id: 'body-ignis',
        name: 'Ignis I',
        planetConfig: volcanicCfg,
        orbitRadius: 4.1,
        size: 0.44,
        orbitSpeed: computeOrbitalAngularSpeed(4.1, 1.4),
        phase: 0.6,
        inclination: 0.04,
        moons: [],
      },
      {
        id: 'body-aether-terra',
        name: 'Aethel II',
        planetConfig: terraCfg,
        orbitRadius: 6.9,
        size: 0.62,
        orbitSpeed: computeOrbitalAngularSpeed(6.9, 1.65),
        phase: 2.1,
        inclination: -0.02,
        moons: [
          {
            id: 'moon-selene',
            name: 'Selene',
            orbitRadius: 1.95,
            size: 0.22,
            orbitSpeed: 1.5,
            phase: 0.8,
            color: '#cbd5e1',
          },
        ],
      },
      {
        id: 'body-pelagis',
        name: 'Pelagis III',
        planetConfig: oceanCfg,
        orbitRadius: 10.2,
        size: 0.58,
        orbitSpeed: computeOrbitalAngularSpeed(10.2, 1.8),
        phase: 4.2,
        inclination: 0.03,
        moons: [],
      },
      {
        id: 'body-kronos',
        name: 'Cygnus IV',
        planetConfig: giantCfg,
        orbitRadius: 14.5,
        size: 1.15,
        orbitSpeed: computeOrbitalAngularSpeed(14.5, 2.1),
        phase: 5.5,
        inclination: -0.03,
        moons: [
          {
            id: 'moon-io',
            name: 'Vela-a',
            orbitRadius: 2.45,
            size: 0.16,
            orbitSpeed: 1.9,
            phase: 0.2,
            color: '#a5b4fc',
          },
          {
            id: 'moon-europa',
            name: 'Vela-b',
            orbitRadius: 3.05,
            size: 0.19,
            orbitSpeed: 1.25,
            phase: 3.1,
            color: '#bae6fd',
          },
        ],
      },
    ],
    createdAt: 0,
  });
}

export function addPlanetToSystem(
  system: SolarSystemConfig,
  planetConfig: PlanetConfig,
  explicitOrbitRadius?: number
): SolarSystemConfig {
  if (system.planets.length >= MAX_SYSTEM_PLANETS) return system;

  const maxOrbit = system.planets.reduce((m, p) => Math.max(m, p.orbitRadius), 3.0);
  const orbitRadius = clamp(
    explicitOrbitRadius ?? maxOrbit + 2.6,
    SYSTEM_LIMITS.orbitRadius.min,
    SYSTEM_LIMITS.orbitRadius.max,
    9.0
  );
  const seq = nextNodeSeq++;
  const size = planetConfig.type === 'gas-giant' ? 1.05 : 0.6;
  const newPlanet = clampPlanetNode({
    id: `body-${planetConfig.type}-${seq}-${planetConfig.seed}`,
    name: planetConfig.name,
    planetConfig: clampPlanetConfig(planetConfig),
    orbitRadius,
    size,
    orbitSpeed: computeOrbitalAngularSpeed(orbitRadius, 1.7),
    phase: ((seq * 1.618) % 1) * Math.PI * 2,
    inclination: 0,
    moons: [],
  });

  return {
    ...system,
    planets: [...system.planets, newPlanet],
  };
}

export function updatePlanetInSystem(
  system: SolarSystemConfig,
  planetId: string,
  patch: Partial<Omit<OrbitingPlanet, 'id'>>
): SolarSystemConfig {
  return {
    ...system,
    planets: system.planets.map((planet) => {
      if (planet.id !== planetId) return planet;
      return clampPlanetNode({
        ...planet,
        ...patch,
        planetConfig: patch.planetConfig
          ? clampPlanetConfig(patch.planetConfig)
          : planet.planetConfig,
      });
    }),
  };
}

export function removePlanetFromSystem(
  system: SolarSystemConfig,
  planetId: string
): SolarSystemConfig {
  return {
    ...system,
    planets: system.planets.filter((p) => p.id !== planetId),
  };
}

export function addMoonToPlanet(
  system: SolarSystemConfig,
  planetId: string,
  moonPatch?: Partial<MoonBody>
): SolarSystemConfig {
  return {
    ...system,
    planets: system.planets.map((planet) => {
      if (planet.id !== planetId) return planet;
      if (planet.moons.length >= MAX_MOONS_PER_PLANET) return planet;

      const idx = planet.moons.length + 1;
      const seq = nextNodeSeq++;
      const moon = clampMoon({
        id: moonPatch?.id ?? `moon-${planetId}-${seq}`,
        name: moonPatch?.name ?? `${planet.name.split(' ')[0]}-${idx}`,
        orbitRadius: moonPatch?.orbitRadius ?? 1.75 + idx * 0.42,
        size: moonPatch?.size ?? 0.18 + (idx % 2) * 0.04,
        orbitSpeed: moonPatch?.orbitSpeed ?? Math.max(0.8, 2.0 - idx * 0.25),
        phase: moonPatch?.phase ?? idx * 1.7,
        color: moonPatch?.color ?? (idx % 2 === 0 ? '#bae6fd' : '#c4b5fd'),
      });
      return {
        ...planet,
        moons: [...planet.moons, moon],
      };
    }),
  };
}

export function removeMoonFromPlanet(
  system: SolarSystemConfig,
  planetId: string,
  moonId: string
): SolarSystemConfig {
  return {
    ...system,
    planets: system.planets.map((planet) => {
      if (planet.id !== planetId) return planet;
      return {
        ...planet,
        moons: planet.moons.filter((m) => m.id !== moonId),
      };
    }),
  };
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

export function loadSavedSystems(storage?: KeyValueStorageLike): SolarSystemConfig[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(SYSTEM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is SolarSystemConfig => Boolean(entry && typeof entry === 'object'))
      .slice(0, MAX_SAVED_SYSTEMS)
      .map(clampSolarSystem);
  } catch {
    return [];
  }
}

export function saveSolarSystem(
  system: SolarSystemConfig,
  existing: readonly SolarSystemConfig[],
  storage?: KeyValueStorageLike
): SolarSystemConfig[] {
  const normalized = clampSolarSystem({
    ...system,
    id: `system-${system.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) || 'custom'}-${system.planets.length}`,
  });
  const filtered = existing.filter((s) => s.id !== normalized.id);
  const next = [normalized, ...filtered].slice(0, MAX_SAVED_SYSTEMS);

  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.setItem(SYSTEM_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors gracefully.
    }
  }
  return next;
}

export function deleteSavedSystem(
  id: string,
  existing: readonly SolarSystemConfig[],
  storage?: KeyValueStorageLike
): SolarSystemConfig[] {
  const next = existing.filter((s) => s.id !== id);
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.setItem(SYSTEM_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors gracefully.
    }
  }
  return next;
}
