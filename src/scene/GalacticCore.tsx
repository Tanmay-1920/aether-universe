import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAetherStore } from '../store/useAetherStore';
import {
  blackHoleDiskFragmentShader,
  blackHoleDiskVertexShader,
  lensingArchFragmentShader,
  lensingArchVertexShader,
} from './shaders/blackHoleShaders';
import {
  accretionDiscFragmentShader,
  accretionDiscVertexShader,
  coreHaloFragmentShader,
  coreHaloVertexShader,
  coreSphereFragmentShader,
  coreSphereVertexShader,
} from './shaders/coreShaders';

interface GalacticCoreProps {
  revealRef: React.MutableRefObject<{ value: number }>;
}

export function GalacticCore({ revealRef }: GalacticCoreProps) {
  const simTimeRef = useRef(0);
  const bhBlendRef = useRef(0);
  const discRef = useRef<THREE.Mesh>(null);
  const bhDiskRef = useRef<THREE.Mesh>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const archRef = useRef<THREE.Mesh>(null);

  const sphereGeometry = useMemo(() => new THREE.SphereGeometry(0.66, 48, 48), []);
  const shadowGeometry = useMemo(() => new THREE.SphereGeometry(1.18, 48, 48), []);
  const haloGeometry = useMemo(() => new THREE.PlaneGeometry(16.5, 16.5), []);
  const innerHaloGeometry = useMemo(() => new THREE.PlaneGeometry(5.6, 5.6), []);
  const discGeometry = useMemo(() => new THREE.PlaneGeometry(12.5, 12.5), []);
  const bhDiskGeometry = useMemo(() => new THREE.PlaneGeometry(11.4, 11.4), []);
  const lensingArchGeometry = useMemo(() => new THREE.PlaneGeometry(10.2, 10.2), []);

  const shadowMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#000000',
        depthWrite: true,
        transparent: true,
        opacity: 0,
      }),
    []
  );

  const sphereMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coreSphereVertexShader,
        fragmentShader: coreSphereFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 1.0 },
        },
      }),
    []
  );

  const haloMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coreHaloVertexShader,
        fragmentShader: coreHaloFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0.48 },
          uReveal: { value: 0 },
        },
      }),
    []
  );

  const innerHaloMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coreHaloVertexShader,
        fragmentShader: coreHaloFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0.38 },
          uReveal: { value: 0 },
        },
      }),
    []
  );

  const discMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: accretionDiscVertexShader,
        fragmentShader: accretionDiscFragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 1.05 },
          uReveal: { value: 0 },
        },
      }),
    []
  );

  const bhDiskMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: blackHoleDiskVertexShader,
        fragmentShader: blackHoleDiskFragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uIntensity: { value: 1.0 },
        },
      }),
    []
  );

  const lensingArchMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: lensingArchVertexShader,
        fragmentShader: lensingArchFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uIntensity: { value: 1.0 },
        },
      }),
    []
  );

  useEffect(() => {
    return () => {
      sphereGeometry.dispose();
      shadowGeometry.dispose();
      haloGeometry.dispose();
      innerHaloGeometry.dispose();
      discGeometry.dispose();
      bhDiskGeometry.dispose();
      lensingArchGeometry.dispose();
      shadowMaterial.dispose();
      sphereMaterial.dispose();
      haloMaterial.dispose();
      innerHaloMaterial.dispose();
      discMaterial.dispose();
      bhDiskMaterial.dispose();
      lensingArchMaterial.dispose();
    };
  }, [
    sphereGeometry,
    shadowGeometry,
    haloGeometry,
    innerHaloGeometry,
    discGeometry,
    bhDiskGeometry,
    lensingArchGeometry,
    shadowMaterial,
    sphereMaterial,
    haloMaterial,
    innerHaloMaterial,
    discMaterial,
    bhDiskMaterial,
    lensingArchMaterial,
  ]);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const { isPaused, reducedMotion, rotationSpeed, coreIntensity, blackHoleMode } =
      useAetherStore.getState();

    const motionScale = reducedMotion ? 0.08 : isPaused ? 0 : rotationSpeed;
    simTimeRef.current += clampedDelta * motionScale;

    const targetBh = blackHoleMode ? 1 : 0;
    bhBlendRef.current = reducedMotion
      ? targetBh
      : THREE.MathUtils.lerp(bhBlendRef.current, targetBh, Math.min(1, clampedDelta * 3.8));

    const bh = bhBlendRef.current;
    const starCoreFade = 1 - bh;
    const reveal = revealRef.current.value;
    const t = simTimeRef.current;

    sphereMaterial.uniforms.uTime.value = t;
    sphereMaterial.uniforms.uIntensity.value =
      coreIntensity * 0.85 * Math.max(0.25, reveal) * starCoreFade;

    haloMaterial.uniforms.uTime.value = t;
    haloMaterial.uniforms.uIntensity.value = coreIntensity * 0.48 * (0.35 + 0.65 * starCoreFade);
    haloMaterial.uniforms.uReveal.value = reveal;

    innerHaloMaterial.uniforms.uTime.value = t * 1.25;
    innerHaloMaterial.uniforms.uIntensity.value = coreIntensity * 0.38 * starCoreFade;
    innerHaloMaterial.uniforms.uReveal.value = reveal;

    discMaterial.uniforms.uTime.value = t;
    discMaterial.uniforms.uIntensity.value = coreIntensity * 1.05 * starCoreFade;
    discMaterial.uniforms.uReveal.value = reveal;

    shadowMaterial.opacity = bh * reveal;
    if (shadowRef.current) {
      shadowRef.current.visible = bh > 0.01;
      shadowRef.current.scale.setScalar(0.65 + 0.35 * bh);
    }

    bhDiskMaterial.uniforms.uTime.value = t;
    bhDiskMaterial.uniforms.uOpacity.value = bh * reveal;
    bhDiskMaterial.uniforms.uIntensity.value = coreIntensity;
    if (bhDiskRef.current) {
      bhDiskRef.current.visible = bh > 0.01;
      bhDiskRef.current.rotation.z = t * 0.24;
    }

    lensingArchMaterial.uniforms.uTime.value = t;
    lensingArchMaterial.uniforms.uOpacity.value = bh * reveal;
    lensingArchMaterial.uniforms.uIntensity.value = coreIntensity;
    if (archRef.current) {
      archRef.current.visible = bh > 0.01;
    }

    if (discRef.current) {
      discRef.current.rotation.z = t * 0.14;
    }
  });

  return (
    <group name="galactic-core">
      <mesh
        name="core-accretion-disc"
        ref={discRef}
        geometry={discGeometry}
        material={discMaterial}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={0}
      />
      <mesh
        name="core-outer-halo"
        geometry={haloGeometry}
        material={haloMaterial}
        renderOrder={3}
      />
      <mesh
        name="core-inner-halo"
        geometry={innerHaloGeometry}
        material={innerHaloMaterial}
        renderOrder={4}
      />
      <mesh
        name="core-nucleus"
        geometry={sphereGeometry}
        material={sphereMaterial}
        renderOrder={5}
      />
      {/* Interactive Black-Hole Mode visuals */}
      <mesh
        name="blackhole-accretion-disk"
        ref={bhDiskRef}
        geometry={bhDiskGeometry}
        material={bhDiskMaterial}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={6}
        visible={false}
      />
      <mesh
        name="blackhole-event-horizon"
        ref={shadowRef}
        geometry={shadowGeometry}
        material={shadowMaterial}
        renderOrder={7}
        visible={false}
      />
      <mesh
        name="blackhole-lensing-arch"
        ref={archRef}
        geometry={lensingArchGeometry}
        material={lensingArchMaterial}
        renderOrder={8}
        visible={false}
      />
    </group>
  );
}
