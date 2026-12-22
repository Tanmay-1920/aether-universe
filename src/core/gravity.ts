export interface GravityWell {
  id: string;
  label: string;
  position: [number, number, number];
  strength: number;
  radius: number;
  isBlackHole: boolean;
}

export const MAX_GRAVITY_WELLS = 6;
export const DEFAULT_WELL_STRENGTH = 1.25;
export const DEFAULT_WELL_RADIUS = 5.6;
export const MIN_WELL_STRENGTH = 0.2;
export const MAX_WELL_STRENGTH = 3.0;
export const MIN_WELL_RADIUS = 2.0;
export const MAX_WELL_RADIUS = 11.0;
export const MAX_WELL_PLACEMENT_RADIUS = 16.5;

export function clampStrength(strength: number): number {
  if (!Number.isFinite(strength)) return DEFAULT_WELL_STRENGTH;
  return Math.max(MIN_WELL_STRENGTH, Math.min(MAX_WELL_STRENGTH, strength));
}

export function clampRadius(radius: number): number {
  if (!Number.isFinite(radius)) return DEFAULT_WELL_RADIUS;
  return Math.max(MIN_WELL_RADIUS, Math.min(MAX_WELL_RADIUS, radius));
}

export function clampWellPosition(
  position: [number, number, number],
  maxRadius = MAX_WELL_PLACEMENT_RADIUS
): [number, number, number] {
  const x = Number.isFinite(position[0]) ? position[0] : 0;
  const z = Number.isFinite(position[2]) ? position[2] : 0;
  const dist = Math.hypot(x, z);

  if (dist > maxRadius && dist > 0) {
    const scale = maxRadius / dist;
    return [x * scale, 0, z * scale];
  }

  return [x, 0, z];
}

export interface CreateWellInput {
  id: string;
  position: [number, number, number];
  strength?: number;
  radius?: number;
  isBlackHole?: boolean;
  label?: string;
}

export function createGravityWell(
  input: CreateWellInput,
  indexNumber: number
): GravityWell {
  const isBlackHole = Boolean(input.isBlackHole);
  return {
    id: input.id,
    label: input.label ?? (isBlackHole ? `Singularity ${indexNumber}` : `Well ${indexNumber}`),
    position: clampWellPosition(input.position),
    strength: clampStrength(input.strength ?? DEFAULT_WELL_STRENGTH),
    radius: clampRadius(input.radius ?? DEFAULT_WELL_RADIUS),
    isBlackHole,
  };
}

export interface GravityDisplacementResult {
  dx: number;
  dy: number;
  dz: number;
  /** Energy/luminosity boost in [0, 1.5] for blueshift/accretion glow. */
  energy: number;
  /** Visibility factor in [0, 1] used to fade particles swallowed inside an event horizon. */
  visibility: number;
}

/**
 * Pure deterministic equivalent of the GPU vertex shader gravitational deflection.
 * Curves nearby particles radially inward and tangentially into orbital motion.
 */
export function computeWellDisplacement(
  pos: readonly [number, number, number],
  well: GravityWell,
  time: number,
  motionScale = 1
): GravityDisplacementResult {
  const toX = well.position[0] - pos[0];
  const toY = well.position[1] - pos[1];
  const toZ = well.position[2] - pos[2];

  const distXZ = Math.hypot(toX, toZ);
  const dist3 = Math.hypot(toX, toY, toZ);

  if (dist3 >= well.radius || well.radius <= 0.001) {
    return { dx: 0, dy: 0, dz: 0, energy: 0, visibility: 1 };
  }

  const normalizedDist = dist3 / well.radius;
  const falloff = (1 - normalizedDist) * (1 - normalizedDist);
  const invDistXZ = distXZ > 0.001 ? 1 / distXZ : 0;
  const dirX = distXZ > 0.001 ? toX * invDistXZ : 1;
  const dirZ = distXZ > 0.001 ? toZ * invDistXZ : 0;

  // Tangential direction creates curved lensing / orbital swirl around the source.
  const tanX = -dirZ;
  const tanZ = dirX;

  const strength = well.strength * (well.isBlackHole ? 1.42 : 1.0);
  const pullLimit = Math.min(dist3 * (well.isBlackHole ? 0.86 : 0.68), 3.6);
  const rawPull = falloff * strength * (well.isBlackHole ? 2.8 : 1.95);
  const pull = Math.min(pullLimit, rawPull);

  // Subtle orbital oscillation driven by time & motion scale.
  const phase = time * (well.isBlackHole ? 1.8 : 1.1) * motionScale;
  const swirl = falloff * strength * (well.isBlackHole ? 2.05 : 1.12) * (0.85 + 0.15 * Math.sin(phase + dist3 * 1.4));

  const dx = dirX * pull + tanX * swirl;
  const dz = dirZ * pull + tanZ * swirl;
  // Flatten particles gently toward the equatorial accretion plane near wells.
  const dy = toY * falloff * (well.isBlackHole ? 0.72 : 0.42);

  const energy = Math.min(1.5, falloff * strength * (well.isBlackHole ? 1.35 : 0.85));

  let visibility = 1;
  if (well.isBlackHole) {
    const horizonRadius = 0.58 + well.strength * 0.12;
    if (dist3 < horizonRadius * 1.55) {
      const t = Math.max(0, (dist3 - horizonRadius * 0.5) / (horizonRadius * 1.05));
      visibility = t * t * (3 - 2 * t);
    }
  }

  return { dx, dy, dz, energy, visibility };
}

/**
 * Superposes gravitational deflection from all active wells on a particle position.
 */
export function applyGravityField(
  pos: readonly [number, number, number],
  wells: readonly GravityWell[],
  time: number,
  motionScale = 1
): {
  position: [number, number, number];
  energy: number;
  visibility: number;
} {
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let energy = 0;
  let visibility = 1;

  for (let i = 0; i < wells.length; i++) {
    const contribution = computeWellDisplacement(pos, wells[i], time, motionScale);
    dx += contribution.dx;
    dy += contribution.dy;
    dz += contribution.dz;
    energy = Math.min(1.6, energy + contribution.energy);
    visibility = Math.min(visibility, contribution.visibility);
  }

  return {
    position: [pos[0] + dx, pos[1] + dy, pos[2] + dz],
    energy,
    visibility,
  };
}

export function createBinaryPairWells(strength?: number, radius?: number): GravityWell[] {
  return [
    createGravityWell(
      {
        id: 'binary-alpha',
        label: 'Cygnus A',
        position: [-6.4, 0, -2.6],
        strength: clampStrength(strength ?? 1.55),
        radius: clampRadius(radius ?? 6.2),
        isBlackHole: true,
      },
      1
    ),
    createGravityWell(
      {
        id: 'binary-beta',
        label: 'Vela B',
        position: [6.4, 0, 2.8],
        strength: clampStrength((strength ?? 1.55) * 0.85),
        radius: clampRadius(radius ?? 5.8),
        isBlackHole: false,
      },
      2
    ),
  ];
}
