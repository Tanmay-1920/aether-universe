import { useEffect, useMemo, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ATMOSPHERE_COLORS, PLANET_TYPE_META } from '../core/planetForge';
import { useAetherStore } from '../store/useAetherStore';
import {
  atmosphereFragmentShader,
  atmosphereVertexShader,
  cloudFragmentShader,
  cloudVertexShader,
  planetFragmentShader,
  planetVertexShader,
  ringFragmentShader,
  ringVertexShader,
} from './shaders/planetShaders';

const PLANET_RADIUS = 1.0;

const SEGMENTS_BY_TIER = {
  high: 96,
  medium: 64,
  low: 48,
} as const;

const RING_SEGMENTS_BY_TIER = {
  high: 128,
  medium: 96,
  low: 64,
} as const;

export function PlanetForgeScene() {
  const planetConfig = useAetherStore((state) => state.planetConfig);
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const { camera, size } = useThree();
  const isCompactPortrait = size.width < 640 && size.height > size.width;

  const tiltGroupRef = useRef<THREE.Group>(null);
  const surfaceRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const simTimeRef = useRef(0);
  const lightDirRef = useRef(new THREE.Vector3(0.76, 0.28, 0.58).normalize());

  const sphereSegments = SEGMENTS_BY_TIER[qualityTier];
  const ringSegments = RING_SEGMENTS_BY_TIER[qualityTier];

  // Position camera cleanly for planet inspection when entering Forge mode.
  // On compact portrait viewports, pull back further and shift target down so the
  // entire ringed planet stays clearly visible in the upper viewport above the drawer.
  useEffect(() => {
    if (isCompactPortrait) {
      camera.position.set(0.2, 1.35, 7.65);
      camera.lookAt(0, -1.2, 0);
    } else {
      camera.position.set(0.35, 0.72, 4.35);
      camera.lookAt(0, 0, 0);
    }
    camera.updateProjectionMatrix();
  }, [camera, isCompactPortrait]);

  const planetGeometry = useMemo(
    () => new THREE.SphereGeometry(PLANET_RADIUS, sphereSegments, sphereSegments),
    [sphereSegments]
  );

  const cloudGeometry = useMemo(
    () =>
      new THREE.SphereGeometry(
        PLANET_RADIUS * 1.022,
        Math.max(40, sphereSegments - 16),
        Math.max(40, sphereSegments - 16)
      ),
    [sphereSegments]
  );

  const atmosphereGeometry = useMemo(
    () => new THREE.SphereGeometry(PLANET_RADIUS * 1.15, 64, 64),
    []
  );

  const starBeaconGeometry = useMemo(() => new THREE.SphereGeometry(0.42, 24, 24), []);

  const ringOuterRadius = planetConfig.ringInnerRadius + planetConfig.ringWidth;
  const ringGeometry = useMemo(
    () =>
      new THREE.RingGeometry(
        planetConfig.ringInnerRadius,
        ringOuterRadius,
        ringSegments,
        2
      ),
    [planetConfig.ringInnerRadius, ringOuterRadius, ringSegments]
  );

  const planetMaterial = useMemo(() => {
    const meta = PLANET_TYPE_META[planetConfig.type];
    const atmo = ATMOSPHERE_COLORS[planetConfig.atmosphereColor];
    return new THREE.ShaderMaterial({
      vertexShader: planetVertexShader,
      fragmentShader: planetFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: planetConfig.seed },
        uTerrainScale: { value: planetConfig.terrainScale },
        uContinentHeight: { value: planetConfig.continentHeight },
        uOceanLevel: { value: planetConfig.oceanLevel },
        uPlanetType: { value: meta.index },
        uLightDir: { value: lightDirRef.current.clone() },
        uAtmoColor: { value: new THREE.Color(...atmo.rgb) },
        uAtmoIntensity: { value: planetConfig.atmosphereIntensity },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cloudMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: cloudVertexShader,
      fragmentShader: cloudFragmentShader,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: planetConfig.seed },
        uCoverage: { value: planetConfig.cloudCoverage },
        uLightDir: { value: lightDirRef.current.clone() },
        uTint: { value: new THREE.Color('#eef6ff') },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const atmosphereMaterial = useMemo(() => {
    const atmo = ATMOSPHERE_COLORS[planetConfig.atmosphereColor];
    return new THREE.ShaderMaterial({
      vertexShader: atmosphereVertexShader,
      fragmentShader: atmosphereFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(...atmo.rgb) },
        uIntensity: { value: planetConfig.atmosphereIntensity },
        uLightDir: { value: lightDirRef.current.clone() },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ringMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: ringVertexShader,
      fragmentShader: ringFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uInnerRadius: { value: planetConfig.ringInnerRadius },
        uOuterRadius: { value: ringOuterRadius },
        uOpacity: { value: planetConfig.ringOpacity },
        uSeed: { value: planetConfig.seed },
        uColor: { value: new THREE.Color(planetConfig.ringColor) },
        uLightDir: { value: lightDirRef.current.clone() },
        uPlanetRadius: { value: PLANET_RADIUS },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      planetGeometry.dispose();
      cloudGeometry.dispose();
      atmosphereGeometry.dispose();
      starBeaconGeometry.dispose();
    };
  }, [planetGeometry, cloudGeometry, atmosphereGeometry, starBeaconGeometry]);

  useEffect(() => {
    return () => {
      ringGeometry.dispose();
    };
  }, [ringGeometry]);

  useEffect(() => {
    return () => {
      planetMaterial.dispose();
      cloudMaterial.dispose();
      atmosphereMaterial.dispose();
      ringMaterial.dispose();
    };
  }, [planetMaterial, cloudMaterial, atmosphereMaterial, ringMaterial]);

  // Sync material uniforms whenever config updates.
  useEffect(() => {
    const meta = PLANET_TYPE_META[planetConfig.type];
    const atmo = ATMOSPHERE_COLORS[planetConfig.atmosphereColor];

    const pU = planetMaterial.uniforms;
    pU.uSeed.value = planetConfig.seed;
    pU.uTerrainScale.value = planetConfig.terrainScale;
    pU.uContinentHeight.value = planetConfig.continentHeight;
    pU.uOceanLevel.value = planetConfig.oceanLevel;
    pU.uPlanetType.value = meta.index;
    pU.uAtmoColor.value.setRGB(atmo.rgb[0], atmo.rgb[1], atmo.rgb[2]);
    pU.uAtmoIntensity.value = planetConfig.atmosphereIntensity;

    const cU = cloudMaterial.uniforms;
    cU.uSeed.value = planetConfig.seed;
    cU.uCoverage.value = planetConfig.cloudCoverage;
    if (planetConfig.type === 'volcanic') {
      cU.uTint.value.set('#b8a3a8');
    } else if (planetConfig.type === 'gas-giant') {
      cU.uTint.value.set('#d8d2ff');
    } else {
      cU.uTint.value.set('#eef6ff');
    }

    const aU = atmosphereMaterial.uniforms;
    aU.uColor.value.setRGB(atmo.rgb[0], atmo.rgb[1], atmo.rgb[2]);
    aU.uIntensity.value = planetConfig.atmosphereIntensity;

    const rU = ringMaterial.uniforms;
    rU.uInnerRadius.value = planetConfig.ringInnerRadius;
    rU.uOuterRadius.value = planetConfig.ringInnerRadius + planetConfig.ringWidth;
    rU.uOpacity.value = planetConfig.ringOpacity;
    rU.uSeed.value = planetConfig.seed;
    rU.uColor.value.set(planetConfig.ringColor);
  }, [planetConfig, planetMaterial, cloudMaterial, atmosphereMaterial, ringMaterial]);

  useFrame((_, delta) => {
    const clamped = Math.min(delta, 0.05);
    const { isPaused, reducedMotion, planetConfig: liveCfg } = useAetherStore.getState();
    const rate = reducedMotion ? 0.05 : isPaused ? 0 : liveCfg.rotationSpeed;
    simTimeRef.current += clamped * rate;

    const t = simTimeRef.current;
    planetMaterial.uniforms.uTime.value = t;
    cloudMaterial.uniforms.uTime.value = t * 1.15;

    if (surfaceRef.current) {
      surfaceRef.current.rotation.y = t * 0.24;
    }
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y = t * 0.31;
    }
    if (tiltGroupRef.current) {
      tiltGroupRef.current.rotation.z = liveCfg.ringTilt;
    }
  });

  return (
    <group name="planet-forge-scene">
      {/* Distant central star glow indicating dynamic illumination direction */}
      <mesh
        position={[
          lightDirRef.current.x * 26,
          lightDirRef.current.y * 26,
          lightDirRef.current.z * 26,
        ]}
        geometry={starBeaconGeometry}
      >
        <meshBasicMaterial color="#e0f2fe" />
      </mesh>

      <group ref={tiltGroupRef} name="planet-assembly" rotation={[0.14, 0, planetConfig.ringTilt]}>
        <mesh
          ref={surfaceRef}
          name="planet-surface"
          geometry={planetGeometry}
          material={planetMaterial}
          renderOrder={2}
        />
        <mesh
          ref={cloudsRef}
          name="planet-clouds"
          geometry={cloudGeometry}
          material={cloudMaterial}
          renderOrder={3}
        />
        <mesh
          name="planet-atmosphere"
          geometry={atmosphereGeometry}
          material={atmosphereMaterial}
          renderOrder={4}
        />
        {planetConfig.ringEnabled && (
          <mesh
            name="planet-rings"
            geometry={ringGeometry}
            material={ringMaterial}
            rotation={[Math.PI / 2, 0, 0]}
            renderOrder={5}
          />
        )}
      </group>

      <OrbitControls
        makeDefault
        target={isCompactPortrait ? [0, -1.2, 0] : [0, 0, 0]}
        enableDamping
        dampingFactor={0.055}
        enablePan={false}
        minDistance={2.15}
        maxDistance={12.0}
        rotateSpeed={0.62}
        zoomSpeed={0.85}
      />
    </group>
  );
}
