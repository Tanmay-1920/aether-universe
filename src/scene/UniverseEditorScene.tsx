import { useEffect, useMemo, useRef, useState } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ATMOSPHERE_COLORS, PLANET_TYPE_META } from '../core/planetForge';
import {
  computeOrbitPosition,
  SYSTEM_LIMITS,
  type MoonBody,
  type OrbitingPlanet,
} from '../core/universeEditor';
import { useAetherStore } from '../store/useAetherStore';
import {
  atmosphereFragmentShader,
  atmosphereVertexShader,
  planetFragmentShader,
  planetVertexShader,
  ringFragmentShader,
  ringVertexShader,
} from './shaders/planetShaders';

const starHaloVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const starHaloFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - vec2(0.5);
    float d = length(p) * 2.0;
    if (d > 1.0) discard;
    float inner = exp(-d * d * 7.5);
    float outer = pow(max(0.0, 1.0 - d), 2.8) * 0.45;
    float alpha = (inner + outer) * uIntensity * 0.72;
    gl_FragColor = vec4(uColor * alpha * 1.45, alpha);
  }
`;

const ECLIPTIC_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

const ORBIT_SEGMENTS = 96;

interface PlanetNodeProps {
  planet: OrbitingPlanet;
  isSelected: boolean;
  starPos: [number, number, number];
  simTimeRef: React.MutableRefObject<number>;
  sharedSphereGeom: THREE.SphereGeometry;
  sharedAtmoGeom: THREE.SphereGeometry;
  sharedMoonGeom: THREE.SphereGeometry;
  onSelect: (id: string) => void;
  onDragStart: (planetId: string) => void;
}

function OrbitLine({
  radius,
  inclination,
  origin,
  color,
  opacity,
}: {
  radius: number;
  inclination: number;
  origin: [number, number, number];
  color: string;
  opacity: number;
}) {
  const lineObject = useMemo(() => {
    const pts: number[] = [];
    for (let i = 0; i <= ORBIT_SEGMENTS; i++) {
      const angle = (i / ORBIT_SEGMENTS) * Math.PI * 2;
      const [x, y, z] = computeOrbitPosition(radius, angle, inclination, [0, 0, 0]);
      pts.push(x, y, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const material = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return new THREE.Line(geometry, material);
  }, [radius, inclination, color, opacity]);

  useEffect(() => {
    return () => {
      lineObject.geometry.dispose();
      (lineObject.material as THREE.Material).dispose();
    };
  }, [lineObject]);

  return <primitive object={lineObject} position={origin} />;
}

function MoonNode({
  moon,
  parentSize,
  simTimeRef,
  sharedMoonGeom,
}: {
  moon: MoonBody;
  parentSize: number;
  simTimeRef: React.MutableRefObject<number>;
  sharedMoonGeom: THREE.SphereGeometry;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const orbitR = moon.orbitRadius * parentSize;

  useFrame(() => {
    if (!ref.current) return;
    const angle = moon.phase + simTimeRef.current * moon.orbitSpeed;
    const [x, y, z] = computeOrbitPosition(orbitR, angle, 0.08, [0, 0, 0]);
    ref.current.position.set(x, y, z);
  });

  return (
    <group>
      <OrbitLine
        radius={orbitR}
        inclination={0.08}
        origin={[0, 0, 0]}
        color={moon.color}
        opacity={0.22}
      />
      <mesh
        ref={ref}
        geometry={sharedMoonGeom}
        scale={moon.size * parentSize}
        name={`moon-${moon.id}`}
      >
        <meshStandardMaterial color={moon.color} roughness={0.82} metalness={0.08} />
      </mesh>
    </group>
  );
}

function SystemPlanetNode({
  planet,
  isSelected,
  starPos,
  simTimeRef,
  sharedSphereGeom,
  sharedAtmoGeom,
  sharedMoonGeom,
  onSelect,
  onDragStart,
}: PlanetNodeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const lightDirTmp = useMemo(() => new THREE.Vector3(), []);

  const cfg = planet.planetConfig;
  const meta = PLANET_TYPE_META[cfg.type];
  const atmo = ATMOSPHERE_COLORS[cfg.atmosphereColor];

  const planetMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: planetVertexShader,
      fragmentShader: planetFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: cfg.seed },
        uTerrainScale: { value: cfg.terrainScale },
        uContinentHeight: { value: cfg.continentHeight },
        uOceanLevel: { value: cfg.oceanLevel },
        uPlanetType: { value: meta.index },
        uLightDir: { value: new THREE.Vector3(-1, 0.1, 0).normalize() },
        uAtmoColor: { value: new THREE.Color(...atmo.rgb) },
        uAtmoIntensity: { value: cfg.atmosphereIntensity },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const atmoMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: atmosphereVertexShader,
      fragmentShader: atmosphereFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(...atmo.rgb) },
        uIntensity: { value: cfg.atmosphereIntensity },
        uLightDir: { value: new THREE.Vector3(-1, 0.1, 0).normalize() },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ringOuter = cfg.ringInnerRadius + cfg.ringWidth;
  const ringGeometry = useMemo(() => {
    return new THREE.RingGeometry(cfg.ringInnerRadius, ringOuter, 72, 1);
  }, [cfg.ringInnerRadius, ringOuter]);

  const ringMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: ringVertexShader,
      fragmentShader: ringFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uInnerRadius: { value: cfg.ringInnerRadius },
        uOuterRadius: { value: ringOuter },
        uOpacity: { value: cfg.ringOpacity },
        uSeed: { value: cfg.seed },
        uColor: { value: new THREE.Color(cfg.ringColor) },
        uLightDir: { value: new THREE.Vector3(-1, 0.1, 0).normalize() },
        uPlanetRadius: { value: planet.size },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      planetMaterial.dispose();
      atmoMaterial.dispose();
      ringMaterial.dispose();
    };
  }, [planetMaterial, atmoMaterial, ringMaterial]);

  useEffect(() => {
    return () => {
      ringGeometry.dispose();
    };
  }, [ringGeometry]);

  // Keep uniforms synced when user edits planet config or system values.
  useEffect(() => {
    const pU = planetMaterial.uniforms;
    pU.uSeed.value = cfg.seed;
    pU.uTerrainScale.value = cfg.terrainScale;
    pU.uContinentHeight.value = cfg.continentHeight;
    pU.uOceanLevel.value = cfg.oceanLevel;
    pU.uPlanetType.value = meta.index;
    pU.uAtmoColor.value.setRGB(atmo.rgb[0], atmo.rgb[1], atmo.rgb[2]);
    pU.uAtmoIntensity.value = cfg.atmosphereIntensity;

    atmoMaterial.uniforms.uColor.value.setRGB(atmo.rgb[0], atmo.rgb[1], atmo.rgb[2]);
    atmoMaterial.uniforms.uIntensity.value = cfg.atmosphereIntensity;

    ringMaterial.uniforms.uInnerRadius.value = cfg.ringInnerRadius;
    ringMaterial.uniforms.uOuterRadius.value = cfg.ringInnerRadius + cfg.ringWidth;
    ringMaterial.uniforms.uOpacity.value = cfg.ringOpacity;
    ringMaterial.uniforms.uSeed.value = cfg.seed;
    ringMaterial.uniforms.uColor.value.set(cfg.ringColor);
    ringMaterial.uniforms.uPlanetRadius.value = planet.size;
  }, [cfg, meta.index, atmo.rgb, planet.size, planetMaterial, atmoMaterial, ringMaterial]);

  useFrame(() => {
    if (!groupRef.current) return;
    const t = simTimeRef.current;
    const angle = planet.phase + t * planet.orbitSpeed;
    const [x, y, z] = computeOrbitPosition(planet.orbitRadius, angle, planet.inclination, starPos);
    groupRef.current.position.set(x, y, z);

    // Compute live starlight vector pointing from planet toward the central star.
    lightDirTmp.set(starPos[0] - x, starPos[1] - y, starPos[2] - z).normalize();
    planetMaterial.uniforms.uTime.value = t;
    planetMaterial.uniforms.uLightDir.value.copy(lightDirTmp);
    atmoMaterial.uniforms.uLightDir.value.copy(lightDirTmp);
    ringMaterial.uniforms.uLightDir.value.copy(lightDirTmp);

    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.35;
    }
  });

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onSelect(planet.id);
    onDragStart(planet.id);
  };

  return (
    <>
      <OrbitLine
        radius={planet.orbitRadius}
        inclination={planet.inclination}
        origin={starPos}
        color={isSelected ? '#38bdf8' : '#6366f1'}
        opacity={isSelected ? 0.62 : 0.24}
      />
      <group ref={groupRef} name={`editor-planet-${planet.id}`}>
        <mesh
          ref={meshRef}
          geometry={sharedSphereGeom}
          material={planetMaterial}
          scale={planet.size}
          onPointerDown={handlePointerDown}
          renderOrder={2}
        />
        <mesh
          geometry={sharedAtmoGeom}
          material={atmoMaterial}
          scale={planet.size}
          renderOrder={3}
        />
        {isSelected && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} scale={planet.size * 1.48} renderOrder={4}>
            <ringGeometry args={[0.94, 1.0, 48]} />
            <meshBasicMaterial
              color="#7dd3fc"
              transparent
              opacity={0.68}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        )}
        {cfg.ringEnabled && (
          <mesh
            geometry={ringGeometry}
            material={ringMaterial}
            scale={planet.size}
            rotation={[Math.PI / 2 + cfg.ringTilt, 0, 0]}
            renderOrder={5}
          />
        )}
        {planet.moons.map((moon) => (
          <MoonNode
            key={moon.id}
            moon={moon}
            parentSize={planet.size}
            simTimeRef={simTimeRef}
            sharedMoonGeom={sharedMoonGeom}
          />
        ))}
      </group>
    </>
  );
}

export function UniverseEditorScene() {
  const universeSystem = useAetherStore((state) => state.universeSystem);
  const selectedBodyId = useAetherStore((state) => state.selectedBodyId);
  const flybyPlanetId = useAetherStore((state) => state.flybyPlanetId);
  const selectBody = useAetherStore((state) => state.selectBody);
  const updateUniversePlanet = useAetherStore((state) => state.updateUniversePlanet);
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const { camera, gl, size } = useThree();

  const isCompactPortrait = size.width < 640 && size.height > size.width;
  const simTimeRef = useRef(0);
  const flybyAngleRef = useRef(0);
  const wasFlyingRef = useRef(false);
  const starHaloRef = useRef<THREE.Mesh>(null);
  const controlsRef = useRef<any>(null);
  const desiredCamPosRef = useRef(new THREE.Vector3());
  const desiredTargetRef = useRef(new THREE.Vector3());
  const [draggingPlanetId, setDraggingPlanetId] = useState<string | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const hitPointRef = useRef(new THREE.Vector3());
  const pointerNdcRef = useRef(new THREE.Vector2());

  const segs = qualityTier === 'high' ? 40 : qualityTier === 'medium' ? 32 : 24;
  const sharedSphereGeom = useMemo(() => new THREE.SphereGeometry(1, segs, segs), [segs]);
  const sharedAtmoGeom = useMemo(() => new THREE.SphereGeometry(1.16, 28, 28), []);
  const sharedMoonGeom = useMemo(() => new THREE.SphereGeometry(1, 16, 16), []);
  const starGeom = useMemo(() => new THREE.SphereGeometry(1, 32, 32), []);
  const starHaloGeom = useMemo(() => new THREE.PlaneGeometry(8.5, 8.5), []);
  const starHaloMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: starHaloVertexShader,
        fragmentShader: starHaloFragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color('#bae6fd') },
          uIntensity: { value: 1.2 },
        },
      }),
    []
  );

  useEffect(() => {
    if (isCompactPortrait) {
      camera.position.set(0, 22.0, 35.5);
      camera.lookAt(0, -3.5, 0);
    } else {
      camera.position.set(2.5, 13.5, 22.0);
      camera.lookAt(0, 0, 0);
    }
    camera.updateProjectionMatrix();
  }, [camera, isCompactPortrait]);

  useEffect(() => {
    return () => {
      sharedSphereGeom.dispose();
      sharedAtmoGeom.dispose();
      sharedMoonGeom.dispose();
      starGeom.dispose();
      starHaloGeom.dispose();
      starHaloMaterial.dispose();
    };
  }, [sharedSphereGeom, sharedAtmoGeom, sharedMoonGeom, starGeom, starHaloGeom, starHaloMaterial]);

  useEffect(() => {
    starHaloMaterial.uniforms.uColor.value.set(universeSystem.star.color);
    starHaloMaterial.uniforms.uIntensity.value = universeSystem.star.intensity;
  }, [universeSystem.star.color, universeSystem.star.intensity, starHaloMaterial]);

  // Pointer drag on ecliptic plane to reposition orbiting planet radius & phase.
  useEffect(() => {
    if (!draggingPlanetId) return;
    const dom = gl.domElement;

    const handleMove = (event: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      pointerNdcRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdcRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(pointerNdcRef.current, camera);
      const hit = raycasterRef.current.ray.intersectPlane(ECLIPTIC_PLANE, hitPointRef.current);
      if (!hit) return;

      const { universeSystem: liveSys } = useAetherStore.getState();
      const target = liveSys.planets.find((p) => p.id === draggingPlanetId);
      if (!target) return;

      const dx = hit.x - liveSys.star.position[0];
      const dz = hit.z - liveSys.star.position[2];
      const newRadius = Math.max(
        SYSTEM_LIMITS.orbitRadius.min,
        Math.min(SYSTEM_LIMITS.orbitRadius.max, Math.hypot(dx, dz))
      );
      const worldAngle = Math.atan2(dz, dx);
      const newPhase = worldAngle - simTimeRef.current * target.orbitSpeed;

      updateUniversePlanet(draggingPlanetId, {
        orbitRadius: Math.round(newRadius * 100) / 100,
        phase: newPhase,
      });
    };

    const handleUp = () => {
      setDraggingPlanetId(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [draggingPlanetId, gl, camera, updateUniversePlanet]);

  useFrame((_, delta) => {
    const clamped = Math.min(delta, 0.05);
    const {
      isPaused,
      reducedMotion,
      rotationSpeed,
      flybyPlanetId: liveFlybyId,
      cinematicMode,
      universeSystem: liveSys,
    } = useAetherStore.getState();
    const rate = reducedMotion ? 0.1 : isPaused ? 0 : rotationSpeed;
    simTimeRef.current += clamped * rate;
    if (starHaloRef.current) {
      starHaloRef.current.quaternion.copy(camera.quaternion);
    }

    // Planet Flyby or Cinematic Auto-Orbit camera choreography.
    if (liveFlybyId) {
      wasFlyingRef.current = true;
      const targetPlanet = liveSys.planets.find((p) => p.id === liveFlybyId);
      if (targetPlanet) {
        const angle = targetPlanet.phase + simTimeRef.current * targetPlanet.orbitSpeed;
        const [px, py, pz] = computeOrbitPosition(
          targetPlanet.orbitRadius,
          angle,
          targetPlanet.inclination,
          liveSys.star.position
        );
        if (!isPaused && !reducedMotion) {
          flybyAngleRef.current += clamped * 0.42;
        }
        const dist = Math.max(2.1, targetPlanet.size * 3.85);
        desiredTargetRef.current.set(px, py, pz);
        desiredCamPosRef.current.set(
          px + Math.cos(flybyAngleRef.current) * dist,
          py + targetPlanet.size * 1.15,
          pz + Math.sin(flybyAngleRef.current) * dist
        );
        const lerpAlpha = reducedMotion ? 1 : Math.min(1, clamped * 3.2);
        camera.position.lerp(desiredCamPosRef.current, lerpAlpha);
        if (controlsRef.current) {
          controlsRef.current.target.lerp(desiredTargetRef.current, lerpAlpha);
          controlsRef.current.update();
        } else {
          camera.lookAt(desiredTargetRef.current);
        }
      }
    } else if (wasFlyingRef.current) {
      // Seamlessly return to the solar system overview when exiting flyby.
      wasFlyingRef.current = false;
      if (isCompactPortrait) {
        desiredCamPosRef.current.set(0, 22.0, 35.5);
        desiredTargetRef.current.set(0, -3.5, 0);
      } else {
        desiredCamPosRef.current.set(2.5, 13.5, 22.0);
        desiredTargetRef.current.set(0, 0, 0);
      }
      camera.position.lerp(desiredCamPosRef.current, 0.25);
      if (controlsRef.current) {
        controlsRef.current.target.copy(desiredTargetRef.current);
        controlsRef.current.update();
      }
    } else if (cinematicMode && !isPaused && !reducedMotion) {
      flybyAngleRef.current += clamped * 0.16;
      const t = flybyAngleRef.current;
      camera.position.set(Math.sin(t) * 23, 11.5 + Math.sin(t * 0.6) * 3.5, Math.cos(t) * 23);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
        controlsRef.current.update();
      }
    }
  });

  const { star } = universeSystem;

  return (
    <group name="universe-editor-scene">
      <ambientLight intensity={0.28} />
      <pointLight
        position={star.position}
        color={star.color}
        intensity={star.intensity * 18}
        distance={60}
        decay={1.4}
      />

      {/* Central Star */}
      <group
        position={star.position}
        name="editor-central-star"
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          selectBody('star');
        }}
      >
        <mesh geometry={starGeom} scale={star.radius}>
          <meshBasicMaterial color={star.color} />
        </mesh>
        <mesh
          ref={starHaloRef}
          geometry={starHaloGeom}
          material={starHaloMaterial}
          scale={star.radius * 0.96}
          renderOrder={1}
        />
        {selectedBodyId === 'star' && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} scale={star.radius * 1.45}>
            <ringGeometry args={[0.94, 1.0, 48]} />
            <meshBasicMaterial
              color="#e0f2fe"
              transparent
              opacity={0.65}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        )}
      </group>

      {/* Orbiting Planets & Moons */}
      {universeSystem.planets.map((planet) => (
        <SystemPlanetNode
          key={planet.id}
          planet={planet}
          isSelected={selectedBodyId === planet.id}
          starPos={star.position}
          simTimeRef={simTimeRef}
          sharedSphereGeom={sharedSphereGeom}
          sharedAtmoGeom={sharedAtmoGeom}
          sharedMoonGeom={sharedMoonGeom}
          onSelect={selectBody}
          onDragStart={setDraggingPlanetId}
        />
      ))}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={!draggingPlanetId && !flybyPlanetId}
        target={isCompactPortrait ? [0, -3.5, 0] : [0, 0, 0]}
        enableDamping
        dampingFactor={0.055}
        minDistance={1.6}
        maxDistance={48.0}
        rotateSpeed={0.58}
        zoomSpeed={0.85}
      />
    </group>
  );
}
