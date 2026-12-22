import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { QUALITY_CONFIGS } from '../core/deviceTier';
import { INTRO_START_CAMERA } from '../core/cameraPresets';
import { NEBULA_THEMES } from '../core/explorer';
import { GALAXY_TILT_EULER } from '../core/planePlacement';
import { useAetherStore } from '../store/useAetherStore';
import { CameraRig } from './CameraRig';
import { DeepStarfield } from './DeepStarfield';
import { GalacticCore } from './GalacticCore';
import { GalaxyPoints } from './GalaxyPoints';
import { GalaxySectorsLayer } from './GalaxySectorsLayer';
import { GravityWellsLayer } from './GravityWellsLayer';
import { HyperspaceLayer } from './HyperspaceLayer';
import { NebulaBackdrop } from './NebulaBackdrop';
import { OrbitalTrailsLayer } from './OrbitalTrailsLayer';
import { PlanetForgeScene } from './PlanetForgeScene';
import { UniverseEditorScene } from './UniverseEditorScene';

interface GalaxySceneProps {
  onContextLost: () => void;
}

export function GalaxyScene({ onContextLost }: GalaxySceneProps) {
  const qualityTier = useAetherStore((state) => state.qualityTier);
  const appMode = useAetherStore((state) => state.appMode);
  const placementMode = useAetherStore((state) => state.placementMode);
  const nebulaTheme = useAetherStore((state) => state.nebulaTheme);
  const setSceneReady = useAetherStore((state) => state.setSceneReady);
  const reducedMotion = useAetherStore((state) => state.reducedMotion);
  const config = QUALITY_CONFIGS[qualityTier];
  const activeTheme = NEBULA_THEMES[nebulaTheme];

  const revealRef = useRef({ value: reducedMotion ? 1 : 0.08 });
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const [contextRestoredCount, setContextRestoredCount] = useState(0);

  const handleCreated = useCallback(
    ({
      gl,
      scene,
      camera,
    }: {
      gl: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.Camera;
    }) => {
      const dom = gl.domElement;
      canvasElRef.current = dom;
      dom.setAttribute('aria-label', 'Interactive 3D spiral galaxy canvas');
      dom.setAttribute('role', 'img');

      cleanupListenersRef.current?.();

      const handleLost = (event: Event) => {
        event.preventDefault();
        onContextLost();
      };
      const handleRestored = () => {
        setContextRestoredCount((c) => c + 1);
      };
      const handleCapture = () => {
        try {
          gl.render(scene, camera);
          const dataUrl = dom.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = `aether-capture-${Date.now()}.png`;
          link.href = dataUrl;
          link.click();
        } catch {
          // Gracefully ignore tainted/unsupported canvas export.
        }
      };

      dom.addEventListener('webglcontextlost', handleLost, false);
      dom.addEventListener('webglcontextrestored', handleRestored, false);
      window.addEventListener('aether:capture-screenshot', handleCapture);

      cleanupListenersRef.current = () => {
        dom.removeEventListener('webglcontextlost', handleLost, false);
        dom.removeEventListener('webglcontextrestored', handleRestored, false);
        window.removeEventListener('aether:capture-screenshot', handleCapture);
      };

      // Wait one animation frame so shaders compile and first frame draws before revealing HUD.
      requestAnimationFrame(() => {
        setSceneReady(true);
      });
    },
    [onContextLost, setSceneReady]
  );

  useEffect(() => {
    return () => {
      cleanupListenersRef.current?.();
      cleanupListenersRef.current = null;
    };
  }, []);

  return (
    <div
      className={`aether-canvas-shell${placementMode !== 'none' ? ' is-placing' : ''}`}
      data-context-gen={contextRestoredCount}
    >
      <Canvas
        dpr={[1, config.dprCap]}
        camera={{
          position: INTRO_START_CAMERA.position,
          fov: INTRO_START_CAMERA.fov,
          near: 0.1,
          far: 320,
        }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.96,
        }}
        onCreated={handleCreated}
      >
        <color attach="background" args={[activeTheme.bgHex]} />
        <fogExp2 attach="fog" args={[activeTheme.fogHex, 0.0082]} />

        <NebulaBackdrop />
        <DeepStarfield />
        <HyperspaceLayer />

        {appMode === 'galaxy' ? (
          <>
            <group rotation={[GALAXY_TILT_EULER[0], GALAXY_TILT_EULER[1], GALAXY_TILT_EULER[2]]} name="galaxy-tilt">
              <GalacticCore revealRef={revealRef} />
              <GalaxyPoints revealRef={revealRef} />
              <OrbitalTrailsLayer revealRef={revealRef} />
              <GalaxySectorsLayer />
              <GravityWellsLayer />
            </group>

            <CameraRig revealRef={revealRef} />
          </>
        ) : appMode === 'forge' ? (
          <PlanetForgeScene />
        ) : (
          <UniverseEditorScene />
        )}
      </Canvas>
    </div>
  );
}
