export const galaxyVertexShader = /* glsl */ `
  const int MAX_WELLS = 6;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uReveal;
  uniform float uMotionScale;
  uniform vec3 uMouseWorld;
  uniform float uMouseActive;
  uniform float uCoreIntensity;
  uniform float uBlackHoleMode;
  uniform int uWellCount;
  uniform vec3 uWellPos[MAX_WELLS];
  uniform vec4 uWellParams[MAX_WELLS]; // x=strength, y=radius, z=isBlackHole, w=reserved
  uniform float uPhysicsDriven;

  attribute float aScale;
  attribute vec3 aRandom;
  attribute float aRadius;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vEnergyBoost;
  varying float vIsBeacon;
  varying float vVisibility;

  void main() {
    vec3 pos = position;

    // Differential rotation: inner stars glide faster, accelerating in black-hole mode.
    // Skipped when CPU persistent physics owns particle positions.
    float radius = length(pos.xz);
    float revealEase = smoothstep(0.0, 1.0, uReveal);
    if (uPhysicsDriven < 0.5) {
      float baseAngle = atan(pos.z, pos.x);
      float bhSpinBoost = mix(1.0, 1.55, uBlackHoleMode);
      float speedFactor = mix(1.85 * bhSpinBoost, 0.34, smoothstep(0.0, 0.95, aRadius));
      float angle = baseAngle + uTime * 0.055 * speedFactor * uMotionScale;
      float revealedRadius = radius * mix(0.28, 1.0, revealEase);
      pos.x = cos(angle) * revealedRadius;
      pos.z = sin(angle) * revealedRadius;
    } else {
      pos.xz *= mix(0.28, 1.0, revealEase);
    }

    // Gentle orbital breathing motion along vertical axis.
    float wave = sin(uTime * 0.45 * aRandom.y + aRandom.x) * (0.045 + aRadius * 0.12);
    pos.y += wave * uMotionScale;

    // Central supermassive black-hole infall & photon-ring blueshift.
    float energyBoost = 0.0;
    float visibility = 1.0;
    if (uBlackHoleMode > 0.001) {
      float coreDist = length(pos);
      if (uPhysicsDriven < 0.5 && coreDist < 5.6) {
        float t = 1.0 - coreDist / 5.6;
        float infall = t * t * uBlackHoleMode;
        vec2 radialDir = length(pos.xz) > 0.001 ? normalize(pos.xz) : vec2(1.0, 0.0);
        vec2 tangent = vec2(-radialDir.y, radialDir.x);
        float diskFlat = mix(pos.y, pos.y * 0.24, infall);
        pos.y = diskFlat;
        pos.xz -= radialDir * min(coreDist * 0.22, infall * 0.85);
        pos.xz += tangent * infall * 1.15;
        energyBoost = max(energyBoost, infall * 0.95);
      } else if (coreDist < 5.6) {
        float t = 1.0 - coreDist / 5.6;
        energyBoost = max(energyBoost, t * t * uBlackHoleMode * 0.85);
      }
      // Fade stars cleanly inside the event horizon shadow.
      float horizon = smoothstep(0.95, 1.85, coreDist);
      visibility *= mix(1.0, horizon, uBlackHoleMode);
    }

    // GPU-accelerated interactive gravitational wells (matches src/core/gravity.ts).
    for (int i = 0; i < MAX_WELLS; i++) {
      if (i >= uWellCount) break;
      vec3 wellPos = uWellPos[i];
      vec4 params = uWellParams[i];
      float wStrength = params.x;
      float wRadius = params.y;
      float wIsBH = params.z;

      vec3 toWell = wellPos - pos;
      float dist3 = length(toWell);
      if (dist3 < wRadius && wRadius > 0.001) {
        float normDist = dist3 / wRadius;
        float falloff = (1.0 - normDist) * (1.0 - normDist);
        float distXZ = length(toWell.xz);
        vec2 dir = distXZ > 0.001 ? toWell.xz / distXZ : vec2(1.0, 0.0);
        vec2 tanDir = vec2(-dir.y, dir.x);

        float effStrength = wStrength * mix(1.0, 1.42, wIsBH);
        float pullLimit = min(dist3 * mix(0.68, 0.86, wIsBH), 3.6);
        float pull = min(pullLimit, falloff * effStrength * mix(1.95, 2.8, wIsBH));
        float phase = uTime * mix(1.1, 1.8, wIsBH) * uMotionScale;
        float swirl = falloff * effStrength * mix(1.12, 2.05, wIsBH) * (0.85 + 0.15 * sin(phase + dist3 * 1.4));

        pos.xz += dir * pull + tanDir * swirl;
        pos.y += toWell.y * falloff * mix(0.42, 0.72, wIsBH);

        energyBoost = min(1.5, energyBoost + falloff * effStrength * mix(0.85, 1.35, wIsBH));

        if (wIsBH > 0.5) {
          float hRad = 0.58 + wStrength * 0.12;
          float swallow = smoothstep(hRad * 0.5, hRad * 1.55, dist3);
          visibility = min(visibility, swallow);
        }
      }
    }

    // Mouse-responsive radial displacement and electric cyan energy boost.
    if (uMouseActive > 0.001) {
      vec3 toParticle = pos - uMouseWorld;
      float distXZ = length(toParticle.xz);
      float influence = smoothstep(4.6, 0.0, distXZ) * uMouseActive;

      if (influence > 0.001) {
        vec2 dir = distXZ > 0.001 ? normalize(toParticle.xz) : vec2(1.0, 0.0);
        vec2 tangent = vec2(-dir.y, dir.x);
        float ripple = sin(distXZ * 2.2 - uTime * 4.5) * 0.25 + 0.75;
        pos.xz += (dir * 0.95 + tangent * 0.65) * influence * ripple * 1.15;
        pos.y += sin(uTime * 2.6 + aRandom.x) * influence * 0.42;
        energyBoost = min(1.5, energyBoost + influence * 0.9);
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Subtle organic twinkle driven per particle.
    float twinkle = 0.8 + 0.2 * sin(uTime * aRandom.y * 1.65 + aRandom.x);
    float coreLift = mix(1.0 + (uCoreIntensity - 1.0) * 0.45, 1.0, smoothstep(0.0, 0.45, aRadius));
    // Gently attenuate dense core particles while lifting outer electric-blue/violet spiral arms.
    float centerDamp = mix(0.46, 1.48, smoothstep(0.0, 0.34, aRadius));

    float viewDist = max(2.2, -mvPosition.z);
    float pointSize = uSize * aScale * uPixelRatio * (1.0 + energyBoost * 0.55) * (0.88 + 0.12 * twinkle);
    gl_PointSize = clamp(pointSize * (1.0 / viewDist), 0.85, 19.5);

    vec3 boostedColor = mix(color, vec3(0.58, 0.88, 1.0), min(1.0, energyBoost * 0.68));
    vColor = boostedColor * coreLift * centerDamp * mix(0.35, 1.0, revealEase);
    vTwinkle = twinkle;
    vEnergyBoost = energyBoost;
    vIsBeacon = step(2.18, aScale);
    vVisibility = visibility;
  }
`;

export const galaxyFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vEnergyBoost;
  varying float vIsBeacon;
  varying float vVisibility;

  void main() {
    if (vVisibility <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Tight crisp pinpoint core + delicate luminous halo.
    float core = exp(-d * d * 56.0);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 3.6) * 0.48;

    // Delicate four-point diffraction cross only on larger bright beacon stars.
    float crossX = exp(-abs(uv.y) * 34.0) * exp(-abs(uv.x) * 7.0);
    float crossY = exp(-abs(uv.x) * 34.0) * exp(-abs(uv.y) * 7.0);
    float spike = (crossX + crossY) * 0.28 * vIsBeacon;

    float alpha = clamp((core + halo + spike) * vTwinkle * 0.82 * vVisibility, 0.0, 0.96);
    vec3 finalColor = mix(vColor, vec3(0.92, 0.97, 1.0), core * 0.38 + min(0.35, vEnergyBoost * 0.22));

    gl_FragColor = vec4(finalColor * alpha, alpha);
  }
`;

export const dustVertexShader = /* glsl */ `
  const int MAX_WELLS = 6;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uReveal;
  uniform float uMotionScale;
  uniform float uCoreIntensity;
  uniform float uBlackHoleMode;
  uniform int uWellCount;
  uniform vec3 uWellPos[MAX_WELLS];
  uniform vec4 uWellParams[MAX_WELLS];

  attribute float aScale;
  attribute float aPhase;
  attribute float aAlpha;
  attribute float aRadius;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float radius = length(pos.xz);
    float baseAngle = atan(pos.z, pos.x);
    float speedFactor = mix(1.65, 0.32, smoothstep(0.0, 0.95, aRadius));
    float angle = baseAngle + uTime * 0.048 * speedFactor * uMotionScale * mix(1.0, 1.45, uBlackHoleMode);

    float revealEase = smoothstep(0.0, 1.0, uReveal);
    float revealedRadius = radius * mix(0.32, 1.0, revealEase);
    pos.x = cos(angle) * revealedRadius;
    pos.z = sin(angle) * revealedRadius;
    pos.y += sin(uTime * 0.22 + aPhase) * 0.14 * uMotionScale;

    float visibility = 1.0;
    float energy = 0.0;

    if (uBlackHoleMode > 0.001) {
      float coreDist = length(pos);
      visibility *= mix(1.0, smoothstep(1.05, 2.25, coreDist), uBlackHoleMode);
    }

    for (int i = 0; i < MAX_WELLS; i++) {
      if (i >= uWellCount) break;
      vec3 wellPos = uWellPos[i];
      vec4 params = uWellParams[i];
      float wStrength = params.x;
      float wRadius = params.y;
      float wIsBH = params.z;

      vec3 toWell = wellPos - pos;
      float dist3 = length(toWell);
      if (dist3 < wRadius && wRadius > 0.001) {
        float normDist = dist3 / wRadius;
        float falloff = (1.0 - normDist) * (1.0 - normDist);
        float distXZ = length(toWell.xz);
        vec2 dir = distXZ > 0.001 ? toWell.xz / distXZ : vec2(1.0, 0.0);
        vec2 tanDir = vec2(-dir.y, dir.x);
        float eff = wStrength * mix(1.0, 1.38, wIsBH);
        pos.xz += (dir * 1.45 + tanDir * 1.15) * falloff * eff;
        pos.y += toWell.y * falloff * 0.48;
        energy += falloff * eff * 0.45;
        if (wIsBH > 0.5) {
          visibility = min(visibility, smoothstep(0.6, 1.65, dist3));
        }
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float viewDist = max(2.2, -mvPosition.z);
    gl_PointSize = clamp(uSize * aScale * uPixelRatio * (1.0 / viewDist), 8.0, 165.0);

    float coreBoost = mix(1.0 + (uCoreIntensity - 1.0) * 0.42, 1.18, smoothstep(0.1, 0.55, aRadius));
    vColor = mix(color, vec3(0.45, 0.78, 1.0), min(0.65, energy)) * coreBoost;
    vAlpha = aAlpha * revealEase * visibility * (0.88 + 0.12 * sin(uTime * 0.35 + aPhase));
  }
`;

export const dustFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.002) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Ultra-soft Gaussian falloff for silky overlapping cosmic gas ribbons.
    float cloud = exp(-d * d * 10.5) * smoothstep(0.5, 0.14, d);
    float alpha = cloud * vAlpha;

    gl_FragColor = vec4(vColor * alpha, alpha);
  }
`;

export const starfieldVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMotionScale;

  attribute float aScale;
  attribute float aPhase;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.65 + 0.35 * sin(uTime * 0.85 * uMotionScale + aPhase);
    float viewDist = max(8.0, -mvPosition.z);
    gl_PointSize = clamp(aScale * uPixelRatio * (92.0 / viewDist), 0.7, 5.2);

    vColor = color;
    vTwinkle = twinkle;
  }
`;

export const starfieldFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float glow = exp(-d * d * 18.0);
    float alpha = glow * vTwinkle * 0.85;
    gl_FragColor = vec4(vColor * alpha, alpha);
  }
`;
