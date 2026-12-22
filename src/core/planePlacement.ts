import * as THREE from 'three';

/**
 * Shared galaxy tilt matching `<group rotation={[0.16, 0, -0.09]} name="galaxy-tilt">`
 * in `GalaxyScene.tsx`. Keeping this constant in `src/core/` ensures raycasting,
 * visual markers, and GPU/CPU gravity uniforms always agree on the exact same frame.
 */
export const GALAXY_TILT_EULER: readonly [number, number, number] = [0.16, 0, -0.09];
export const GALAXY_PLACEMENT_MAX_RADIUS = 18.0;

/**
 * Converts client pointer coordinates (CSS px) to WebGL normalized device coordinates [-1, 1],
 * correctly handling canvas bounding box offset, CSS scaling, and non-fullscreen layouts.
 */
export function clientToNdc(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
): THREE.Vector2 | null {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return null;
  }
  const x = ((clientX - rect.left) / rect.width) * 2 - 1;
  const y = -((clientY - rect.top) / rect.height) * 2 + 1;
  return new THREE.Vector2(x, y);
}

/**
 * Builds the local-space XZ plane (y = 0) transformed into world space by `groupMatrixWorld`.
 */
export function buildLocalXzPlaneInWorld(
  groupMatrixWorld: THREE.Matrix4,
  target = new THREE.Plane()
): THREE.Plane {
  target.set(new THREE.Vector3(0, 1, 0), 0);
  target.applyMatrix4(groupMatrixWorld);
  return target;
}

export interface PlaneIntersectionResult {
  worldPoint: THREE.Vector3;
  localPoint: THREE.Vector3;
  distanceFromOrigin: number;
}

/**
 * Intersects a screen-space pointer position with the local XZ plane of a transformed group
 * (such as `galaxy-tilt`), returning both the world-space intersection and the group's
 * local `[x, 0, z]` coordinates. Returns `null` if no valid forward intersection exists
 * or if the intersection exceeds `maxRadius`.
 */
export function intersectPointerWithLocalXzPlane(
  ndc: THREE.Vector2,
  camera: THREE.Camera,
  groupMatrixWorld: THREE.Matrix4,
  maxRadius = GALAXY_PLACEMENT_MAX_RADIUS
): PlaneIntersectionResult | null {
  camera.updateMatrixWorld();

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(ndc, camera);

  const worldPlane = buildLocalXzPlaneInWorld(groupMatrixWorld);
  const worldHit = new THREE.Vector3();
  const intersected = raycaster.ray.intersectPlane(worldPlane, worldHit);
  if (!intersected) return null;

  // Reject hits behind or too close to the camera plane.
  const toHit = worldHit.clone().sub(raycaster.ray.origin);
  if (toHit.dot(raycaster.ray.direction) <= 0.01) return null;

  const inverseMatrix = groupMatrixWorld.clone().invert();
  const localHit = worldHit.clone().applyMatrix4(inverseMatrix);
  // Clamp residual floating-point drift on the plane normal axis.
  localHit.y = 0;

  const distanceFromOrigin = Math.hypot(localHit.x, localHit.z);
  if (!Number.isFinite(distanceFromOrigin) || distanceFromOrigin > maxRadius) {
    return null;
  }

  return {
    worldPoint: localHit.clone().applyMatrix4(groupMatrixWorld),
    localPoint: localHit,
    distanceFromOrigin,
  };
}

/**
 * Projects a local-space `[x, y, z]` coordinate of a transformed group back into client
 * pixel coordinates for verification and regression testing.
 */
export function projectLocalPointToClient(
  localPos: readonly [number, number, number],
  groupMatrixWorld: THREE.Matrix4,
  camera: THREE.Camera,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
): { x: number; y: number } {
  const projected = new THREE.Vector3(localPos[0], localPos[1], localPos[2]);
  projected.applyMatrix4(groupMatrixWorld);
  projected.project(camera);
  return {
    x: rect.left + (projected.x * 0.5 + 0.5) * rect.width,
    y: rect.top + (-projected.y * 0.5 + 0.5) * rect.height,
  };
}
