import { useEffect, useMemo, useRef } from 'react';
import { useThree, useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { GravityWell } from '../core/gravity';
import {
  clientToNdc,
  GALAXY_PLACEMENT_MAX_RADIUS,
  intersectPointerWithLocalXzPlane,
} from '../core/planePlacement';
import { useAetherStore } from '../store/useAetherStore';
import {
  blackHoleDiskFragmentShader,
  blackHoleDiskVertexShader,
} from './shaders/blackHoleShaders';

interface WellMeshProps {
  well: GravityWell;
  isSelected: boolean;
  onSelect: (id: string) => void;
  sharedRingGeom: THREE.RingGeometry;
  sharedFieldGeom: THREE.RingGeometry;
  sharedSphereGeom: THREE.SphereGeometry;
  sharedDiskGeom: THREE.PlaneGeometry;
}

function GravityWellNode({
  well,
  isSelected,
  onSelect,
  sharedRingGeom,
  sharedFieldGeom,
  sharedSphereGeom,
  sharedDiskGeom,
}: WellMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const diskRef = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  const diskMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: blackHoleDiskVertexShader,
      fragmentShader: blackHoleDiskFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.92 },
        uIntensity: { value: 1.05 },
      },
    });
  }, []);

  useEffect(() => {
    return () => {
      diskMaterial.dispose();
    };
  }, [diskMaterial]);

  useFrame((_, delta) => {
    const clamped = Math.min(delta, 0.05);
    const { isPaused, reducedMotion, rotationSpeed } = useAetherStore.getState();
    const rate = reducedMotion ? 0.1 : isPaused ? 0 : rotationSpeed;
    timeRef.current += clamped * rate;

    if (well.isBlackHole) {
      diskMaterial.uniforms.uTime.value = timeRef.current * 1.4;
      diskMaterial.uniforms.uIntensity.value = 0.85 + well.strength * 0.25;
      if (diskRef.current) {
        diskRef.current.rotation.z = timeRef.current * 0.45;
      }
    }

    if (pulseRef.current && !reducedMotion) {
      const s = 0.92 + 0.08 * Math.sin(timeRef.current * 2.1);
      pulseRef.current.scale.setScalar(well.radius * s);
    } else if (pulseRef.current) {
      pulseRef.current.scale.setScalar(well.radius);
    }
  });

  const accentColor = well.isBlackHole ? '#a855f7' : '#38bdf8';
  const coreSize = well.isBlackHole
    ? 0.36 + well.strength * 0.12
    : 0.2 + well.strength * 0.09;

  return (
    <group
      ref={groupRef}
      position={well.position}
      name={`gravity-well-${well.id}`}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        onSelect(well.id);
      }}
    >
      {/* Influence radius contour ring */}
      <mesh
        ref={pulseRef}
        geometry={sharedFieldGeom}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={9}
      >
        <meshBasicMaterial
          color={accentColor}
          transparent
          opacity={isSelected ? 0.42 : 0.16}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Selection halo */}
      {isSelected && (
        <mesh
          geometry={sharedRingGeom}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={1.35}
          renderOrder={10}
        >
          <meshBasicMaterial
            color="#e0f2fe"
            transparent
            opacity={0.75}
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}

      {well.isBlackHole ? (
        <>
          <mesh
            geometry={sharedSphereGeom}
            scale={coreSize}
            renderOrder={11}
          >
            <meshBasicMaterial color="#000000" />
          </mesh>
          <mesh
            ref={diskRef}
            geometry={sharedDiskGeom}
            material={diskMaterial}
            scale={coreSize * 6.8}
            rotation={[-Math.PI / 2 + 0.18, 0, 0]}
            renderOrder={12}
          />
        </>
      ) : (
        <>
          <mesh geometry={sharedSphereGeom} scale={coreSize} renderOrder={11}>
            <meshBasicMaterial
              color="#7dd3fc"
              transparent
              opacity={0.9}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh
            geometry={sharedRingGeom}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={coreSize * 3.1}
            renderOrder={10}
          >
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.65}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

export function GravityWellsLayer() {
  const gravityWells = useAetherStore((state) => state.gravityWells);
  const selectedWellId = useAetherStore((state) => state.selectedWellId);
  const placementMode = useAetherStore((state) => state.placementMode);
  const addGravityWell = useAetherStore((state) => state.addGravityWell);
  const selectGravityWell = useAetherStore((state) => state.selectGravityWell);
  const { camera, gl } = useThree();

  const layerGroupRef = useRef<THREE.Group>(null);
  const downScreenRef = useRef<{ x: number; y: number } | null>(null);

  const sharedRingGeom = useMemo(() => new THREE.RingGeometry(0.94, 1.0, 64), []);
  const sharedFieldGeom = useMemo(() => new THREE.RingGeometry(0.984, 1.0, 72), []);
  const sharedSphereGeom = useMemo(() => new THREE.SphereGeometry(1, 24, 24), []);
  const sharedDiskGeom = useMemo(() => new THREE.PlaneGeometry(2, 2), []);

  useEffect(() => {
    return () => {
      sharedRingGeom.dispose();
      sharedFieldGeom.dispose();
      sharedSphereGeom.dispose();
      sharedDiskGeom.dispose();
    };
  }, [sharedRingGeom, sharedFieldGeom, sharedSphereGeom, sharedDiskGeom]);

  const handlePlaneDown = (event: ThreeEvent<PointerEvent>) => {
    if (placementMode === 'none') return;
    downScreenRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePlaneUp = (event: ThreeEvent<PointerEvent>) => {
    if (placementMode === 'none' || !downScreenRef.current) return;
    const dx = event.clientX - downScreenRef.current.x;
    const dy = event.clientY - downScreenRef.current.y;
    downScreenRef.current = null;

    // Ignore drags so orbiting never drops an accidental gravity well.
    if (Math.hypot(dx, dy) > 8) return;

    const group = layerGroupRef.current;
    if (!group) return;

    // Ignore clicks that originated on non-canvas HUD elements.
    if (event.nativeEvent.target !== gl.domElement) return;

    group.updateWorldMatrix(true, false);
    const rect = gl.domElement.getBoundingClientRect();
    const ndc = clientToNdc(event.clientX, event.clientY, rect);
    if (!ndc) return;

    // Intersect directly with the parent galaxy-tilt XZ plane in local coordinates.
    // Previously, calling `event.object.worldToLocal()` on the rotated circle mesh
    // mapped galaxy-Z onto mesh-Y and discarded it, snapping every well to Z = 0.
    const hit = intersectPointerWithLocalXzPlane(
      ndc,
      camera,
      group.matrixWorld,
      GALAXY_PLACEMENT_MAX_RADIUS
    );
    if (!hit) return;

    addGravityWell([hit.localPoint.x, 0, hit.localPoint.z], {
      isBlackHole: placementMode === 'blackhole',
    });
  };

  return (
    <group ref={layerGroupRef} name="gravity-wells-layer">
      {/* Click/tap placement plane matching the galaxy's local XZ frame */}
      {placementMode !== 'none' && (
        <mesh
          name="gravity-placement-plane"
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerDown={handlePlaneDown}
          onPointerUp={handlePlaneUp}
        >
          <circleGeometry args={[GALAXY_PLACEMENT_MAX_RADIUS, 48]} />
          <meshBasicMaterial
            color={placementMode === 'blackhole' ? '#a855f7' : '#38bdf8'}
            transparent
            opacity={0.045}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      {gravityWells.map((well) => (
        <GravityWellNode
          key={well.id}
          well={well}
          isSelected={well.id === selectedWellId}
          onSelect={selectGravityWell}
          sharedRingGeom={sharedRingGeom}
          sharedFieldGeom={sharedFieldGeom}
          sharedSphereGeom={sharedSphereGeom}
          sharedDiskGeom={sharedDiskGeom}
        />
      ))}
    </group>
  );
}
