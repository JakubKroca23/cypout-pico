import * as THREE from 'three';
import { WORLD_SIZE, type RectObstacle } from '../types';
import type { ObstacleMeshBundle } from '../models';

export interface BazalyStandBlock {
  id: number;
  name: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  height: number;
  facing: 'south' | 'north' | 'east' | 'west';
  hasRoof?: boolean;
  bannerText?: string;
  bannerColor?: string;
}

export type BazalyPropKind = 'dugout' | 'adboard' | 'booth' | 'van' | 'wall_dummy';

export interface BazalyPropPlacement {
  kind: BazalyPropKind;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  blocksVision: boolean;
  destructible: boolean;
  explosive?: boolean;
  hp: number;
}

export const BAZALY_MAP_DATA: {
  pitch: { minX: number; maxX: number; minZ: number; maxZ: number };
  stands: BazalyStandBlock[];
  towers: [number, number][];
  props: BazalyPropPlacement[];
} = {
  pitch: { minX: -36, maxX: 36, minZ: -23, maxZ: 23 },
  towers: [
    [-44, -30],
    [44, -30],
    [-44, 30],
    [44, 30],
  ],
  stands: [
    // === NORTH MAIN COVERED STAND (Hlavní tribuna — split by 2 player tunnels) ===
    {
      id: 1,
      name: 'Hlavní tribuna Z',
      cx: -27,
      cz: -41,
      w: 24,
      d: 11,
      height: 11.5,
      facing: 'south',
      hasRoof: true,
      bannerText: 'BAZALY 1959',
      bannerColor: '#38bdf8',
    },
    {
      id: 2,
      name: 'Hlavní tribuna Střed',
      cx: 0,
      cz: -41,
      w: 16,
      d: 11,
      height: 12.2,
      facing: 'south',
      hasRoof: true,
      bannerText: 'FC BANÍK OSTRAVA',
      bannerColor: '#f8fafc',
    },
    {
      id: 3,
      name: 'Hlavní tribuna V',
      cx: 27,
      cz: -41,
      w: 24,
      d: 11,
      height: 11.5,
      facing: 'south',
      hasRoof: true,
      bannerText: 'CHACHAŘI',
      bannerColor: '#38bdf8',
    },

    // === SOUTH STAND / KOTEL (Protilehlá tribuna — split by 2 passages) ===
    {
      id: 4,
      name: 'Kotel Západ',
      cx: -27,
      cz: 41,
      w: 24,
      d: 11,
      height: 9.8,
      facing: 'north',
      bannerText: 'ULTRAS OSTRAVA',
      bannerColor: '#60a5fa',
    },
    {
      id: 5,
      name: 'Kotel Střed',
      cx: 0,
      cz: 41,
      w: 16,
      d: 11,
      height: 10.4,
      facing: 'north',
      bannerText: 'BANÍK PIČO!',
      bannerColor: '#facc15',
    },
    {
      id: 6,
      name: 'Kotel Východ',
      cx: 27,
      cz: 41,
      w: 24,
      d: 11,
      height: 9.8,
      facing: 'north',
      bannerText: 'SLEZSKÁ OSTRAVA',
      bannerColor: '#60a5fa',
    },

    // === WEST & EAST BEHIND-GOAL STANDS (Za brankami — open corner passages) ===
    {
      id: 7,
      name: 'Tribuna Západ',
      cx: -50,
      cz: 0,
      w: 10,
      d: 34,
      height: 8.6,
      facing: 'east',
      bannerText: 'SEKTOR B',
      bannerColor: '#38bdf8',
    },
    {
      id: 8,
      name: 'Tribuna Východ (Tabule)',
      cx: 50,
      cz: 0,
      w: 10,
      d: 34,
      height: 9.2,
      facing: 'west',
      bannerText: 'BAZALY · 1:0',
      bannerColor: '#facc15',
    },
  ],
  props: [
    // === PLAYER DUGOUTS along north touchline ===
    { kind: 'dugout', x: -12, z: -26.5, w: 7.4, d: 2.3, h: 2.2, blocksVision: true, destructible: true, hp: 220 },
    { kind: 'dugout', x: 12, z: -26.5, w: 7.4, d: 2.3, h: 2.2, blocksVision: true, destructible: true, hp: 220 },

    // === ADVERTISING BOARDS (mantinely) along sidelines & scattered tactical pitch cover ===
    { kind: 'adboard', x: -25, z: -24.8, w: 7.2, d: 0.9, h: 1.15, blocksVision: false, destructible: true, hp: 150 },
    { kind: 'adboard', x: 25, z: -24.8, w: 7.2, d: 0.9, h: 1.15, blocksVision: false, destructible: true, hp: 150 },
    { kind: 'adboard', x: -22, z: 24.8, w: 7.4, d: 0.9, h: 1.15, blocksVision: false, destructible: true, hp: 150 },
    { kind: 'adboard', x: 0, z: 24.8, w: 7.4, d: 0.9, h: 1.15, blocksVision: false, destructible: true, hp: 150 },
    { kind: 'adboard', x: 22, z: 24.8, w: 7.4, d: 0.9, h: 1.15, blocksVision: false, destructible: true, hp: 150 },

    // Mid-pitch fallen adboards & training walls (keeps center risky & readable, never cluttered!)
    { kind: 'adboard', x: -12, z: -7.5, w: 5.4, d: 0.9, h: 1.15, blocksVision: false, destructible: true, hp: 140 },
    { kind: 'adboard', x: 12, z: 7.5, w: 5.4, d: 0.9, h: 1.15, blocksVision: false, destructible: true, hp: 140 },
    { kind: 'wall_dummy', x: -22, z: 4.5, w: 1.1, d: 4.6, h: 1.75, blocksVision: true, destructible: true, hp: 120 },
    { kind: 'wall_dummy', x: 22, z: -4.5, w: 1.1, d: 4.6, h: 1.75, blocksVision: true, destructible: true, hp: 120 },
    { kind: 'wall_dummy', x: -4.5, z: 12.5, w: 4.6, d: 1.1, h: 1.75, blocksVision: true, destructible: true, hp: 120 },
    { kind: 'wall_dummy', x: 4.5, z: -12.5, w: 4.6, d: 1.1, h: 1.75, blocksVision: true, destructible: true, hp: 120 },

    // === STADIUM CONCOURSE: Bufety (klobása/pivo kiosks) & Broadcast/Ambulance vans ===
    { kind: 'booth', x: -24, z: -51.5, w: 4.6, d: 2.8, h: 2.7, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'booth', x: 24, z: -51.5, w: 4.6, d: 2.8, h: 2.7, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'booth', x: -24, z: 51.5, w: 4.6, d: 2.8, h: 2.7, blocksVision: true, destructible: true, hp: 240 },
    { kind: 'booth', x: 24, z: 51.5, w: 4.6, d: 2.8, h: 2.7, blocksVision: true, destructible: true, hp: 240 },

    // Stadium service vans / ambulance parked near corner tunnels
    { kind: 'van', x: -41, z: -19, w: 2.4, d: 5.2, h: 2.1, blocksVision: true, destructible: true, explosive: true, hp: 260 },
    { kind: 'van', x: 41, z: 19, w: 2.4, d: 5.2, h: 2.1, blocksVision: true, destructible: true, explosive: true, hp: 260 },
    { kind: 'van', x: 0, z: -52.5, w: 5.2, d: 2.4, h: 2.1, blocksVision: true, destructible: true, explosive: true, hp: 260 },
    { kind: 'van', x: 0, z: 52.5, w: 5.2, d: 2.4, h: 2.1, blocksVision: true, destructible: true, explosive: true, hp: 260 },
  ],
};

const GROUND_SPAN = WORLD_SIZE + 80; // 200m x 200m

/**
 * Generates a realistic rain-soaked football pitch, faded white lines, mud patches,
 * running track & concrete concourse texture for Bazaly stadium.
 */
export function createBazalyGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const toPx = (worldCoord: number) => ((worldCoord + GROUND_SPAN / 2) / GROUND_SPAN) * S;
  const pxPerMeter = S / GROUND_SPAN;

  // Base dark wet stadium concrete concourse
  ctx.fillStyle = '#1b2028';
  ctx.fillRect(0, 0, S, S);

  let seed = 1922; // FC Baník Ostrava founded 1922!
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 7000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const sz = 1 + rand() * 2.2;
    const v = 23 + Math.floor(rand() * 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Cinder / weathered reddish-dark perimeter track around pitch
  const trackMinX = toPx(-44);
  const trackMaxX = toPx(44);
  const trackMinZ = toPx(-31);
  const trackMaxZ = toPx(31);
  ctx.fillStyle = '#2d2524';
  ctx.fillRect(trackMinX, trackMinZ, trackMaxX - trackMinX, trackMaxZ - trackMinZ);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(trackMinX + 4, trackMinZ + 4, trackMaxX - trackMinX - 8, trackMaxZ - trackMinZ - 8);

  // Football pitch turf with mowed grass stripes
  const p = BAZALY_MAP_DATA.pitch;
  const px1 = toPx(p.minX);
  const px2 = toPx(p.maxX);
  const pz1 = toPx(p.minZ);
  const pz2 = toPx(p.maxZ);
  const pitchW = px2 - px1;
  const pitchH = pz2 - pz1;

  const stripes = 12;
  const stripeW = pitchW / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1b3b26' : '#163220';
    ctx.fillRect(px1 + i * stripeW, pz1, stripeW + 0.5, pitchH);
  }

  // Mud & worn grass patches in goalmouths & center circle (authentic rainy Bazaly!)
  const mudSpots: [number, number, number][] = [
    [-33, 0, 22],
    [33, 0, 22],
    [0, 0, 18],
    [-16, -6, 14],
    [14, 8, 15],
    [-8, 12, 12],
    [19, -11, 13],
  ];
  for (const [mx, mz, mr] of mudSpots) {
    const gx = toPx(mx);
    const gz = toPx(mz);
    const grad = ctx.createRadialGradient(gx, gz, 2, gx, gz, mr);
    grad.addColorStop(0, 'rgba(66, 48, 34, 0.58)');
    grad.addColorStop(1, 'rgba(66, 48, 34, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gz, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp slightly-faded white pitch markings
  ctx.strokeStyle = 'rgba(236, 244, 250, 0.68)';
  ctx.lineWidth = 2.4;
  // Outer touchlines & goal lines
  ctx.strokeRect(px1, pz1, pitchW, pitchH);
  // Halfway line
  ctx.beginPath();
  ctx.moveTo(toPx(0), pz1);
  ctx.lineTo(toPx(0), pz2);
  ctx.stroke();
  // Center circle & spot
  ctx.beginPath();
  ctx.arc(toPx(0), toPx(0), 7.8 * pxPerMeter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(236, 244, 250, 0.78)';
  ctx.beginPath();
  ctx.arc(toPx(0), toPx(0), 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right Penalty boxes + 6-yard boxes + penalty spots
  const boxW = 11.5 * pxPerMeter;
  const boxH = 26 * pxPerMeter;
  const sixW = 4.5 * pxPerMeter;
  const sixH = 12 * pxPerMeter;
  ctx.strokeRect(px1, toPx(0) - boxH / 2, boxW, boxH);
  ctx.strokeRect(px1, toPx(0) - sixH / 2, sixW, sixH);
  ctx.strokeRect(px2 - boxW, toPx(0) - boxH / 2, boxW, boxH);
  ctx.strokeRect(px2 - sixW, toPx(0) - sixH / 2, sixW, sixH);

  ctx.beginPath();
  ctx.arc(px1 + 8.5 * pxPerMeter, toPx(0), 2.2, 0, Math.PI * 2);
  ctx.arc(px2 - 8.5 * pxPerMeter, toPx(0), 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Stand footprints
  ctx.fillStyle = '#12161e';
  for (const st of BAZALY_MAP_DATA.stands) {
    ctx.fillRect(
      toPx(st.cx - st.w * 0.5),
      toPx(st.cz - st.d * 0.5),
      st.w * pxPerMeter,
      st.d * pxPerMeter,
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createBannerTexture(text: string, textColor: string, isScoreboard = false): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 96;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = isScoreboard ? '#0a0f18' : '#0f2d6b';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = isScoreboard ? '#facc15' : '#e2e8f0';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.font = isScoreboard ? 'bold 44px monospace' : 'bold 42px "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the iconic 3D Bazaly stadium: stepped blue-white grandstands,
 * covered main stand, 4 towering floodlight pylons, retro scoreboard & football goals.
 */
export function createBazalyArchitectureGroup(castShadow: boolean): THREE.Group {
  const root = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.88, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 });
  const blueSeatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 });
  const whiteSeatMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
  const bulbOnMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const bulbOffMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 });

  // 1. Stepped grandstands with blue & white Baník seating tiers + banners
  for (const st of BAZALY_MAP_DATA.stands) {
    const g = new THREE.Group();
    g.position.set(st.cx, 0, st.cz);

    // Concrete rear & base structure
    const base = new THREE.Mesh(new THREE.BoxGeometry(st.w, st.height * 0.42, st.d), concreteMat);
    base.position.y = st.height * 0.21;
    base.castShadow = castShadow;
    base.receiveShadow = true;
    g.add(base);

    // 4 stepped seating tiers rising toward the back of the stand
    const horiz = st.facing === 'south' || st.facing === 'north';
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const frac = (t + 1) / tiers;
      const tierH = st.height * (0.42 + frac * 0.5);
      const seatMat = t % 2 === 0 ? blueSeatMat : whiteSeatMat;
      if (horiz) {
        const tierD = st.d * (1 - t * 0.2);
        const dir = st.facing === 'south' ? -1 : 1;
        const offsetZ = dir * (t * st.d * 0.1);
        const step = new THREE.Mesh(new THREE.BoxGeometry(st.w - 0.3, 1.15, tierD), concreteMat);
        step.position.set(0, tierH - 0.5, offsetZ);
        step.castShadow = castShadow;
        step.receiveShadow = true;
        const seats = new THREE.Mesh(new THREE.BoxGeometry(st.w - 0.8, 0.22, Math.max(1.2, tierD * 0.35)), seatMat);
        seats.position.set(0, tierH + 0.14, offsetZ - dir * (tierD * 0.28));
        g.add(step, seats);
      } else {
        const tierW = st.w * (1 - t * 0.2);
        const dir = st.facing === 'east' ? -1 : 1;
        const offsetX = dir * (t * st.w * 0.1);
        const step = new THREE.Mesh(new THREE.BoxGeometry(tierW, 1.15, st.d - 0.3), concreteMat);
        step.position.set(offsetX, tierH - 0.5, 0);
        step.castShadow = castShadow;
        step.receiveShadow = true;
        const seats = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.2, tierW * 0.35), 0.22, st.d - 0.8), seatMat);
        seats.position.set(offsetX - dir * (tierW * 0.28), tierH + 0.14, 0);
        g.add(step, seats);
      }
    }

    // Cantilevered metal roof over Main North Stand
    if (st.hasRoof) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(st.w + 0.8, 0.45, st.d + 3.2), roofMat);
      roof.position.set(0, st.height + 1.4, st.facing === 'south' ? 1.4 : -1.4);
      roof.castShadow = castShadow;
      g.add(roof);
    }

    // Pitch-facing club banner / retro scoreboard
    if (st.bannerText) {
      const isScoreboard = st.id === 8;
      const bTex = createBannerTexture(st.bannerText, st.bannerColor ?? '#f8fafc', isScoreboard);
      const bMat = new THREE.MeshBasicMaterial({ map: bTex });
      const bW = horiz ? Math.min(st.w * 0.76, 13) : 11;
      const bH = isScoreboard ? 2.4 : 1.35;
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(bW, bH), bMat);
      if (st.facing === 'south') {
        banner.position.set(0, 2.2, st.d * 0.5 + 0.1);
      } else if (st.facing === 'north') {
        banner.position.set(0, 2.2, -st.d * 0.5 - 0.1);
        banner.rotation.y = Math.PI;
      } else if (st.facing === 'east') {
        banner.position.set(st.w * 0.5 + 0.1, 2.4, 0);
        banner.rotation.y = Math.PI / 2;
      } else {
        banner.position.set(-st.w * 0.5 - 0.1, isScoreboard ? st.height + 1.2 : 2.4, 0);
        banner.rotation.y = -Math.PI / 2;
      }
      g.add(banner);
    }

    root.add(g);
  }

  // 2. Iconic 4 corner floodlight towers ("lízátka")
  for (let i = 0; i < BAZALY_MAP_DATA.towers.length; i++) {
    const [tx, tz] = BAZALY_MAP_DATA.towers[i];
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.2), concreteMat);
    base.position.y = 1.2;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 22, 6), steelMat);
    mast.position.y = 12.5;
    mast.castShadow = castShadow;

    // Angled floodlight head pointing toward center circle
    const head = new THREE.Group();
    head.position.set(0, 23.2, 0);
    head.lookAt(0, 0, 0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.8, 0.5), steelMat);
    head.add(frame);
    for (let r = -1; r <= 1; r++) {
      for (let c = -2; c <= 2; c++) {
        const lit = (i + r + c) % 3 !== 0;
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.16), lit ? bulbOnMat : bulbOffMat);
        lamp.position.set(c * 0.82, r * 0.78, 0.28);
        head.add(lamp);
      }
    }
    tower.add(base, mast, head);
    root.add(tower);
  }

  // 3. Both football goals (white posts, crossbar & translucent net)
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
  const netMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
  });
  for (const gx of [-36.2, 36.2]) {
    const dir = gx < 0 ? -1 : 1;
    const goal = new THREE.Group();
    goal.position.set(gx, 0, 0);
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.55, 8), postMat);
    postL.position.set(0, 1.28, -3.7);
    const postR = postL.clone();
    postR.position.z = 3.7;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.56, 8), postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, 2.55, 0);
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.5), netMat);
    backNet.rotation.y = Math.PI / 2;
    backNet.position.set(dir * 1.9, 1.25, 0);
    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 7.4), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(dir * 0.95, 2.5, 0);
    goal.add(postL, postR, bar, backNet, topNet);
    root.add(goal);
  }

  return root;
}

/**
 * Builds realistic destructible stadium cover meshes (dugouts, adboards,
 * training walls, stadium bufet kiosks, and ambulance/broadcast vans).
 */
export function createBazalyPropMesh(
  kind: BazalyPropKind,
  obs: RectObstacle,
  castShadow: boolean,
): ObstacleMeshBundle {
  const group = new THREE.Group();
  group.position.set(obs.x, 0, obs.z);

  const primaryMat = new THREE.MeshStandardMaterial({
    color:
      kind === 'dugout'
        ? 0x1d4ed8
        : kind === 'adboard'
          ? 0x0284c7
          : kind === 'booth'
            ? 0x475569
            : kind === 'van'
              ? 0xe2e8f0
              : 0xf59e0b,
    roughness: kind === 'van' ? 0.35 : 0.72,
    metalness: kind === 'van' ? 0.45 : 0.2,
  });

  if (kind === 'dugout') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h * 0.85, 0.16), primaryMat);
    back.position.set(0, obs.h * 0.42, -obs.d * 0.42);
    back.castShadow = castShadow;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w + 0.2, 0.14, obs.d),
      new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.48, roughness: 0.2 }),
    );
    roof.position.set(0, obs.h * 0.92, 0);
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w - 0.6, 0.45, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 }),
    );
    bench.position.set(0, 0.35, -obs.d * 0.1);
    group.add(back, roof, bench);
  } else if (kind === 'adboard') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h * 0.88, obs.d * 0.55), primaryMat);
    board.position.y = obs.h * 0.46;
    board.castShadow = castShadow;
    board.receiveShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w * 0.96, 0.22, obs.d * 0.62),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    stripe.position.y = obs.h * 0.52;
    group.add(board, stripe);
  } else if (kind === 'booth') {
    // Stadium BUFET kiosk (klobása & pivo)
    const body = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h, obs.d), primaryMat);
    body.position.y = obs.h * 0.5;
    body.castShadow = castShadow;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w + 0.4, 0.22, obs.d + 0.4),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 }),
    );
    roof.position.y = obs.h + 0.1;
    const counter = new THREE.Mesh(
      new THREE.PlaneGeometry(obs.w * 0.7, 0.95),
      new THREE.MeshBasicMaterial({ color: 0xfde68a }),
    );
    counter.position.set(0, 1.5, obs.d * 0.5 + 0.02);
    const counterB = counter.clone();
    counterB.position.z = -obs.d * 0.5 - 0.02;
    counterB.rotation.y = Math.PI;
    group.add(body, roof, counter, counterB);
  } else if (kind === 'van') {
    const horiz = obs.w >= obs.d;
    const len = horiz ? obs.w : obs.d;
    const wid = horiz ? obs.d : obs.w;
    const vRoot = new THREE.Group();
    if (!horiz) vRoot.rotation.y = Math.PI / 2;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(len * 0.96, 1.55, wid * 0.92), primaryMat);
    hull.position.y = 1.05;
    hull.castShadow = castShadow;
    hull.receiveShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(len * 0.98, 0.28, wid * 0.95),
      new THREE.MeshBasicMaterial({ color: 0x0284c7 }),
    );
    stripe.position.y = 1.05;
    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.18, 0.85),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    beacon.position.set(len * 0.2, 1.92, 0);
    vRoot.add(hull, stripe, beacon);
    group.add(vRoot);
  } else {
    // Football free-kick training wall dummies
    const horiz = obs.w >= obs.d;
    const count = 4;
    const span = horiz ? obs.w : obs.d;
    const baseBar = new THREE.Mesh(
      new THREE.BoxGeometry(horiz ? obs.w : 0.4, 0.22, horiz ? 0.4 : obs.d),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
    );
    baseBar.position.y = 0.11;
    group.add(baseBar);
    for (let i = 0; i < count; i++) {
      const off = -span * 0.36 + (i * span * 0.72) / (count - 1);
      const dummy = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, 0.24), primaryMat);
      if (horiz) {
        dummy.position.set(off, 0.95, 0);
      } else {
        dummy.rotation.y = Math.PI / 2;
        dummy.position.set(0, 0.95, off);
      }
      dummy.castShadow = castShadow;
      group.add(dummy);
    }
  }

  return { group, primaryMat };
}
