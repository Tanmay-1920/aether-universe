export type GalaxySectorId =
  | 'cygnus-veil'
  | 'violet-nursery'
  | 'inner-bulge'
  | 'outer-drift';

export interface GalaxySector {
  id: GalaxySectorId;
  code: string;
  name: string;
  coordinates: string;
  description: string;
  color: string;
  position: [number, number, number];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  fov: number;
  clusterRadius: number;
  starCount: number;
}

export const GALAXY_SECTORS: readonly GalaxySector[] = [
  {
    id: 'cygnus-veil',
    code: 'SEC-01',
    name: 'Cygnus Veil',
    coordinates: 'RA 20h 45m · DEC +30°',
    description: 'Luminous electric-blue ionization front along the northern spiral arm.',
    color: '#38bdf8',
    position: [7.6, 0.2, -5.2],
    cameraPosition: [11.8, 4.6, 0.8],
    cameraTarget: [7.6, 0.2, -5.2],
    fov: 44,
    clusterRadius: 2.35,
    starCount: 720,
  },
  {
    id: 'violet-nursery',
    code: 'SEC-02',
    name: 'Violet Nursery',
    coordinates: 'RA 16h 18m · DEC −24°',
    description: 'Dense violet star-forming nebula ridge trailing the western arm.',
    color: '#a78bfa',
    position: [-8.2, -0.15, 5.4],
    cameraPosition: [-12.6, 4.4, 11.2],
    cameraTarget: [-8.2, -0.15, 5.4],
    fov: 44,
    clusterRadius: 2.6,
    starCount: 780,
  },
  {
    id: 'inner-bulge',
    code: 'SEC-03',
    name: 'Helios Core Cluster',
    coordinates: 'RA 00h 12m · DEC +02°',
    description: 'High-density inner cluster orbiting closely around the galactic nucleus.',
    color: '#bae6fd',
    position: [2.8, 0.35, 3.1],
    cameraPosition: [6.8, 3.6, 8.8],
    cameraTarget: [2.4, 0.2, 2.5],
    fov: 42,
    clusterRadius: 1.85,
    starCount: 640,
  },
  {
    id: 'outer-drift',
    code: 'SEC-04',
    name: 'Midnight Drift',
    coordinates: 'RA 09h 54m · DEC −18°',
    description: 'Quiet indigo stellar bridge scattered across the outer spiral fringe.',
    color: '#818cf8',
    position: [-6.8, 0.25, -8.4],
    cameraPosition: [-12.5, 5.5, -14.2],
    cameraTarget: [-6.8, 0.25, -8.4],
    fov: 45,
    clusterRadius: 2.8,
    starCount: 680,
  },
] as const;

export function getSectorById(id: string | null): GalaxySector | null {
  if (!id) return null;
  return GALAXY_SECTORS.find((sector) => sector.id === id) ?? null;
}
