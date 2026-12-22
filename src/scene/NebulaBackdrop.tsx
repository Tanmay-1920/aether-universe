import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NEBULA_THEMES } from '../core/explorer';
import { useAetherStore } from '../store/useAetherStore';

const nebulaVertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const nebulaFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uTertiary;
  uniform float uIntensity;
  varying vec3 vDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amp * noise3(p);
      p = p * 2.07 + vec3(1.7, -1.2, 0.9);
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float drift = uTime * 0.012;

    // Subtle galactic equator concentration
    float band = exp(-abs(dir.y + dir.x * 0.14) * 3.1);

    float n1 = fbm(dir * 2.3 + vec3(drift, -drift * 0.6, drift * 0.4));
    float n2 = fbm(dir * 4.1 - vec3(drift * 0.8, drift * 0.3, -drift));

    float veil = smoothstep(0.32, 0.86, n1 * 0.72 + n2 * 0.38);
    float wisp = smoothstep(0.46, 0.90, n2) * band;

    vec3 col = mix(uPrimary, uSecondary, smoothstep(0.28, 0.82, n1));
    col += uTertiary * wisp * 0.85;

    float alpha = (veil * (0.28 + band * 0.72) + wisp * 0.25) * uIntensity;
    gl_FragColor = vec4(col * alpha * 1.15, clamp(alpha, 0.0, 0.85));
  }
`;

export function NebulaBackdrop() {
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const segments = qualityTier === 'high' ? 32 : qualityTier === 'medium' ? 24 : 18;

  const timeRef = useRef(0);
  const primaryRef = useRef(new THREE.Color(...NEBULA_THEMES['deep-void'].primaryRgb));
  const secondaryRef = useRef(new THREE.Color(...NEBULA_THEMES['deep-void'].secondaryRgb));
  const tertiaryRef = useRef(new THREE.Color(...NEBULA_THEMES['deep-void'].tertiaryRgb));
  const targetPrimaryRef = useRef(new THREE.Color());
  const targetSecondaryRef = useRef(new THREE.Color());
  const targetTertiaryRef = useRef(new THREE.Color());
  const intensityRef = useRef(NEBULA_THEMES['deep-void'].intensity);

  const geometry = useMemo(() => new THREE.SphereGeometry(185, segments, segments), [segments]);

  const material = useMemo(() => {
    const initial = NEBULA_THEMES['deep-void'];
    return new THREE.ShaderMaterial({
      vertexShader: nebulaVertexShader,
      fragmentShader: nebulaFragmentShader,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPrimary: { value: new THREE.Color(...initial.primaryRgb) },
        uSecondary: { value: new THREE.Color(...initial.secondaryRgb) },
        uTertiary: { value: new THREE.Color(...initial.tertiaryRgb) },
        uIntensity: { value: initial.intensity },
      },
    });
  }, []);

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
    const { isPaused, reducedMotion, nebulaTheme } = useAetherStore.getState();
    const rate = reducedMotion ? 0.08 : isPaused ? 0 : 1;
    timeRef.current += clamped * rate;

    const theme = NEBULA_THEMES[nebulaTheme];
    targetPrimaryRef.current.setRGB(...theme.primaryRgb);
    targetSecondaryRef.current.setRGB(...theme.secondaryRgb);
    targetTertiaryRef.current.setRGB(...theme.tertiaryRgb);

    const blend = reducedMotion ? 1 : Math.min(1, clamped * 2.4);
    primaryRef.current.lerp(targetPrimaryRef.current, blend);
    secondaryRef.current.lerp(targetSecondaryRef.current, blend);
    tertiaryRef.current.lerp(targetTertiaryRef.current, blend);
    intensityRef.current = THREE.MathUtils.lerp(intensityRef.current, theme.intensity, blend);

    material.uniforms.uTime.value = timeRef.current;
    material.uniforms.uPrimary.value.copy(primaryRef.current);
    material.uniforms.uSecondary.value.copy(secondaryRef.current);
    material.uniforms.uTertiary.value.copy(tertiaryRef.current);
    material.uniforms.uIntensity.value = intensityRef.current;
  });

  return (
    <mesh
      name="nebula-backdrop"
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={-4}
    />
  );
}
