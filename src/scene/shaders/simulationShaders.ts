export const simQuadVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const velocityUpdateFragmentShader = /* glsl */ `
  const int MAX_WELLS = 6;
  const float GALACTIC_CORE_MASS = 5.4;
  const float GALACTIC_SOFTENING = 3.2;
  const float WELL_GRAVITY_CONSTANT = 9.5;
  const float WELL_SOFTENING = 1.15;
  const float MAX_SPEED = 11.5;
  const float MAX_SIM_RADIUS = 28.0;

  uniform sampler2D uPrevPosition;
  uniform sampler2D uPrevVelocity;
  uniform sampler2D uBaseVelocity;
  uniform float uDt;
  uniform float uBlackHoleMode;
  uniform int uWellCount;
  uniform vec3 uWellPos[MAX_WELLS];
  uniform vec4 uWellParams[MAX_WELLS]; // x=strength, y=radius, z=isBlackHole, w=reserved

  varying vec2 vUv;

  void main() {
    vec4 posData = texture2D(uPrevPosition, vUv);
    vec4 velData = texture2D(uPrevVelocity, vUv);
    vec4 baseVel = texture2D(uBaseVelocity, vUv);

    vec3 pos = posData.xyz;
    vec3 vel = velData.xyz;

    // Central galactic potential (matches src/core/particlePhysics.ts).
    float coreMassEff = mix(GALACTIC_CORE_MASS, GALACTIC_CORE_MASS * 2.15, uBlackHoleMode);
    float coreSoft = mix(GALACTIC_SOFTENING, 1.85, uBlackHoleMode);
    float coreR2 = dot(pos, pos);
    float coreDist = sqrt(coreR2);
    float coreDenom = pow(coreR2 + coreSoft * coreSoft, 1.5);
    float coreFactor = -coreMassEff / max(0.0001, coreDenom);

    vec3 accel = vec3(
      pos.x * coreFactor,
      pos.y * coreFactor * mix(1.65, 1.9, uBlackHoleMode),
      pos.z * coreFactor
    );

    bool swallowed = uBlackHoleMode > 0.5 && coreDist < 1.08;

    // Superpose continuous Newtonian/Plummer acceleration from active gravity wells.
    for (int i = 0; i < MAX_WELLS; i++) {
      if (i >= uWellCount) break;
      vec3 wellPos = uWellPos[i];
      vec4 params = uWellParams[i];
      float wStrength = params.x;
      float wRadius = params.y;
      float wIsBH = params.z;

      vec3 toWell = wellPos - pos;
      float r2 = dot(toWell, toWell);
      float dist = sqrt(r2);
      float outerCutoff = max(wRadius * 1.85, 6.0);
      if (dist >= outerCutoff) continue;

      float mass = wStrength * WELL_GRAVITY_CONSTANT * mix(1.0, 1.58, wIsBH);
      float soft = mix(WELL_SOFTENING, WELL_SOFTENING * 0.78, wIsBH);

      float envelope = 1.0;
      if (dist > wRadius) {
        float u = (dist - wRadius) / max(0.001, outerCutoff - wRadius);
        float c = clamp(1.0 - u, 0.0, 1.0);
        envelope = c * c * (3.0 - 2.0 * c);
      }

      float denom = pow(r2 + soft * soft, 1.5);
      float factor = (mass * envelope) / max(0.0001, denom);

      accel.x += toWell.x * factor;
      accel.y += toWell.y * factor * mix(1.1, 1.35, wIsBH);
      accel.z += toWell.z * factor;

      // Frame-dragging swirl close to black holes.
      if (wIsBH > 0.5 && dist < wRadius && dist > 0.05) {
        float normDist = dist / wRadius;
        float drag = (1.0 - normDist) * (1.0 - normDist) * wStrength * 0.9;
        float invXZ = 1.0 / max(0.25, length(toWell.xz));
        accel.x += -toWell.z * invXZ * drag;
        accel.z += toWell.x * invXZ * drag;
      }

      if (wIsBH > 0.5 && dist < 0.52 + wStrength * 0.1) {
        swallowed = true;
      }
    }

    // Symplectic semi-implicit Euler velocity update.
    vel += accel * uDt;

    float speed = length(vel);
    if (speed > MAX_SPEED) {
      vel *= MAX_SPEED / speed;
      speed = MAX_SPEED;
    }

    vel.y *= 1.0 - min(0.25, uDt * 0.35);

    float outOfBounds = step(MAX_SIM_RADIUS, length(pos.xz));
    if (swallowed || outOfBounds > 0.5 || !(speed >= 0.0)) {
      vel = baseVel.xyz;
      speed = length(vel);
    }

    gl_FragColor = vec4(vel, speed);
  }
`;

export const positionUpdateFragmentShader = /* glsl */ `
  const int MAX_WELLS = 6;
  const float MAX_SIM_RADIUS = 28.0;

  uniform sampler2D uPrevPosition;
  uniform sampler2D uVelocity;
  uniform sampler2D uBasePosition;
  uniform float uDt;
  uniform float uBlackHoleMode;
  uniform int uWellCount;
  uniform vec3 uWellPos[MAX_WELLS];
  uniform vec4 uWellParams[MAX_WELLS];

  varying vec2 vUv;

  void main() {
    vec4 prevPos = texture2D(uPrevPosition, vUv);
    vec4 velData = texture2D(uVelocity, vUv);
    vec4 basePos = texture2D(uBasePosition, vUv);

    vec3 pos = prevPos.xyz + velData.xyz * uDt;

    float energy = 0.0;
    bool swallowed = uBlackHoleMode > 0.5 && length(pos) < 1.08;

    if (uBlackHoleMode > 0.5) {
      float cd = length(pos);
      if (cd < 5.6) {
        float t = 1.0 - cd / 5.6;
        energy = max(energy, t * t * 0.95);
      }
    }

    for (int i = 0; i < MAX_WELLS; i++) {
      if (i >= uWellCount) break;
      vec3 wellPos = uWellPos[i];
      vec4 params = uWellParams[i];
      float wStrength = params.x;
      float wRadius = params.y;
      float wIsBH = params.z;

      float dist = length(wellPos - pos);
      if (dist < wRadius && wRadius > 0.001) {
        float norm = 1.0 - dist / wRadius;
        energy = min(1.6, energy + norm * norm * wStrength * mix(0.78, 1.25, wIsBH));
      }
      if (wIsBH > 0.5 && dist < 0.52 + wStrength * 0.1) {
        swallowed = true;
      }
    }

    float rXZ = length(pos.xz);
    if (swallowed || rXZ > MAX_SIM_RADIUS || !(rXZ >= 0.0)) {
      pos = basePos.xyz;
      energy = 0.0;
    }

    gl_FragColor = vec4(pos, energy);
  }
`;

export const simGalaxyVertexShader = /* glsl */ `
  uniform sampler2D uPositionTex;
  uniform sampler2D uVelocityTex;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uReveal;
  uniform float uMotionScale;
  uniform vec3 uMouseWorld;
  uniform float uMouseActive;
  uniform float uCoreIntensity;
  uniform float uBlackHoleMode;

  attribute float aScale;
  attribute vec3 aRandom;
  attribute float aRadius;
  attribute vec2 aSimUv;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vEnergyBoost;
  varying float vIsBeacon;
  varying float vVisibility;

  void main() {
    vec4 posData = texture2D(uPositionTex, aSimUv);
    vec4 velData = texture2D(uVelocityTex, aSimUv);
    vec3 pos = posData.xyz;
    float simEnergy = posData.w;
    float speed = velData.w;

    // Smooth radial reveal during the intro fly-in.
    float revealEase = smoothstep(0.0, 1.0, uReveal);
    pos.xz *= mix(0.28, 1.0, revealEase);

    // Subtle organic vertical shimmer.
    pos.y += sin(uTime * 0.45 * aRandom.y + aRandom.x) * (0.03 + aRadius * 0.08) * uMotionScale;

    float speedBoost = smoothstep(1.2, 5.0, speed) * 0.65;
    float energyBoost = min(1.5, simEnergy + speedBoost);
    float visibility = 1.0;

    if (uBlackHoleMode > 0.001) {
      float coreDist = length(pos);
      float horizon = smoothstep(0.95, 1.85, coreDist);
      visibility *= mix(1.0, horizon, uBlackHoleMode);
    }

    // Mouse-responsive ripple matching Milestone 1/2 feel.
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

    float twinkle = 0.8 + 0.2 * sin(uTime * aRandom.y * 1.65 + aRandom.x);
    float coreLift = mix(1.0 + (uCoreIntensity - 1.0) * 0.45, 1.0, smoothstep(0.0, 0.45, aRadius));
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
