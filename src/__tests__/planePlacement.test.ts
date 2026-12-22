import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  clientToNdc,
  GALAXY_PLACEMENT_MAX_RADIUS,
  GALAXY_TILT_EULER,
  intersectPointerWithLocalXzPlane,
  projectLocalPointToClient,
} from '../core/planePlacement';

function makeTiltedGalaxyMatrix(): THREE.Matrix4 {
  const euler = new THREE.Euler(GALAXY_TILT_EULER[0], GALAXY_TILT_EULER[1], GALAXY_TILT_EULER[2]);
  const quat = new THREE.Quaternion().setFromEuler(euler);
  return new THREE.Matrix4().compose(new THREE.Vector3(0, 0, 0), quat, new THREE.Vector3(1, 1, 1));
}

function makeCamera(pos: [number, number, number], target: [number, number, number], aspect: number, fov = 45) {
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 320);
  cam.position.set(...pos);
  cam.lookAt(...target);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}

describe('planePlacement coordinate pipeline regression tests', () => {
  it('reprojects placed galaxy-plane coordinates back to the exact clicked pointer pixel across viewpoints', () => {
    const matrix = makeTiltedGalaxyMatrix();
    const viewports = [
      { label: 'desktop', rect: { left: 0, top: 0, width: 1280, height: 720 } },
      { label: 'offset-scaled', rect: { left: 80, top: 40, width: 960, height: 540 } },
      { label: 'mobile-portrait', rect: { left: 0, top: 0, width: 390, height: 844 } },
    ];
    const cameras = [
      { name: 'overview', pos: [0, 14, 24] as [number, number, number] },
      { name: 'rotated', pos: [18, 12, -16] as [number, number, number] },
      { name: 'zoomed', pos: [-5, 7.5, 9] as [number, number, number] },
      { name: 'zenith', pos: [0, 32, 0.5] as [number, number, number] },
    ];

    for (const vp of viewports) {
      const aspect = vp.rect.width / vp.rect.height;
      for (const camCfg of cameras) {
        const cam = makeCamera(camCfg.pos, [0, 0, 0], aspect);
        // Test center + 4 off-axis quadrants within the galaxy disk so Z != 0 is rigorously verified.
        const sampleFractions: Array<[number, number]> = [
          [0.5, 0.5],
          [0.4, 0.42],
          [0.6, 0.42],
          [0.4, 0.58],
          [0.6, 0.58],
        ];
        for (const [fx, fy] of sampleFractions) {
          const clickX = vp.rect.left + vp.rect.width * fx;
          const clickY = vp.rect.top + vp.rect.height * fy;
          const ndc = clientToNdc(clickX, clickY, vp.rect);
          expect(ndc).not.toBeNull();

          const hit = intersectPointerWithLocalXzPlane(ndc!, cam, matrix, GALAXY_PLACEMENT_MAX_RADIUS);
          expect(hit, `${vp.label}/${camCfg.name} (${fx},${fy}) should intersect`).not.toBeNull();
          expect(hit!.localPoint.y).toBe(0);

          const reprojected = projectLocalPointToClient(
            [hit!.localPoint.x, 0, hit!.localPoint.z],
            matrix,
            cam,
            vp.rect
          );
          expect(Math.abs(reprojected.x - clickX)).toBeLessThan(0.5);
          expect(Math.abs(reprojected.y - clickY)).toBeLessThan(0.5);
        }
      }
    }
  });

  it('produces non-zero local Z coordinates for vertical off-center clicks (guards against old rotated-mesh bug)', () => {
    const matrix = makeTiltedGalaxyMatrix();
    const rect = { left: 0, top: 0, width: 1280, height: 720 };
    const cam = makeCamera([0, 26, 2], [0, 0, 0], rect.width / rect.height);

    const upperNdc = clientToNdc(640, 200, rect)!;
    const lowerNdc = clientToNdc(640, 520, rect)!;

    const upperHit = intersectPointerWithLocalXzPlane(upperNdc, cam, matrix)!;
    const lowerHit = intersectPointerWithLocalXzPlane(lowerNdc, cam, matrix)!;

    expect(Math.abs(upperHit.localPoint.z)).toBeGreaterThan(2.0);
    expect(Math.abs(lowerHit.localPoint.z)).toBeGreaterThan(2.0);
    expect(upperHit.localPoint.z).toBeLessThan(lowerHit.localPoint.z);
  });

  it('returns null for invalid rectangles or clicks outside the galaxy placement radius', () => {
    const matrix = makeTiltedGalaxyMatrix();
    const cam = makeCamera([0, 14, 24], [0, 0, 0], 16 / 9);

    expect(clientToNdc(100, 100, { left: 0, top: 0, width: 0, height: 720 })).toBeNull();
    // Pointing straight at the upper corner sky misses or exceeds max radius.
    const skyNdc = clientToNdc(10, 10, { left: 0, top: 0, width: 1280, height: 720 })!;
    expect(intersectPointerWithLocalXzPlane(skyNdc, cam, matrix, 18)).toBeNull();
  });
});
