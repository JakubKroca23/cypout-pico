import * as THREE from 'three';
import { WORLD_SIZE, type RectObstacle } from '../types';
import type { ObstacleMeshBundle } from '../models';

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
  kind?: 'hall' | 'wing' | 'shelter' | 'tech' | 'underpass_wall' | 'bridge_pillar' | 'canopy';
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
  kind: 'plaza' | 'road' | 'buslane' | 'sidewalk';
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
  /** Height at minZ (or minX if axis==='x') */
  yStart: number;
  /** Height at maxZ (or maxX if axis==='x') */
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

/** Ostrava-Svinov — přednádraží dominantní, koleje jen jako jižní pás. */
export const SVINOV_MAP_DATA: {
  buildings: SvinovBuildingData[];
  roads: SvinovRoadData[];
  tracks: SvinovTrackData[];
  platforms: SvinovPlatformData[];
  trains: SvinovTrainData[];
  props: SvinovPropPlacement[];
  bridgeDeck: SvinovDeckData;
  bridgeRamps: SvinovRampData[];
  underpass: { minX: number; maxX: number; minZ: number; maxZ: number };
} = {
  // Clear N–S walk strip for underpass + footbridge (~x −4…4) — no solid trains there
  underpass: { minX: -4.2, maxX: 4.2, minZ: 14, maxZ: 52 },
  bridgeDeck: { minX: -3.6, maxX: 3.6, minZ: 22, maxZ: 50, y: 3.35 },
  bridgeRamps: [
    { minX: -3.6, maxX: 3.6, minZ: 8, maxZ: 22, yStart: 0, yEnd: 3.35, axis: 'z' },
    { minX: -3.6, maxX: 3.6, minZ: 50, maxZ: 56, yStart: 3.35, yEnd: 0, axis: 'z' },
  ],
  roads: [
    // Main přednádraží plaza loop (E–W in front of hall)
    { kind: 'plaza', width: 28, points: [[-48, -18], [48, -18]] },
    // Drop-off curb along hall
    { kind: 'road', width: 10, points: [[-46, -32], [46, -32]] },
    // North–south access from parking into square
    { kind: 'road', width: 9, points: [[-38, -50], [-38, 12]] },
    { kind: 'road', width: 9, points: [[38, -50], [38, 12]] },
    // Bus terminal lane (west)
    { kind: 'buslane', width: 8, points: [[-50, -8], [-50, 18]] },
    // Taxi rank (east)
    { kind: 'road', width: 7, points: [[50, -10], [50, 14]] },
    // Approach to underpass / tracks
    { kind: 'sidewalk', width: 8, points: [[0, -6], [0, 20]] },
  ],
  tracks: [
    { z: 30.5, x0: -56, x1: 56 },
    { z: 33.2, x0: -56, x1: 56 },
    { z: 39.8, x0: -56, x1: 56 },
    { z: 42.5, x0: -56, x1: 56 },
    { z: 48.8, x0: -56, x1: 56 },
    { z: 51.5, x0: -56, x1: 56 },
  ],
  platforms: [
    { cx: -28, cz: 36.5, w: 36, d: 5.2, name: 'Nástupiště 1' },
    { cx: 28, cz: 36.5, w: 36, d: 5.2, name: 'Nástupiště 1' },
    { cx: -28, cz: 45.5, w: 36, d: 5.2, name: 'Nástupiště 2' },
    { cx: 28, cz: 45.5, w: 36, d: 5.2, name: 'Nástupiště 2' },
  ],
  trains: [
    {
      cx: -26,
      cz: 31.8,
      w: 28,
      d: 3.2,
      h: 3.6,
      color: '#b91c1c',
      label: 'ČD',
    },
    {
      cx: 26,
      cz: 41.1,
      w: 26,
      d: 3.2,
      h: 3.5,
      color: '#1d4ed8',
      label: 'ARRIVA',
    },
    {
      cx: -24,
      cz: 50.1,
      w: 22,
      d: 3.1,
      h: 3.4,
      color: '#e2e8f0',
      label: 'LEO',
    },
  ],
  buildings: [
    // === HLAVNÍ HALA (sever) ===
    {
      id: 1,
      name: 'Hala Ostrava-Svinov',
      cx: 0,
      cz: -48,
      w: 48,
      d: 16,
      height: 11.5,
      facadeColor: '#c4cdd8',
      roofColor: '#1e293b',
      signText: 'OSTRAVA-SVINOV',
      signColor: '#0f172a',
      signSide: 'south',
      glassFront: true,
      kind: 'hall',
    },
    {
      id: 2,
      name: 'Pokladny / Čekárna',
      cx: -30,
      cz: -48,
      w: 12,
      d: 14,
      height: 8.2,
      facadeColor: '#94a3b8',
      roofColor: '#334155',
      signText: 'POKLADNY',
      signColor: '#f97316',
      signSide: 'south',
      kind: 'wing',
    },
    {
      id: 3,
      name: 'Obchody / Bufet',
      cx: 30,
      cz: -48,
      w: 12,
      d: 14,
      height: 8.2,
      facadeColor: '#64748b',
      roofColor: '#1e293b',
      signText: 'BUFET',
      signColor: '#facc15',
      signSide: 'south',
      kind: 'wing',
    },

    // === BUS TERMINÁL (západ) ===
    {
      id: 4,
      name: 'Autobusový přístřešek A',
      cx: -52,
      cz: -2,
      w: 6,
      d: 14,
      height: 4.2,
      facadeColor: '#475569',
      roofColor: '#0f172a',
      signText: 'BUS',
      signColor: '#38bdf8',
      signSide: 'east',
      kind: 'shelter',
    },
    {
      id: 5,
      name: 'Autobusový přístřešek B',
      cx: -52,
      cz: 14,
      w: 6,
      d: 12,
      height: 4.2,
      facadeColor: '#475569',
      roofColor: '#0f172a',
      kind: 'shelter',
    },

    // === TECH / BOČNÍ ===
    {
      id: 6,
      name: 'Technická budova',
      cx: 52,
      cz: -36,
      w: 8,
      d: 10,
      height: 6.5,
      facadeColor: '#3f4a58',
      roofColor: '#111827',
      kind: 'tech',
    },
    {
      id: 7,
      name: 'Parkoviště rampa',
      cx: 52,
      cz: 4,
      w: 7,
      d: 8,
      height: 5.5,
      facadeColor: '#4b5563',
      roofColor: '#1f2937',
      kind: 'tech',
    },

    // === NÁSTUPIŠTNÍ PŘÍSTŘEŠKY (jen mimo mostní pás) ===
    {
      id: 8,
      name: 'Přístřešek N1 Z',
      cx: -28,
      cz: 36.5,
      w: 22,
      d: 3.4,
      height: 3.8,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 9,
      name: 'Přístřešek N1 V',
      cx: 28,
      cz: 36.5,
      w: 22,
      d: 3.4,
      height: 3.8,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 10,
      name: 'Přístřešek N2 Z',
      cx: -28,
      cz: 45.5,
      w: 22,
      d: 3.4,
      height: 3.8,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },
    {
      id: 11,
      name: 'Přístřešek N2 V',
      cx: 28,
      cz: 45.5,
      w: 22,
      d: 3.4,
      height: 3.8,
      facadeColor: '#64748b',
      roofColor: '#0f172a',
      kind: 'canopy',
    },

    // === PODCHOD — boční stěny (koridor x −4…4 volný) ===
    {
      id: 12,
      name: 'Podchod zeď Z',
      cx: -6.6,
      cz: 33,
      w: 2.4,
      d: 34,
      height: 3.2,
      facadeColor: '#1e293b',
      roofColor: '#0f172a',
      kind: 'underpass_wall',
    },
    {
      id: 13,
      name: 'Podchod zeď V',
      cx: 6.6,
      cz: 33,
      w: 2.4,
      d: 34,
      height: 3.2,
      facadeColor: '#1e293b',
      roofColor: '#0f172a',
      kind: 'underpass_wall',
    },

    // === LÁVKA — pilíře mimo walk strip ===
    {
      id: 14,
      name: 'Pilíř lávky Z1',
      cx: -5.4,
      cz: 28,
      w: 1.4,
      d: 1.4,
      height: 3.5,
      facadeColor: '#475569',
      roofColor: '#334155',
      kind: 'bridge_pillar',
    },
    {
      id: 15,
      name: 'Pilíř lávky V1',
      cx: 5.4,
      cz: 28,
      w: 1.4,
      d: 1.4,
      height: 3.5,
      facadeColor: '#475569',
      roofColor: '#334155',
      kind: 'bridge_pillar',
    },
    {
      id: 16,
      name: 'Pilíř lávky Z2',
      cx: -5.4,
      cz: 40,
      w: 1.4,
      d: 1.4,
      height: 3.5,
      facadeColor: '#475569',
      roofColor: '#334155',
      kind: 'bridge_pillar',
    },
    {
      id: 17,
      name: 'Pilíř lávky V2',
      cx: 5.4,
      cz: 40,
      w: 1.4,
      d: 1.4,
      height: 3.5,
      facadeColor: '#475569',
      roofColor: '#334155',
      kind: 'bridge_pillar',
    },
    {
      id: 18,
      name: 'Pilíř lávky Z3',
      cx: -5.4,
      cz: 48,
      w: 1.4,
      d: 1.4,
      height: 3.5,
      facadeColor: '#475569',
      roofColor: '#334155',
      kind: 'bridge_pillar',
    },
    {
      id: 19,
      name: 'Pilíř lávky V3',
      cx: 5.4,
      cz: 48,
      w: 1.4,
      d: 1.4,
      height: 3.5,
      facadeColor: '#475569',
      roofColor: '#334155',
      kind: 'bridge_pillar',
    },
  ],
  props: [
    // === TAXI RANK (východ přednádraží) ===
    { kind: 'taxi', x: 46, z: -6, w: 4.6, d: 2.1, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'taxi', x: 46, z: 2, w: 4.6, d: 2.1, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'taxi', x: 46, z: 10, w: 4.6, d: 2.1, h: 1.55, blocksVision: true, destructible: true, explosive: true, hp: 240 },
    { kind: 'signpost', x: 42, z: -12, w: 0.5, d: 0.5, h: 2.4, blocksVision: false, destructible: true, hp: 80 },

    // === BUS (západ) ===
    { kind: 'bus', x: -46, z: -4, w: 3.2, d: 11.5, h: 3.1, color: '#dc2626', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'bus', x: -46, z: 12, w: 3.2, d: 11.5, h: 3.1, color: '#2563eb', blocksVision: true, destructible: true, explosive: true, hp: 420 },
    { kind: 'bench', x: -48, z: 4, w: 2.8, d: 0.7, h: 0.85, blocksVision: false, destructible: true, hp: 90 },

    // === PARKOVIŠTĚ / drop-off auta ===
    { kind: 'car', x: -22, z: -28, w: 4.5, d: 2.1, h: 1.5, color: '#334155', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: -14, z: -28, w: 4.5, d: 2.1, h: 1.5, color: '#1e3a5f', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: 14, z: -28, w: 4.5, d: 2.1, h: 1.5, color: '#3f3f46', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: 22, z: -28, w: 4.5, d: 2.1, h: 1.5, color: '#44403c', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: 32, z: -20, w: 2.1, d: 4.5, h: 1.5, color: '#27272a', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: -32, z: -12, w: 2.1, d: 4.5, h: 1.5, color: '#365314', blocksVision: true, destructible: true, explosive: true, hp: 220 },

    // === NÁMĚSTÍ — kiosky, lavičky, vozíky, plantery ===
    { kind: 'kiosk', x: -16, z: -14, w: 3.8, d: 2.6, h: 2.6, blocksVision: true, destructible: true, hp: 260 },
    { kind: 'kiosk', x: 18, z: -8, w: 3.6, d: 2.5, h: 2.5, blocksVision: true, destructible: true, hp: 250 },
    { kind: 'bench', x: -8, z: -20, w: 3.2, d: 0.7, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 8, z: -20, w: 3.2, d: 0.7, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: -20, z: -6, w: 0.7, d: 3.0, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 20, z: 2, w: 0.7, d: 3.0, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'cart', x: -4, z: -10, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'cart', x: 6, z: -4, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'cart', x: -12, z: 4, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'planter', x: -28, z: -18, w: 2.4, d: 1.4, h: 1.1, blocksVision: false, destructible: true, hp: 300 },
    { kind: 'planter', x: 28, z: -18, w: 2.4, d: 1.4, h: 1.1, blocksVision: false, destructible: true, hp: 300 },
    { kind: 'planter', x: -10, z: 8, w: 2.2, d: 1.3, h: 1.05, blocksVision: false, destructible: true, hp: 280 },
    { kind: 'planter', x: 12, z: 10, w: 2.2, d: 1.3, h: 1.05, blocksVision: false, destructible: true, hp: 280 },
    { kind: 'bollard', x: -6, z: -34, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: -2, z: -34, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: 2, z: -34, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'bollard', x: 6, z: -34, w: 0.45, d: 0.45, h: 1.05, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'signpost', x: 0, z: -36, w: 0.6, d: 0.6, h: 3.2, blocksVision: false, destructible: true, hp: 100 },
    { kind: 'dumpster', x: -36, z: -40, w: 3.2, d: 1.5, h: 1.4, blocksVision: true, destructible: true, hp: 170 },
    { kind: 'dumpster', x: 36, z: -40, w: 3.2, d: 1.5, h: 1.4, blocksVision: true, destructible: true, hp: 170 },

    // Square mid cover (keeps fights readable)
    { kind: 'car', x: -24, z: 6, w: 4.5, d: 2.1, h: 1.5, color: '#52525b', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'car', x: 26, z: 8, w: 4.5, d: 2.1, h: 1.5, color: '#292524', blocksVision: true, destructible: true, explosive: true, hp: 220 },
    { kind: 'kiosk', x: -8, z: 12, w: 3.4, d: 2.4, h: 2.4, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'bench', x: 10, z: 16, w: 3.0, d: 0.7, h: 0.85, blocksVision: false, destructible: true, hp: 90 },

    // Platform-side cover (outside bridge strip)
    { kind: 'bench', x: -18, z: 36.5, w: 2.8, d: 0.65, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'bench', x: 18, z: 36.5, w: 2.8, d: 0.65, h: 0.85, blocksVision: false, destructible: true, hp: 90 },
    { kind: 'cart', x: -22, z: 45.5, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'cart', x: 22, z: 45.5, w: 1.4, d: 0.9, h: 1.2, blocksVision: false, destructible: true, hp: 70 },
    { kind: 'dumpster', x: -40, z: 40, w: 3.0, d: 1.5, h: 1.4, blocksVision: true, destructible: true, hp: 160 },
    { kind: 'dumpster', x: 40, z: 40, w: 3.0, d: 1.5, h: 1.4, blocksVision: true, destructible: true, hp: 160 },
  ],
};

const GROUND_SPAN = WORLD_SIZE + 80;

/** Sample walkable ground height for Svinov footbridge / ramps (underpass stays ~0). */
export function sampleSvinovGroundY(x: number, z: number): number {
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
  // ČD-ish orange stripe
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

/**
 * Wet station forecourt asphalt, zebra crossings, platform concrete & rail beds.
 */
export function createSvinovGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const toPx = (worldCoord: number) => ((worldCoord + GROUND_SPAN / 2) / GROUND_SPAN) * S;
  const pxPerMeter = S / GROUND_SPAN;

  ctx.fillStyle = '#1a1f28';
  ctx.fillRect(0, 0, S, S);

  let seed = 74714; // Svinov vibe
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 9000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const sz = 1 + rand() * 2.4;
    const v = 20 + Math.floor(rand() * 22);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Forecourt plaza slab
  const plazaZ0 = toPx(-34);
  const plazaZ1 = toPx(16);
  const plazaX0 = toPx(-48);
  const plazaX1 = toPx(48);
  ctx.fillStyle = '#2a313c';
  ctx.fillRect(plazaX0, plazaZ0, plazaX1 - plazaX0, plazaZ1 - plazaZ0);

  // Plaza tile grid
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 1;
  for (let x = plazaX0; x < plazaX1; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, plazaZ0);
    ctx.lineTo(x, plazaZ1);
    ctx.stroke();
  }
  for (let z = plazaZ0; z < plazaZ1; z += 14) {
    ctx.beginPath();
    ctx.moveTo(plazaX0, z);
    ctx.lineTo(plazaX1, z);
    ctx.stroke();
  }

  // Roads
  ctx.lineCap = 'butt';
  for (const r of SVINOV_MAP_DATA.roads) {
    ctx.beginPath();
    r.points.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(toPx(x), toPx(z)) : ctx.lineTo(toPx(x), toPx(z))));
    if (r.kind === 'plaza') {
      ctx.strokeStyle = '#323a46';
      ctx.lineWidth = r.width * pxPerMeter;
      ctx.stroke();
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

  // Zebra at hall drop-off
  ctx.fillStyle = 'rgba(226, 232, 240, 0.4)';
  for (const cx of [-24, 0, 24]) {
    const px = toPx(cx);
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(px - 10, toPx(-34 + i * 1.35) - 2, 20, 5);
    }
  }

  // Rail ballast band (south)
  const railMinZ = toPx(28);
  const railMaxZ = toPx(54);
  ctx.fillStyle = '#2c241e';
  ctx.fillRect(toPx(-58), railMinZ, toPx(58) - toPx(-58), railMaxZ - railMinZ);

  // Platforms
  ctx.fillStyle = '#3d4654';
  for (const p of SVINOV_MAP_DATA.platforms) {
    ctx.fillRect(toPx(p.cx - p.w * 0.5), toPx(p.cz - p.d * 0.5), p.w * pxPerMeter, p.d * pxPerMeter);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(toPx(p.cx - p.w * 0.5), toPx(p.cz - p.d * 0.5), p.w * pxPerMeter, p.d * pxPerMeter);
  }

  // Twin steel rails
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
    // Sleepers
    ctx.strokeStyle = 'rgba(68, 48, 34, 0.7)';
    ctx.lineWidth = 2.2;
    for (let x = t.x0; x < t.x1; x += 2.4) {
      ctx.beginPath();
      ctx.moveTo(toPx(x), toPx(t.z - 1.1));
      ctx.lineTo(toPx(x), toPx(t.z + 1.1));
      ctx.stroke();
    }
  }

  // Underpass mouth tint
  const up = SVINOV_MAP_DATA.underpass;
  ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
  ctx.fillRect(toPx(up.minX), toPx(up.minZ), (up.maxX - up.minX) * pxPerMeter, (up.maxZ - up.minZ) * pxPerMeter);

  // Building footprints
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

/**
 * Full station architecture: hall, bus shelters, platforms, trains, underpass, footbridge.
 */
export function createSvinovArchitectureGroup(castShadow: boolean): THREE.Group {
  const root = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8b95a3, roughness: 0.82, metalness: 0.12 });
  const darkConcrete = new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.88, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.35,
    roughness: 0.15,
    metalness: 0.55,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.4 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x78828f, roughness: 0.32, metalness: 0.88 });
  const orangeMat = new THREE.MeshBasicMaterial({ color: 0xea580c });

  // Buildings
  for (const b of SVINOV_MAP_DATA.buildings) {
    const g = new THREE.Group();
    g.position.set(b.cx, 0, b.cz);
    const facade = new THREE.MeshStandardMaterial({
      color: new THREE.Color(b.facadeColor),
      roughness: 0.78,
      metalness: 0.12,
    });
    const roofCol = new THREE.MeshStandardMaterial({
      color: new THREE.Color(b.roofColor),
      roughness: 0.55,
      metalness: 0.35,
    });

    if (b.kind === 'canopy') {
      // Platform canopy: thin posts + roof (visual; platform footprint already collides via building)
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
    } else if (b.kind === 'bridge_pillar') {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), concreteMat);
      pillar.position.y = b.height * 0.5;
      pillar.castShadow = castShadow;
      pillar.receiveShadow = true;
      g.add(pillar);
    } else if (b.kind === 'underpass_wall') {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), darkConcrete);
      wall.position.y = b.height * 0.5;
      wall.castShadow = castShadow;
      wall.receiveShadow = true;
      g.add(wall);
      // Low ceiling slab over corridor edge
      const slab = new THREE.Mesh(new THREE.BoxGeometry(b.w + 2.2, 0.28, b.d), darkConcrete);
      slab.position.set(b.cx < 0 ? 1.1 : -1.1, b.height + 0.1, 0);
      g.add(slab);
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
        // Orange ČD stripe above glass
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.9, 0.35, 0.14), orangeMat);
        stripe.position.set(0, b.height * 0.78, b.d * 0.5 + 0.06);
        g.add(stripe);
      }

      // Window grid for wings
      if (b.kind === 'wing' || b.kind === 'hall') {
        const winMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.45 });
        const cols = b.kind === 'hall' ? 8 : 3;
        const rows = 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const ww = b.w / (cols + 1);
            const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww * 0.55, 1.4), winMat);
            const px = -b.w * 0.4 + (c + 0.5) * ((b.w * 0.8) / cols);
            const py = 2.2 + r * 2.6;
            pane.position.set(px, py, b.d * 0.5 + 0.08);
            g.add(pane);
          }
        }
      }
    }

    if (b.signText && b.signSide) {
      const tex = createStationSignTexture(b.signText, b.signColor ?? '#0f172a');
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const signW = Math.min(b.w * 0.72, b.signText.length > 10 ? 22 : 10);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, 1.6), mat);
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

  // Departure board in front of hall
  {
    const board = new THREE.Group();
    board.position.set(-10, 0, -38.5);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.4, 0.35), steelMat);
    frame.position.y = 2.4;
    frame.castShadow = castShadow;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 3.0),
      new THREE.MeshBasicMaterial({ map: createDepartureBoardTexture() }),
    );
    screen.position.set(0, 2.4, 0.2);
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 6), steelMat);
    postL.position.set(-2.2, 1.1, 0);
    const postR = postL.clone();
    postR.position.x = 2.2;
    board.add(frame, screen, postL, postR);
    root.add(board);
  }

  // Station clock pillar on square
  {
    const clock = new THREE.Group();
    clock.position.set(0, 0, -22);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 5.2, 8), steelMat);
    mast.position.y = 2.6;
    mast.castShadow = castShadow;
    const faceMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const handMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    for (const side of [1, -1]) {
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), faceMat);
      face.position.set(0, 5.3, side * 0.28);
      if (side < 0) face.rotation.y = Math.PI;
      const hour = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.04), handMat);
      hour.position.set(0.12, 5.4, side * 0.32);
      hour.rotation.z = -0.6;
      clock.add(face, hour);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.06, 8, 24), orangeMat);
    rim.position.y = 5.3;
    clock.add(mast, rim);
    root.add(clock);
  }

  // Platform concrete slabs (visual volume)
  for (const p of SVINOV_MAP_DATA.platforms) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.35, p.d), concreteMat);
    slab.position.set(p.cx, 0.18, p.cz);
    slab.receiveShadow = true;
    root.add(slab);
    // Yellow safety line
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(p.w * 0.96, 0.04, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    line.position.set(p.cx, 0.38, p.cz + (p.cz > 40 ? 0 : 0) * 0 + (p.d * 0.42) * (p.cz < 40 ? 1 : -1));
    root.add(line);
  }

  // Rails 3D
  for (const t of SVINOV_MAP_DATA.tracks) {
    const len = t.x1 - t.x0;
    for (const dz of [-0.55, 0.55]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.1), railMat);
      rail.position.set((t.x0 + t.x1) * 0.5, 0.12, t.z + dz);
      root.add(rail);
    }
  }

  // Trains (static cover visuals — colliders registered separately in engine)
  for (const tr of SVINOV_MAP_DATA.trains) {
    const train = new THREE.Group();
    train.position.set(tr.cx, 0, tr.cz);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tr.color),
      roughness: 0.4,
      metalness: 0.45,
    });
    const cars = 3;
    const carW = tr.w / cars - 0.35;
    for (let i = 0; i < cars; i++) {
      const ox = -tr.w * 0.5 + carW * 0.5 + i * (carW + 0.35);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(carW, tr.h * 0.72, tr.d), bodyMat);
      hull.position.set(ox, tr.h * 0.45, 0);
      hull.castShadow = castShadow;
      hull.receiveShadow = true;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(carW * 0.98, 0.22, tr.d * 1.02),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
      );
      stripe.position.set(ox, tr.h * 0.55, 0);
      const windows = new THREE.Mesh(
        new THREE.BoxGeometry(carW * 0.7, 0.7, 0.08),
        new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.5 }),
      );
      windows.position.set(ox, tr.h * 0.62, tr.d * 0.5 + 0.02);
      train.add(hull, stripe, windows);
    }
    // Label
    const labelTex = createStationSignTexture(tr.label, '#f8fafc', '#0f172a');
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(6, tr.w * 0.25), 0.9),
      new THREE.MeshBasicMaterial({ map: labelTex }),
    );
    label.position.set(0, tr.h * 0.85, tr.d * 0.5 + 0.08);
    train.add(label);
    root.add(train);
  }

  // Footbridge deck + railings + ramps
  {
    const deck = SVINOV_MAP_DATA.bridgeDeck;
    const dw = deck.maxX - deck.minX;
    const dd = deck.maxZ - deck.minZ;
    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.28, dd), concreteMat);
    deckMesh.position.set((deck.minX + deck.maxX) * 0.5, deck.y, (deck.minZ + deck.maxZ) * 0.5);
    deckMesh.castShadow = castShadow;
    deckMesh.receiveShadow = true;
    root.add(deckMesh);

    // Side railings
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, dd), steelMat);
      rail.position.set((side < 0 ? deck.minX : deck.maxX), deck.y + 0.7, (deck.minZ + deck.maxZ) * 0.5);
      root.add(rail);
      for (let z = deck.minZ + 2; z < deck.maxZ; z += 3.2) {
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 5), steelMat);
        baluster.position.set(side < 0 ? deck.minX : deck.maxX, deck.y + 0.55, z);
        root.add(baluster);
      }
    }

    // Roof over bridge
    const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.8, 0.16, dd + 0.4), roofMat);
    bridgeRoof.position.set(0, deck.y + 2.6, (deck.minZ + deck.maxZ) * 0.5);
    root.add(bridgeRoof);

    for (const ramp of SVINOV_MAP_DATA.bridgeRamps) {
      const rw = ramp.maxX - ramp.minX;
      const rd = ramp.maxZ - ramp.minZ;
      const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.22, rd), concreteMat);
      const midY = (ramp.yStart + ramp.yEnd) * 0.5;
      rampMesh.position.set((ramp.minX + ramp.maxX) * 0.5, midY, (ramp.minZ + ramp.maxZ) * 0.5);
      const pitch = Math.atan2(ramp.yEnd - ramp.yStart, rd);
      rampMesh.rotation.x = -pitch;
      rampMesh.castShadow = castShadow;
      rampMesh.receiveShadow = true;
      root.add(rampMesh);
      for (const side of [-1, 1]) {
        const rr = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, rd), steelMat);
        rr.position.set(side < 0 ? ramp.minX : ramp.maxX, midY + 0.55, (ramp.minZ + ramp.maxZ) * 0.5);
        rr.rotation.x = -pitch;
        root.add(rr);
      }
    }
  }

  // Underpass ceiling strip (visual)
  {
    const up = SVINOV_MAP_DATA.underpass;
    const ceil = new THREE.Mesh(
      new THREE.BoxGeometry(up.maxX - up.minX, 0.25, up.maxZ - up.minZ),
      darkConcrete,
    );
    ceil.position.set(0, 3.05, (up.minZ + up.maxZ) * 0.5);
    root.add(ceil);
    // Dim neon strips
    const neon = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (const z of [20, 30, 40, 48]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.06, 0.2), neon);
      strip.position.set(0, 2.9, z);
      root.add(strip);
    }
  }

  return root;
}

/**
 * Destructible station-forecourt cover: taxis, buses, cars, benches, kiosks, carts…
 */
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
