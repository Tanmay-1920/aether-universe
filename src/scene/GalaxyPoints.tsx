import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  generateDustBuffers,
  generateGalaxyBuffers,
} from '../core/galaxyMath';
import { QUALITY_CONFIGS } from '../core/deviceTier';
import { MAX_GRAVITY_WELLS } from '../core/gravity';
import {
  createParticleSimState,
  resetParticleSim,
  stepParticleSim,
} from '../core/particlePhysics';
import { useAetherStore } from '../store/useAetherStore';
import { buildLocalXzPlaneInWorld } from '../core/planePlacement';
import {
  dustFragmentShader,
  dustVertexShader,
  galaxyFragmentShader,
  galaxyVertexShader,
} from './shaders/galaxyShaders';
import {
  positionUpdateFragmentShader,
  simGalaxyVertexShader,
  simQuadVertexShader,
  velocityUpdateFragmentShader,
} from './shaders/simulationShaders';

interface GalaxyPointsProps {
  revealRef: React.MutableRefObject<{ value: number }>;
}

const GALAXY_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function createWellUniformVectors(): THREE.Vector3[] {
  return Array.from({ length: MAX_GRAVITY_WELLS }, () => new THREE.Vector3(0, 0, 0));
}

function createWellUniformParams(): THREE.Vector4[] {
  return Array.from({ length: MAX_GRAVITY_WELLS }, () => new THREE.Vector4(0, 1, 0, 0));
}

function detectFloatFboSupport(gl: THREE.WebGLRenderer): boolean {
  try {
    if (!gl.capabilities.isWebGL2) return false;
    const ext = gl.extensions.get('EXT_color_buffer_float');
    return Boolean(ext);
  } catch {
    return false;
  }
}

interface GpuPingPongState {
  texSize: number;
  posRT: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  velRT: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  basePosTex: THREE.DataTexture;
  baseVelTex: THREE.DataTexture;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  quadGeom: THREE.PlaneGeometry;
  quadMesh: THREE.Mesh;
  copyMat: THREE.ShaderMaterial;
  velMat: THREE.ShaderMaterial;
  posMat: THREE.ShaderMaterial;
  readIndex: 0 | 1;
}

const copyFragmentShader = /* glsl */ `
  uniform sampler2D uSource;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(uSource, vUv);
  }
`;

function createFloatRenderTarget(size: number): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(size, size, {
    type: THREE.FloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

function createPackedDataTexture(
  xyz: Float32Array,
  count: number,
  texSize: number
): THREE.DataTexture {
  const data = new Float32Array(texSize * texSize * 4);
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const i4 = i * 4;
    const x = xyz[i3];
    const y = xyz[i3 + 1];
    const z = xyz[i3 + 2];
    data[i4] = x;
    data[i4 + 1] = y;
    data[i4 + 2] = z;
    data[i4 + 3] = Math.hypot(x, y, z);
  }
  const tex = new THREE.DataTexture(data, texSize, texSize, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function seedGpuPingPong(gl: THREE.WebGLRenderer, sim: GpuPingPongState): void {
  const prevTarget = gl.getRenderTarget();
  const prevAutoClear = gl.autoClear;
  gl.autoClear = false;

  sim.quadMesh.material = sim.copyMat;

  sim.copyMat.uniforms.uSource.value = sim.basePosTex;
  gl.setRenderTarget(sim.posRT[0]);
  gl.clear();
  gl.render(sim.scene, sim.camera);
  gl.setRenderTarget(sim.posRT[1]);
  gl.clear();
  gl.render(sim.scene, sim.camera);

  sim.copyMat.uniforms.uSource.value = sim.baseVelTex;
  gl.setRenderTarget(sim.velRT[0]);
  gl.clear();
  gl.render(sim.scene, sim.camera);
  gl.setRenderTarget(sim.velRT[1]);
  gl.clear();
  gl.render(sim.scene, sim.camera);

  sim.readIndex = 0;
  gl.setRenderTarget(prevTarget);
  gl.autoClear = prevAutoClear;
}

function disposeGpuPingPong(sim: GpuPingPongState): void {
  sim.posRT[0].dispose();
  sim.posRT[1].dispose();
  sim.velRT[0].dispose();
  sim.velRT[1].dispose();
  sim.basePosTex.dispose();
  sim.baseVelTex.dispose();
  sim.quadGeom.dispose();
  sim.copyMat.dispose();
  sim.velMat.dispose();
  sim.posMat.dispose();
}

export function GalaxyPoints({ revealRef }: GalaxyPointsProps) {
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const simResetId = useAetherStore((state) => state.simResetId);
  const setPhysicsBackend = useAetherStore((state) => state.setPhysicsBackend);
  const config = QUALITY_CONFIGS[qualityTier];
  const { gl, camera, pointer } = useThree();

  const simTimeRef = useRef(0);
  const blackHoleBlendRef = useRef(0);
  const mouseActiveRef = useRef(0);
  const mouseTargetActiveRef = useRef(0);
  const mouseWorldRef = useRef(new THREE.Vector3(0, 0, 0));
  const hitPointRef = useRef(new THREE.Vector3(0, 0, 0));
  const localPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const invMatrixRef = useRef(new THREE.Matrix4());
  const groupRef = useRef<THREE.Group>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const lastResetIdRef = useRef(simResetId);

  const supportsGpuSim = useMemo(() => detectFloatFboSupport(gl), [gl]);

  useEffect(() => {
    setPhysicsBackend(supportsGpuSim ? 'gpu' : 'cpu');
  }, [supportsGpuSim, setPhysicsBackend]);

  const galaxyBuffers = useMemo(() => {
    return generateGalaxyBuffers({
      count: config.galaxyParticles,
      seed: 42026,
    });
  }, [config.galaxyParticles]);

  const initialSimState = useMemo(() => {
    return createParticleSimState(galaxyBuffers.positions, galaxyBuffers.radii);
  }, [galaxyBuffers]);

  const texSize = useMemo(
    () => Math.ceil(Math.sqrt(Math.max(1, galaxyBuffers.count))),
    [galaxyBuffers.count]
  );

  const galaxyGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    // Clone position buffer for CPU fallback so galaxyBuffers stays immutable.
    const livePositions = new Float32Array(galaxyBuffers.positions);
    geometry.setAttribute('position', new THREE.BufferAttribute(livePositions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(galaxyBuffers.colors, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(galaxyBuffers.scales, 1));
    geometry.setAttribute('aRandom', new THREE.BufferAttribute(galaxyBuffers.attributes, 3));
    geometry.setAttribute('aRadius', new THREE.BufferAttribute(galaxyBuffers.radii, 1));

    const simUvs = new Float32Array(galaxyBuffers.count * 2);
    for (let i = 0; i < galaxyBuffers.count; i++) {
      const col = i % texSize;
      const row = Math.floor(i / texSize);
      simUvs[i * 2] = (col + 0.5) / texSize;
      simUvs[i * 2 + 1] = (row + 0.5) / texSize;
    }
    geometry.setAttribute('aSimUv', new THREE.BufferAttribute(simUvs, 2));
    geometry.computeBoundingSphere();
    return geometry;
  }, [galaxyBuffers, texSize]);

  // CPU fallback simulation state referencing the live BufferAttribute directly for zero-copy updates.
  const cpuSimRef = useRef(initialSimState);
  useEffect(() => {
    cpuSimRef.current = initialSimState;
    if (!supportsGpuSim) {
      const posAttr = galaxyGeometry.getAttribute('position') as THREE.BufferAttribute;
      (posAttr.array as Float32Array).set(initialSimState.positions);
      posAttr.needsUpdate = true;
    }
  }, [initialSimState, galaxyGeometry, supportsGpuSim]);

  // GPU ping-pong simulation pipeline.
  const gpuSim = useMemo<GpuPingPongState | null>(() => {
    if (!supportsGpuSim) return null;

    const basePosTex = createPackedDataTexture(
      initialSimState.basePositions,
      initialSimState.count,
      texSize
    );
    const baseVelTex = createPackedDataTexture(
      initialSimState.baseVelocities,
      initialSimState.count,
      texSize
    );

    const posRT: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [
      createFloatRenderTarget(texSize),
      createFloatRenderTarget(texSize),
    ];
    const velRT: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [
      createFloatRenderTarget(texSize),
      createFloatRenderTarget(texSize),
    ];

    const scene = new THREE.Scene();
    const orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeom = new THREE.PlaneGeometry(2, 2);

    const copyMat = new THREE.ShaderMaterial({
      vertexShader: simQuadVertexShader,
      fragmentShader: copyFragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uSource: { value: basePosTex },
      },
    });

    const velMat = new THREE.ShaderMaterial({
      vertexShader: simQuadVertexShader,
      fragmentShader: velocityUpdateFragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uPrevPosition: { value: posRT[0].texture },
        uPrevVelocity: { value: velRT[0].texture },
        uBaseVelocity: { value: baseVelTex },
        uDt: { value: 0 },
        uBlackHoleMode: { value: 0 },
        uWellCount: { value: 0 },
        uWellPos: { value: createWellUniformVectors() },
        uWellParams: { value: createWellUniformParams() },
      },
    });

    const posMat = new THREE.ShaderMaterial({
      vertexShader: simQuadVertexShader,
      fragmentShader: positionUpdateFragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uPrevPosition: { value: posRT[0].texture },
        uVelocity: { value: velRT[0].texture },
        uBasePosition: { value: basePosTex },
        uDt: { value: 0 },
        uBlackHoleMode: { value: 0 },
        uWellCount: { value: 0 },
        uWellPos: { value: createWellUniformVectors() },
        uWellParams: { value: createWellUniformParams() },
      },
    });

    const quadMesh = new THREE.Mesh(quadGeom, copyMat);
    quadMesh.frustumCulled = false;
    scene.add(quadMesh);

    const state: GpuPingPongState = {
      texSize,
      posRT,
      velRT,
      basePosTex,
      baseVelTex,
      scene,
      camera: orthoCamera,
      quadGeom,
      quadMesh,
      copyMat,
      velMat,
      posMat,
      readIndex: 0,
    };

    seedGpuPingPong(gl, state);
    return state;
  }, [supportsGpuSim, gl, initialSimState, texSize]);

  useEffect(() => {
    return () => {
      if (gpuSim) {
        disposeGpuPingPong(gpuSim);
      }
    };
  }, [gpuSim]);

  const dustGeometry = useMemo(() => {
    const buffers = generateDustBuffers({
      count: config.dustParticles,
      seed: 90017,
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(buffers.scales, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(buffers.phases, 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(buffers.alphas, 1));
    geometry.setAttribute('aRadius', new THREE.BufferAttribute(buffers.radii, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }, [config.dustParticles]);

  const galaxyMaterial = useMemo(() => {
    if (gpuSim) {
      return new THREE.ShaderMaterial({
        vertexShader: simGalaxyVertexShader,
        fragmentShader: galaxyFragmentShader,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uPositionTex: { value: gpuSim.posRT[0].texture },
          uVelocityTex: { value: gpuSim.velRT[0].texture },
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(gl.getPixelRatio(), config.dprCap) },
          uSize: { value: 84.0 },
          uReveal: { value: revealRef.current.value },
          uMotionScale: { value: 1.0 },
          uMouseWorld: { value: new THREE.Vector3(0, 0, 0) },
          uMouseActive: { value: 0.0 },
          uCoreIntensity: { value: 1.0 },
          uBlackHoleMode: { value: 0.0 },
        },
      });
    }

    return new THREE.ShaderMaterial({
      vertexShader: galaxyVertexShader,
      fragmentShader: galaxyFragmentShader,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), config.dprCap) },
        uSize: { value: 84.0 },
        uReveal: { value: revealRef.current.value },
        uMotionScale: { value: 1.0 },
        uMouseWorld: { value: new THREE.Vector3(0, 0, 0) },
        uMouseActive: { value: 0.0 },
        uCoreIntensity: { value: 1.0 },
        uBlackHoleMode: { value: 0.0 },
        uWellCount: { value: 0 },
        uWellPos: { value: createWellUniformVectors() },
        uWellParams: { value: createWellUniformParams() },
        uPhysicsDriven: { value: 1.0 },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, config.dprCap, gpuSim]);

  const dustMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: dustVertexShader,
      fragmentShader: dustFragmentShader,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), config.dprCap) },
        uSize: { value: 124.0 },
        uReveal: { value: revealRef.current.value },
        uMotionScale: { value: 1.0 },
        uCoreIntensity: { value: 1.0 },
        uBlackHoleMode: { value: 0.0 },
        uWellCount: { value: 0 },
        uWellPos: { value: createWellUniformVectors() },
        uWellParams: { value: createWellUniformParams() },
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, config.dprCap]);

  useEffect(() => {
    const domElement = gl.domElement;

    const handlePointerMove = () => {
      mouseTargetActiveRef.current = 1;
    };
    const handlePointerLeave = () => {
      mouseTargetActiveRef.current = 0;
    };
    const handleTouchEnd = () => {
      mouseTargetActiveRef.current = 0;
    };

    domElement.addEventListener('pointermove', handlePointerMove, { passive: true });
    domElement.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    domElement.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      domElement.removeEventListener('pointermove', handlePointerMove);
      domElement.removeEventListener('pointerleave', handlePointerLeave);
      domElement.removeEventListener('touchend', handleTouchEnd);
    };
  }, [gl]);

  useEffect(() => {
    return () => {
      galaxyGeometry.dispose();
    };
  }, [galaxyGeometry]);

  useEffect(() => {
    return () => {
      dustGeometry.dispose();
    };
  }, [dustGeometry]);

  useEffect(() => {
    return () => {
      galaxyMaterial.dispose();
    };
  }, [galaxyMaterial]);

  useEffect(() => {
    return () => {
      dustMaterial.dispose();
    };
  }, [dustMaterial]);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const {
      isPaused,
      reducedMotion,
      rotationSpeed,
      coreIntensity,
      blackHoleMode,
      gravityWells,
      simResetId: liveResetId,
    } = useAetherStore.getState();

    // Handle deterministic simulation reset synchronously.
    if (liveResetId !== lastResetIdRef.current) {
      lastResetIdRef.current = liveResetId;
      simTimeRef.current = 0;
      if (gpuSim) {
        seedGpuPingPong(gl, gpuSim);
        galaxyMaterial.uniforms.uPositionTex.value = gpuSim.posRT[gpuSim.readIndex].texture;
        galaxyMaterial.uniforms.uVelocityTex.value = gpuSim.velRT[gpuSim.readIndex].texture;
      } else {
        resetParticleSim(cpuSimRef.current);
        const posAttr = galaxyGeometry.getAttribute('position') as THREE.BufferAttribute;
        (posAttr.array as Float32Array).set(cpuSimRef.current.positions);
        posAttr.needsUpdate = true;
      }
    }

    const motionScale = reducedMotion ? 0.08 : isPaused ? 0 : rotationSpeed;
    const simDt = clampedDelta * motionScale;
    simTimeRef.current += simDt;

    const targetBh = blackHoleMode ? 1 : 0;
    blackHoleBlendRef.current = reducedMotion
      ? targetBh
      : THREE.MathUtils.lerp(blackHoleBlendRef.current, targetBh, Math.min(1, clampedDelta * 3.8));

    const wellCount = Math.min(gravityWells.length, MAX_GRAVITY_WELLS);

    // Advance persistent particle simulation ONLY when not paused & dt > 0.
    if (simDt > 0) {
      if (gpuSim) {
        const readIdx = gpuSim.readIndex;
        const writeIdx: 0 | 1 = readIdx === 0 ? 1 : 0;

        const vUniforms = gpuSim.velMat.uniforms;
        vUniforms.uPrevPosition.value = gpuSim.posRT[readIdx].texture;
        vUniforms.uPrevVelocity.value = gpuSim.velRT[readIdx].texture;
        vUniforms.uDt.value = simDt;
        vUniforms.uBlackHoleMode.value = blackHoleBlendRef.current;
        vUniforms.uWellCount.value = wellCount;
        const vPosArr = vUniforms.uWellPos.value as THREE.Vector3[];
        const vParamArr = vUniforms.uWellParams.value as THREE.Vector4[];
        for (let i = 0; i < wellCount; i++) {
          const well = gravityWells[i];
          vPosArr[i].set(well.position[0], well.position[1], well.position[2]);
          vParamArr[i].set(well.strength, well.radius, well.isBlackHole ? 1 : 0, 0);
        }

        const pUniforms = gpuSim.posMat.uniforms;
        pUniforms.uPrevPosition.value = gpuSim.posRT[readIdx].texture;
        pUniforms.uVelocity.value = gpuSim.velRT[writeIdx].texture;
        pUniforms.uDt.value = simDt;
        pUniforms.uBlackHoleMode.value = blackHoleBlendRef.current;
        pUniforms.uWellCount.value = wellCount;
        const pPosArr = pUniforms.uWellPos.value as THREE.Vector3[];
        const pParamArr = pUniforms.uWellParams.value as THREE.Vector4[];
        for (let i = 0; i < wellCount; i++) {
          const well = gravityWells[i];
          pPosArr[i].set(well.position[0], well.position[1], well.position[2]);
          pParamArr[i].set(well.strength, well.radius, well.isBlackHole ? 1 : 0, 0);
        }

        const prevTarget = gl.getRenderTarget();
        const prevAutoClear = gl.autoClear;
        gl.autoClear = false;

        // Pass 1: velocity update
        gpuSim.quadMesh.material = gpuSim.velMat;
        gl.setRenderTarget(gpuSim.velRT[writeIdx]);
        gl.clear();
        gl.render(gpuSim.scene, gpuSim.camera);

        // Pass 2: position update using freshly integrated velocity
        gpuSim.quadMesh.material = gpuSim.posMat;
        gl.setRenderTarget(gpuSim.posRT[writeIdx]);
        gl.clear();
        gl.render(gpuSim.scene, gpuSim.camera);

        gl.setRenderTarget(prevTarget);
        gl.autoClear = prevAutoClear;

        gpuSim.readIndex = writeIdx;
        galaxyMaterial.uniforms.uPositionTex.value = gpuSim.posRT[writeIdx].texture;
        galaxyMaterial.uniforms.uVelocityTex.value = gpuSim.velRT[writeIdx].texture;
      } else {
        // Optimised CPU fallback integrator.
        stepParticleSim(cpuSimRef.current, {
          dt: clampedDelta,
          motionScale,
          wells: gravityWells,
          blackHoleMode: blackHoleBlendRef.current > 0.5,
        });
        const posAttr = galaxyGeometry.getAttribute('position') as THREE.BufferAttribute;
        (posAttr.array as Float32Array).set(cpuSimRef.current.positions);
        posAttr.needsUpdate = true;
      }
    }

    const enableMouse = config.enableMouseRipple && !reducedMotion;
    if (enableMouse && mouseTargetActiveRef.current > 0.5) {
      raycasterRef.current.setFromCamera(pointer, camera);
      const group = groupRef.current;
      if (group) {
        group.updateWorldMatrix(true, false);
        buildLocalXzPlaneInWorld(group.matrixWorld, localPlaneRef.current);
        const hit = raycasterRef.current.ray.intersectPlane(
          localPlaneRef.current,
          hitPointRef.current
        );
        if (hit) {
          invMatrixRef.current.copy(group.matrixWorld).invert();
          hitPointRef.current.applyMatrix4(invMatrixRef.current);
          hitPointRef.current.y = 0;
          mouseWorldRef.current.lerp(hitPointRef.current, Math.min(1, clampedDelta * 7.5));
        }
      } else {
        const hit = raycasterRef.current.ray.intersectPlane(
          GALAXY_PLANE,
          hitPointRef.current
        );
        if (hit) {
          mouseWorldRef.current.lerp(hitPointRef.current, Math.min(1, clampedDelta * 7.5));
        }
      }
    }

    const desiredActive = enableMouse ? mouseTargetActiveRef.current : 0;
    mouseActiveRef.current = THREE.MathUtils.lerp(
      mouseActiveRef.current,
      desiredActive,
      Math.min(1, clampedDelta * 4.5)
    );

    const pixelRatio = Math.min(gl.getPixelRatio(), config.dprCap);
    const reveal = revealRef.current.value;

    const gUniforms = galaxyMaterial.uniforms;
    const dUniforms = dustMaterial.uniforms;

    gUniforms.uTime.value = simTimeRef.current;
    gUniforms.uPixelRatio.value = pixelRatio;
    gUniforms.uReveal.value = reveal;
    gUniforms.uMotionScale.value = reducedMotion ? 0.15 : 1.0;
    gUniforms.uMouseWorld.value.copy(mouseWorldRef.current);
    gUniforms.uMouseActive.value = mouseActiveRef.current;
    gUniforms.uCoreIntensity.value = coreIntensity;
    gUniforms.uBlackHoleMode.value = blackHoleBlendRef.current;

    if (!gpuSim) {
      // Static deflection is disabled on CPU path because persistent physics owns positions.
      gUniforms.uWellCount.value = 0;
      gUniforms.uPhysicsDriven.value = 1.0;
    }

    dUniforms.uTime.value = simTimeRef.current;
    dUniforms.uPixelRatio.value = pixelRatio;
    dUniforms.uReveal.value = reveal;
    dUniforms.uMotionScale.value = reducedMotion ? 0.15 : 1.0;
    dUniforms.uCoreIntensity.value = coreIntensity;
    dUniforms.uBlackHoleMode.value = blackHoleBlendRef.current;
    dUniforms.uWellCount.value = wellCount;

    const dPosArr = dUniforms.uWellPos.value as THREE.Vector3[];
    const dParamArr = dUniforms.uWellParams.value as THREE.Vector4[];
    for (let i = 0; i < wellCount; i++) {
      const well = gravityWells[i];
      dPosArr[i].set(well.position[0], well.position[1], well.position[2]);
      dParamArr[i].set(well.strength, well.radius, well.isBlackHole ? 1 : 0, 0);
    }
  });

  return (
    <group ref={groupRef} name="aether-galaxy">
      <points
        name="galaxy-dust"
        geometry={dustGeometry}
        material={dustMaterial}
        frustumCulled={false}
        renderOrder={1}
      />
      <points
        name="galaxy-stars"
        geometry={galaxyGeometry}
        material={galaxyMaterial}
        frustumCulled={false}
        renderOrder={2}
      />
    </group>
  );
}
