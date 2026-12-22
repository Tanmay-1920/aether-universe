export const coreSphereVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const coreSphereFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = p * 2.05 + vec3(0.37, -0.21, 0.43);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndv, 2.2);

    vec3 p = normalize(vLocalPos) * 2.8 + vec3(uTime * 0.18, -uTime * 0.12, uTime * 0.09);
    float plasma = fbm(p);

    vec3 innerWhite = vec3(0.86, 0.94, 1.0);
    vec3 cyanGlow = vec3(0.24, 0.64, 0.98);
    vec3 violetRim = vec3(0.50, 0.24, 0.94);

    vec3 color = mix(cyanGlow, innerWhite, pow(ndv, 1.85) * (0.65 + 0.35 * plasma));
    color = mix(color, violetRim, fresnel * 0.72);
    color *= (0.72 + 0.38 * plasma) * uIntensity;

    // Feather smoothly to zero at the silhouette so there is never a hard orb edge.
    float softEdge = pow(ndv, 2.4);
    float alpha = clamp(softEdge * 0.92, 0.0, 0.92);
    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

export const coreHaloVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    // Billboard plane always facing the camera.
    vec4 mvOrigin = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 scale = vec2(
      length(modelMatrix[0].xyz),
      length(modelMatrix[1].xyz)
    );
    mvOrigin.xy += position.xy * scale;
    gl_Position = projectionMatrix * mvOrigin;
  }
`;

export const coreHaloFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uReveal;

  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r > 1.0) discard;

    float pulse = 0.96 + 0.04 * sin(uTime * 1.15);
    float innerGlow = exp(-r * r * 14.0);
    float midGlow = exp(-r * r * 4.4) * 0.58;
    float outerAura = pow(max(0.0, 1.0 - r), 2.8) * 0.28;

    vec3 whiteCore = vec3(0.95, 0.98, 1.0);
    vec3 electricBlue = vec3(0.24, 0.62, 1.0);
    vec3 violetHaze = vec3(0.49, 0.23, 0.93);

    vec3 color = whiteCore * innerGlow + electricBlue * midGlow + violetHaze * outerAura;
    float alpha = clamp((innerGlow * 0.92 + midGlow * 0.72 + outerAura) * pulse * uReveal, 0.0, 1.0);

    gl_FragColor = vec4(color * uIntensity * pulse * uReveal, alpha);
  }
`;

export const accretionDiscVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const accretionDiscFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uReveal;

  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0 || r < 0.06) discard;

    float angle = atan(p.y, p.x);
    float spiralA = sin(angle * 4.0 - r * 13.5 + uTime * 0.55) * 0.5 + 0.5;
    float spiralB = sin(angle * 2.0 + r * 8.0 - uTime * 0.35) * 0.5 + 0.5;
    float swirl = mix(spiralA, spiralB, 0.45);

    float ringFade = smoothstep(0.06, 0.22, r) * smoothstep(1.0, 0.24, r);
    float density = ringFade * (0.28 + 0.72 * pow(swirl, 1.8));

    vec3 cyan = vec3(0.45, 0.85, 1.0);
    vec3 blue = vec3(0.24, 0.48, 0.98);
    vec3 violet = vec3(0.56, 0.30, 0.95);

    vec3 color = mix(cyan, blue, smoothstep(0.12, 0.55, r));
    color = mix(color, violet, smoothstep(0.42, 0.95, r));

    float alpha = density * 0.36 * uReveal * uIntensity;
    gl_FragColor = vec4(color * alpha * 1.45, alpha);
  }
`;
