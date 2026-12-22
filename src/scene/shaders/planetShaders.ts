const NOISE_GLSL = /* glsl */ `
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
    float amp = 0.52;
    float freq = 1.0;
    for (int i = 0; i < 5; i++) {
      value += amp * noise3(p * freq);
      p = p * 2.03 + vec3(17.1, -9.2, 5.7);
      amp *= 0.5;
    }
    return value;
  }

  float ridgedFbm(vec3 p) {
    float value = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
      value += n * n * amp;
      p = p * 2.12 + vec3(7.3, 13.7, -4.1);
      amp *= 0.48;
    }
    return value;
  }

  // Procedural spherical crater mask using cellular distance approximation.
  float craterField(vec3 p, float scale) {
    vec3 q = p * scale;
    vec3 i = floor(q);
    vec3 f = fract(q);
    float minD = 1.0;
    for (int z = -1; z <= 1; z++) {
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec3 g = vec3(float(x), float(y), float(z));
          vec3 rnd = vec3(
            hash31(i + g + 1.3),
            hash31(i + g + 7.9),
            hash31(i + g + 19.4)
          );
          vec3 diff = g + rnd * 0.72 - f;
          minD = min(minD, dot(diff, diff));
        }
      }
    }
    float d = sqrt(minD);
    // Crisp bowl depression + raised rim collar.
    float bowl = smoothstep(0.05, 0.34, d) - 1.0;
    float rim = exp(-pow((d - 0.36) * 9.0, 2.0)) * 0.35;
    return bowl * 0.38 + rim;
  }
`;

export const planetVertexShader = /* glsl */ `
  uniform float uSeed;
  uniform float uTerrainScale;
  uniform float uContinentHeight;
  uniform float uOceanLevel;
  uniform int uPlanetType;

  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${NOISE_GLSL}

  void main() {
    vec3 dir = normalize(position);
    vec3 displaced = position;

    // Subtle geometric relief displacement for silhouette realism (kept calm for gas giants).
    if (uPlanetType != 4) {
      vec3 seedOff = vec3(uSeed * 0.017, uSeed * 0.031, uSeed * 0.011);
      float h = fbm(dir * uTerrainScale + seedOff);
      float relief = max(0.0, h - uOceanLevel * 0.85) * uContinentHeight * 0.042;
      displaced += dir * relief;
    }

    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vLocalPos = dir;
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const planetFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uTerrainScale;
  uniform float uContinentHeight;
  uniform float uOceanLevel;
  uniform int uPlanetType; // 0=terrestrial, 1=ocean, 2=volcanic, 3=frozen, 4=gas-giant
  uniform vec3 uLightDir;
  uniform vec3 uAtmoColor;
  uniform float uAtmoIntensity;

  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${NOISE_GLSL}

  float sampleElevation(vec3 dir, vec3 seedOff) {
    float base = fbm(dir * uTerrainScale + seedOff);
    float ridge = ridgedFbm(dir * uTerrainScale * 2.15 + seedOff * 1.4);
    float h = mix(base, base * 0.65 + ridge * 0.52, uContinentHeight);

    if (uPlanetType == 2 || uPlanetType == 3) {
      // Volcanic & frozen worlds carry prominent impact craters.
      h += craterField(dir + seedOff * 0.1, 4.6) * (0.28 + uContinentHeight * 0.35);
    } else if (uPlanetType == 0) {
      // Occasional subtle highland craters.
      h += craterField(dir + seedOff * 0.1, 6.2) * 0.08 * uContinentHeight;
    }
    return h;
  }

  void main() {
    vec3 dir = normalize(vLocalPos);
    vec3 seedOff = vec3(uSeed * 0.017, uSeed * 0.031, uSeed * 0.011);
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uLightDir);

    float lat = abs(dir.y);
    vec3 albedo = vec3(0.1);
    vec3 emissive = vec3(0.0);
    float specStrength = 0.12;
    float specPower = 24.0;
    float bumpAmount = 0.0;

    if (uPlanetType == 4) {
      // Gas Giant: swirling zonal jet bands + Great-Storm vortex.
      float warp = fbm(dir * uTerrainScale * 1.1 + seedOff + vec3(uTime * 0.015, 0.0, 0.0)) * 2.2;
      float bandCoord = dir.y * (7.0 + uTerrainScale * 2.4) + warp * (0.9 + uContinentHeight * 1.1);
      float bands = sin(bandCoord * 3.14159) * 0.5 + 0.5;
      float fineBands = fbm(vec3(dir.x * 2.5 + uTime * 0.02, bandCoord * 1.6, dir.z * 2.5) + seedOff);

      // Signature oval storm vortex.
      vec3 stormCenter = normalize(vec3(0.42, 0.22, 0.88));
      vec3 dStorm = dir - stormCenter;
      float stormDist = length(vec2(dStorm.x * 1.0, dStorm.y * 2.2));
      float storm = smoothstep(0.28, 0.04, stormDist);

      vec3 cDeep = vec3(0.09, 0.11, 0.28);
      vec3 cIndigo = vec3(0.26, 0.28, 0.62);
      vec3 cCyan = vec3(0.24, 0.62, 0.86);
      vec3 cViolet = vec3(0.56, 0.34, 0.78);
      vec3 cCream = vec3(0.76, 0.78, 0.94);

      albedo = mix(cDeep, cIndigo, bands);
      albedo = mix(albedo, mix(cCyan, cViolet, uOceanLevel), smoothstep(0.32, 0.76, fineBands));
      albedo = mix(albedo, cCream, smoothstep(0.72, 0.96, bands * fineBands * 1.25));
      albedo = mix(albedo, vec3(0.86, 0.56, 0.98), storm * 0.78);
      specStrength = 0.08;
      bumpAmount = fineBands * 0.15;
    } else {
      float elev = sampleElevation(dir, seedOff);

      // Approximate tangent-space slope from slight finite difference for crisp relief lighting.
      vec3 epsX = normalize(dir + vec3(0.015, 0.0, 0.0));
      vec3 epsY = normalize(dir + vec3(0.0, 0.015, 0.0));
      float ex = sampleElevation(epsX, seedOff);
      float ey = sampleElevation(epsY, seedOff);
      bumpAmount = elev;
      vec3 perturb = normalize(N + vec3(elev - ex, elev - ey, (ex - ey) * 0.5) * (3.8 * uContinentHeight));

      if (uPlanetType == 0) {
        // Terrestrial: oceans, turquoise shelves, emerald/olive lowlands, granite peaks, polar caps.
        float sea = uOceanLevel;
        float polarIce = smoothstep(0.74 - uContinentHeight * 0.08, 0.92, lat + (elev - 0.5) * 0.16);

        if (elev < sea) {
          float depth = clamp((sea - elev) / max(0.05, sea), 0.0, 1.0);
          albedo = mix(vec3(0.11, 0.58, 0.74), vec3(0.03, 0.11, 0.28), smoothstep(0.0, 0.65, depth));
          specStrength = 0.58;
          specPower = 48.0;
        } else {
          float landH = clamp((elev - sea) / max(0.12, 1.0 - sea), 0.0, 1.0);
          N = normalize(mix(N, perturb, 0.85));
          vec3 coast = vec3(0.72, 0.68, 0.54);
          vec3 forest = vec3(0.12, 0.36, 0.28);
          vec3 highland = vec3(0.28, 0.32, 0.38);
          vec3 peak = vec3(0.84, 0.90, 0.98);

          albedo = mix(coast, forest, smoothstep(0.0, 0.14, landH));
          albedo = mix(albedo, highland, smoothstep(0.35, 0.68, landH));
          albedo = mix(albedo, peak, smoothstep(0.72, 0.92, landH));
          specStrength = 0.08;
        }
        albedo = mix(albedo, vec3(0.86, 0.93, 1.0), polarIce);
      } else if (uPlanetType == 1) {
        // Ocean world: vast luminous sapphire seas + turquoise reefs & tiny volcanic islands.
        float sea = uOceanLevel;
        if (elev < sea) {
          float depth = clamp((sea - elev) / max(0.05, sea), 0.0, 1.0);
          float current = fbm(dir * 4.2 + seedOff + vec3(uTime * 0.02, 0.0, 0.0));
          albedo = mix(vec3(0.14, 0.78, 0.88), vec3(0.02, 0.14, 0.36), smoothstep(0.0, 0.7, depth));
          albedo += vec3(0.04, 0.14, 0.18) * current * (1.0 - depth * 0.6);
          specStrength = 0.82;
          specPower = 64.0;
        } else {
          float islandH = clamp((elev - sea) / 0.28, 0.0, 1.0);
          N = normalize(mix(N, perturb, 0.9));
          albedo = mix(vec3(0.62, 0.72, 0.68), vec3(0.16, 0.42, 0.36), smoothstep(0.0, 0.55, islandH));
          specStrength = 0.1;
        }
        float polar = smoothstep(0.82, 0.96, lat);
        albedo = mix(albedo, vec3(0.82, 0.94, 1.0), polar * 0.78);
      } else if (uPlanetType == 2) {
        // Volcanic: dark obsidian basalt + glowing molten magma fissures & calderas.
        N = normalize(mix(N, perturb, 0.95));
        float fissureNoise = ridgedFbm(dir * uTerrainScale * 3.1 + seedOff * 2.0);
        float lavaMask = smoothstep(uOceanLevel + 0.06, uOceanLevel - 0.12, elev)
          + smoothstep(0.76, 0.92, fissureNoise) * 0.85;
        lavaMask = clamp(lavaMask, 0.0, 1.0);

        vec3 basalt = mix(vec3(0.07, 0.06, 0.10), vec3(0.22, 0.17, 0.22), clamp(elev, 0.0, 1.0));
        vec3 magma = mix(vec3(0.92, 0.18, 0.08), vec3(1.0, 0.68, 0.16), smoothstep(0.35, 0.9, lavaMask));
        albedo = mix(basalt, magma, lavaMask * 0.65);
        emissive = magma * lavaMask * (1.25 + 0.18 * sin(uTime * 1.4 + fissureNoise * 8.0));
        specStrength = 0.22;
        specPower = 32.0;
      } else if (uPlanetType == 3) {
        // Frozen: glacial cyan sheets, deep cobalt cryo-fractures, crisp frost highlights.
        N = normalize(mix(N, perturb, 0.92));
        float crack = smoothstep(0.72, 0.91, ridgedFbm(dir * uTerrainScale * 3.4 + seedOff));
        vec3 deepIce = vec3(0.14, 0.34, 0.58);
        vec3 frost = vec3(0.74, 0.90, 0.99);
        vec3 snow = vec3(0.90, 0.96, 1.0);

        albedo = mix(deepIce, frost, smoothstep(uOceanLevel * 0.6, uOceanLevel + 0.35, elev));
        albedo = mix(albedo, snow, smoothstep(0.68, 0.92, elev + lat * 0.22));
        albedo = mix(albedo, vec3(0.10, 0.24, 0.48), crack * 0.72);
        specStrength = 0.52;
        specPower = 44.0;
      }
    }

    // Dynamic star illumination with cinematic soft terminator.
    float NdotL = dot(N, L);
    float diffuse = smoothstep(-0.14, 0.95, NdotL);
    float ambient = 0.065;

    // Blinn-Phong specular glint from the central star.
    vec3 H = normalize(L + V);
    float spec = pow(max(0.0, dot(N, H)), specPower) * specStrength * smoothstep(0.0, 0.35, NdotL);

    // Subtle atmospheric Fresnel rim glow weighted toward the star-lit limb.
    float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);
    float rimLight = fresnel * smoothstep(-0.35, 0.65, NdotL) * uAtmoIntensity * 0.85;

    vec3 starTint = vec3(0.96, 0.98, 1.0);
    vec3 color = albedo * (ambient + diffuse * 1.12) * starTint
      + spec * starTint
      + uAtmoColor * rimLight
      + emissive * (0.68 + 0.32 * (1.0 - diffuse));

    // Tiny micro-contrast lift to avoid muddy shadows.
    color += vec3(0.01, 0.015, 0.03) * (1.0 - diffuse) * bumpAmount;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const cloudVertexShader = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vLocalPos = normalize(position);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const cloudFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uCoverage;
  uniform vec3 uLightDir;
  uniform vec3 uTint;

  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${NOISE_GLSL}

  void main() {
    if (uCoverage <= 0.01) discard;
    vec3 dir = normalize(vLocalPos);
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uLightDir);

    vec3 warp = vec3(uTime * 0.018, 0.0, -uTime * 0.012);
    vec3 p = dir * 2.8 + vec3(uSeed * 0.023, uSeed * 0.011, 0.0) + warp;
    float c1 = fbm(p);
    float c2 = fbm(p * 2.1 + vec3(c1 * 1.3));
    float density = smoothstep(1.0 - uCoverage * 0.92, 1.02 - uCoverage * 0.32, c2);
    if (density <= 0.01) discard;

    float lit = smoothstep(-0.18, 0.85, dot(N, L));
    vec3 col = mix(uTint * 0.14, uTint, lit);
    float alpha = density * (0.28 + 0.56 * lit) * min(1.0, uCoverage * 1.15);

    gl_FragColor = vec4(col, alpha);
  }
`;

export const atmosphereVertexShader = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const atmosphereFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform vec3 uLightDir;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uLightDir);

    // BackSide shell rim scattering glow.
    float viewDot = max(0.0, dot(-N, V));
    float rim = pow(clamp(0.72 - viewDot, 0.0, 1.0), 2.8);
    float sunFactor = smoothstep(-0.4, 0.72, dot(N, L));

    float alpha = rim * (0.25 + 0.75 * sunFactor) * uIntensity * 0.82;
    gl_FragColor = vec4(uColor * alpha * 1.35, alpha);
  }
`;

export const ringVertexShader = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    vLocalPos = position;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const ringFragmentShader = /* glsl */ `
  uniform float uInnerRadius;
  uniform float uOuterRadius;
  uniform float uOpacity;
  uniform float uSeed;
  uniform vec3 uColor;
  uniform vec3 uLightDir;
  uniform float uPlanetRadius;

  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    float r = length(vLocalPos.xy);
    float t = clamp((r - uInnerRadius) / max(0.01, uOuterRadius - uInnerRadius), 0.0, 1.0);

    // Soft outer & inner ring edge feathering.
    float edge = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.90, t);

    // Multi-frequency Cassini-style divisions and fine icy ringlets.
    float bands = 0.58
      + 0.24 * sin(t * 42.0 + uSeed * 0.07)
      + 0.14 * sin(t * 98.0 - uSeed * 0.03)
      + 0.08 * sin(t * 175.0);
    float cassiniGap = 1.0 - smoothstep(0.035, 0.0, abs(t - 0.58)) * 0.78;
    float innerGap = 1.0 - smoothstep(0.022, 0.0, abs(t - 0.24)) * 0.52;

    float density = clamp(bands * cassiniGap * innerGap, 0.0, 1.0);

    // Subtle color gradient across inner dust -> bright ice -> faint outer skirt.
    vec3 col = mix(uColor * 0.72, mix(uColor, vec3(0.92, 0.96, 1.0), 0.42), sin(t * 3.14159));

    // Accurate planetary shadow cast onto the far side of the ring plane.
    vec3 L = normalize(uLightDir);
    float proj = dot(vWorldPos, L);
    float shadow = 1.0;
    if (proj < 0.0) {
      vec3 perp = vWorldPos - L * proj;
      float distFromAxis = length(perp);
      shadow = smoothstep(uPlanetRadius * 0.88, uPlanetRadius * 1.06, distFromAxis);
    }

    float lit = 0.14 + 0.86 * shadow;
    float alpha = edge * density * uOpacity;
    if (alpha <= 0.01) discard;

    gl_FragColor = vec4(col * lit, alpha);
  }
`;
