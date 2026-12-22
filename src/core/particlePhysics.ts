import type { GravityWell } from './gravity';

export const GALACTIC_CORE_MASS = 5.4;
export const GALACTIC_SOFTENING = 3.2;
export const WELL_GRAVITY_CONSTANT = 9.5;
export const WELL_SOFTENING = 1.15;
export const MAX_PARTICLE_SPEED = 11.5;
export const MAX_SIM_DT = 0.05;
export const MAX_GALAXY_SIM_RADIUS = 28.0;
export const TRAIL_RESPAWN_JUMP_SQ = 36.0; // Skip segments jumping > 6 units (respawn)

export const DEFAULT_TRAIL_HISTORY = 16;

export interface ParticleSimState {
  readonly count: number;
  readonly positions: Float32Array;
  readonly velocities: Float32Array;
  readonly basePositions: Float32Array;
  readonly baseVelocities: Float32Array;
  readonly speeds: Float32Array;
  readonly radii: Float32Array;
}

export interface SimulationStepOptions {
  dt: number;
  wells: readonly GravityWell[];
  blackHoleMode: boolean;
  motionScale?: number;
  centralMass?: number;
  maxSpeed?: number;
}

export interface AccelerationSample {
  ax: number;
  ay: number;
  az: number;
  energy: number;
  swallowed: boolean;
}

export interface TrailBufferState {
  readonly count: number;
  readonly historyLength: number;
  head: number;
  validSamples: number;
  readonly positions: Float32Array;
  readonly speeds: Float32Array;
}

/**
 * Computes equilibrium orbital speed for a softened central galactic potential.
 * Uses a mild logarithmic-Keplerian blend so inner stars orbit faster while
 * outer spiral arms stay gracefully coherent without flying apart.
 */
export function computeCircularOrbitSpeed(
  radiusXZ: number,
  centralMass = GALACTIC_CORE_MASS,
  softening = GALACTIC_SOFTENING
): number {
  const r = Math.max(0.05, radiusXZ);
  const r2 = r * r;
  const s2 = softening * softening;
  // Softened Newtonian acceleration magnitude: G*M*r / (r^2 + s^2)^1.5
  const denom = Math.pow(r2 + s2, 1.5);
  const accel = (centralMass * r) / denom;
  // For circular orbit: v = sqrt(a * r)
  return Math.sqrt(Math.max(0, accel * r));
}

/**
 * Computes the counter-clockwise tangential velocity vector in the galactic XZ plane.
 */
export function computeEquilibriumVelocity(
  x: number,
  y: number,
  z: number,
  centralMass = GALACTIC_CORE_MASS
): [number, number, number] {
  const rXZ = Math.hypot(x, z);
  if (rXZ < 0.001) {
    return [0, 0, 0];
  }
  const speed = computeCircularOrbitSpeed(rXZ, centralMass);
  // Tangent to (x, z) matching existing shader direction: (+z/r, 0, -x/r) or (-z/r, 0, +x/r).
  // In GalaxyPoints shader: angle = baseAngle + uTime * speed -> d/dt(cos, sin) = (-sin, cos) = (-z/r, x/r).
  const vx = (-z / rXZ) * speed;
  const vz = (x / rXZ) * speed;
  const vy = -y * 0.02;
  return [vx, vy, vz];
}

/**
 * Computes continuous gravitational acceleration from the central galactic potential
 * (enhanced in central Singularity mode) plus all active interactive gravity wells.
 */
export function computeGravitationalAcceleration(
  px: number,
  py: number,
  pz: number,
  wells: readonly GravityWell[],
  blackHoleMode: boolean,
  centralMass = GALACTIC_CORE_MASS
): AccelerationSample {
  let ax = 0;
  let ay = 0;
  let az = 0;
  let energy = 0;
  let swallowed = false;

  // 1. Central galactic potential (Plummer-softened).
  const coreMassEff = blackHoleMode ? centralMass * 2.15 : centralMass;
  const coreSoft = blackHoleMode ? 1.85 : GALACTIC_SOFTENING;
  const coreR2 = px * px + py * py + pz * pz;
  const coreDist = Math.sqrt(coreR2);
  const coreDenom = Math.pow(coreR2 + coreSoft * coreSoft, 1.5);
  const coreFactor = -coreMassEff / coreDenom;

  ax += px * coreFactor;
  // Slightly stronger vertical restoring force keeps the disk flat and luminous.
  ay += py * coreFactor * (blackHoleMode ? 1.9 : 1.65);
  az += pz * coreFactor;

  if (blackHoleMode) {
    if (coreDist < 5.6) {
      const t = 1 - coreDist / 5.6;
      energy = Math.min(1.6, energy + t * t * 0.95);
    }
    if (coreDist < 1.08) {
      swallowed = true;
    }
  }

  // 2. Superpose continuous Newtonian/Plummer acceleration from all active wells.
  for (let i = 0; i < wells.length; i++) {
    const well = wells[i];
    const dx = well.position[0] - px;
    const dy = well.position[1] - py;
    const dz = well.position[2] - pz;

    const r2 = dx * dx + dy * dy + dz * dz;
    const dist = Math.sqrt(r2);

    // Smooth influence envelope extending gently past nominal well.radius so
    // distant wells still softly perturb trajectories without abrupt pops.
    const outerCutoff = Math.max(well.radius * 1.85, 6.0);
    if (dist >= outerCutoff) continue;

    const isBH = well.isBlackHole;
    const mass = well.strength * WELL_GRAVITY_CONSTANT * (isBH ? 1.58 : 1.0);
    const soft = isBH ? WELL_SOFTENING * 0.78 : WELL_SOFTENING;

    // Smooth quintic-like taper between well.radius and outerCutoff.
    let envelope = 1;
    if (dist > well.radius) {
      const u = (dist - well.radius) / Math.max(0.001, outerCutoff - well.radius);
      const clamped = Math.max(0, Math.min(1, 1 - u));
      envelope = clamped * clamped * (3 - 2 * clamped);
    }

    const denom = Math.pow(r2 + soft * soft, 1.5);
    const factor = (mass * envelope) / denom;

    ax += dx * factor;
    ay += dy * factor * (isBH ? 1.35 : 1.1);
    az += dz * factor;

    // Mild frame-dragging tangential boost close to black holes creates rich spiral captures.
    if (isBH && dist < well.radius && dist > 0.05) {
      const normDist = dist / well.radius;
      const drag = (1 - normDist) * (1 - normDist) * well.strength * 0.9;
      const invXZ = 1 / Math.max(0.25, Math.hypot(dx, dz));
      ax += -dz * invXZ * drag;
      az += dx * invXZ * drag;
    }

    if (dist < well.radius) {
      const norm = 1 - dist / well.radius;
      energy = Math.min(1.6, energy + norm * norm * well.strength * (isBH ? 1.25 : 0.78));
    }

    if (isBH) {
      const horizonRadius = 0.52 + well.strength * 0.1;
      if (dist < horizonRadius) {
        swallowed = true;
      }
    }
  }

  return { ax, ay, az, energy, swallowed };
}

/**
 * Allocates persistent particle dynamics buffers from deterministic initial galaxy positions.
 */
export function createParticleSimState(
  initialPositions: Float32Array,
  radii: Float32Array,
  centralMass = GALACTIC_CORE_MASS
): ParticleSimState {
  const count = Math.floor(initialPositions.length / 3);
  const positions = new Float32Array(initialPositions);
  const basePositions = new Float32Array(initialPositions);
  const velocities = new Float32Array(count * 3);
  const baseVelocities = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const copiedRadii = new Float32Array(radii);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const [vx, vy, vz] = computeEquilibriumVelocity(
      positions[i3],
      positions[i3 + 1],
      positions[i3 + 2],
      centralMass
    );
    velocities[i3] = vx;
    velocities[i3 + 1] = vy;
    velocities[i3 + 2] = vz;
    baseVelocities[i3] = vx;
    baseVelocities[i3 + 1] = vy;
    baseVelocities[i3 + 2] = vz;
    speeds[i] = Math.hypot(vx, vy, vz);
  }

  return {
    count,
    positions,
    velocities,
    basePositions,
    baseVelocities,
    speeds,
    radii: copiedRadii,
  };
}

/**
 * Advances all particles one symplectic semi-implicit Euler step.
 * Zero heap allocations inside the loop so CPU fallback runs smoothly.
 */
export function stepParticleSim(
  state: ParticleSimState,
  options: SimulationStepOptions
): void {
  const motionScale = options.motionScale ?? 1;
  const rawDt = Math.min(Math.max(0, options.dt), MAX_SIM_DT);
  const dt = rawDt * motionScale;
  if (dt <= 0) return;

  const {
    positions,
    velocities,
    basePositions,
    baseVelocities,
    speeds,
    count,
  } = state;

  const wells = options.wells;
  const wellCount = wells.length;
  const blackHoleMode = options.blackHoleMode;
  const centralMass = options.centralMass ?? GALACTIC_CORE_MASS;
  const maxSpeed = options.maxSpeed ?? MAX_PARTICLE_SPEED;
  const maxSpeedSq = maxSpeed * maxSpeed;

  const coreMassEff = blackHoleMode ? centralMass * 2.15 : centralMass;
  const coreSoftSq = (blackHoleMode ? 1.85 : GALACTIC_SOFTENING) ** 2;
  const coreYMult = blackHoleMode ? 1.9 : 1.65;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let px = positions[i3];
    let py = positions[i3 + 1];
    let pz = positions[i3 + 2];

    let vx = velocities[i3];
    let vy = velocities[i3 + 1];
    let vz = velocities[i3 + 2];

    // 1. Central galactic acceleration (inlined for zero-GC hot loop).
    const coreR2 = px * px + py * py + pz * pz;
    const coreDist = Math.sqrt(coreR2);
    const coreDenom = Math.pow(coreR2 + coreSoftSq, 1.5);
    const coreFactor = -coreMassEff / coreDenom;

    let ax = px * coreFactor;
    let ay = py * coreFactor * coreYMult;
    let az = pz * coreFactor;

    let swallowed = blackHoleMode && coreDist < 1.08;

    // 2. Superpose active gravity wells.
    for (let w = 0; w < wellCount; w++) {
      const well = wells[w];
      const dx = well.position[0] - px;
      const dy = well.position[1] - py;
      const dz = well.position[2] - pz;

      const r2 = dx * dx + dy * dy + dz * dz;
      const dist = Math.sqrt(r2);
      const outerCutoff = well.radius * 1.85 > 6.0 ? well.radius * 1.85 : 6.0;
      if (dist >= outerCutoff) continue;

      const isBH = well.isBlackHole;
      const mass = well.strength * WELL_GRAVITY_CONSTANT * (isBH ? 1.58 : 1.0);
      const soft = isBH ? WELL_SOFTENING * 0.78 : WELL_SOFTENING;

      let envelope = 1;
      if (dist > well.radius) {
        const u = (dist - well.radius) / Math.max(0.001, outerCutoff - well.radius);
        const clamped = u < 0 ? 0 : u > 1 ? 1 : 1 - u;
        envelope = clamped * clamped * (3 - 2 * clamped);
      }

      const denom = Math.pow(r2 + soft * soft, 1.5);
      const factor = (mass * envelope) / denom;

      ax += dx * factor;
      ay += dy * factor * (isBH ? 1.35 : 1.1);
      az += dz * factor;

      if (isBH && dist < well.radius && dist > 0.05) {
        const normDist = dist / well.radius;
        const drag = (1 - normDist) * (1 - normDist) * well.strength * 0.9;
        const invXZ = 1 / Math.max(0.25, Math.hypot(dx, dz));
        ax += -dz * invXZ * drag;
        az += dx * invXZ * drag;
      }

      if (isBH && dist < 0.52 + well.strength * 0.1) {
        swallowed = true;
      }
    }

    // Symplectic semi-implicit Euler update.
    vx += ax * dt;
    vy += ay * dt;
    vz += az * dt;

    // Gentle damping near very high speeds keeps long-lived orbits bounded & smooth.
    const speedSq = vx * vx + vy * vy + vz * vz;
    if (speedSq > maxSpeedSq) {
      const scale = maxSpeed / Math.sqrt(speedSq);
      vx *= scale;
      vy *= scale;
      vz *= scale;
    }

    // Mild vertical damping so disks don't thicken indefinitely.
    vy *= 1 - Math.min(0.25, dt * 0.35);

    px += vx * dt;
    py += vy * dt;
    pz += vz * dt;

    const outOfBounds = px * px + pz * pz > MAX_GALAXY_SIM_RADIUS * MAX_GALAXY_SIM_RADIUS;
    const isInvalid = !Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz);

    if (swallowed || outOfBounds || isInvalid) {
      // Respawn cleanly at original orbital anchor with equilibrium velocity.
      px = basePositions[i3];
      py = basePositions[i3 + 1];
      pz = basePositions[i3 + 2];
      vx = baseVelocities[i3];
      vy = baseVelocities[i3 + 1];
      vz = baseVelocities[i3 + 2];
    }

    positions[i3] = px;
    positions[i3 + 1] = py;
    positions[i3 + 2] = pz;

    velocities[i3] = vx;
    velocities[i3 + 1] = vy;
    velocities[i3 + 2] = vz;

    speeds[i] = Math.sqrt(vx * vx + vy * vy + vz * vz);
  }
}

/**
 * Restores all persistent particle positions, velocities, and speeds to their initial state.
 */
export function resetParticleSim(state: ParticleSimState): void {
  state.positions.set(state.basePositions);
  state.velocities.set(state.baseVelocities);
  for (let i = 0; i < state.count; i++) {
    const i3 = i * 3;
    state.speeds[i] = Math.hypot(
      state.baseVelocities[i3],
      state.baseVelocities[i3 + 1],
      state.baseVelocities[i3 + 2]
    );
  }
}

/**
 * Creates a ring buffer for persistent particle trajectory trails.
 */
export function createTrailBufferState(
  particleCount: number,
  historyLength = DEFAULT_TRAIL_HISTORY,
  initialPositions?: Float32Array
): TrailBufferState {
  const safeCount = Math.max(0, Math.floor(particleCount));
  const safeHistory = Math.max(2, Math.floor(historyLength));
  const positions = new Float32Array(safeCount * safeHistory * 3);
  const speeds = new Float32Array(safeCount * safeHistory);

  if (initialPositions) {
    for (let p = 0; p < safeCount; p++) {
      const p3 = p * 3;
      const x = initialPositions[p3] ?? 0;
      const y = initialPositions[p3 + 1] ?? 0;
      const z = initialPositions[p3 + 2] ?? 0;
      for (let h = 0; h < safeHistory; h++) {
        const idx = (p * safeHistory + h) * 3;
        positions[idx] = x;
        positions[idx + 1] = y;
        positions[idx + 2] = z;
      }
    }
  }

  return {
    count: safeCount,
    historyLength: safeHistory,
    head: 0,
    validSamples: initialPositions ? 1 : 0,
    positions,
    speeds,
  };
}

/**
 * Appends the latest particle positions and speeds into the trail ring buffer.
 */
export function recordTrailSample(
  trails: TrailBufferState,
  particlePositions: Float32Array,
  particleSpeeds: Float32Array
): void {
  const { count, historyLength, positions, speeds } = trails;
  if (count === 0) return;

  trails.head = (trails.head + 1) % historyLength;
  const h = trails.head;

  for (let p = 0; p < count; p++) {
    const src = p * 3;
    const dst = (p * historyLength + h) * 3;
    positions[dst] = particlePositions[src];
    positions[dst + 1] = particlePositions[src + 1];
    positions[dst + 2] = particlePositions[src + 2];
    speeds[p * historyLength + h] = particleSpeeds[p];
  }

  if (trails.validSamples < historyLength) {
    trails.validSamples += 1;
  }
}

/**
 * Resets trail ring buffer history cleanly to initial particle positions.
 */
export function resetTrailBuffer(
  trails: TrailBufferState,
  initialPositions: Float32Array
): void {
  const { count, historyLength, positions, speeds } = trails;
  trails.head = 0;
  trails.validSamples = 1;
  speeds.fill(0);

  for (let p = 0; p < count; p++) {
    const src = p * 3;
    const x = initialPositions[src] ?? 0;
    const y = initialPositions[src + 1] ?? 0;
    const z = initialPositions[src + 2] ?? 0;
    for (let h = 0; h < historyLength; h++) {
      const dst = (p * historyLength + h) * 3;
      positions[dst] = x;
      positions[dst + 1] = y;
      positions[dst + 2] = z;
    }
  }
}

/**
 * Writes LineSegments vertex position & color buffers from the trail ring buffer.
 * Uses additive vertex colors faded by age so old trail segments vanish gracefully.
 * Automatically collapses segments that jump across a respawn boundary.
 */
export function buildTrailLineSegments(
  trails: TrailBufferState,
  outPositions: Float32Array,
  outColors: Float32Array,
  opacityScale = 1.0
): void {
  const { count, historyLength, head, validSamples, positions, speeds } = trails;
  const segmentsPerParticle = historyLength - 1;
  const activeSegments = Math.max(0, validSamples - 1);

  let outIdx = 0;
  for (let p = 0; p < count; p++) {
    const baseOffset = p * historyLength;

    for (let s = 0; s < segmentsPerParticle; s++) {
      if (s >= activeSegments) {
        outPositions[outIdx] = 0;
        outPositions[outIdx + 1] = 0;
        outPositions[outIdx + 2] = 0;
        outPositions[outIdx + 3] = 0;
        outPositions[outIdx + 4] = 0;
        outPositions[outIdx + 5] = 0;
        outColors[outIdx] = 0;
        outColors[outIdx + 1] = 0;
        outColors[outIdx + 2] = 0;
        outColors[outIdx + 3] = 0;
        outColors[outIdx + 4] = 0;
        outColors[outIdx + 5] = 0;
        outIdx += 6;
        continue;
      }

      const newerSlot = (head - s + historyLength) % historyLength;
      const olderSlot = (newerSlot - 1 + historyLength) % historyLength;

      const n3 = (baseOffset + newerSlot) * 3;
      const o3 = (baseOffset + olderSlot) * 3;

      const nx = positions[n3];
      const ny = positions[n3 + 1];
      const nz = positions[n3 + 2];
      const ox = positions[o3];
      const oy = positions[o3 + 1];
      const oz = positions[o3 + 2];

      const dx = nx - ox;
      const dy = ny - oy;
      const dz = nz - oz;
      const jumpSq = dx * dx + dy * dy + dz * dz;

      if (jumpSq > TRAIL_RESPAWN_JUMP_SQ) {
        // Collapse segment across respawn discontinuity.
        outPositions[outIdx] = nx;
        outPositions[outIdx + 1] = ny;
        outPositions[outIdx + 2] = nz;
        outPositions[outIdx + 3] = nx;
        outPositions[outIdx + 4] = ny;
        outPositions[outIdx + 5] = nz;
        outColors[outIdx] = 0;
        outColors[outIdx + 1] = 0;
        outColors[outIdx + 2] = 0;
        outColors[outIdx + 3] = 0;
        outColors[outIdx + 4] = 0;
        outColors[outIdx + 5] = 0;
        outIdx += 6;
        continue;
      }

      outPositions[outIdx] = ox;
      outPositions[outIdx + 1] = oy;
      outPositions[outIdx + 2] = oz;
      outPositions[outIdx + 3] = nx;
      outPositions[outIdx + 4] = ny;
      outPositions[outIdx + 5] = nz;

      const fadeNew = Math.pow(1 - s / segmentsPerParticle, 1.45) * opacityScale;
      const fadeOld = Math.pow(1 - (s + 1) / segmentsPerParticle, 1.45) * opacityScale;

      const speedNorm = Math.min(1, Math.max(0, (speeds[baseOffset + newerSlot] - 0.6) / 3.8));
      // Blend from electric blue (#38bdf8) -> indigo/violet (#8b5cf6) -> cyan-white at high speed.
      const r = 0.22 + speedNorm * 0.56;
      const g = 0.52 + speedNorm * 0.42;
      const b = 0.96;

      outColors[outIdx] = r * fadeOld;
      outColors[outIdx + 1] = g * fadeOld;
      outColors[outIdx + 2] = b * fadeOld;
      outColors[outIdx + 3] = r * fadeNew;
      outColors[outIdx + 4] = g * fadeNew;
      outColors[outIdx + 5] = b * fadeNew;

      outIdx += 6;
    }
  }
}
