/**
 * Shaders for AETHER's interactive black-hole mode:
 * - Event horizon photon ring & gravitational lensing arch (billboarded)
 * - Relativistic swirling accretion disk (equatorial plasma plane)
 */

export const lensingArchVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvOrigin = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 scale = vec2(
      length(modelMatrix[0].xyz),
      length(modelMatrix[1].xyz)
    );
    mvOrigin.xy += position.xy * scale;
    gl_Position = projectionMatrix * mvOrigin;
  }
`;

export const lensingArchFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    if (uOpacity <= 0.005) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);

    // Crisp relativistic photon ring right outside the black event horizon shadow.
    float photonRing = exp(-pow((r - 0.235) * 32.0, 2.0));
    float innerHalo = exp(-pow((r - 0.25) * 9.5, 2.0)) * 0.62;

    // Gravitational lensing vertical light arch warping behind the shadow.
    float vertMask = smoothstep(0.08, 0.55, abs(p.y));
    float archRadius = 0.265 + 0.035 * (1.0 - abs(p.y));
    float archBand = exp(-pow((r - archRadius) * 14.0, 2.0)) * vertMask;

    float shimmer = 0.85 + 0.15 * noise(vec2(angle * 3.5 + uTime * 0.7, r * 12.0));
    float outerFade = pow(max(0.0, 1.0 - r), 2.8) * smoothstep(0.18, 0.29, r);

    vec3 whiteHot = vec3(0.96, 0.99, 1.0);
    vec3 electricCyan = vec3(0.32, 0.78, 1.0);
    vec3 violetWarp = vec3(0.58, 0.28, 0.98);

    vec3 color =
      whiteHot * photonRing * 1.15 +
      mix(electricCyan, violetWarp, smoothstep(0.24, 0.62, r)) * (innerHalo + archBand * 0.85 + outerFade * 0.48);

    float alpha = clamp((photonRing * 0.96 + innerHalo * 0.65 + archBand * 0.72 + outerFade * 0.36) * shimmer * uOpacity, 0.0, 1.0);
    gl_FragColor = vec4(color * shimmer * uIntensity * uOpacity, alpha);
  }
`;

export const blackHoleDiskVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const blackHoleDiskFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(1.7, -2.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    if (uOpacity <= 0.005) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r < 0.16 || r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float swirlAngle = angle + 4.8 / (r + 0.18) - uTime * 0.85;
    float streaksA = sin(swirlAngle * 3.0) * 0.5 + 0.5;
    float streaksB = fbm(vec2(cos(swirlAngle) * 2.5 + r * 6.0, sin(swirlAngle) * 2.5 - uTime * 0.25));

    float innerEdge = smoothstep(0.16, 0.24, r);
    float outerEdge = smoothstep(1.0, 0.34, r);
    float hotBand = exp(-pow((r - 0.27) * 8.5, 2.0));

    float filament = mix(streaksB, streaksA, 0.32);
    float density = innerEdge * outerEdge * (0.28 + 0.92 * pow(filament, 1.35)) + hotBand * 0.55;

    // Subtle Doppler beaming: one approaching side glows brighter and bluer.
    float doppler = 0.78 + 0.28 * cos(angle - 0.75);

    vec3 coreWhite = vec3(0.95, 0.98, 1.0);
    vec3 cyanPlasma = vec3(0.28, 0.76, 1.0);
    vec3 indigoBand = vec3(0.38, 0.36, 0.98);
    vec3 violetEdge = vec3(0.62, 0.24, 0.92);

    vec3 color = mix(coreWhite, cyanPlasma, smoothstep(0.18, 0.36, r));
    color = mix(color, indigoBand, smoothstep(0.34, 0.65, r));
    color = mix(color, violetEdge, smoothstep(0.62, 0.96, r));

    float alpha = clamp(density * 0.78 * doppler * uOpacity, 0.0, 0.95);
    gl_FragColor = vec4(color * alpha * 1.45 * doppler * uIntensity, alpha);
  }
`;
