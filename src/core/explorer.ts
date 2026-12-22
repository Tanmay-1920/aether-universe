import type { SolarSystemConfig } from './universeEditor';

export type NebulaThemeId = 'deep-void' | 'violet-veil' | 'cerulean-drift';

export interface NebulaTheme {
  id: NebulaThemeId;
  label: string;
  description: string;
  bgHex: string;
  fogHex: string;
  accentHex: string;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  tertiaryRgb: [number, number, number];
  intensity: number;
}

export const NEBULA_THEME_ORDER: readonly NebulaThemeId[] = [
  'deep-void',
  'violet-veil',
  'cerulean-drift',
] as const;

export const NEBULA_THEMES: Record<NebulaThemeId, NebulaTheme> = {
  'deep-void': {
    id: 'deep-void',
    label: 'Azure Expanse',
    description: 'Midnight navy abyss with luminous electric-blue filaments.',
    bgHex: '#020309',
    fogHex: '#030614',
    accentHex: '#38bdf8',
    primaryRgb: [0.04, 0.16, 0.38],
    secondaryRgb: [0.09, 0.12, 0.36],
    tertiaryRgb: [0.18, 0.46, 0.72],
    intensity: 0.44,
  },
  'violet-veil': {
    id: 'violet-veil',
    label: 'Violet Nebula',
    description: 'Cosmic amethyst clouds layered over deep indigo shadow.',
    bgHex: '#05020c',
    fogHex: '#090418',
    accentHex: '#a855f7',
    primaryRgb: [0.19, 0.08, 0.38],
    secondaryRgb: [0.36, 0.11, 0.44],
    tertiaryRgb: [0.16, 0.24, 0.58],
    intensity: 0.50,
  },
  'cerulean-drift': {
    id: 'cerulean-drift',
    label: 'Crimson Dawn',
    description: 'Deep obsidian horizon brushed with warm rose-indigo nebulae.',
    bgHex: '#080207',
    fogHex: '#12040d',
    accentHex: '#fb7185',
    primaryRgb: [0.28, 0.06, 0.16],
    secondaryRgb: [0.42, 0.12, 0.18],
    tertiaryRgb: [0.20, 0.10, 0.34],
    intensity: 0.46,
  },
};

export const HYPERSPACE_DURATION_SEC = 1.65;
export const HYPERSPACE_REDUCED_DURATION_SEC = 0.35;

/**
 * Smooth acceleration -> peak cruise -> deceleration curve for hyperspace star stretching.
 * Input progress in [0, 1]; output warp intensity in [0, 1].
 */
export function computeWarpIntensity(progress: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  if (t < 0.28) {
    const u = t / 0.28;
    return u * u * (3 - 2 * u);
  }
  if (t < 0.72) {
    return 1.0;
  }
  const u = (1 - t) / 0.28;
  return u * u * (3 - 2 * u);
}

export interface StarMapNode {
  id: string;
  label: string;
  subtitle: string;
  kind: 'galaxy' | 'forge' | 'system';
  /** Normalized 2D coordinates in [12, 88] for crisp responsive SVG star map layout. */
  x: number;
  y: number;
  accentHex: string;
  themeId: NebulaThemeId;
  systemId?: string;
  planetCount?: number;
}

/**
 * Builds deterministic Star Map destinations from built-in cosmic landmarks
 * plus all locally saved solar systems from the Universe Editor.
 */
export function buildStarMapNodes(savedSystems: readonly SolarSystemConfig[]): StarMapNode[] {
  const baseNodes: StarMapNode[] = [
    {
      id: 'dest-galaxy',
      label: 'Aether Galaxy',
      subtitle: 'Spiral Core · Gravity Engine',
      kind: 'galaxy',
      x: 24,
      y: 48,
      accentHex: '#38bdf8',
      themeId: 'deep-void',
    },
    {
      id: 'dest-helios',
      label: 'Helios System',
      subtitle: 'Active Solar System · 4+ Worlds',
      kind: 'system',
      x: 52,
      y: 34,
      accentHex: '#bae6fd',
      themeId: 'cerulean-drift',
      systemId: 'system-helios-default',
      planetCount: 4,
    },
    {
      id: 'dest-forge',
      label: 'Planet Forge',
      subtitle: 'Close-Up Procedural World',
      kind: 'forge',
      x: 56,
      y: 70,
      accentHex: '#8b5cf6',
      themeId: 'violet-veil',
    },
  ];

  // Spread user-saved solar systems cleanly across the right sector.
  const customNodes: StarMapNode[] = savedSystems.slice(0, 6).map((sys, idx) => {
    const angle = (idx / Math.max(1, Math.min(6, savedSystems.length))) * Math.PI * 1.15 - 0.55;
    const x = Math.round(Math.min(86, Math.max(68, 76 + Math.cos(angle) * 8)));
    const y = Math.round(Math.min(82, Math.max(20, 48 + Math.sin(angle) * 28)));
    return {
      id: `dest-sys-${sys.id}`,
      label: sys.name,
      subtitle: `Saved System · ${sys.planets.length} Worlds`,
      kind: 'system',
      x,
      y,
      accentHex: sys.star.color || '#60a5fa',
      themeId: idx % 2 === 0 ? 'cerulean-drift' : 'violet-veil',
      systemId: sys.id,
      planetCount: sys.planets.length,
    };
  });

  return [...baseNodes, ...customNodes];
}

export function getNextNebulaTheme(current: NebulaThemeId): NebulaThemeId {
  const idx = NEBULA_THEME_ORDER.indexOf(current);
  return NEBULA_THEME_ORDER[(idx + 1) % NEBULA_THEME_ORDER.length];
}
