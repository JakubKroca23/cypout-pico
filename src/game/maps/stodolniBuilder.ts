import * as THREE from 'three';
import { WORLD_SIZE, type RectObstacle } from '../types';
import type { ObstacleMeshBundle } from '../models';

export interface StodolniBuildingData {
  id: number;
  name: string;
  neonText: string;
  neonColor: string;
  neonSide: 'south' | 'north' | 'east' | 'west';
  facadeColor: string;
  roofColor: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  height: number;
  hasAwning?: boolean;
  awningColor?: string;
}

export type StodolniPropKind = 'taxi' | 'car' | 'patio' | 'dumpster' | 'planter' | 'kiosk';

export interface StodolniPropPlacement {
  kind: StodolniPropKind;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY?: number;
  color?: string;
  blocksVision: boolean;
  destructible: boolean;
  explosive?: boolean;
  hp: number;
}

export interface StodolniRoadData {
  kind: 'stodolni' | 'avenue' | 'alley';
  width: number;
  points: [number, number][];
}

export const STODOLNI_MAP_DATA: {
  buildings: StodolniBuildingData[];
  roads: StodolniRoadData[];
  tramRails: [number, number][][];
  props: StodolniPropPlacement[];
} = {
  roads: [
    // Main Stodolní cobblestone promenade (East-West through center)
    { kind: 'stodolni', width: 15, points: [[-58, 0], [58, 0]] },
    // Nádražní avenue with tram tracks on the west
    { kind: 'avenue', width: 14, points: [[-47, -58], [-47, 58]] },
    // Masná cross street on the east
    { kind: 'avenue', width: 12, points: [[47, -58], [47, 58]] },
    // Courtyard passages (průjezdy) connecting Stodolní to north & south backyards
    { kind: 'alley', width: 6.5, points: [[-11, -46], [-11, 46]] },
    { kind: 'alley', width: 6.5, points: [[15, -46], [15, 46]] },
    // North & south backyard lanes
    { kind: 'alley', width: 8, points: [[-44, -33], [44, -33]] },
    { kind: 'alley', width: 8, points: [[-44, 33], [44, 33]] },
  ],
  tramRails: [
    [[-49.4, -60], [-49.4, 60]],
    [[-48.0, -60], [-48.0, 60]],
    [[-45.6, -60], [-45.6, 60]],
    [[-44.2, -60], [-44.2, 60]],
  ],
  buildings: [
    // === NORTH SIDE OF STODOLNÍ (facing south onto the main street) ===
    {
      id: 1,
      name: 'Desperado',
      neonText: 'DESPERADO',
      neonColor: '#fb923c',
      neonSide: 'south',
      facadeColor: '#6f4e3a',
      roofColor: '#4c261d',
      cx: -26,
      cz: -17.5,
      w: 22,
      d: 13,
      height: 11.5,
      hasAwning: true,
      awningColor: '#991b1b',
    },
    {
      id: 2,
      name: 'Modrá Myš',
      neonText: 'MODRÁ MYŠ',
      neonColor: '#38bdf8',
      neonSide: 'south',
      facadeColor: '#475569',
      roofColor: '#27303d',
      cx: 2,
      cz: -17.5,
      w: 18,
      d: 13,
      height: 12.5,
      hasAwning: true,
      awningColor: '#1e3a5f',
    },
    {
      id: 3,
      name: 'Fabric Club',
      neonText: 'FABRIC',
      neonColor: '#ec4899',
      neonSide: 'south',
      facadeColor: '#4b3b42',
      roofColor: '#241c20',
      cx: 29,
      cz: -17.5,
      w: 20,
      d: 13,
      height: 11.8,
      hasAwning: false,
    },

    // === SOUTH SIDE OF STODOLNÍ (facing north onto the main street) ===
    {
      id: 4,
      name: "Bernie's Irish Pub",
      neonText: "BERNIE'S PUB",
      neonColor: '#34d399',
      neonSide: 'north',
      facadeColor: '#6b4234',
      roofColor: '#3d221c',
      cx: -26,
      cz: 17.5,
      w: 22,
      d: 13,
      height: 11.6,
      hasAwning: true,
      awningColor: '#14532d',
    },
    {
      id: 5,
      name: 'Kebab 24/7',
      neonText: 'KEBAB 24/7',
      neonColor: '#facc15',
      neonSide: 'north',
      facadeColor: '#5c5346',
      roofColor: '#332e29',
      cx: 2,
      cz: 17.5,
      w: 18,
      d: 13,
      height: 10.8,
      hasAwning: true,
      awningColor: '#b45309',
    },
    {
      id: 6,
      name: 'Marley',
      neonText: 'MARLEY',
      neonColor: '#a3e635',
      neonSide: 'north',
      facadeColor: '#665b48',
      roofColor: '#3b3328',
      cx: 29,
      cz: 17.5,
      w: 20,
      d: 13,
      height: 12.2,
      hasAwning: true,
      awningColor: '#3f6212',
    },

    // === OUTER BACKYARD TENEMENT FRAMES (North & South edges) ===
    {
      id: 7,
      name: 'Černý Pavouk',
      neonText: 'ČERNÝ PAVOUK',
      neonColor: '#c084fc',
      neonSide: 'south',
      facadeColor: '#484554',
      roofColor: '#25232c',
      cx: -24,
      cz: -48,
      w: 24,
      d: 11,
      height: 10.5,
    },
    {
      id: 8,
      name: 'Bastila',
      neonText: 'BASTILA',
      neonColor: '#22d3ee',
      neonSide: 'south',
      facadeColor: '#524c44',
      roofColor: '#2c2924',
      cx: 24,
      cz: -48,
      w: 24,
      d: 11,
      height: 10.8,
    },
    {
      id: 9,
      name: 'Pivnice U Radnice',
      neonText: 'PIVNICE',
      neonColor: '#fbbf24',
      neonSide: 'north',
      facadeColor: '#5f493b',
      roofColor: '#36261d',
      cx: -24,
      cz: 48,
      w: 24,
      d: 11,
      height: 10.6,
    },
    {
      id: 10,
      name: 'Herna Nonstop',
      neonText: 'NONSTOP',
      neonColor: '#f87171',
      neonSide: 'north',
      facadeColor: '#4a4449',
      roofColor: '#272326',
      cx: 24,
      cz: 48,
      w: 24,
      d: 11,
      height: 10.2,
    },
  ],
  props: [
    // === MAIN STODOLNÍ STREET: Ostrava taxis, pub patios (zahrádky), planters & kebab kiosk ===
    { kind: 'taxi', x: -33, z: 3.4, w: 4.5, d: 2.1, h: 1.55, blocksVision: false, destructible: true, explosive: true, hp: 230 },
    { kind: 'patio', x: -24, z: -8.6, w: 6.2, d: 2.6, h: 1.1, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'patio', x: -25, z: 8.6, w: 6.2, d: 2.6, h: 1.1, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'planter', x: -16, z: -2.2, w: 2.4, d: 1.5, h: 1.15, blocksVision: false, destructible: true, hp: 320 },
    { kind: 'kiosk', x: -3.5, z: 4.6, w: 3.4, d: 2.4, h: 2.6, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'patio', x: 3.5, z: -8.5, w: 5.8, d: 2.5, h: 1.1, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'taxi', x: 7.5, z: -2.6, w: 4.5, d: 2.1, h: 1.55, blocksVision: false, destructible: true, explosive: true, hp: 230 },
    { kind: 'planter', x: 18.5, z: 2.4, w: 2.4, d: 1.5, h: 1.15, blocksVision: false, destructible: true, hp: 320 },
    { kind: 'patio', x: 28, z: -8.6, w: 6.4, d: 2.6, h: 1.1, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'patio', x: 28, z: 8.6, w: 6.4, d: 2.6, h: 1.1, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'car', x: 35, z: -3.2, w: 4.5, d: 2.1, h: 1.5, color: '#2b394a', blocksVision: false, destructible: true, explosive: true, hp: 240 },

    // === NÁDRAŽNÍ (West) & MASNÁ (East) cross avenues ===
    { kind: 'car', x: -41.5, z: -24, w: 2.1, d: 4.5, h: 1.5, color: '#3b424c', blocksVision: false, destructible: true, explosive: true, hp: 240 },
    { kind: 'taxi', x: -41.5, z: 24, w: 2.1, d: 4.5, h: 1.55, blocksVision: false, destructible: true, explosive: true, hp: 230 },
    { kind: 'planter', x: -41.5, z: -8.5, w: 1.6, d: 2.4, h: 1.15, blocksVision: false, destructible: true, hp: 320 },
    { kind: 'car', x: 44, z: -22, w: 2.1, d: 4.5, h: 1.5, color: '#47363b', blocksVision: false, destructible: true, explosive: true, hp: 240 },
    { kind: 'taxi', x: 49.5, z: 12, w: 2.1, d: 4.5, h: 1.55, blocksVision: false, destructible: true, explosive: true, hp: 230 },
    { kind: 'car', x: 44, z: 32, w: 2.1, d: 4.5, h: 1.5, color: '#2d4039', blocksVision: false, destructible: true, explosive: true, hp: 240 },

    // === NORTH COURTYARD (Zadní dvorky sever) ===
    { kind: 'dumpster', x: -30, z: -28.5, w: 3.4, d: 1.6, h: 1.45, blocksVision: true, destructible: true, hp: 165 },
    { kind: 'car', x: -18, z: -36, w: 4.5, d: 2.1, h: 1.5, color: '#363b45', blocksVision: false, destructible: true, explosive: true, hp: 240 },
    { kind: 'kiosk', x: -1, z: -33.5, w: 3.6, d: 2.6, h: 2.5, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'dumpster', x: 9, z: -27.5, w: 3.4, d: 1.6, h: 1.45, blocksVision: true, destructible: true, hp: 165 },
    { kind: 'patio', x: 24, z: -36, w: 5.8, d: 2.6, h: 1.1, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'car', x: 34, z: -29, w: 4.5, d: 2.1, h: 1.5, color: '#45352d', blocksVision: false, destructible: true, explosive: true, hp: 240 },
    { kind: 'planter', x: -3, z: -42.5, w: 2.6, d: 1.5, h: 1.15, blocksVision: false, destructible: true, hp: 320 },

    // === SOUTH COURTYARD (Zadní dvorky jih) ===
    { kind: 'car', x: -31, z: 31, w: 4.5, d: 2.1, h: 1.5, color: '#2e3844', blocksVision: false, destructible: true, explosive: true, hp: 240 },
    { kind: 'dumpster', x: -19, z: 27.5, w: 3.4, d: 1.6, h: 1.45, blocksVision: true, destructible: true, hp: 165 },
    { kind: 'patio', x: -2, z: 32.5, w: 6.0, d: 2.6, h: 1.1, blocksVision: false, destructible: true, hp: 110 },
    { kind: 'kiosk', x: 8.5, z: 39, w: 3.4, d: 2.5, h: 2.5, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'dumpster', x: 25, z: 28, w: 3.4, d: 1.6, h: 1.45, blocksVision: true, destructible: true, hp: 165 },
    { kind: 'car', x: 31, z: 37, w: 4.5, d: 2.1, h: 1.5, color: '#3c2f36', blocksVision: false, destructible: true, explosive: true, hp: 240 },
    { kind: 'planter', x: -4, z: 43, w: 2.6, d: 1.5, h: 1.15, blocksVision: false, destructible: true, hp: 320 },
  ],
};

const GROUND_SPAN = WORLD_SIZE + 80; // 200m x 200m

/**
 * Generates a realistic wet cobblestone & urban sidewalk ground texture for Stodolní ulice.
 */
export function createStodolniGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const toPx = (worldCoord: number) => ((worldCoord + GROUND_SPAN / 2) / GROUND_SPAN) * S;
  const pxPerMeter = S / GROUND_SPAN;

  // Base dark damp courtyard concrete / stone
  ctx.fillStyle = '#1b2028';
  ctx.fillRect(0, 0, S, S);

  let seed = 70200; // Ostrava postal code!
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Courtyard paving grit
  for (let i = 0; i < 8000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const sz = 1 + rand() * 2.2;
    const v = 22 + Math.floor(rand() * 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Backyard alley lanes
  ctx.lineCap = 'butt';
  for (const r of STODOLNI_MAP_DATA.roads) {
    if (r.kind !== 'alley') continue;
    ctx.beginPath();
    r.points.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(toPx(x), toPx(z)) : ctx.lineTo(toPx(x), toPx(z))));
    ctx.strokeStyle = '#252b34';
    ctx.lineWidth = r.width * pxPerMeter;
    ctx.stroke();
  }

  // Nádražní & Masná asphalt avenues
  for (const r of STODOLNI_MAP_DATA.roads) {
    if (r.kind !== 'avenue') continue;
    const wPx = r.width * pxPerMeter;
    ctx.beginPath();
    r.points.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(toPx(x), toPx(z)) : ctx.lineTo(toPx(x), toPx(z))));
    // Sidewalk curb border
    ctx.strokeStyle = '#404854';
    ctx.lineWidth = wPx + 10;
    ctx.stroke();
    // Wet dark asphalt
    ctx.strokeStyle = '#161b22';
    ctx.lineWidth = wPx;
    ctx.stroke();
    // Dashed lane line
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = 'rgba(215, 224, 234, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Main Stodolní ulice: wide granite sidewalks + iconic wet granite cobblestones ("kočičí hlavy")!
  const yTopSidewalk = toPx(-9.5);
  const yTopRoad = toPx(-5.2);
  const yBotRoad = toPx(5.2);
  const yBotSidewalk = toPx(9.5);
  const xStart = toPx(-58);
  const xEnd = toPx(58);

  // Sidewalks
  ctx.fillStyle = '#333b46';
  ctx.fillRect(xStart, yTopSidewalk, xEnd - xStart, yBotSidewalk - yTopSidewalk);

  // Sidewalk tile seams
  ctx.strokeStyle = 'rgba(14, 18, 24, 0.35)';
  ctx.lineWidth = 1;
  for (let x = xStart; x <= xEnd; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, yTopSidewalk);
    ctx.lineTo(x, yTopRoad);
    ctx.moveTo(x, yBotRoad);
    ctx.lineTo(x, yBotSidewalk);
    ctx.stroke();
  }

  // Granite cobblestone roadway
  ctx.fillStyle = '#202630';
  ctx.fillRect(xStart, yTopRoad, xEnd - xStart, yBotRoad - yTopRoad);

  // Individual cobblestone rows
  const cobbleW = 5.5;
  const cobbleH = 3.8;
  for (let row = 0, y = yTopRoad + 1; y < yBotRoad - 1; y += cobbleH, row++) {
    const offset = (row % 2) * (cobbleW * 0.5);
    for (let x = xStart + offset; x < xEnd; x += cobbleW) {
      const shade = 28 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 8})`;
      ctx.fillRect(x + 0.5, y + 0.5, cobbleW - 1.1, cobbleH - 1.1);
    }
  }

  // Granite curbs bordering Stodolní
  ctx.fillStyle = '#525c6a';
  ctx.fillRect(xStart, yTopRoad - 2, xEnd - xStart, 2.5);
  ctx.fillRect(xStart, yBotRoad - 0.5, xEnd - xStart, 2.5);

  // Zebra crosswalks at Nádražní & Masná intersections
  ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
  for (const cxWorld of [-39.5, 40.5]) {
    const cx = toPx(cxWorld);
    for (let z = -4.2; z <= 4.2; z += 1.65) {
      ctx.fillRect(cx - 5, toPx(z) - 2, 10, 4);
    }
  }

  // Twin steel tram tracks along Nádražní avenue
  for (const rail of STODOLNI_MAP_DATA.tramRails) {
    ctx.beginPath();
    rail.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(toPx(x), toPx(z)) : ctx.lineTo(toPx(x), toPx(z))));
    ctx.strokeStyle = '#6c7a89';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Subtle wet neon puddle reflections on Stodolní cobblestones in front of iconic bars!
  for (const b of STODOLNI_MAP_DATA.buildings) {
    if (Math.abs(b.cz) > 25) continue;
    const rx = toPx(b.cx);
    const rz = toPx(b.neonSide === 'south' ? b.cz + b.d * 0.5 + 3.2 : b.cz - b.d * 0.5 - 3.2);
    const grad = ctx.createRadialGradient(rx, rz, 2, rx, rz, 34);
    grad.addColorStop(0, `${b.neonColor}44`);
    grad.addColorStop(0.55, `${b.neonColor}18`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(rx, rz, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Building footprint pads
  for (const b of STODOLNI_MAP_DATA.buildings) {
    ctx.fillStyle = '#14181f';
    ctx.fillRect(
      toPx(b.cx - b.w * 0.5),
      toPx(b.cz - b.d * 0.5),
      b.w * pxPerMeter,
      b.d * pxPerMeter,
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Creates a crisp glowing 3D neon sign texture for an Ostrava Stodolní bar/club. */
function createNeonSignTexture(text: string, colorHex: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;

  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, cv.width, cv.height);

  // Glowing neon border
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 6;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 18;
  ctx.strokeRect(10, 10, cv.width - 20, cv.height - 20);

  // Crisp glowing neon lettering
  ctx.font = 'bold 54px "Oswald", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 24;
  ctx.fillText(text, cv.width / 2, cv.height / 2 + 2);
  ctx.fillStyle = colorHex;
  ctx.shadowBlur = 10;
  ctx.fillText(text, cv.width / 2, cv.height / 2 + 2);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a classic blue-white Czech street plaque ("STODOLNÍ"). */
function createStreetPlaqueTexture(streetName: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 84;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#0f3d8a';
  ctx.fillRect(0, 0, 256, 84);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 246, 74);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(streetName, 128, 44);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the 3D architectural streetscape of Ostrava's Stodolní ulice:
 * historic tenement facades with lit pub windows, readable glowing neon signs,
 * awnings, overhead festoon string lights, cast-iron streetlamps & DPO tram shelter.
 */
export function createStodolniArchitectureGroup(castShadow: boolean): THREE.Group {
  const root = new THREE.Group();

  const windowDarkMat = new THREE.MeshStandardMaterial({ color: 0x111722, roughness: 0.25, metalness: 0.5 });
  const windowWarmMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });
  const windowAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const corniceMat = new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.42, metalness: 0.78 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4a3 });

  // 1. Historic Ostrava tenement houses (činžáky) with pub storefronts & glowing neon signs
  for (const b of STODOLNI_MAP_DATA.buildings) {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.cx, 0, b.cz);

    const wallMat = new THREE.MeshStandardMaterial({
      color: b.facadeColor,
      roughness: 0.85,
      metalness: 0.08,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: b.roofColor,
      roughness: 0.78,
      metalness: 0.15,
    });

    // Main masonry block
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.d), wallMat);
    body.position.y = b.height * 0.5;
    body.castShadow = castShadow;
    body.receiveShadow = true;
    bGroup.add(body);

    // Decorative cornice ledge & dark mansard roof cap
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.5, 0.45, b.d + 0.5), corniceMat);
    cornice.position.y = b.height + 0.1;
    bGroup.add(cornice);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.6, 1.3, b.d - 0.6), roofMat);
    roof.position.y = b.height + 0.9;
    bGroup.add(roof);

    // Street-facing facade details
    const faceZ = b.neonSide === 'south' ? b.d * 0.5 + 0.06 : -b.d * 0.5 - 0.06;
    const faceRotY = b.neonSide === 'south' ? 0 : Math.PI;

    // Ground-floor warm pub storefront windows
    const winCount = Math.max(3, Math.floor(b.w / 3.8));
    for (let i = 0; i < winCount; i++) {
      const wx = -b.w * 0.5 + 2.1 + (i * (b.w - 4.2)) / Math.max(1, winCount - 1);
      const isLit = (b.id + i) % 3 !== 0;
      const gfWin = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 2.2),
        isLit ? windowWarmMat : windowDarkMat,
      );
      gfWin.position.set(wx, 1.6, faceZ);
      gfWin.rotation.y = faceRotY;
      bGroup.add(gfWin);

      // 2nd & 3rd floor tenement windows
      for (const floorY of [5.4, 8.6]) {
        if (floorY + 1.1 > b.height) continue;
        const litUpper = (b.id * 7 + i * 3 + Math.round(floorY)) % 5 === 0;
        const uWin = new THREE.Mesh(
          new THREE.PlaneGeometry(1.3, 1.8),
          litUpper ? windowAmberMat : windowDarkMat,
        );
        uWin.position.set(wx, floorY, faceZ);
        uWin.rotation.y = faceRotY;
        bGroup.add(uWin);
      }
    }

    // Pub striped awning over ground floor
    if (b.hasAwning) {
      const awningMat = new THREE.MeshStandardMaterial({
        color: b.awningColor ?? '#7f1d1d',
        roughness: 0.72,
      });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 0.22, 1.65), awningMat);
      awning.position.set(0, 3.15, b.neonSide === 'south' ? b.d * 0.5 + 0.75 : -b.d * 0.5 - 0.75);
      awning.rotation.x = b.neonSide === 'south' ? 0.25 : -0.25;
      bGroup.add(awning);
    }

    // Readable glowing neon sign board on street-facing wall
    const signTex = createNeonSignTexture(b.neonText, b.neonColor);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signW = Math.min(b.w * 0.62, 8.2);
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(signW, 1.85), signMat);
    signMesh.position.set(0, 4.35, b.neonSide === 'south' ? b.d * 0.5 + 0.14 : -b.d * 0.5 - 0.14);
    signMesh.rotation.y = faceRotY;
    bGroup.add(signMesh);

    // Subtle colored neon tube bar beneath sign
    const tubeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(signW * 0.9, 0.12, 0.12),
      new THREE.MeshBasicMaterial({ color: b.neonColor }),
    );
    tubeMesh.position.set(0, 3.32, b.neonSide === 'south' ? b.d * 0.5 + 0.16 : -b.d * 0.5 - 0.16);
    bGroup.add(tubeMesh);

    root.add(bGroup);
  }

  // 2. Classic blue-white "STODOLNÍ" Czech street plaque on the corner of Desperado (west entrance)
  const plaqueTex = createStreetPlaqueTexture('STODOLNÍ');
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.85),
    new THREE.MeshBasicMaterial({ map: plaqueTex }),
  );
  plaque.position.set(-37.08, 3.8, -12.6);
  plaque.rotation.y = -Math.PI / 2;
  root.add(plaque);

  // 3. Overhead festoon string lights crisscrossing Stodolní street
  const wireMat = new THREE.LineBasicMaterial({ color: 0x334155 });
  const festoonBulbGeo = new THREE.SphereGeometry(0.11, 6, 5);
  const festoonMatWarm = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const festoonMatPink = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
  const festoonMatCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const spanXs = [-32, -20, -4, 8, 22, 34];
  for (let s = 0; s < spanXs.length; s++) {
    const x1 = spanXs[s];
    const x2 = x1 + (s % 2 === 0 ? 4.5 : -4.5);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const px = x1 + (x2 - x1) * t;
      const pz = -10.8 + 21.6 * t;
      const py = 6.4 - Math.sin(t * Math.PI) * 1.1;
      pts.push(new THREE.Vector3(px, py, pz));
      if (i > 0 && i < 10) {
        const bMat = i % 4 === 0 ? festoonMatPink : i % 4 === 2 ? festoonMatCyan : festoonMatWarm;
        const bulb = new THREE.Mesh(festoonBulbGeo, bMat);
        bulb.position.set(px, py - 0.12, pz);
        root.add(bulb);
      }
    }
    const wireGeo = new THREE.BufferGeometry().setFromPoints(pts);
    root.add(new THREE.Line(wireGeo, wireMat));
  }

  // 4. Cast-iron streetlamps along Stodolní sidewalks
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.13, 4.8, 7);
  const lanternGeo = new THREE.SphereGeometry(0.24, 8, 6);
  const lampPositions: [number, number][] = [
    [-35, -6.4], [-18, -6.4], [0, -6.4], [18, -6.4], [35, -6.4],
    [-35, 6.4], [-18, 6.4], [0, 6.4], [18, 6.4], [35, 6.4],
  ];
  for (const [lx, lz] of lampPositions) {
    const pole = new THREE.Mesh(poleGeo, ironMat);
    pole.position.set(lx, 2.4, lz);
    const lantern = new THREE.Mesh(lanternGeo, lampBulbMat);
    lantern.position.set(lx, 4.9, lz);
    root.add(pole, lantern);
  }

  // 5. Iconic Ostrava DPO Tram Stop Shelter ("Zastávka Stodolní") along Nádražní avenue
  const shelter = new THREE.Group();
  shelter.position.set(-51.8, 0, -2.0);
  const dpoBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.45 });
  const dpoYellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.34,
    roughness: 0.15,
    metalness: 0.2,
  });
  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 7.2), dpoBlueMat);
  roofMesh.position.y = 2.75;
  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 6.8), glassMat);
  backGlass.position.set(-0.9, 1.35, 0);
  const dpoStripe = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 7.25), dpoYellowMat);
  dpoStripe.position.y = 2.88;
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 4.4), ironMat);
  bench.position.set(-0.45, 0.55, 0);
  shelter.add(roofMesh, backGlass, dpoStripe, bench);
  for (const pz of [-3.2, 0, 3.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.7, 0.12), ironMat);
    post.position.set(-0.9, 1.35, pz);
    shelter.add(post);
  }
  root.add(shelter);

  // 6. Raised steel tram rails along Nádražní
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7b8794, roughness: 0.35, metalness: 0.85 });
  for (const rail of STODOLNI_MAP_DATA.tramRails) {
    const rx = rail[0][0];
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 120), railMat);
    rMesh.position.set(rx, 0.03, 0);
    root.add(rMesh);
  }

  return root;
}

/**
 * Builds realistic destructible urban cover meshes for Stodolní
 * (Ostrava TAXI, parked cars, pub patios, recycling bins, concrete planters & kiosks).
 */
export function createStodolniPropMesh(
  kind: StodolniPropKind,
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
        : kind === 'car'
          ? colorHex ?? '#334155'
          : kind === 'patio'
            ? 0x7c4a26
            : kind === 'dumpster'
              ? 0x1d4ed8
              : kind === 'kiosk'
                ? 0x475569
                : 0x64748b,
    roughness: kind === 'taxi' || kind === 'car' ? 0.36 : 0.78,
    metalness: kind === 'taxi' || kind === 'car' ? 0.55 : 0.15,
  });

  if (kind === 'taxi' || kind === 'car') {
    const horiz = obs.w >= obs.d;
    const len = horiz ? obs.w : obs.d;
    const wid = horiz ? obs.d : obs.w;
    const carRoot = new THREE.Group();
    if (!horiz) carRoot.rotation.y = Math.PI / 2;

    // Lower body
    const body = new THREE.Mesh(new THREE.BoxGeometry(len * 0.96, 0.68, wid * 0.92), primaryMat);
    body.position.y = 0.58;
    body.castShadow = castShadow;
    body.receiveShadow = true;
    carRoot.add(body);

    // Cabin / greenhouse
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.7 });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(len * 0.52, 0.52, wid * 0.82), glassMat);
    cabin.position.set(-len * 0.04, 1.15, 0);
    cabin.castShadow = castShadow;
    carRoot.add(cabin);

    // Roof cap
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len * 0.46, 0.08, wid * 0.78), primaryMat);
    roof.position.set(-len * 0.04, 1.43, 0);
    carRoot.add(roof);

    // Wheels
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

    // Headlights & taillights
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (const wz of [-wid * 0.3, wid * 0.3]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.28), headMat);
      hl.position.set(len * 0.48, 0.62, wz);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.28), tailMat);
      tl.position.set(-len * 0.48, 0.62, wz);
      carRoot.add(hl, tl);
    }

    // Glowing TAXI roof light on Ostrava taxis!
    if (kind === 'taxi') {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.2, 0.76),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      taxiSign.position.set(0.05, 1.56, 0);
      carRoot.add(taxiSign);
    }

    group.add(carRoot);
  } else if (kind === 'patio') {
    // Outdoor pub zahrádka: wooden perimeter fence + beer tables + benches + striped umbrella
    const railH = 0.92;
    const fFront = new THREE.Mesh(new THREE.BoxGeometry(obs.w, railH, 0.12), primaryMat);
    fFront.position.set(0, railH * 0.5, obs.d * 0.5 - 0.06);
    const fBack = new THREE.Mesh(new THREE.BoxGeometry(obs.w, railH, 0.12), primaryMat);
    fBack.position.set(0, railH * 0.5, -obs.d * 0.5 + 0.06);
    const fLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, railH, obs.d), primaryMat);
    fLeft.position.set(-obs.w * 0.5 + 0.06, railH * 0.5, 0);
    const fRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, railH, obs.d), primaryMat);
    fRight.position.set(obs.w * 0.5 - 0.06, railH * 0.5, 0);
    group.add(fFront, fBack, fLeft, fRight);

    // Pub wooden tables
    for (const tx of [-obs.w * 0.24, obs.w * 0.24]) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.9), primaryMat);
      top.position.set(tx, 0.76, 0);
      top.castShadow = castShadow;
      group.add(top);
    }

    // Pub umbrella
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 2.35, 6),
      new THREE.MeshStandardMaterial({ color: 0x1f2937 }),
    );
    pole.position.y = 1.18;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.45, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 }),
    );
    canopy.position.y = 2.42;
    canopy.castShadow = castShadow;
    group.add(pole, canopy);
  } else if (kind === 'dumpster') {
    // Czech recycling trio (blue paper, yellow plastic, green glass)
    const binColors = [0x1d4ed8, 0xeab308, 0x15803d];
    const binW = obs.w / 3 - 0.14;
    for (let i = 0; i < 3; i++) {
      const mat = i === 0 ? primaryMat : new THREE.MeshStandardMaterial({ color: binColors[i], roughness: 0.6 });
      const bin = new THREE.Mesh(new THREE.BoxGeometry(binW, obs.h * 0.86, obs.d * 0.9), mat);
      bin.position.set((i - 1) * (obs.w / 3), obs.h * 0.43, 0);
      bin.castShadow = castShadow;
      bin.receiveShadow = true;
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(binW * 0.94, 0.16, obs.d * 0.94),
        new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.7 }),
      );
      lid.position.set((i - 1) * (obs.w / 3), obs.h * 0.92, 0);
      group.add(bin, lid);
    }
  } else if (kind === 'kiosk') {
    // Night kebab / ticket kiosk with glowing counter window
    const box = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h, obs.d), primaryMat);
    box.position.y = obs.h * 0.5;
    box.castShadow = castShadow;
    box.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w + 0.35, 0.24, obs.d + 0.35),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
    );
    roof.position.y = obs.h + 0.1;
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(obs.w * 0.68, 0.95),
      new THREE.MeshBasicMaterial({ color: 0xfde68a }),
    );
    win.position.set(0, 1.45, obs.d * 0.5 + 0.02);
    const winBack = win.clone();
    winBack.position.z = -obs.d * 0.5 - 0.02;
    winBack.rotation.y = Math.PI;
    group.add(box, roof, win, winBack);
  } else {
    // Concrete street planter with dark urban bush
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.68, obs.d), primaryMat);
    base.position.y = 0.34;
    base.castShadow = castShadow;
    base.receiveShadow = true;
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(Math.min(obs.w, obs.d) * 0.45, 0),
      new THREE.MeshStandardMaterial({ color: 0x1f4d36, roughness: 0.92 }),
    );
    bush.position.y = 0.98;
    bush.scale.set(1.2, 0.78, 1.0);
    group.add(base, bush);
  }

  return { group, primaryMat };
}
