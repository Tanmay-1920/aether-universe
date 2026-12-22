import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { QUALITY_CONFIGS } from '../core/deviceTier';
import { generateGalaxyBuffers } from '../core/galaxyMath';
import {
  buildTrailLineSegments,
  createParticleSimState,
  createTrailBufferState,
  recordTrailSample,
  resetParticleSim,
  resetTrailBuffer,
  stepParticleSim,
} from '../core/particlePhysics';
import { useAetherStore } from '../store/useAetherStore';

interface OrbitalTrailsLayerProps {
  revealRef: React.MutableRefObject<{ value: number }>;
}

const SAMPLE_INTERVAL = 0.045;

export function OrbitalTrailsLayer({ revealRef }: OrbitalTrailsLayerProps) {
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const showTrails = useAetherStore((state) => state.showTrails);
  const simResetId = useAetherStore((state) => state.simResetId);
  const config = QUALITY_CONFIGS[qualityTier];

  const lastResetIdRef = useRef(simResetId);
  const sampleTimerRef = useRef(0);
  const opacityBlendRef = useRef(0.24);

  const simData = useMemo(() => {
    // Seeded subset of tracer stars distributed evenly across spiral arms & disk.
    const buffers = generateGalaxyBuffers({
      count: config.trailParticles,
      seed: 61529,
    });
    const sim = createParticleSimState(buffers.positions, buffers.radii);
    const trails = createTrailBufferState(
      sim.count,
      config.trailLength,
      sim.basePositions
    );

    const segmentCount = sim.count * (config.trailLength - 1);
    const vertexCount = segmentCount * 2;
    const outPositions = new Float32Array(vertexCount * 3);
    const outColors = new Float32Array(vertexCount * 3);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(outPositions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(outColors, 3));
    geometry.computeBoundingSphere();

    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { sim, trails, outPositions, outColors, geometry, material };
  }, [config.trailParticles, config.trailLength]);

  useEffect(() => {
    return () => {
      simData.geometry.dispose();
      simData.material.dispose();
    };
  }, [simData]);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const {
      isPaused,
      reducedMotion,
      rotationSpeed,
      blackHoleMode,
      gravityWells,
      showTrails: liveShowTrails,
      simResetId: liveResetId,
    } = useAetherStore.getState();

    // Reset tracer orbits & clear trail ring buffers cleanly on reset.
    if (liveResetId !== lastResetIdRef.current) {
      lastResetIdRef.current = liveResetId;
      sampleTimerRef.current = 0;
      resetParticleSim(simData.sim);
      resetTrailBuffer(simData.trails, simData.sim.basePositions);
      buildTrailLineSegments(
        simData.trails,
        simData.outPositions,
        simData.outColors,
        0
      );
      (simData.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (simData.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }

    const motionScale = reducedMotion ? 0.08 : isPaused ? 0 : rotationSpeed;
    const simDt = clampedDelta * motionScale;

    const hasActiveGravity = gravityWells.length > 0 || blackHoleMode;
    const targetOpacity = liveShowTrails
      ? (hasActiveGravity ? 0.76 : 0.24) * Math.min(1, revealRef.current.value * 1.15)
      : 0;

    opacityBlendRef.current = reducedMotion
      ? targetOpacity
      : THREE.MathUtils.lerp(
          opacityBlendRef.current,
          targetOpacity,
          Math.min(1, clampedDelta * 4.0)
        );

    simData.material.opacity = opacityBlendRef.current;

    if (!liveShowTrails && opacityBlendRef.current < 0.01) {
      return;
    }

    // Freeze tracer integration and trail sampling completely when paused.
    if (simDt > 0) {
      stepParticleSim(simData.sim, {
        dt: clampedDelta,
        motionScale,
        wells: gravityWells,
        blackHoleMode,
      });

      sampleTimerRef.current += simDt;
      if (sampleTimerRef.current >= SAMPLE_INTERVAL || simData.trails.validSamples < 2) {
        sampleTimerRef.current = 0;
        recordTrailSample(simData.trails, simData.sim.positions, simData.sim.speeds);
      }

      buildTrailLineSegments(
        simData.trails,
        simData.outPositions,
        simData.outColors,
        1.0
      );
      (simData.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (simData.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }
  });

  if (!showTrails) {
    return null;
  }

  return (
    <lineSegments
      name="orbital-trails"
      geometry={simData.geometry}
      material={simData.material}
      frustumCulled={false}
      renderOrder={3}
    />
  );
}
