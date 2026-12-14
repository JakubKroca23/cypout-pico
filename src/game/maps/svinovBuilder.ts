import * as THREE from 'three';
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
    | 'underpass_wall'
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

export interface SvinovTrackData {
  z: number;
  x0: number;
  x1: number;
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

export interface SvinovRampData {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yStart: number;
  yEnd: number;
  axis: 'z' | 'x';
}

export interface SvinovDeckData {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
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
 * Ostrava-Svinov 280m — layout aligned with reality:
 * N: Svinovské mosty (E–W, tram+road) → Peterkova přednádraží →
 * neo-baroque hall + Filandr glass annex → tracks/platforms S with 2 underpasses.
 */
export const SVINOV_MAP_DATA: {
  buildings: SvinovBuildingData[];
  roads: SvinovRoadData[];
  tracks: SvinovTrackData[];
  platforms: SvinovPlatformData[];
  trains: SvinovTrainData[];
  props: SvinovPropPlacement[];
  /** Walkable ramps/deck onto Svinovské mosty (not the old removed footbridge). */
  bridgeDeck: SvinovDeckData;
  bridgeRamps: SvinovRampData[];
  underpasses: SvinovUnderpass[];
  /** @deprecated use underpasses[0] — kept for older ground-texture paths */
  underpass: SvinovUnderpass;
  highwayBridges: SvinovHighwayBridge[];
  fountain: { x: number; z: number; r: number };
} = {
  // Stair/ramp strip from Peterkova up onto mosty (playable)
  bridgeDeck: { minX: -8, maxX: 8, minZ: -128, maxZ: -108, y: 11 },
  bridgeRamps: [
    { minX: -8, maxX: 8, minZ: -108, maxZ: -88, yStart: 11, yEnd: 0, axis: 'z' },
  ],
  underpasses: [
    { minX: -38, maxX: -30, minZ: -48, maxZ: 78, name: 'Severní podchod' },
    { minX: 30, maxX: 38, minZ: -48, maxZ: 78, name: 'Jižní podchod' },
  ],
  underpass: { minX: -38, maxX: -30, minZ: -48, maxZ: 78, name: 'Severní podchod' },
  // Twin E–W decks north of hall (Opavská / tram to Poruba)
  highwayBridges: [
    { cz: -122, x0: -130, x1: 95, deckW: 15, deckY: 11, label: 'SVINOVSKÉ MOSTY · PORUBA' },
    { cz: -106, x0: -130, x1: 95, deckW: 15, deckY: 11, label: 'SVINOVSKÉ MOSTY · CENTRUM' },
  ],
  fountain: { x: 0, z: -36, r: 5.5 },
  roads: [
    // Peterkova forecourt
    { kind: 'plaza', width: 38, points: [[-85, -72], [85, -72]] },
    { kind: 'plaza', width: 28, points: [[-70, -42], [70, -42]] },
    { kind: 'road', width: 11, points: [[-100, -88], [100, -88]] },
    { kind: 'buslane', width: 9, points: [[-70, -88], [70, -88]] },
    { kind: 'road', width: 10, points: [[-95, -125], [-95, -20]] },
    { kind: 'road', width: 10, points: [[95, -125], [95, -20]] },
    { kind: 'sidewalk', width: 8, points: [[-34, -55], [-34, 70]] },
    { kind: 'sidewalk', width: 8, points: [[34, -55], [34, 70]] },
    { kind: 'highway', width: 14, points: [[-130, -122], [95, -122]] },
    { kind: 'highway', width: 14, points: [[-130, -106], [95, -106]] },
  ],
  // East–west corridor tracks (Přerov–Bohumín) south of the hall
  tracks: [
    { z: -8, x0: -120, x1: 120 },
    { z: -5, x0: -120, x1: 120 },
    { z: 12, x0: -120, x1: 120 },
    { z: 15, x0: -120, x1: 120 },
    { z: 32, x0: -120, x1: 120 },
    { z: 35, x0: -120, x1: 120 },
    { z: 52, x0: -120, x1: 120 },
    { z: 55, x0: -120, x1: 120 },
    { z: 70, x0: -120, x1: 120 },
    { z: 73, x0: -120, x1: 120 },
  ],
  // 4 full island platforms (gaps only at underpass mouths)
  platforms: [
    { cx: 0, cz: 3.5, w: 200, d: 5.8, name: 'Nástupiště 1 (čekárna)' },
    { cx: 0, cz: 23.5, w: 200, d: 5.8, name: 'Nástupiště 2' },
    { cx: 0, cz: 43.5, w: 200, d: 5.8, name: 'Nástupiště 3' },
    { cx: 0, cz: 61.5, w: 200, d: 5.8, name: 'Nástupiště 4' },
  ],
  trains: [
    { cx: -55, cz: -6.5, w: 48, d: 3.3, h: 3.7, color: '#b91c1c', label: 'ČD' },
    { cx: 50, cz: 13.5, w: 44, d: 3.3, h: 3.6, color: '#1d4ed8', label: 'ARRIVA' },
    { cx: -40, cz: 33.5, w: 40, d: 3.2, h: 3.5, color: '#f97316', label: 'RJ' },
    { cx: 45, cz: 53.5, w: 38, d: 3.2, h: 3.5, color: '#e2e8f0', label: 'LEO' },
  ],
  buildings: [
    // Neo-baroque historic hall (Peterkova) + Filandr glass annex toward tracks
    {
      id: 1,
      name: 'Historická výpravní budova',
      cx: 0,
      cz: -62,
      w: 58,
      d: 18,
      height: 13.5,
      facadeColor: '#c4b5a0',
      roofColor: '#3f2f28',
      signText: 'OSTRAVA-SVINOV',
      signColor: '#1c1917',
      signSide: 'north',
      kind: 'historic',
    },
    {
      id: 2,
      name: 'Prosklená přístavba (Filandr)',
      cx: 0,
      cz: -48,
      w: 42,
      d: 14,
      height: 9.5,
      facadeColor: '#94a3b8',
      roofColor: '#0f172a',
      signText: 'ČD CENTRUM',
      signColor: '#ea580c',
      signSide: 'south',
      glassFront: true,
      kind: 'glass_annex',
    },
    {
      id: 3,
      name: 'DPO / Info centrum',
      cx: 58,
      cz: -78,
      w: 16,
      d: 12,
      height: 7.2,
      facadeColor: '#475569',
      roofColor: '#1e293b',
      signText: 'DPO INFO',
      signColor: '#38bdf8',
      signSide: 'west',
      kind: 'dpo',
    },
    // Glass bus shelters along Peterkova
    {
      id: 4,
      name: 'Bus Svinov nádraží Z1',
      cx: -48,
      cz: -88,
      w: 14,
      d: 4.5,
      height: 3.8,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'BUS 43',
      signColor: '#38bdf8',
      signSide: 'south',
      kind: 'shelter',
    },
    {
      id: 5,
      name: 'Bus Svinov nádraží Z2',
      cx: -22,
      cz: -88,
      w: 14,
      d: 4.5,
      height: 3.8,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'BUS 79',
      signColor: '#38bdf8',
      signSide: 'south',
      kind: 'shelter',
    },
    {
      id: 6,
      name: 'Bus Svinov nádraží V1',
      cx: 22,
      cz: -88,
      w: 14,
      d: 4.5,
      height: 3.8,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'ODIS',
      signColor: '#facc15',
      signSide: 'south',
      kind: 'shelter',
    },
    {
      id: 7,
      name: 'Bus Svinov nádraží V2',
      cx: 48,
      cz: -88,
      w: 14,
      d: 4.5,
      height: 3.8,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'shelter',
    },
    {
      id: 8,
      name: 'Parkoviště KOMA',
      cx: -95,
      cz: -55,
      w: 22,
      d: 28,
      height: 5.5,
      facadeColor: '#3f4a58',
      roofColor: '#111827',
      kind: 'tech',
    },
    {
      id: 9,
      name: 'Stavědlo',
      cx: 105,
      cz: 40,
      w: 10,
      d: 12,
      height: 8,
      facadeColor: '#4b5563',
      roofColor: '#1f2937',
      kind: 'tech',
    },
    // Platform canopies (continuous, gaps near underpasses handled visually)
    {
      id: 10,
      name: 'Přístřešek N1',
      cx: 0,
      cz: 3.5,
      w: 160,
      d: 3.6,
      height: 4.4,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 11,
      name: 'Přístřešek N2',
      cx: 0,
      cz: 23.5,
      w: 160,
      d: 3.6,
      height: 4.4,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 12,
      name: 'Přístřešek N3',
      cx: 0,
      cz: 43.5,
      w: 160,
      d: 3.6,
      height: 4.4,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 13,
      name: 'Přístřešek N4',
      cx: 0,
      cz: 61.5,
      w: 160,
      d: 3.6,
      height: 4.4,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    // Underpass side walls (2 corridors)
    {
      id: 14,
      name: 'Severní podchod Z',
      cx: -40,
      cz: 15,
      w: 2.6,
      d: 120,
      height: 3.3,
      facadeColor: '#1e293b',
      roofColor: '#0f172a',
      kind: 'underpass_wall',
    },
    {
      id: 15,
      name: 'Severní podchod V',
      cx: -28,
      cz: 15,
      w: 2.6,
      d: 120,
      height: 3.3,
      facadeColor: '#1e293b',
      roofColor: '#0f172a',
      kind: 'underpass_wall',
    },
    {
      id: 16,
      name: 'Jižní podchod Z',
      cx: 28,
      cz: 15,
      w: 2.6,
      d: 120,
      height: 3.3,
      facadeColor: '#1e293b',
      roofColor: '#0f172a',
      kind: 'underpass_wall',
    },
    {
      id: 17,
      name: 'Jižní podchod V',
      cx: 40,
      cz: 15,
      w: 2.6,
      d: 120,
      height: 3.3,
      facadeColor: '#1e293b',
      roofColor: '#0f172a',
      kind: 'underpass_wall',
    },
    // Stair towers up to Svinovské mosty
    {
      id: 18,
      name: 'Výtah / schody na mosty Z',
      cx: -55,
      cz: -98,
      w: 6,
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
      cx: 55,
      cz: -98,
      w: 6,
      d: 8,
      height: 12,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      signText: 'TRAM',
      signColor: '#38bdf8',
      signSide: 'south',
      kind: 'stair_tower',
    },
    // Highway pillars under E–W decks
    hwyPillar(20, 'Most pilíř A1', -100, -122, 11),
    hwyPillar(21, 'Most pilíř A2', -50, -122, 11),
    hwyPillar(22, 'Most pilíř A3', 0, -122, 11),
    hwyPillar(23, 'Most pilíř A4', 50, -122, 11),
    hwyPillar(24, 'Most pilíř B1', -100, -106, 11),
    hwyPillar(25, 'Most pilíř B2', -50, -106, 11),
    hwyPillar(26, 'Most pilíř B3', 0, -106, 11),
    hwyPillar(27, 'Most pilíř B4', 50, -106, 11),
  ],
  props: [
    // Taxi on Peterkova east
    { kind: 'taxi', x: 78, z: -70, w: 4.6, d: 2.1, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'taxi', x: 78, z: -62, w: 4.6, d: 2.1, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'taxi', x: 78, z: -54, w: 4.6, d: 2.1, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'signpost', x: 70, z: -80, w: 0.55, d: 0.55, h: 2.8, blocksVision: false, destructible: true, hp: 80 },
    // Buses at Peterkova stops
    { kind: 'bus', x: -48, z: -95, w: 12.5, d: 3.3, h: 3.2, color: '#dc2626', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'bus', x: -22, z: -95, w: 12.5, d: 3.3, h: 3.2, color: '#2563eb', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'bus', x: 22, z: -95, w: 12.5, d: 3.3, h: 3.2, color: '#16a34a', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'bus', x: 48, z: -95, w: 12.5, d: 3.3, h: 3.2, color: '#ca8a04', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    // Drop-off / parking
    { kind: 'car', x: -70, z: -55, w: 2.1, d: 4.6, h: 1.5, color: '#334155', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: -70, z: -45, w: 2.1, d: 4.6, h: 1.5, color: '#1e3a5f', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: 88, z: -48, w: 2.1, d: 4.6, h: 1.5, color: '#3f3f46', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: -40, z: -32, w: 4.6, d: 2.1, h: 1.5, color: '#44403c', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: 40, z: -32, w: 4.6, d: 2.1, h: 1.5, color: '#27272a', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    // Plaza — fountain ring + stalls (ex platform-1 vibe)
    { kind: 'kiosk', x: -22, z: -28, w: 3.6, d: 2.5, h: 2.5, blocksVision: true, destructible: true, hp: 260 },
    { kind: 'kiosk', x: 24, z: -26, w: 3.6, d: 2.5, h: 2.5, blocksVision: true, destructible: true, hp: 260 },
    { kind: 'bench', x: -12, z: -38, w: 3.2, d: 0.7, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 12, z: -38, w: 3.2, d: 0.7, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: -18, z: -18, w: 3.0, d: 0.7, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 18, z: -18, w: 3.0, d: 0.7, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'planter', x: -50, z: -40, w: 2.5, d: 1.4, h: 1.15, blocksVision: false, destructible: true, hp: 300 },
    { kind: 'planter', x: 50, z: -40, w: 2.5, d: 1.4, h: 1.15, blocksVision: false, destructible: true, hp: 300 },
    { kind: 'planter', x: -8, z: -36, w: 2.2, d: 1.3, h: 1.1, blocksVision: false, destructible: true, hp: 280 },
    { kind: 'planter', x: 8, z: -36, w: 2.2, d: 1.3, h: 1.1, blocksVision: false, destructible: true, hp: 280 },
    { kind: 'bollard', x: -14, z: -50, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: -6, z: -50, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: 6, z: -50, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: 14, z: -50, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'signpost', x: 0, z: -55, w: 0.7, d: 0.7, h: 3.4, blocksVision: false, destructible: true, hp: 100 },
    { kind: 'cart', x: -6, z: -22, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'cart', x: 10, z: -20, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'dumpster', x: -85, z: -78, w: 3.2, d: 1.5, h: 1.4, blocksVision: true, destructible: true, hp: 170 },
    { kind: 'dumpster', x: 85, z: -70, w: 3.2, d: 1.5, h: 1.4, blocksVision: true, destructible: true, hp: 170 },
    // Platform furniture
    { kind: 'bench', x: -70, z: 3.5, w: 3.0, d: 0.65, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 70, z: 3.5, w: 3.0, d: 0.65, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: -60, z: 23.5, w: 3.0, d: 0.65, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 60, z: 23.5, w: 3.0, d: 0.65, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'cart', x: -50, z: 43.5, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'cart', x: 50, z: 61.5, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'kiosk', x: -75, z: 3.5, w: 3.4, d: 2.4, h: 2.4, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'planter', x: -15, z: 3.5, w: 2.2, d: 1.2, h: 1.05, blocksVision: false, destructible: true, hp: 260 },
    { kind: 'planter', x: 15, z: 3.5, w: 2.2, d: 1.2, h: 1.05, blocksVision: false, destructible: true, hp: 260 },
  ],
};

const GROUND_SPAN = SVINOV_WORLD + 80;

/** Sample walkable ground height — ramps onto Svinovské mosty + deck strips. */
export function sampleSvinovGroundY(x: number, z: number): number {
  for (const hb of SVINOV_MAP_DATA.highwayBridges) {
    const half = hb.deckW * 0.5;
    if (x >= hb.x0 && x <= hb.x1 && z >= hb.cz - half && z <= hb.cz + half) {
      return hb.deckY;
    }
  }
  const deck = SVINOV_MAP_DATA.bridgeDeck;
  if (x >= deck.minX && x <= deck.maxX && z >= deck.minZ && z <= deck.maxZ) {
    return deck.y;
  }
  for (const ramp of SVINOV_MAP_DATA.bridgeRamps) {
    if (x < ramp.minX || x > ramp.maxX || z < ramp.minZ || z > ramp.maxZ) continue;
    if (ramp.axis === 'z') {
      const t = (z - ramp.minZ) / Math.max(0.001, ramp.maxZ - ramp.minZ);
      return ramp.yStart + (ramp.yEnd - ramp.yStart) * t;
    }
    const t = (x - ramp.minX) / Math.max(0.001, ramp.maxX - ramp.minX);
    return ramp.yStart + (ramp.yEnd - ramp.yStart) * t;
  }
  return 0;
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

  const plazaZ0 = toPx(-100);
  const plazaZ1 = toPx(-10);
  const plazaX0 = toPx(-100);
  const plazaX1 = toPx(100);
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
    const px = toPx(-70 + rand() * 140);
    const pz = toPx(-70 + rand() * 100);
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

  ctx.fillStyle = 'rgba(226, 232, 240, 0.4)';
  for (const cx of [-36, 0, 36]) {
    const px = toPx(cx);
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(px - 12, toPx(-82 + i * 1.4) - 2, 24, 5);
    }
  }

  const railMinZ = toPx(74);
  const railMaxZ = toPx(116);
  ctx.fillStyle = '#2c241e';
  ctx.fillRect(toPx(-100), railMinZ, toPx(100) - toPx(-100), railMaxZ - railMinZ);

  ctx.fillStyle = '#3d4654';
  for (const p of SVINOV_MAP_DATA.platforms) {
    ctx.fillRect(toPx(p.cx - p.w * 0.5), toPx(p.cz - p.d * 0.5), p.w * pxPerMeter, p.d * pxPerMeter);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(toPx(p.cx - p.w * 0.5), toPx(p.cz - p.d * 0.5), p.w * pxPerMeter, p.d * pxPerMeter);
  }

  for (const t of SVINOV_MAP_DATA.tracks) {
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(toPx(t.x0), toPx(t.z - 0.55));
    ctx.lineTo(toPx(t.x1), toPx(t.z - 0.55));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toPx(t.x0), toPx(t.z + 0.55));
    ctx.lineTo(toPx(t.x1), toPx(t.z + 0.55));
    ctx.stroke();
  }

  for (const up of SVINOV_MAP_DATA.underpasses) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
    ctx.fillRect(toPx(up.minX), toPx(up.minZ), (up.maxX - up.minX) * pxPerMeter, (up.maxZ - up.minZ) * pxPerMeter);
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
    if (b.kind === 'canopy' || b.kind === 'bridge_pillar') continue;
    ctx.fillRect(toPx(b.cx - b.w * 0.5), toPx(b.cz - b.d * 0.5), b.w * pxPerMeter, b.d * pxPerMeter);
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

  for (const b of SVINOV_MAP_DATA.buildings) {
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
      for (const ox of [-b.w * 0.35, b.w * 0.35]) {
        for (const oz of [-b.d * 0.25, b.d * 0.25]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, b.height * 0.85, 6), steelMat);
          post.position.set(ox, b.height * 0.42, oz);
          post.castShadow = castShadow;
          g.add(post);
        }
      }
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.22, b.d + 0.8), roofCol);
      canopy.position.y = b.height * 0.92;
      canopy.castShadow = castShadow;
      g.add(canopy);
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
    } else if (b.kind === 'underpass_wall') {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), darkConcrete);
      wall.position.y = b.height * 0.5;
      wall.castShadow = castShadow;
      wall.receiveShadow = true;
      g.add(wall);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(b.w + 2.4, 0.28, b.d), darkConcrete);
      slab.position.set(b.cx < 0 ? 1.2 : -1.2, b.height + 0.1, 0);
      g.add(slab);
    } else if (b.kind === 'stair_tower') {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), steelMat);
      shaft.position.y = b.height * 0.5;
      shaft.castShadow = castShadow;
      const glassLift = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.55, b.height * 0.7, 0.12), glassMat);
      glassLift.position.set(0, b.height * 0.45, b.d * 0.5 + 0.05);
      g.add(shaft, glassLift);
    } else if (b.kind === 'shelter') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.35, b.height * 0.7, b.d), facade);
      base.position.set(-b.w * 0.25, b.height * 0.35, 0);
      base.castShadow = castShadow;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.2, 0.18, b.d + 0.6), roofCol);
      roof.position.y = b.height * 0.95;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.08, b.height * 0.55, b.d * 0.9), glassMat);
      glass.position.set(b.w * 0.15, b.height * 0.4, 0);
      g.add(base, roof, glass);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), facade);
      body.position.y = b.height * 0.5;
      body.castShadow = castShadow;
      body.receiveShadow = true;
      g.add(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.6, 0.35, b.d + 0.6), roofCol);
      roof.position.y = b.height + 0.15;
      g.add(roof);

      if (b.glassFront) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.82, b.height * 0.55, 0.12), glassMat);
        win.position.set(0, b.height * 0.48, b.d * 0.5 + 0.05);
        g.add(win);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.9, 0.4, 0.14), orangeMat);
        stripe.position.set(0, b.height * 0.78, b.d * 0.5 + 0.06);
        g.add(stripe);
      }

      if (b.kind === 'historic') {
        // Neo-baroque cream facade with arched window rows
        const archMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0xfbbf24,
          emissiveIntensity: 0.12,
          roughness: 0.55,
        });
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 7; c++) {
            const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), archMat);
            pane.position.set(-b.w * 0.38 + (c + 0.5) * ((b.w * 0.76) / 7), 3.2 + r * 3.6, -b.d * 0.5 - 0.08);
            pane.rotation.y = Math.PI;
            g.add(pane);
          }
        }
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, 0.45, b.d + 0.8), roofCol);
        cornice.position.y = b.height * 0.88;
        g.add(cornice);
      }

      if (b.kind === 'wing' || b.kind === 'hall' || b.kind === 'glass_annex' || b.kind === 'dpo') {
        const winMat = new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          emissive: 0x0284c7,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.55,
          roughness: 0.15,
          metalness: 0.5,
        });
        const cols = b.kind === 'glass_annex' ? 8 : b.kind === 'hall' ? 10 : 3;
        const rows = b.kind === 'glass_annex' ? 2 : b.kind === 'hall' ? 3 : 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const pane = new THREE.Mesh(new THREE.PlaneGeometry((b.w * 0.7) / cols, 1.5), winMat);
            const px = -b.w * 0.38 + (c + 0.5) * ((b.w * 0.76) / cols);
            const py = 2.4 + r * 2.8;
            pane.position.set(px, py, b.d * 0.5 + 0.08);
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
      const signW = Math.min(b.w * 0.72, b.signText.length > 10 ? 28 : 12);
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

  // Departure board
  {
    const board = new THREE.Group();
    board.position.set(-20, 0, -52);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.0, 0.4), steelMat);
    frame.position.y = 2.8;
    frame.castShadow = castShadow;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(5.7, 3.5),
      new THREE.MeshStandardMaterial({
        map: createDepartureBoardTexture(),
        emissive: 0xffffff,
        emissiveMap: createDepartureBoardTexture(),
        emissiveIntensity: 0.65,
        roughness: 0.4,
      }),
    );
    screen.position.set(0, 2.8, 0.22);
    board.add(frame, screen);
    root.add(board);
  }

  // Station clock
  {
    const clock = new THREE.Group();
    clock.position.set(18, 0, -42);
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
      face.position.set(0, 6.5, side * 0.32);
      if (side < 0) face.rotation.y = Math.PI;
      const hour = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.05), handMat);
      hour.position.set(0.14, 6.6, side * 0.36);
      hour.rotation.z = -0.6;
      clock.add(face, hour);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.07, 8, 28), orangeMat);
    rim.position.y = 6.5;
    clock.add(mast, rim);
    root.add(clock);
  }

  // Plaza lamp posts
  for (const [lx, lz] of [
    [-45, -75],
    [45, -75],
    [-60, -40],
    [60, -40],
    [-20, -30],
    [20, -30],
    [-80, -95],
    [80, -95],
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

  for (const p of SVINOV_MAP_DATA.platforms) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.4, p.d), concreteMat);
    slab.position.set(p.cx, 0.2, p.cz);
    slab.receiveShadow = true;
    root.add(slab);
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(p.w * 0.96, 0.04, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    line.position.set(p.cx, 0.42, p.cz + (p.cz < 95 ? p.d * 0.42 : -p.d * 0.42));
    root.add(line);
  }

  for (const t of SVINOV_MAP_DATA.tracks) {
    const len = t.x1 - t.x0;
    for (const dz of [-0.55, 0.55]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.1), railMat);
      rail.position.set((t.x0 + t.x1) * 0.5, 0.12, t.z + dz);
      root.add(rail);
    }
  }

  for (const tr of SVINOV_MAP_DATA.trains) {
    const train = new THREE.Group();
    train.position.set(tr.cx, 0, tr.cz);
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

  // Ramp/walk from Peterkova up onto Svinovské mosty
  {
    const deck = SVINOV_MAP_DATA.bridgeDeck;
    const dw = deck.maxX - deck.minX;
    const dd = deck.maxZ - deck.minZ;
    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.28, dd), concreteMat);
    deckMesh.position.set((deck.minX + deck.maxX) * 0.5, deck.y, (deck.minZ + deck.maxZ) * 0.5);
    deckMesh.castShadow = castShadow;
    root.add(deckMesh);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, dd), steelMat);
      rail.position.set(side < 0 ? deck.minX : deck.maxX, deck.y + 0.7, (deck.minZ + deck.maxZ) * 0.5);
      root.add(rail);
    }
    for (const ramp of SVINOV_MAP_DATA.bridgeRamps) {
      const rw = ramp.maxX - ramp.minX;
      const rd = ramp.maxZ - ramp.minZ;
      const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.22, rd), concreteMat);
      const midY = (ramp.yStart + ramp.yEnd) * 0.5;
      rampMesh.position.set((ramp.minX + ramp.maxX) * 0.5, midY, (ramp.minZ + ramp.maxZ) * 0.5);
      const pitch = Math.atan2(ramp.yEnd - ramp.yStart, rd);
      rampMesh.rotation.x = -pitch;
      rampMesh.castShadow = castShadow;
      root.add(rampMesh);
    }
  }

  // Twin underpass ceilings + cyan strips
  {
    const neon = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.1,
    });
    for (const up of SVINOV_MAP_DATA.underpasses) {
      const cx = (up.minX + up.maxX) * 0.5;
      const cw = up.maxX - up.minX;
      const ceil = new THREE.Mesh(
        new THREE.BoxGeometry(cw, 0.25, up.maxZ - up.minZ),
        darkConcrete,
      );
      ceil.position.set(cx, 3.15, (up.minZ + up.maxZ) * 0.5);
      root.add(ceil);
      for (let z = up.minZ + 6; z < up.maxZ; z += 14) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.85, 0.07, 0.22), neon);
        strip.position.set(cx, 3.0, z);
        root.add(strip);
      }
    }
  }

  // Fountain + abstract "Levitace" sculpture on přednádraží
  {
    const f = SVINOV_MAP_DATA.fountain;
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(f.r, f.r * 1.05, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.35, roughness: 0.4 }),
    );
    basin.position.set(f.x, 0.22, f.z);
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
    water.position.set(f.x, 0.42, f.z);
    const sculpture = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.35, 0.28, 64, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 }),
    );
    sculpture.position.set(f.x + 9, 1.6, f.z - 2);
    sculpture.castShadow = castShadow;
    root.add(basin, water, sculpture);
  }

  // === SVINOVSKÉ MOSTY — twin E–W decks with tram rails (nad přednádražím) ===
  for (const hb of SVINOV_MAP_DATA.highwayBridges) {
    const span = hb.x1 - hb.x0;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(span, 0.55, hb.deckW), concreteMat);
    deck.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY, hb.cz);
    deck.castShadow = castShadow;
    deck.receiveShadow = true;
    root.add(deck);

    const asphalt = new THREE.Mesh(
      new THREE.BoxGeometry(span - 2, 0.08, hb.deckW - 1.4),
      new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.55, metalness: 0.2 }),
    );
    asphalt.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY + 0.32, hb.cz);
    root.add(asphalt);

    // Tram twin rails on inner half of deck
    for (const oz of [-2.2, -1.4, 1.4, 2.2]) {
      const tramRail = new THREE.Mesh(new THREE.BoxGeometry(span - 4, 0.06, 0.12), railMat);
      tramRail.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY + 0.4, hb.cz + oz);
      root.add(tramRail);
    }

    const yellow = new THREE.Mesh(
      new THREE.BoxGeometry(span - 6, 0.05, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    yellow.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY + 0.38, hb.cz);
    root.add(yellow);

    for (const side of [-1, 1]) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(span, 1.35, 0.35), steelMat);
      barrier.position.set((hb.x0 + hb.x1) * 0.5, hb.deckY + 0.9, hb.cz + side * (hb.deckW * 0.48));
      root.add(barrier);
    }

    for (let x = hb.x0 + 14; x < hb.x1; x += 24) {
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 5), steelMat);
        pole.position.set(x, hb.deckY + 1.9, hb.cz + side * (hb.deckW * 0.35));
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), lampMat);
        bulb.position.set(x, hb.deckY + 3.5, hb.cz + side * (hb.deckW * 0.35));
        root.add(pole, bulb);
      }
    }

    // Tram stop canopy mid-span
    const stop = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.2, hb.deckW * 0.55),
      roofMat,
    );
    stop.position.set(0, hb.deckY + 3.2, hb.cz);
    root.add(stop);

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
    root.add(plate);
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
