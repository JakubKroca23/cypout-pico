import * as THREE from 'three';
import { makeRectObstacle } from '../math';
import { type RectObstacle } from '../types';
import type { ObstacleMeshBundle } from '../models';

/** Svinov playable arena (meters). Matches mapWorldSize('svinov'). */
export const SVINOV_WORLD = 280;

export interface SvinovBuildingData {
  id: number;
  name: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  height: number;
  facadeColor: string;
  roofColor: string;
  signText?: string;
  signColor?: string;
  signSide?: 'south' | 'north' | 'east' | 'west';
  glassFront?: boolean;
  kind?:
    | 'hall'
    | 'historic'
    | 'glass_annex'
    | 'wing'
    | 'shelter'
    | 'tech'
    | 'bridge_pillar'
    | 'canopy'
    | 'highway_pillar'
    | 'stair_tower'
    | 'dpo';
}

export type SvinovPropKind =
  | 'taxi'
  | 'car'
  | 'bus'
  | 'bench'
  | 'kiosk'
  | 'cart'
  | 'bollard'
  | 'planter'
  | 'signpost'
  | 'dumpster';

export interface SvinovPropPlacement {
  kind: SvinovPropKind;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color?: string;
  blocksVision: boolean;
  destructible: boolean;
  explosive?: boolean;
  hp: number;
}

export interface SvinovRoadData {
  kind: 'plaza' | 'road' | 'buslane' | 'sidewalk' | 'highway';
  width: number;
  points: [number, number][];
}

/** N–S corridor rails (Přerov–Bohumín). Bridges cross E–W over them. */
export interface SvinovTrackData {
  x: number;
  z0: number;
  z1: number;
}

export interface SvinovRoundabout {
  x: number;
  z: number;
  r: number;
  name: string;
}

export interface SvinovPlatformData {
  cx: number;
  cz: number;
  w: number;
  d: number;
  name: string;
}

export interface SvinovTrainData {
  cx: number;
  cz: number;
  w: number;
  d: number;
  h: number;
  color: string;
  label: string;
}

/** Twin Opavská decks run east–west north of the hall (real Svinovské mosty). */
export interface SvinovHighwayBridge {
  cz: number;
  x0: number;
  x1: number;
  deckW: number;
  deckY: number;
  label: string;
}

export interface SvinovUnderpass {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  name: string;
}

const NORTH_PASSAGE = { minX: -60, maxX: 92, minZ: -9, maxZ: -1, name: 'Severní podchod' };
const SOUTH_PASSAGE = { minX: -37, maxX: 92, minZ: 38, maxZ: 46, name: 'Jižní podchod' };

const hwyPillar = (
  id: number,
  name: string,
  cx: number,
  cz: number,
  h = 9.2,
): SvinovBuildingData => ({
  id,
  name,
  cx,
  cz,
  w: 2.4,
  d: 2.4,
  height: h,
  facadeColor: '#64748b',
  roofColor: '#334155',
  kind: 'highway_pillar',
});

/**
 * Ostrava-Svinov 280m — real orientation:
 * W: Peterkova + roundabouts (nám. Dr. Brauna, Bílovecká) + přednádraží
 * → Filandr glass hall → neo-baroque → N–S tracks/platforms
 * N: Svinovské mosty E–W crossing over rails (tram+road).
 */
export const SVINOV_MAP_DATA: {
  buildings: SvinovBuildingData[];
  roads: SvinovRoadData[];
  tracks: SvinovTrackData[];
  platforms: SvinovPlatformData[];
  trains: SvinovTrainData[];
  props: SvinovPropPlacement[];
  underpasses: SvinovUnderpass[];
  highwayBridges: SvinovHighwayBridge[];
  roundabouts: SvinovRoundabout[];
  fountain: { x: number; z: number; r: number };
} = {
  // ČD station plan: two cross passages from the station side to four platforms.
  // Keep the crossing floors on the combat plane; the real tunnels are below track level.
  underpasses: [NORTH_PASSAGE, SOUTH_PASSAGE],
  highwayBridges: [
    { cz: -122, x0: -130, x1: 110, deckW: 15, deckY: 11, label: 'SVINOVSKÉ MOSTY · PORUBA' },
    { cz: -106, x0: -130, x1: 110, deckW: 15, deckY: 11, label: 'SVINOVSKÉ MOSTY · CENTRUM' },
  ],
  roundabouts: [
    { x: -78, z: 52, r: 16, name: 'nám. Dr. Brauna' },
    { x: -62, z: -92, r: 13, name: 'Bílovecká / Opavská' },
  ],
  // Twin fountain basins in front of Filandr (west of glass hall)
  fountain: { x: -53, z: -18, r: 4.2 },
  roads: [
    // Přednádraží plaza (west of hall)
    { kind: 'plaza', width: 42, points: [[-95, -55], [-32, -55]] },
    { kind: 'plaza', width: 36, points: [[-90, -20], [-32, -20]] },
    { kind: 'plaza', width: 28, points: [[-88, 15], [-34, 15]] },
    // Peterkova N–S (west spine) + under mosty to Bílovecká
    { kind: 'road', width: 11, points: [[-78, 95], [-78, 68]] },
    { kind: 'road', width: 11, points: [[-78, 36], [-78, -55], [-76, -67], [-62, -79]] },
    { kind: 'road', width: 10, points: [[-62, -105], [-62, -132]] },
    // Mannesmannova / approach into nám. Dr. Brauna
    { kind: 'road', width: 10, points: [[-120, 52], [-94, 52]] },
    { kind: 'road', width: 10, points: [[-62, 52], [-34, 52], [-20, 40]] },
    // Bílovecká under/near mosty + link to northern roundabout
    { kind: 'road', width: 11, points: [[-120, -92], [-75, -92]] },
    { kind: 'road', width: 11, points: [[-49, -92], [-20, -92], [20, -92]] },
    { kind: 'road', width: 10, points: [[-62, -78], [-62, -50]] },
    // Bus lanes along Peterkova stops
    { kind: 'buslane', width: 4.2, points: [[-93, -40], [-93, 25]] },
    { kind: 'buslane', width: 4.2, points: [[-63, -40], [-63, 25]] },
    // Sidewalks along station face
    { kind: 'sidewalk', width: 7, points: [[-34, -70], [-34, 55]] },
    { kind: 'sidewalk', width: 6, points: [[-5, -50], [-5, 70]] },
    { kind: 'sidewalk', width: 5, points: [[-57, 14], [-57, 34], [-36, 34], [-36, 42]] },
    { kind: 'sidewalk', width: 5, points: [[-57, -55], [-57, -86], [-54, -106], [-54, -132]] },
    // Svinovské mosty decks (E–W)
    { kind: 'highway', width: 14, points: [[-130, -122], [110, -122]] },
    { kind: 'highway', width: 14, points: [[-130, -106], [110, -106]] },
  ],
  // N–S corridor tracks (pairs) east of the hall
  tracks: [
    { x: 2, z0: -95, z1: 115 },
    { x: 5, z0: -95, z1: 115 },
    { x: 22, z0: -95, z1: 115 },
    { x: 25, z0: -95, z1: 115 },
    { x: 42, z0: -95, z1: 115 },
    { x: 45, z0: -95, z1: 115 },
    { x: 62, z0: -95, z1: 115 },
    { x: 65, z0: -95, z1: 115 },
    { x: 80, z0: -95, z1: 115 },
    { x: 83, z0: -95, z1: 115 },
  ],
  // 4 island platforms — long N–S
  platforms: [
    { cx: 13.5, cz: 10, w: 5.8, d: 190, name: 'Nástupiště 1' },
    { cx: 33.5, cz: 10, w: 5.8, d: 190, name: 'Nástupiště 2' },
    { cx: 53.5, cz: 10, w: 5.8, d: 190, name: 'Nástupiště 3' },
    { cx: 71.5, cz: 10, w: 5.8, d: 190, name: 'Nástupiště 4' },
  ],
  trains: [
    { cx: 5, cz: -62, w: 48, d: 3.3, h: 3.7, color: '#b91c1c', label: 'ČD' },
    { cx: 25, cz: 75, w: 44, d: 3.3, h: 3.6, color: '#1d4ed8', label: 'ARRIVA' },
    { cx: 45, cz: -48, w: 40, d: 3.2, h: 3.5, color: '#f97316', label: 'RJ' },
    { cx: 65, cz: 76, w: 38, d: 3.2, h: 3.5, color: '#e2e8f0', label: 'LEO' },
  ],
  buildings: [
    // Historic hall faces west (Peterkova); glass annex in front toward plaza
    {
      id: 1,
      name: 'Historická výpravní budova',
      cx: -18,
      cz: -5,
      w: 16,
      d: 52,
      height: 14.2,
      facadeColor: '#d6c7b0',
      roofColor: '#3f2f28',
      signText: 'OSTRAVA-SVINOV',
      signColor: '#1c1917',
      signSide: 'west',
      kind: 'historic',
    },
    {
      id: 2,
      name: 'Prosklená přístavba (Filandr)',
      cx: -34,
      cz: -5,
      w: 16,
      d: 38,
      height: 9.8,
      facadeColor: '#94a3b8',
      roofColor: '#0f172a',
      signText: 'ČD CENTRUM',
      signColor: '#ea580c',
      signSide: 'west',
      glassFront: true,
      kind: 'glass_annex',
    },
    {
      id: 3,
      name: 'DPO / Info centrum',
      cx: -48,
      cz: 42,
      w: 14,
      d: 12,
      height: 7.4,
      facadeColor: '#7c2d12',
      roofColor: '#1e293b',
      signText: 'DPO INFO',
      signColor: '#38bdf8',
      signSide: 'west',
      kind: 'dpo',
    },
    // Open glass/steel bus canopies along Peterkova (N–S)
    {
      id: 4,
      name: 'Bus Svinov nádraží Z1',
      cx: -88,
      cz: -28,
      w: 4.2,
      d: 16,
      height: 3.9,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'BUS 43',
      signColor: '#38bdf8',
      signSide: 'east',
      kind: 'shelter',
    },
    {
      id: 5,
      name: 'Bus Svinov nádraží Z2',
      cx: -88,
      cz: 2,
      w: 4.2,
      d: 16,
      height: 3.9,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'BUS 79',
      signColor: '#38bdf8',
      signSide: 'east',
      kind: 'shelter',
    },
    {
      id: 6,
      name: 'Bus Svinov nádraží V1',
      cx: -68,
      cz: -28,
      w: 4.2,
      d: 16,
      height: 3.9,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'ODIS',
      signColor: '#facc15',
      signSide: 'west',
      kind: 'shelter',
    },
    {
      id: 7,
      name: 'Bus Svinov nádraží V2',
      cx: -68,
      cz: 2,
      w: 4.2,
      d: 16,
      height: 3.9,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'shelter',
    },
    {
      id: 8,
      name: 'Parkoviště KOMA',
      cx: -108,
      cz: -20,
      w: 18,
      d: 32,
      height: 5.8,
      facadeColor: '#3f4a58',
      roofColor: '#111827',
      kind: 'tech',
    },
    {
      id: 9,
      name: 'Stavědlo',
      cx: 100,
      cz: 55,
      w: 10,
      d: 12,
      height: 8,
      facadeColor: '#4b5563',
      roofColor: '#1f2937',
      kind: 'tech',
    },
    // Platform canopies — long N–S
    {
      id: 10,
      name: 'Přístřešek N1',
      cx: 13.5,
      cz: 10,
      w: 3.6,
      d: 150,
      height: 4.5,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 11,
      name: 'Přístřešek N2',
      cx: 33.5,
      cz: 10,
      w: 3.6,
      d: 150,
      height: 4.5,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 12,
      name: 'Přístřešek N3',
      cx: 53.5,
      cz: 10,
      w: 3.6,
      d: 150,
      height: 4.5,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 13,
      name: 'Přístřešek N4',
      cx: 71.5,
      cz: 10,
      w: 3.6,
      d: 150,
      height: 4.5,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 18,
      name: 'Výtah / schody na mosty Z',
      cx: -67,
      cz: -98,
      w: 7,
      d: 8,
      height: 12,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'MOSTY',
      signColor: '#f8fafc',
      signSide: 'south',
      kind: 'stair_tower',
    },
    {
      id: 19,
      name: 'Výtah / schody na mosty V',
      cx: 40,
      cz: -98,
      w: 7,
      d: 8,
      height: 12,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'TRAM',
      signColor: '#38bdf8',
      signSide: 'south',
      kind: 'stair_tower',
    },
    hwyPillar(20, 'Most pilíř A1', -100, -122, 11),
    hwyPillar(21, 'Most pilíř A2', -40, -122, 11),
    hwyPillar(22, 'Most pilíř A3', 20, -122, 11),
    hwyPillar(23, 'Most pilíř A4', 70, -122, 11),
    hwyPillar(24, 'Most pilíř B1', -100, -106, 11),
    hwyPillar(25, 'Most pilíř B2', -40, -106, 11),
    hwyPillar(26, 'Most pilíř B3', 20, -106, 11),
    hwyPillar(27, 'Most pilíř B4', 70, -106, 11),
  ],
  props: [
    { kind: 'taxi', x: -42, z: 28, w: 2.1, d: 4.6, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'taxi', x: -48, z: 28, w: 2.1, d: 4.6, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'taxi', x: -54, z: 28, w: 2.1, d: 4.6, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'signpost', x: -58, z: 20, w: 0.55, d: 0.55, h: 2.8, blocksVision: false, destructible: true, hp: 80 },
    { kind: 'bus', x: -93, z: -28, w: 3.3, d: 12.5, h: 3.2, color: '#dc2626', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'bus', x: -93, z: 2, w: 3.3, d: 12.5, h: 3.2, color: '#2563eb', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'bus', x: -63, z: -28, w: 3.3, d: 12.5, h: 3.2, color: '#16a34a', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'bus', x: -63, z: 2, w: 3.3, d: 12.5, h: 3.2, color: '#ca8a04', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'car', x: -104, z: -1, w: 2.1, d: 4.6, h: 1.5, color: '#334155', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: -108, z: 2, w: 2.1, d: 4.6, h: 1.5, color: '#1e3a5f', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: -100, z: 48, w: 4.6, d: 2.1, h: 1.5, color: '#3f3f46', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: -55, z: -45, w: 4.6, d: 2.1, h: 1.5, color: '#44403c', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: -45, z: -45, w: 4.6, d: 2.1, h: 1.5, color: '#27272a', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'kiosk', x: -47, z: 12, w: 3.6, d: 2.5, h: 2.5, blocksVision: true, destructible: true, hp: 260 },
    { kind: 'kiosk', x: -44, z: -28, w: 3.6, d: 2.5, h: 2.5, blocksVision: true, destructible: true, hp: 260 },
    { kind: 'bench', x: -50, z: -2, w: 0.7, d: 3.2, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: -50, z: -16, w: 0.7, d: 3.2, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: -42, z: 8, w: 0.7, d: 3.0, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'planter', x: -58, z: -18, w: 1.4, d: 2.5, h: 1.15, blocksVision: false, destructible: true, hp: 300 },
    { kind: 'planter', x: -58, z: 5, w: 1.4, d: 2.5, h: 1.15, blocksVision: false, destructible: true, hp: 300 },
    { kind: 'planter', x: -48, z: -18, w: 1.3, d: 2.2, h: 1.1, blocksVision: false, destructible: true, hp: 280 },
    { kind: 'planter', x: -48, z: 2, w: 1.3, d: 2.2, h: 1.1, blocksVision: false, destructible: true, hp: 280 },
    { kind: 'bollard', x: -42, z: -22, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: -42, z: -12, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: -44.5, z: 0.5, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: -42, z: 8, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'signpost', x: -58, z: -12, w: 0.7, d: 0.7, h: 3.4, blocksVision: false, destructible: true, hp: 100 },
    { kind: 'cart', x: -40, z: -10, w: 0.9, d: 1.4, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'dumpster', x: -100, z: 30, w: 3.2, d: 1.5, h: 1.4, blocksVision: true, destructible: true, hp: 170 },
    { kind: 'dumpster', x: -95, z: -55, w: 3.2, d: 1.5, h: 1.4, blocksVision: true, destructible: true, hp: 170 },
    { kind: 'bench', x: 13.5, z: -50, w: 0.65, d: 3.0, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 13.5, z: 50, w: 0.65, d: 3.0, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 33.5, z: -40, w: 0.65, d: 3.0, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 33.5, z: 58, w: 0.65, d: 3.0, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'cart', x: 53.5, z: -30, w: 0.9, d: 1.4, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'cart', x: 71.5, z: 35, w: 0.9, d: 1.4, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'kiosk', x: 13.5, z: -70, w: 2.4, d: 3.4, h: 2.4, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'planter', x: 13.5, z: -18, w: 1.2, d: 2.2, h: 1.05, blocksVision: false, destructible: true, hp: 260 },
    { kind: 'planter', x: 13.5, z: 20, w: 1.2, d: 2.2, h: 1.05, blocksVision: false, destructible: true, hp: 260 },
  ],
};

const GROUND_SPAN = SVINOV_WORLD + 80;

function hallSections(b: SvinovBuildingData): [number, number][] {
  const minZ = b.cz - b.d / 2;
  const maxZ = b.cz + b.d / 2;
  if (b.kind !== 'historic' && b.kind !== 'glass_annex') return [[minZ, maxZ]];
  return [[minZ, NORTH_PASSAGE.minZ], [NORTH_PASSAGE.maxZ, maxZ]];
}

function shelterGlassX(b: SvinovBuildingData): number {
  return b.signSide === 'west' ? b.w * 0.27 : -b.w * 0.27;
}

function railwaySections(minZ: number, maxZ: number): [number, number][] {
  const sections: [number, number][] = [];
  for (const passage of SVINOV_MAP_DATA.underpasses) {
    if (passage.minZ >= maxZ) break;
    if (passage.maxZ <= minZ) continue;
    if (passage.minZ > minZ) sections.push([minZ, passage.minZ]);
    minZ = passage.maxZ;
  }
  if (maxZ > minZ) sections.push([minZ, maxZ]);
  return sections;
}

export function createSvinovStaticObstacles(firstId: number): RectObstacle[] {
  const solids: RectObstacle[] = [];
  const add = (name: string, x: number, z: number, w: number, d: number, h: number, blocksVision = true) => {
    solids.push(makeRectObstacle(firstId + solids.length, 'building', x, z, w, d, h, {
      blocksVision, destructible: false, hp: 999999, serial: name,
    }));
  };
  for (const b of SVINOV_MAP_DATA.buildings) {
    if (b.kind === 'canopy') {
      for (const zi of [-0.4, -0.2, 0, 0.2, 0.4]) {
        for (const side of [-1, 1]) add(b.name, b.cx + side * b.w * 0.35, b.cz + b.d * zi, 0.24, 0.24, b.height, false);
      }
    } else if (b.kind === 'shelter') {
      add(b.name, b.cx + shelterGlassX(b), b.cz, 0.45, b.d * 0.85, b.height * 0.75, false);
      for (const oz of [-b.d * 0.42, b.d * 0.42]) {
        for (const ox of [-b.w * 0.35, b.w * 0.35]) add(b.name, b.cx + ox, b.cz + oz, 0.2, 0.2, b.height, false);
      }
    } else {
      for (const [minZ, maxZ] of hallSections(b)) add(b.name, b.cx, (minZ + maxZ) / 2, b.w, maxZ - minZ, b.height);
    }
  }
  for (const tr of SVINOV_MAP_DATA.trains) add(tr.label, tr.cx, tr.cz, tr.d, tr.w, tr.h);
  const { x, z, r } = SVINOV_MAP_DATA.fountain;
  for (const offset of [0, -12]) {
    // Approximate the circular basin with overlapping rectangles rather than blocking its corner approaches.
    add('Fontána', x, z + offset, r * 2, r, 0.45, false);
    add('Fontána', x, z + offset, r * 1.4, r * 1.7, 0.45, false);
    add('Fontána', x, z + offset, r, r * 2, 0.45, false);
  }
  return solids;
}

export function createSvinovPropObstacle(id: number, prop: SvinovPropPlacement): RectObstacle {
  const { kind, x, z, w, d, h } = prop;
  const type = kind === 'kiosk' || kind === 'dumpster' || kind === 'bus' ? 'crate' : 'barrier';
  return makeRectObstacle(id, type, x, z, w, d, h, {
    blocksVision: prop.blocksVision,
    destructible: prop.destructible,
    explosive: prop.explosive,
    hp: prop.hp,
    bulletDmgMult: kind === 'planter' || kind === 'bollard' ? 0.55 : 0.85,
    blastDmgMult: prop.explosive ? 1.4 : 1.1,
  });
}

function createStationSignTexture(text: string, fg: string, bg = '#e2e8f0'): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 768;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 128);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 760, 120);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 768, 10);
  ctx.fillRect(0, 118, 768, 10);
  ctx.font = 'bold 52px "Chakra Petch", "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.fillText(text, 384, 68);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDepartureBoardTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 320;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 512, 36);
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('ODJEZDY · OSTRAVA-SVINOV', 16, 26);
  const rows = [
    ['EC 142', 'Praha hl.n.', '12:18', '1'],
    ['R 872', 'Olomouc', '12:26', '2'],
    ['Os 3155', 'Opava', '12:31', '3'],
    ['IC 508', 'Bohumín', '12:44', '1'],
    ['Arriva', 'Frýdek', '12:52', '4'],
  ];
  ctx.font = '18px monospace';
  rows.forEach((r, i) => {
    const y = 64 + i * 48;
    ctx.fillStyle = i % 2 === 0 ? '#111827' : '#0f172a';
    ctx.fillRect(8, y - 22, 496, 44);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(r[0], 16, y);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(r[1], 130, y);
    ctx.fillStyle = '#4ade80';
    ctx.fillText(r[2], 340, y);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(r[3], 460, y);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSvinovGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const toPx = (worldCoord: number) => ((worldCoord + GROUND_SPAN / 2) / GROUND_SPAN) * S;
  const pxPerMeter = S / GROUND_SPAN;

  ctx.fillStyle = '#1a1f28';
  ctx.fillRect(0, 0, S, S);

  let seed = 74714;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 14000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const sz = 1 + rand() * 2.4;
    const v = 20 + Math.floor(rand() * 22);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // West přednádraží plaza (Peterkova side)
  const plazaZ0 = toPx(-75);
  const plazaZ1 = toPx(55);
  const plazaX0 = toPx(-110);
  const plazaX1 = toPx(-28);
  ctx.fillStyle = '#2c3440';
  ctx.fillRect(plazaX0, plazaZ0, plazaX1 - plazaX0, plazaZ1 - plazaZ0);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 1;
  for (let x = plazaX0; x < plazaX1; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, plazaZ0);
    ctx.lineTo(x, plazaZ1);
    ctx.stroke();
  }
  for (let z = plazaZ0; z < plazaZ1; z += 16) {
    ctx.beginPath();
    ctx.moveTo(plazaX0, z);
    ctx.lineTo(plazaX1, z);
    ctx.stroke();
  }

  // Wet puddle blotches on plaza
  for (let i = 0; i < 40; i++) {
    const px = toPx(-100 + rand() * 70);
    const pz = toPx(-60 + rand() * 100);
    const gr = ctx.createRadialGradient(px, pz, 2, px, pz, 18 + rand() * 28);
    gr.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
    gr.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(px, pz, 40, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'butt';
  for (const r of SVINOV_MAP_DATA.roads) {
    ctx.beginPath();
    r.points.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(toPx(x), toPx(z)) : ctx.lineTo(toPx(x), toPx(z))));
    if (r.kind === 'plaza') {
      ctx.strokeStyle = '#323a46';
      ctx.lineWidth = r.width * pxPerMeter;
      ctx.stroke();
    } else if (r.kind === 'highway') {
      ctx.strokeStyle = '#3a4554';
      ctx.lineWidth = r.width * pxPerMeter + 10;
      ctx.stroke();
      ctx.strokeStyle = '#10151c';
      ctx.lineWidth = r.width * pxPerMeter;
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([14, 14]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    } else if (r.kind === 'buslane') {
      ctx.strokeStyle = '#404854';
      ctx.lineWidth = r.width * pxPerMeter + 8;
      ctx.stroke();
      ctx.strokeStyle = '#161b22';
      ctx.lineWidth = r.width * pxPerMeter;
      ctx.stroke();
    } else if (r.kind === 'sidewalk') {
      ctx.strokeStyle = '#3a4452';
      ctx.lineWidth = r.width * pxPerMeter;
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#404854';
      ctx.lineWidth = r.width * pxPerMeter + 8;
      ctx.stroke();
      ctx.strokeStyle = '#141a22';
      ctx.lineWidth = r.width * pxPerMeter;
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([10, 12]);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Roundabouts (nám. Dr. Brauna + Bílovecká/Opavská)
  for (const rb of SVINOV_MAP_DATA.roundabouts) {
    const cx = toPx(rb.x);
    const cz = toPx(rb.z);
    const rPx = rb.r * pxPerMeter;
    ctx.strokeStyle = '#404854';
    ctx.lineWidth = 11 * pxPerMeter + 6;
    ctx.beginPath();
    ctx.arc(cx, cz, rPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#141a22';
    ctx.lineWidth = 11 * pxPerMeter;
    ctx.beginPath();
    ctx.arc(cx, cz, rPx, 0, Math.PI * 2);
    ctx.stroke();
    // Inner island
    ctx.fillStyle = '#2a3340';
    ctx.beginPath();
    ctx.arc(cx, cz, rPx * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f4d36';
    ctx.beginPath();
    ctx.arc(cx, cz, rPx * 0.32, 0, Math.PI * 2);
    ctx.fill();
    // Lane dashes on ring
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(cx, cz, rPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Crosswalk stripes at Peterkova / hall
  ctx.fillStyle = 'rgba(226, 232, 240, 0.4)';
  for (const cz of [-36, -5, 28]) {
    const pz = toPx(cz);
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(toPx(-82.5 + i * 1.5) - 2, pz - 12, 5, 24);
    }
  }

  // Ballast bed under N–S tracks
  ctx.fillStyle = '#2c241e';
  ctx.fillRect(toPx(-4), toPx(-100), toPx(90) - toPx(-4), toPx(120) - toPx(-100));

  ctx.fillStyle = '#3d4654';
  for (const p of SVINOV_MAP_DATA.platforms) {
    ctx.fillRect(toPx(p.cx - p.w * 0.5), toPx(p.cz - p.d * 0.5), p.w * pxPerMeter, p.d * pxPerMeter);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(toPx(p.cx - p.w * 0.5), toPx(p.cz - p.d * 0.5), p.w * pxPerMeter, p.d * pxPerMeter);
  }

  for (const t of SVINOV_MAP_DATA.tracks) {
    ctx.fillStyle = '#65564a';
    const sleeperWidth = pxPerMeter * 1.65;
    for (const [z0, z1] of railwaySections(t.z0, t.z1)) {
      for (let z = z0 + 0.5; z < z1; z += 0.65) {
        ctx.fillRect(toPx(t.x) - sleeperWidth / 2, toPx(z), sleeperWidth, Math.max(1, pxPerMeter * 0.22));
      }
    }
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(toPx(t.x - 0.55), toPx(t.z0));
    ctx.lineTo(toPx(t.x - 0.55), toPx(t.z1));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toPx(t.x + 0.55), toPx(t.z0));
    ctx.lineTo(toPx(t.x + 0.55), toPx(t.z1));
    ctx.stroke();
  }

  for (const up of SVINOV_MAP_DATA.underpasses) {
    ctx.fillStyle = '#596777';
    ctx.fillRect(toPx(up.minX), toPx(up.minZ), (up.maxX - up.minX) * pxPerMeter, (up.maxZ - up.minZ) * pxPerMeter);
    ctx.fillStyle = '#b7c3cb';
    for (const z of [up.minZ + 0.4, up.maxZ - 0.4]) {
      ctx.fillRect(toPx(up.minX), toPx(z), (up.maxX - up.minX) * pxPerMeter, pxPerMeter * 0.18);
    }
  }

  // Fountain disc on přednádraží
  {
    const f = SVINOV_MAP_DATA.fountain;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(toPx(f.x), toPx(f.z), f.r * pxPerMeter, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highway bridge shadows (E–W decks)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  for (const hb of SVINOV_MAP_DATA.highwayBridges) {
    ctx.fillRect(
      toPx(hb.x0),
      toPx(hb.cz - hb.deckW * 0.5),
      (hb.x1 - hb.x0) * pxPerMeter,
      hb.deckW * pxPerMeter,
    );
  }

  ctx.fillStyle = '#12161e';
  for (const b of SVINOV_MAP_DATA.buildings) {
    if (b.kind === 'canopy' || b.kind === 'bridge_pillar' || b.kind === 'shelter') continue;
    for (const [z0, z1] of hallSections(b)) {
      ctx.fillRect(toPx(b.cx - b.w * 0.5), toPx(z0), b.w * pxPerMeter, (z1 - z0) * pxPerMeter);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createSvinovArchitectureGroup(castShadow: boolean): THREE.Group {
  const root = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8b95a3, roughness: 0.72, metalness: 0.18 });
  const darkConcrete = new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.82, metalness: 0.14 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.38,
    roughness: 0.08,
    metalness: 0.72,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.18,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.48 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x78828f, roughness: 0.28, metalness: 0.9 });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0xea580c,
    emissiveIntensity: 0.55,
    roughness: 0.4,
    metalness: 0.2,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde68a,
    emissiveIntensity: 1.4,
    roughness: 0.35,
  });

  const visualBuildings = SVINOV_MAP_DATA.buildings.flatMap((b) =>
    hallSections(b).map(([z0, z1], i) => ({
      ...b,
      cz: (z0 + z1) / 2,
      d: z1 - z0,
      signText: i === 0 ? b.signText : undefined,
    })),
  );
  for (const b of visualBuildings) {
    const g = new THREE.Group();
    g.position.set(b.cx, 0, b.cz);
    const facade = new THREE.MeshStandardMaterial({
      color: new THREE.Color(b.facadeColor),
      roughness: 0.7,
      metalness: 0.16,
    });
    const roofCol = new THREE.MeshStandardMaterial({
      color: new THREE.Color(b.roofColor),
      roughness: 0.48,
      metalness: 0.4,
    });

    if (b.kind === 'canopy') {
      // N–S platform canopy: posts along length, thin roof
      for (const zi of [-0.4, -0.2, 0, 0.2, 0.4]) {
        for (const ox of [-b.w * 0.35, b.w * 0.35]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, b.height * 0.88, 6), steelMat);
          post.position.set(ox, b.height * 0.44, b.d * zi);
          post.castShadow = castShadow;
          g.add(post);
        }
      }
      for (const [z0, z1] of railwaySections(b.cz - b.d / 2, b.cz + b.d / 2)) {
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.2, 0.18, z1 - z0), roofCol);
        canopy.position.set(0, b.height * 0.92, (z0 + z1) / 2 - b.cz);
        canopy.castShadow = castShadow;
        g.add(canopy);
      }
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 1.4, 0.12, 0.18),
        new THREE.MeshStandardMaterial({ color: 0xea580c, emissive: 0xea580c, emissiveIntensity: 0.35 }),
      );
      edge.position.set(0, b.height * 0.92, -b.d * 0.48);
      g.add(edge);
    } else if (b.kind === 'bridge_pillar' || b.kind === 'highway_pillar') {
      const pillarMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), concreteMat);
      pillarMesh.position.y = b.height * 0.5;
      pillarMesh.castShadow = castShadow;
      pillarMesh.receiveShadow = true;
      g.add(pillarMesh);
      if (b.kind === 'highway_pillar') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.2, 0.45, b.d + 1.2), steelMat);
        cap.position.y = b.height + 0.1;
        g.add(cap);
      }
    } else if (b.kind === 'stair_tower') {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), steelMat);
      shaft.position.y = b.height * 0.5;
      shaft.castShadow = castShadow;
      const glassLift = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.55, b.height * 0.7, 0.12), glassMat);
      glassLift.position.set(0, b.height * 0.45, b.d * 0.5 + 0.05);
      g.add(shaft, glassLift);
    } else if (b.kind === 'shelter') {
      // Open mmcité-style glass/steel bus canopy
      const clearGlass = new THREE.MeshStandardMaterial({
        color: 0xa5f3fc,
        transparent: true,
        opacity: 0.28,
        roughness: 0.05,
        metalness: 0.55,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.08,
      });
      for (const oz of [-b.d * 0.42, b.d * 0.42]) {
        for (const ox of [-b.w * 0.35, b.w * 0.35]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, b.height * 0.92, 6), steelMat);
          post.position.set(ox, b.height * 0.46, oz);
          post.castShadow = castShadow;
          g.add(post);
        }
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.4, 0.14, b.d + 1.0), roofCol);
      roof.position.y = b.height * 0.96;
      roof.castShadow = castShadow;
      const glassWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, b.height * 0.7, b.d * 0.85), clearGlass);
      glassWall.position.set(shelterGlassX(b), b.height * 0.4, 0);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, b.d * 0.7), steelMat);
      bench.position.set(shelterGlassX(b), 0.55, 0);
      g.add(roof, glassWall, bench);
    } else if (b.kind === 'glass_annex') {
      // Filandr: transparent high-tech cube, thin steel columns, thin flat roof
      const clearGlass = new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.32,
        roughness: 0.04,
        metalness: 0.65,
        emissive: 0x0284c7,
        emissiveIntensity: 0.12,
      });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.25, b.d), darkConcrete);
      floor.position.y = 0.12;
      floor.receiveShadow = true;
      g.add(floor);
      // Perimeter thin columns
      for (const ox of [-b.w * 0.42, -b.w * 0.14, b.w * 0.14, b.w * 0.42]) {
        for (const oz of [-b.d * 0.42, b.d * 0.42]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, b.height * 0.92, 8), steelMat);
          col.position.set(ox, b.height * 0.48, oz);
          col.castShadow = castShadow;
          g.add(col);
        }
      }
      for (const oz of [-b.d * 0.2, b.d * 0.2]) {
        for (const ox of [-b.w * 0.42, b.w * 0.42]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, b.height * 0.92, 8), steelMat);
          col.position.set(ox, b.height * 0.48, oz);
          g.add(col);
        }
      }
      // Four glass curtain walls
      const panes: [number, number, number, number, number][] = [
        [b.w, b.height * 0.85, 0.08, 0, b.d * 0.5 + 0.04],
        [b.w, b.height * 0.85, 0.08, 0, -b.d * 0.5 - 0.04],
        [0.08, b.height * 0.85, b.d, b.w * 0.5 + 0.04, 0],
        [0.08, b.height * 0.85, b.d, -b.w * 0.5 - 0.04, 0],
      ];
      for (const [gw, gh, gd, gx, gz] of panes) {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), clearGlass);
        pane.position.set(gx, b.height * 0.5, gz);
        g.add(pane);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, 0.28, b.d + 0.8), roofMat);
      roof.position.y = b.height + 0.05;
      roof.castShadow = castShadow;
      g.add(roof);
      // Roof clerestory strip (Filandr louvers vibe)
      const louvers = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.9, 0.35, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }),
      );
      louvers.position.set(0, b.height - 0.3, 0);
      g.add(louvers);
    } else if (b.kind === 'historic') {
      // Neo-baroque cream hall: pitched roof, cornice, arched windows on west facade
      const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height * 0.82, b.d), facade);
      body.position.y = b.height * 0.41;
      body.castShadow = castShadow;
      body.receiveShadow = true;
      g.add(body);
      // Corner pilasters
      for (const oz of [-b.d * 0.48, b.d * 0.48]) {
        for (const ox of [-b.w * 0.48, b.w * 0.48]) {
          const pil = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, b.height * 0.85, 0.7),
            new THREE.MeshStandardMaterial({ color: 0xc4b5a0, roughness: 0.65 }),
          );
          pil.position.set(ox, b.height * 0.42, oz);
          g.add(pil);
        }
      }
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.0, 0.5, b.d + 1.0), roofCol);
      cornice.position.y = b.height * 0.84;
      g.add(cornice);
      // Pitched roof ridge along N–S
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 0.22, b.d + 0.6), roofCol);
      roofL.position.set(-b.w * 0.12, b.height * 0.95, 0);
      roofL.rotation.z = 0.28;
      const roofR = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 0.22, b.d + 0.6), roofCol);
      roofR.position.set(b.w * 0.12, b.height * 0.95, 0);
      roofR.rotation.z = -0.28;
      g.add(roofL, roofR);
      // Iron roof railing
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.3, 0.55, b.d * 0.92),
        new THREE.MeshStandardMaterial({ color: 0x1c1917, metalness: 0.7, roughness: 0.35 }),
      );
      rail.position.set(0, b.height * 1.08, 0);
      g.add(rail);
      // West facade arched windows (toward Peterkova)
      const archMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.14,
        roughness: 0.5,
      });
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 6; c++) {
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.8), archMat);
          pane.position.set(
            -b.w * 0.5 - 0.06,
            3.0 + r * 3.8,
            -b.d * 0.38 + (c + 0.5) * ((b.d * 0.76) / 6),
          );
          pane.rotation.y = -Math.PI / 2;
          g.add(pane);
        }
      }
      // East track-side windows
      for (let c = 0; c < 5; c++) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), archMat);
        pane.position.set(
          b.w * 0.5 + 0.06,
          4.2,
          -b.d * 0.35 + (c + 0.5) * ((b.d * 0.7) / 5),
        );
        pane.rotation.y = Math.PI / 2;
        g.add(pane);
      }
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), facade);
      body.position.y = b.height * 0.5;
      body.castShadow = castShadow;
      body.receiveShadow = true;
      g.add(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.6, 0.35, b.d + 0.6), roofCol);
      roof.position.y = b.height + 0.15;
      g.add(roof);

      if (b.kind === 'dpo') {
        // Brick DPO info — horizontal strip windows
        const winMat = new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          emissive: 0x0284c7,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.55,
          roughness: 0.15,
          metalness: 0.5,
        });
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 3; c++) {
            const pane = new THREE.Mesh(new THREE.PlaneGeometry((b.d * 0.7) / 3, 1.4), winMat);
            pane.position.set(
              -b.w * 0.5 - 0.06,
              2.2 + r * 2.6,
              -b.d * 0.35 + (c + 0.5) * ((b.d * 0.7) / 3),
            );
            pane.rotation.y = -Math.PI / 2;
            g.add(pane);
          }
        }
      }
    }

    if (b.signText && b.signSide) {
      const tex = createStationSignTexture(b.signText, b.signColor ?? '#0f172a');
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.45,
        roughness: 0.55,
      });
      const signSpan = b.signSide === 'west' || b.signSide === 'east' ? b.d : b.w;
      const signW = Math.min(signSpan * 0.82, b.signText.length > 10 ? 28 : 12);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, 1.8), mat);
      const y = b.height * 0.62;
      if (b.signSide === 'south') sign.position.set(0, y, b.d * 0.5 + 0.12);
      else if (b.signSide === 'north') {
        sign.position.set(0, y, -b.d * 0.5 - 0.12);
        sign.rotation.y = Math.PI;
      } else if (b.signSide === 'east') {
        sign.position.set(b.w * 0.5 + 0.12, y, 0);
        sign.rotation.y = Math.PI / 2;
      } else {
        sign.position.set(-b.w * 0.5 - 0.12, y, 0);
        sign.rotation.y = -Math.PI / 2;
      }
      g.add(sign);
    }

    root.add(g);
  }

  // Departure board (plaza, west of Filandr)
  {
    const board = new THREE.Group();
    board.position.set(-48, 0, 18);
    board.rotation.y = Math.PI / 2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.0, 0.4), steelMat);
    frame.position.y = 2.8;
    frame.castShadow = castShadow;
    const boardTex = createDepartureBoardTexture();
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(5.7, 3.5),
      new THREE.MeshStandardMaterial({
        map: boardTex,
        emissive: 0xffffff,
        emissiveMap: boardTex,
        emissiveIntensity: 0.65,
        roughness: 0.4,
      }),
    );
    screen.position.set(0, 2.8, 0.22);
    board.add(frame, screen);
    root.add(board);
  }

  // Station clock on plaza
  {
    const clock = new THREE.Group();
    clock.position.set(-46, 0, -22);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 6.4, 8), steelMat);
    mast.position.y = 3.2;
    mast.castShadow = castShadow;
    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xf8fafc,
      emissiveIntensity: 0.35,
    });
    const handMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    for (const side of [1, -1]) {
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), faceMat);
      face.position.set(side * 0.32, 6.5, 0);
      face.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      const hour = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.1), handMat);
      hour.position.set(side * 0.36, 6.6, 0.14);
      hour.rotation.x = -0.6;
      clock.add(face, hour);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.07, 8, 28), orangeMat);
    rim.position.y = 6.5;
    rim.rotation.y = Math.PI / 2;
    clock.add(mast, rim);
    root.add(clock);
  }

  // Plaza + roundabout lamp posts
  for (const [lx, lz] of [
    [-95, -40],
    [-95, 10],
    [-58, -40],
    [-58, 10],
    [-50, -55],
    [-50, 30],
    [-78, 52],
    [-62, -92],
    [-100, 52],
    [-40, -92],
  ] as [number, number][]) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.5, 6), steelMat);
    pole.position.y = 2.75;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.7), lampMat);
    head.position.y = 5.6;
    lamp.add(pole, head);
    root.add(lamp);
  }

  // Roundabout centre markers (low kerb rings in 3D)
  for (const rb of SVINOV_MAP_DATA.roundabouts) {
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(rb.r * 0.38, rb.r * 0.42, 0.35, 28),
      new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.85 }),
    );
    island.position.set(rb.x, 0.18, rb.z);
    island.receiveShadow = true;
    const green = new THREE.Mesh(
      new THREE.CylinderGeometry(rb.r * 0.28, rb.r * 0.3, 0.5, 20),
      new THREE.MeshStandardMaterial({ color: 0x1f4d36, roughness: 0.92 }),
    );
    green.position.set(rb.x, 0.4, rb.z);
    root.add(island, green);
  }

  for (const p of SVINOV_MAP_DATA.platforms) {
    for (const [z0, z1] of railwaySections(p.cz - p.d / 2, p.cz + p.d / 2)) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.22, z1 - z0), concreteMat);
      slab.position.set(p.cx, 0, (z0 + z1) / 2);
      slab.receiveShadow = true;
      root.add(slab);
      for (const side of [-1, 1]) {
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.02, z1 - z0),
          new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
        );
        line.position.set(p.cx + side * p.w * 0.42, 0.11, (z0 + z1) / 2);
        root.add(line);
      }
    }
  }

  for (const t of SVINOV_MAP_DATA.tracks) {
    for (const [z0, z1] of railwaySections(t.z0, t.z1)) {
      for (const dx of [-0.55, 0.55]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, z1 - z0), railMat);
        rail.position.set(t.x + dx, 0.08, (z0 + z1) / 2);
        root.add(rail);
      }
    }
  }

  for (const tr of SVINOV_MAP_DATA.trains) {
    const train = new THREE.Group();
    train.position.set(tr.cx, 0, tr.cz);
    train.rotation.y = Math.PI / 2; // N–S tracks: cars along Z
    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tr.color),
      roughness: 0.32,
      metalness: 0.55,
    });
    const cars = 4;
    const carW = tr.w / cars - 0.3;
    for (let i = 0; i < cars; i++) {
      const ox = -tr.w * 0.5 + carW * 0.5 + i * (carW + 0.3);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(carW, tr.h * 0.72, tr.d), bodyMat);
      hull.position.set(ox, tr.h * 0.45, 0);
      hull.castShadow = castShadow;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(carW * 0.98, 0.22, tr.d * 1.02),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
      );
      stripe.position.set(ox, tr.h * 0.55, 0);
      const windows = new THREE.Mesh(
        new THREE.BoxGeometry(carW * 0.7, 0.7, 0.08),
        new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          emissive: 0x0284c7,
          emissiveIntensity: 0.25,
          transparent: true,
          opacity: 0.55,
        }),
      );
      windows.position.set(ox, tr.h * 0.62, tr.d * 0.5 + 0.02);
      train.add(hull, stripe, windows);
    }
    const labelTex = createStationSignTexture(tr.label, '#f8fafc', '#0f172a');
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(7, tr.w * 0.22), 1.0),
      new THREE.MeshStandardMaterial({
        map: labelTex,
        emissive: 0xffffff,
        emissiveMap: labelTex,
        emissiveIntensity: 0.4,
      }),
    );
    label.position.set(0, tr.h * 0.85, tr.d * 0.5 + 0.08);
    train.add(label);
    root.add(train);
  }

  // Open-top cutaway keeps the equivalent of both underpasses readable from the combat camera.
  {
    const neon = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.1,
    });
    for (const up of SVINOV_MAP_DATA.underpasses) {
      const cx = (up.minX + up.maxX) * 0.5;
      const cz = (up.minZ + up.maxZ) * 0.5;
      const cw = up.maxX - up.minX;
      const cd = up.maxZ - up.minZ;
      const floor = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.09, cd), concreteMat);
      floor.position.set(cx, -0.02, cz);
      floor.receiveShadow = true;
      root.add(floor);
      for (const z of [up.minZ + 0.4, up.maxZ - 0.4]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.018, 0.12), neon);
        strip.position.set(cx, 0.03, z);
        root.add(strip);
      }
      const placards = [[up.minX + 0.8, up.name] as const, ...SVINOV_MAP_DATA.platforms.map((p) => [p.cx, p.name] as const)];
      for (const [x, text] of placards) {
        const tex = createStationSignTexture(text, '#f8fafc', '#144d8a');
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(5.2, 1.3),
          new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55 }),
        );
        sign.rotation.x = -Math.PI / 2;
        sign.position.set(x, 0.05, cz);
        root.add(sign);
      }
    }
  }

  // Twin fountain basins in front of Filandr (cooling system vibe)
  {
    const f = SVINOV_MAP_DATA.fountain;
    for (const [ox, oz] of [
      [0, 0],
      [0, -12],
    ] as [number, number][]) {
      const basin = new THREE.Mesh(
        new THREE.CylinderGeometry(f.r, f.r * 1.05, 0.45, 24),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.35, roughness: 0.4 }),
      );
      basin.position.set(f.x + ox, 0.22, f.z + oz);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(f.r * 0.85, f.r * 0.85, 0.12, 24),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.65,
          roughness: 0.15,
        }),
      );
      water.position.set(f.x + ox, 0.42, f.z + oz);
      root.add(basin, water);
    }
    const sculpture = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.2, 0.26, 64, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 }),
    );
    sculpture.position.set(f.x - 8, 1.6, f.z - 6);
    sculpture.castShadow = castShadow;
    root.add(sculpture);
  }

  // === SVINOVSKÉ MOSTY — twin E–W decks with tram rails (nad přednádražím) ===
  const overpasses = new THREE.Group();
  overpasses.name = 'svinov-overpasses';
  root.add(overpasses);
  for (const hb of SVINOV_MAP_DATA.highwayBridges) {
    const span = hb.x1 - hb.x0;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(span, 0.55, hb.deckW), concreteMat);
    deck.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY, hb.cz);
    deck.castShadow = castShadow;
    deck.receiveShadow = true;
    overpasses.add(deck);

    const asphalt = new THREE.Mesh(
      new THREE.BoxGeometry(span - 2, 0.08, hb.deckW - 1.4),
      new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.55, metalness: 0.2 }),
    );
    asphalt.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY + 0.32, hb.cz);
    overpasses.add(asphalt);

    // Tram twin rails on inner half of deck
    for (const oz of [-2.2, -1.4, 1.4, 2.2]) {
      const tramRail = new THREE.Mesh(new THREE.BoxGeometry(span - 4, 0.06, 0.12), railMat);
      tramRail.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY + 0.4, hb.cz + oz);
      overpasses.add(tramRail);
    }

    const yellow = new THREE.Mesh(
      new THREE.BoxGeometry(span - 6, 0.05, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    yellow.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY + 0.38, hb.cz);
    overpasses.add(yellow);

    for (const side of [-1, 1]) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(span, 1.35, 0.35), steelMat);
      barrier.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY + 0.9, hb.cz + side * (hb.deckW * 0.48));
      overpasses.add(barrier);
    }

    for (let x = hb.x0 + 14; x < hb.x1; x += 24) {
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 5), steelMat);
        pole.position.set(x, hb.deckY + 1.9, hb.cz + side * (hb.deckW * 0.35));
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), lampMat);
        bulb.position.set(x, hb.deckY + 3.5, hb.cz + side * (hb.deckW * 0.35));
        overpasses.add(pole, bulb);
      }
    }

    // Tram stop canopy mid-span
    const stop = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.2, hb.deckW * 0.55),
      roofMat,
    );
    stop.position.set(0, hb.deckY + 3.2, hb.cz);
    overpasses.add(stop);

    const plateTex = createStationSignTexture(hb.label, '#f8fafc', '#0f172a');
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 1.4),
      new THREE.MeshStandardMaterial({
        map: plateTex,
        emissive: 0xffffff,
        emissiveMap: plateTex,
        emissiveIntensity: 0.55,
      }),
    );
    plate.position.set(-40, hb.deckY - 1.1, hb.cz + hb.deckW * 0.52);
    overpasses.add(plate);
  }

  return root;
}

export function createSvinovPropMesh(
  kind: SvinovPropKind,
  obs: RectObstacle,
  castShadow: boolean,
  colorHex?: string,
): ObstacleMeshBundle {
  const group = new THREE.Group();
  group.position.set(obs.x, 0, obs.z);

  const primaryMat = new THREE.MeshStandardMaterial({
    color:
      kind === 'taxi'
        ? 0xeab308
        : kind === 'bus'
          ? colorHex ?? '#dc2626'
          : kind === 'car'
            ? colorHex ?? '#334155'
            : kind === 'kiosk'
              ? 0x475569
              : kind === 'dumpster'
                ? 0x1d4ed8
                : kind === 'planter'
                  ? 0x64748b
                  : kind === 'cart'
                    ? 0x94a3b8
                    : kind === 'bollard'
                      ? 0xf8fafc
                      : kind === 'signpost'
                        ? 0x1e293b
                        : 0x78716c,
    roughness: kind === 'taxi' || kind === 'car' || kind === 'bus' ? 0.35 : 0.75,
    metalness: kind === 'taxi' || kind === 'car' || kind === 'bus' ? 0.55 : 0.18,
  });

  if (kind === 'taxi' || kind === 'car') {
    const horiz = obs.w >= obs.d;
    const len = horiz ? obs.w : obs.d;
    const wid = horiz ? obs.d : obs.w;
    const carRoot = new THREE.Group();
    if (!horiz) carRoot.rotation.y = Math.PI / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(len * 0.96, 0.68, wid * 0.92), primaryMat);
    body.position.y = 0.58;
    body.castShadow = castShadow;
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.7 });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(len * 0.52, 0.52, wid * 0.82), glassMat);
    cabin.position.set(-len * 0.04, 1.15, 0);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.9 });
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
    wheelGeo.rotateX(Math.PI / 2);
    for (const wx of [-len * 0.3, len * 0.3]) {
      for (const wz of [-wid * 0.44, wid * 0.44]) {
        const wh = new THREE.Mesh(wheelGeo, wheelMat);
        wh.position.set(wx, 0.32, wz);
        carRoot.add(wh);
      }
    }
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (const wz of [-wid * 0.3, wid * 0.3]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.28), headMat);
      hl.position.set(len * 0.48, 0.62, wz);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.28), tailMat);
      tl.position.set(-len * 0.48, 0.62, wz);
      carRoot.add(hl, tl);
    }
    if (kind === 'taxi') {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.2, 0.76),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      taxiSign.position.set(0.05, 1.56, 0);
      carRoot.add(taxiSign);
    }
    carRoot.add(body, cabin);
    group.add(carRoot);
  } else if (kind === 'bus') {
    const horiz = obs.w >= obs.d;
    const len = horiz ? obs.w : obs.d;
    const wid = horiz ? obs.d : obs.w;
    const busRoot = new THREE.Group();
    if (!horiz) busRoot.rotation.y = Math.PI / 2;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(len * 0.98, obs.h * 0.78, wid * 0.92), primaryMat);
    hull.position.y = obs.h * 0.48;
    hull.castShadow = castShadow;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(len * 0.98, 0.28, wid * 0.95),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    stripe.position.y = obs.h * 0.55;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(len * 0.7, 0.7, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 }),
    );
    glass.position.set(0, obs.h * 0.62, wid * 0.48);
    busRoot.add(hull, stripe, glass);
    group.add(busRoot);
  } else if (kind === 'bench') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.12, obs.d), primaryMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.55, 0.1), primaryMat);
    back.position.set(0, 0.78, -obs.d * 0.4);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });
    for (const ox of [-obs.w * 0.35, obs.w * 0.35]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.1), legMat);
      leg.position.set(ox, 0.24, 0);
      group.add(leg);
    }
    group.add(seat, back);
  } else if (kind === 'kiosk') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h, obs.d), primaryMat);
    box.position.y = obs.h * 0.5;
    box.castShadow = castShadow;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w + 0.35, 0.22, obs.d + 0.35),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }),
    );
    roof.position.y = obs.h + 0.1;
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(obs.w * 0.68, 0.95),
      new THREE.MeshBasicMaterial({ color: 0xfde68a }),
    );
    win.position.set(0, 1.45, obs.d * 0.5 + 0.02);
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(obs.w * 0.5, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xea580c }),
    );
    badge.position.set(0, obs.h * 0.85, obs.d * 0.5 + 0.03);
    group.add(box, roof, win, badge);
  } else if (kind === 'cart') {
    const basket = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h * 0.55, obs.d), primaryMat);
    basket.position.y = obs.h * 0.55;
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.7, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
    );
    handle.position.set(-obs.w * 0.4, obs.h * 0.7, 0);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827 });
    for (const wz of [-obs.d * 0.35, obs.d * 0.35]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 8), wheelMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(obs.w * 0.25, 0.16, wz);
      group.add(wh);
    }
    group.add(basket, handle);
  } else if (kind === 'bollard') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, obs.h, 10), primaryMat);
    pole.position.y = obs.h * 0.5;
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.18, 10),
      new THREE.MeshBasicMaterial({ color: 0xea580c }),
    );
    stripe.position.y = obs.h * 0.72;
    group.add(pole, stripe);
  } else if (kind === 'signpost') {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, obs.h, 6),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 }),
    );
    pole.position.y = obs.h * 0.5;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.9, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xf97316 }),
    );
    board.position.y = obs.h * 0.85;
    group.add(pole, board);
  } else if (kind === 'dumpster') {
    const binColors = [0x1d4ed8, 0xeab308, 0x15803d];
    const binW = obs.w / 3 - 0.12;
    for (let i = 0; i < 3; i++) {
      const mat = i === 0 ? primaryMat : new THREE.MeshStandardMaterial({ color: binColors[i], roughness: 0.6 });
      const bin = new THREE.Mesh(new THREE.BoxGeometry(binW, obs.h * 0.86, obs.d * 0.9), mat);
      bin.position.set((i - 1) * (obs.w / 3), obs.h * 0.43, 0);
      bin.castShadow = castShadow;
      group.add(bin);
    }
  } else {
    // planter
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.65, obs.d), primaryMat);
    base.position.y = 0.32;
    base.castShadow = castShadow;
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(Math.min(obs.w, obs.d) * 0.42, 0),
      new THREE.MeshStandardMaterial({ color: 0x1f4d36, roughness: 0.92 }),
    );
    bush.position.y = 0.95;
    bush.scale.set(1.15, 0.75, 1.0);
    group.add(base, bush);
  }

  return { group, primaryMat };
}
