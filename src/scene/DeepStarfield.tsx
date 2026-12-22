import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { generateStarfieldBuffers } from '../core/galaxyMath';
import { QUALITY_CONFIGS } from '../core/deviceTier';
import { useAetherStore } from '../store/useAetherStore';
import {
  starfieldFragmentShader,
  starfieldVertexShader,
} from './shaders/galaxyShaders';

export function DeepStarfield() {
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const config = QUALITY_CONFIGS[qualityTier];
  const { gl } = useThree();

  const pointsRef = useRef<THREE.Points>(null);
  const timeRef = useRef(0);

  const geometry = useMemo(() => {
    const buffers = generateStarfieldBuffers({
      count: config.backgroundStars,
      seed: 77313,
      minRadius: 52,
      maxRadius: 160,
    });

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(buffers.scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(buffers.phases, 1));
    geom.computeBoundingSphere();
    return geom;
  }, [config.backgroundStars]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: starfieldVertexShader,
      fragmentShader: starfieldFragmentShader,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), config.dprCap) },
        uMotionScale: { value: 1.0 },
      },
    });
  }, [gl, config.dprCap]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const { isPaused, reducedMotion } = useAetherStore.getState();

    const rate = reducedMotion ? 0.05 : isPaused ? 0 : 1.0;
    timeRef.current += clampedDelta * rate;

    material.uniforms.uTime.value = timeRef.current;
    material.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), config.dprCap);
    material.uniforms.uMotionScale.value = reducedMotion ? 0.2 : 1.0;

    if (pointsRef.current && rate > 0) {
      pointsRef.current.rotation.y += clampedDelta * 0.004 * rate;
      pointsRef.current.rotation.x += clampedDelta * 0.0012 * rate;
    }
  });

  return (
    <points
      ref={pointsRef}
      name="deep-starfield"
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={-2}
    />
  );
}
