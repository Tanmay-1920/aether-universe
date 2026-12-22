import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { generateSectorClusterBuffers } from '../core/galaxyMath';
import { GALAXY_SECTORS, type GalaxySector } from '../core/sectors';
import { QUALITY_CONFIGS } from '../core/deviceTier';
import { useAetherStore } from '../store/useAetherStore';
import {
  starfieldFragmentShader,
  starfieldVertexShader,
} from './shaders/galaxyShaders';

interface SectorNodeProps {
  sector: GalaxySector;
  seed: number;
  isActive: boolean;
  onSelect: (id: GalaxySector['id']) => void;
  ringGeom: THREE.RingGeometry;
  hitGeom: THREE.SphereGeometry;
}

function SectorClusterNode({
  sector,
  seed,
  isActive,
  onSelect,
  ringGeom,
  hitGeom,
}: SectorNodeProps) {
  const { gl } = useThree();
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const config = QUALITY_CONFIGS[qualityTier];

  const beaconRef = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  const geometry = useMemo(() => {
    const buffers = generateSectorClusterBuffers(sector, seed);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(buffers.scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(buffers.phases, 1));
    geom.computeBoundingSphere();
    return geom;
  }, [sector, seed]);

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
    const clamped = Math.min(delta, 0.05);
    const { isPaused, reducedMotion } = useAetherStore.getState();
    const rate = reducedMotion ? 0.08 : isPaused ? 0 : 1.0;
    timeRef.current += clamped * rate;

    material.uniforms.uTime.value = timeRef.current;
    material.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), config.dprCap);
    material.uniforms.uMotionScale.value = reducedMotion ? 0.2 : 1.0;

    if (beaconRef.current && !reducedMotion) {
      const pulse = 1 + 0.14 * Math.sin(timeRef.current * 2.0 + seed);
      beaconRef.current.scale.setScalar((isActive ? 1.45 : 1.0) * pulse);
    } else if (beaconRef.current) {
      beaconRef.current.scale.setScalar(isActive ? 1.45 : 1.0);
    }
  });

  return (
    <group position={sector.position} name={`sector-${sector.id}`}>
      <points geometry={geometry} material={material} renderOrder={2} />

      {/* Minimal glowing sector marker ring */}
      <mesh
        ref={beaconRef}
        geometry={ringGeom}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={9}
      >
        <meshBasicMaterial
          color={sector.color}
          transparent
          opacity={isActive ? 0.46 : 0.24}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Invisible generous click/tap hitbox */}
      <mesh
        geometry={hitGeom}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onSelect(sector.id);
        }}
      >
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function GalaxySectorsLayer() {
  const activeSectorId = useAetherStore((state) => state.activeSectorId);
  const selectSector = useAetherStore((state) => state.selectSector);

  const ringGeom = useMemo(() => new THREE.RingGeometry(0.68, 0.708, 64), []);
  const hitGeom = useMemo(() => new THREE.SphereGeometry(1.15, 12, 12), []);

  useEffect(() => {
    return () => {
      ringGeom.dispose();
      hitGeom.dispose();
    };
  }, [ringGeom, hitGeom]);

  return (
    <group name="galaxy-sectors-layer">
      {GALAXY_SECTORS.map((sector, idx) => (
        <SectorClusterNode
          key={sector.id}
          sector={sector}
          seed={61001 + idx * 137}
          isActive={activeSectorId === sector.id}
          onSelect={selectSector}
          ringGeom={ringGeom}
          hitGeom={hitGeom}
        />
      ))}
    </group>
  );
}
