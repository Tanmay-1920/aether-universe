export type CameraPresetId = 'overview' | 'core' | 'rim' | 'zenith';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  coordinates: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const INTRO_START_CAMERA = {
  position: [0, 34, 62] as [number, number, number],
  target: [0, -1.2, 0] as [number, number, number],
  fov: 54,
};

export const CAMERA_PRESETS: readonly CameraPreset[] = [
  {
    id: 'overview',
    label: 'Overview',
    coordinates: 'RA 14h 22m · DEC +08°',
    description: 'Sweeping vantage across the full spiral structure.',
    position: [13.8, 12.2, 24.8],
    target: [0, -0.3, 0],
    fov: 46,
  },
  {
    id: 'core',
    label: 'Core',
    coordinates: 'RA 00h 00m · DEC 00°',
    description: 'Close approach to the luminous galactic nucleus.',
    position: [3.2, 2.8, 9.2],
    target: [0, 0, 0],
    fov: 42,
  },
  {
    id: 'rim',
    label: 'Outer Rim',
    coordinates: 'RA 21h 48m · DEC −12°',
    description: 'Grazing edge-on view along the spiral plane.',
    position: [-20.5, 2.4, 8.2],
    target: [0, 0, 0],
    fov: 48,
  },
  {
    id: 'zenith',
    label: 'Zenith',
    coordinates: 'RA 06h 10m · DEC +89°',
    description: 'High polar perspective revealing logarithmic arms.',
    position: [0.01, 29.5, 2.2],
    target: [0, 0, 0],
    fov: 44,
  },
] as const;

export function getPresetById(id: CameraPresetId): CameraPreset {
  return CAMERA_PRESETS.find((preset) => preset.id === id) ?? CAMERA_PRESETS[0];
}

/**
 * Scales camera distance slightly outward on narrow portrait viewports
 * so the galaxy remains comfortably framed on mobile devices.
 */
export function getResponsiveCameraPosition(
  basePosition: [number, number, number],
  aspect: number
): [number, number, number] {
  if (!Number.isFinite(aspect) || aspect <= 0) {
    return [...basePosition];
  }

  let scale = 1;
  if (aspect < 0.7) {
    scale = 1.62;
  } else if (aspect < 1.0) {
    scale = 1 + (1 - aspect) * 1.15;
  } else if (aspect < 1.25) {
    scale = 1 + (1.25 - aspect) * 0.25;
  }

  return [
    basePosition[0] * scale,
    basePosition[1] * scale,
    basePosition[2] * scale,
  ];
}
