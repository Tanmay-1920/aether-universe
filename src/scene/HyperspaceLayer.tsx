import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  computeWarpIntensity,
  HYPERSPACE_DURATION_SEC,
  HYPERSPACE_REDUCED_DURATION_SEC,
} from '../core/explorer';
import { createSeededRng } from '../core/prng';
import { useAetherStore } from '../store/useAetherStore';

const STAR_COUNT_BY_TIER = {
  high: 420,
  medium: 280,
  low: 160,
} as const;

/**
 * Real-time GPU line-streak hyperspace transition rendered directly in camera space.
 * Stretches blue & violet light streaks outward along depth during acceleration,
 * swaps the destination cleanly at peak warp, then decelerates into arrival.
 */
export function HyperspaceLayer() {
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const hyperspaceActive = useAetherStore((state) => state.hyperspaceActive);
  const hyperspaceId = useAetherStore((state) => state.hyperspaceId);
  const completeHyperspaceTravel = useAetherStore((state) => state.completeHyperspaceTravel);
  const { camera } = useThree();

  const starCount = STAR_COUNT_BY_TIER[qualityTier];
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  const lastIdRef = useRef(0);
  const swappedRef = useRef(false);

  const data = useMemo(() => {
    const rng = createSeededRng(88421);
    const angles = new Float32Array(starCount);
    const radii = new Float32Array(starCount);
    const depths = new Float32Array(starCount);
    const speeds = new Float32Array(starCount);

    const positions = new Float32Array(starCount * 2 * 3);
    const colors = new Float32Array(starCount * 2 * 3);

    const blue = new THREE.Color('#38bdf8');
    const violet = new THREE.Color('#a855f7');
    const ice = new THREE.Color('#e0f2fe');
    const tmp = new THREE.Color();

    for (let i = 0; i < starCount; i++) {
      angles[i] = rng.next() * Math.PI * 2;
      radii[i] = 1.4 + Math.pow(rng.next(), 0.72) * 18.0;
      depths[i] = -rng.next() * 64 - 2;
      speeds[i] = 0.75 + rng.next() * 0.95;

      const mixT = rng.next();
      tmp.copy(mixT < 0.55 ? blue : mixT < 0.85 ? violet : ice);

      const cIdx = i * 6;
      // Head vertex (bright)
      colors[cIdx] = tmp.r;
      colors[cIdx + 1] = tmp.g;
      colors[cIdx + 2] = tmp.b;
      // Tail vertex (faded violet-blue)
      colors[cIdx + 3] = tmp.r * 0.16;
      colors[cIdx + 4] = tmp.g * 0.18;
      colors[cIdx + 5] = Math.min(1, tmp.b * 0.34);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });

    return { angles, radii, depths, speeds, positions, geometry, material };
  }, [starCount]);

  useEffect(() => {
    return () => {
      data.geometry.dispose();
      data.material.dispose();
    };
  }, [data]);

  useFrame((_, delta) => {
    if (!hyperspaceActive) {
      data.material.opacity = 0;
      return;
    }

    if (hyperspaceId !== lastIdRef.current) {
      lastIdRef.current = hyperspaceId;
      progressRef.current = 0;
      swappedRef.current = false;
    }

    const { reducedMotion } = useAetherStore.getState();
    const duration = reducedMotion ? HYPERSPACE_REDUCED_DURATION_SEC : HYPERSPACE_DURATION_SEC;
    const clamped = Math.min(delta, 0.05);
    progressRef.current = Math.min(1, progressRef.current + clamped / duration);

    const p = progressRef.current;
    const warp = computeWarpIntensity(p);

    // Perform actual mode/system swap seamlessly right at peak warp intensity.
    if (p >= 0.5 && !swappedRef.current) {
      swappedRef.current = true;
      const dest = useAetherStore.getState().hyperspaceDestination;
      if (dest) {
        useAetherStore.setState({
          appMode: dest.mode,
          nebulaTheme: dest.themeId ?? useAetherStore.getState().nebulaTheme,
        });
      }
    }

    if (groupRef.current) {
      groupRef.current.position.copy(camera.position);
      groupRef.current.quaternion.copy(camera.quaternion);
    }

    const streakLen = reducedMotion ? 0.8 + warp * 2.2 : 1.0 + warp * 19.0;
    const advanceSpeed = reducedMotion ? 10 : 78 * warp;

    const pos = data.positions;
    for (let i = 0; i < starCount; i++) {
      let z = data.depths[i] + advanceSpeed * clamped * data.speeds[i];
      if (z > 4) z -= 68;
      data.depths[i] = z;

      const x = Math.cos(data.angles[i]) * data.radii[i];
      const y = Math.sin(data.angles[i]) * data.radii[i];

      const idx = i * 6;
      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      pos[idx + 3] = x;
      pos[idx + 4] = y;
      pos[idx + 5] = z - streakLen * data.speeds[i];
    }

    (data.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    data.material.opacity = warp * 0.92;

    if (p >= 1) {
      completeHyperspaceTravel();
    }
  });

  if (!hyperspaceActive) {
    return null;
  }

  return (
    <group ref={groupRef} name="hyperspace-layer" renderOrder={50}>
      <lineSegments
        geometry={data.geometry}
        material={data.material}
        frustumCulled={false}
      />
    </group>
  );
}
