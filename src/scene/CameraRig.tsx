import { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useThree, useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  getPresetById,
  getResponsiveCameraPosition,
  INTRO_START_CAMERA,
} from '../core/cameraPresets';
import { getSectorById } from '../core/sectors';
import { useAetherStore } from '../store/useAetherStore';

interface CameraRigProps {
  revealRef: React.MutableRefObject<{ value: number }>;
}

export function CameraRig({ revealRef }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const hasPlayedIntroRef = useRef(false);
  const activeTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const cinematicAngleRef = useRef(0);

  const cameraPreset = useAetherStore((state) => state.cameraPreset);
  const activeSectorId = useAetherStore((state) => state.activeSectorId);
  const cameraTransitionId = useAetherStore((state) => state.cameraTransitionId);
  const reducedMotion = useAetherStore((state) => state.reducedMotion);
  const setIntroComplete = useAetherStore((state) => state.setIntroComplete);

  const killActiveTween = () => {
    if (activeTimelineRef.current) {
      activeTimelineRef.current.kill();
      activeTimelineRef.current = null;
    }
  };

  // Cinematic introduction animation (or immediate frame if reduced motion is preferred).
  useEffect(() => {
    if (hasPlayedIntroRef.current) return;
    hasPlayedIntroRef.current = true;

    const overview = getPresetById('overview');
    const aspect = size.width / Math.max(1, size.height);
    const targetPos = getResponsiveCameraPosition(overview.position, aspect);
    const perspectiveCamera = camera as THREE.PerspectiveCamera;

    if (reducedMotion) {
      revealRef.current.value = 1;
      camera.position.set(...targetPos);
      perspectiveCamera.fov = overview.fov;
      perspectiveCamera.updateProjectionMatrix();
      if (controlsRef.current) {
        controlsRef.current.target.set(...overview.target);
        controlsRef.current.update();
      }
      setIntroComplete(true);
      return;
    }

    revealRef.current.value = 0.08;
    camera.position.set(...INTRO_START_CAMERA.position);
    perspectiveCamera.fov = INTRO_START_CAMERA.fov;
    perspectiveCamera.updateProjectionMatrix();
    if (controlsRef.current) {
      controlsRef.current.target.set(...INTRO_START_CAMERA.target);
      controlsRef.current.update();
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setIntroComplete(true);
        activeTimelineRef.current = null;
      },
    });

    tl.to(
      revealRef.current,
      {
        value: 1,
        duration: 2.35,
        ease: 'power2.out',
      },
      0
    );

    tl.to(
      camera.position,
      {
        x: targetPos[0],
        y: targetPos[1],
        z: targetPos[2],
        duration: 2.9,
        ease: 'power3.out',
      },
      0
    );

    tl.to(
      perspectiveCamera,
      {
        fov: overview.fov,
        duration: 2.6,
        ease: 'power2.out',
        onUpdate: () => {
          perspectiveCamera.updateProjectionMatrix();
        },
      },
      0
    );

    if (controlsRef.current) {
      tl.to(
        controlsRef.current.target,
        {
          x: overview.target[0],
          y: overview.target[1],
          z: overview.target[2],
          duration: 2.5,
          ease: 'power3.out',
          onUpdate: () => {
            controlsRef.current?.update();
          },
        },
        0
      );
    }

    activeTimelineRef.current = tl;

    return () => {
      killActiveTween();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preset or Sector camera transitions triggered from navigation / 3D markers.
  useEffect(() => {
    if (cameraTransitionId === 0) return;

    killActiveTween();

    const activeSector = getSectorById(activeSectorId);
    const preset = getPresetById(cameraPreset);
    const aspect = size.width / Math.max(1, size.height);
    const rawPos = activeSector ? activeSector.cameraPosition : preset.position;
    const rawTarget = activeSector ? activeSector.cameraTarget : preset.target;
    const desiredFov = activeSector ? activeSector.fov : preset.fov;

    const targetPos = getResponsiveCameraPosition(rawPos, aspect);
    const perspectiveCamera = camera as THREE.PerspectiveCamera;

    if (reducedMotion) {
      revealRef.current.value = 1;
      camera.position.set(...targetPos);
      perspectiveCamera.fov = desiredFov;
      perspectiveCamera.updateProjectionMatrix();
      if (controlsRef.current) {
        controlsRef.current.target.set(...rawTarget);
        controlsRef.current.update();
      }
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        activeTimelineRef.current = null;
      },
    });

    tl.to(
      camera.position,
      {
        x: targetPos[0],
        y: targetPos[1],
        z: targetPos[2],
        duration: 1.55,
        ease: 'power3.inOut',
      },
      0
    );

    tl.to(
      perspectiveCamera,
      {
        fov: desiredFov,
        duration: 1.4,
        ease: 'power2.inOut',
        onUpdate: () => {
          perspectiveCamera.updateProjectionMatrix();
        },
      },
      0
    );

    if (controlsRef.current) {
      tl.to(
        controlsRef.current.target,
        {
          x: rawTarget[0],
          y: rawTarget[1],
          z: rawTarget[2],
          duration: 1.45,
          ease: 'power3.inOut',
          onUpdate: () => {
            controlsRef.current?.update();
          },
        },
        0
      );
    }

    activeTimelineRef.current = tl;
  }, [
    cameraTransitionId,
    cameraPreset,
    activeSectorId,
    reducedMotion,
    camera,
    size.width,
    size.height,
    revealRef,
  ]);

  // If reduced motion turns on mid-flight, finish cleanly.
  useEffect(() => {
    if (reducedMotion && activeTimelineRef.current) {
      activeTimelineRef.current.progress(1);
      activeTimelineRef.current.kill();
      activeTimelineRef.current = null;
      revealRef.current.value = 1;
      setIntroComplete(true);
    }
  }, [reducedMotion, revealRef, setIntroComplete]);

  // Smooth automatic camera choreography in Cinematic Mode.
  useFrame((_, delta) => {
    const { cinematicMode, isPaused, reducedMotion: rm } = useAetherStore.getState();
    if (!cinematicMode || isPaused || rm || activeTimelineRef.current) return;
    const clamped = Math.min(delta, 0.05);
    cinematicAngleRef.current += clamped * 0.14;
    const t = cinematicAngleRef.current;
    const radius = 21 + Math.sin(t * 0.45) * 7.5;
    const height = 8.5 + Math.sin(t * 0.72) * 5.2;
    camera.position.set(Math.sin(t) * radius, height, Math.cos(t) * radius);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, clamped * 3));
      controlsRef.current.update();
    } else {
      camera.lookAt(0, 0, 0);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={reducedMotion ? 0.16 : 0.055}
      enablePan={false}
      minDistance={5.0}
      maxDistance={68}
      rotateSpeed={0.62}
      zoomSpeed={0.85}
      maxPolarAngle={Math.PI * 0.94}
      minPolarAngle={0.08}
      onStart={() => {
        if (activeTimelineRef.current) {
          revealRef.current.value = 1;
          killActiveTween();
          setIntroComplete(true);
        }
      }}
    />
  );
}
