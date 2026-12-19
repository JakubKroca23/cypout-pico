import * as THREE from 'three';
import dovRaw from './dovMapData.json';

export interface DovBuildingData {
  id: number;
  kind: 'gong' | 'blast_furnace' | 'water_tower' | 'substation' | 'industrial' | 'headframe' | 'u6' | 'museum' | 'hotel';
  name: string;
  height: number;
  cx: number;
  cz: number;
  radius?: number;
  polygon: [number, number][];
  /** Axis-aligned collider rects [cx, cz, w, d] inside playable arena */
  colliders: [number, number, number, number][];
}

export interface DovRoadData {
  kind: 'main' | 'service' | 'footway';
  width: number;
  points: [number, number][];
}

export interface DovPipelineData {
  id: number;
  height: number;
  radius: number;
  points: [number, number][];
}

export interface DovMapData {
  meta: {
    name: string;
    city: string;
    source: string;
    centerLat: number;
    centerLon: number;
    scale: number;
    worldSize: number;
    generatedAt: string;
  };
  buildings: DovBuildingData[];
  roads: DovRoadData[];
  railways: [number, number][][];
  pipelines: DovPipelineData[];
  chimneys?: { id: number; cx: number; cz: number; height: number; radius: number }[];
}

export const DOV_MAP_DATA = dovRaw as unknown as DovMapData;

/** Playable DOV arena, matching mapWorldSize('dov'). */
export const DOV_WORLD = DOV_MAP_DATA.meta.worldSize;
const GROUND_SPAN = DOV_WORLD + 80;

/**
 * 1:1 ground plan of Dolní oblast Vítkovice: OSM roads, rails, and building pads
 * on worn industrial concrete.
 */
export function createDovGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 4096;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const toPx = (worldCoord: number) => ((worldCoord + GROUND_SPAN / 2) / GROUND_SPAN) * S;
  const pxPerMeter = S / GROUND_SPAN;

  ctx.fillStyle = '#3f4448';
  ctx.fillRect(0, 0, S, S);

  let seed = 18278;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 42000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const sz = 1 + rand() * 2.8;
    const v = 52 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${v + 3},${v + 2},${v - 1})`;
    ctx.fillRect(x, y, sz, sz);
  }

  ctx.strokeStyle = 'rgba(28, 30, 32, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 180; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 80, y + (rand() - 0.5) * 46);
    ctx.stroke();
  }

  for (let i = 0; i < 70; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 18 + rand() * 46;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(92, 58, 36, 0.16)');
    grad.addColorStop(1, 'rgba(92, 58, 36, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(48, 52, 56, 0.28)';
  ctx.lineWidth = 1;
  const slabStep = 6 * pxPerMeter;
  for (let p = 0; p <= S; p += slabStep) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const road of DOV_MAP_DATA.roads) {
    if (road.kind !== 'footway' || road.points.length < 2) continue;
    ctx.beginPath();
    road.points.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(toPx(x), toPx(z));
      else ctx.lineTo(toPx(x), toPx(z));
    });
    ctx.strokeStyle = '#8b8680';
    ctx.lineWidth = Math.max(4, road.width * pxPerMeter * 1.15);
    ctx.stroke();
  }

  for (const road of DOV_MAP_DATA.roads) {
    if (road.kind === 'footway' || road.points.length < 2) continue;
    const wPx = Math.max(7, road.width * pxPerMeter);
    ctx.beginPath();
    road.points.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(toPx(x), toPx(z));
      else ctx.lineTo(toPx(x), toPx(z));
    });
    ctx.strokeStyle = '#9a958c';
    ctx.lineWidth = wPx + 3.5;
    ctx.stroke();

    ctx.strokeStyle = road.kind === 'main' ? '#3a3e42' : '#45494d';
    ctx.lineWidth = wPx;
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([10, 12]);
    ctx.strokeStyle = road.kind === 'main' ? 'rgba(214, 186, 92, 0.55)' : 'rgba(220, 220, 214, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  for (const track of DOV_MAP_DATA.railways) {
    if (track.length < 2) continue;
    ctx.beginPath();
    track.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(toPx(x), toPx(z));
      else ctx.lineTo(toPx(x), toPx(z));
    });
    ctx.strokeStyle = '#4a433c';
    ctx.lineWidth = 14;
    ctx.stroke();

    for (let i = 0; i < track.length - 1; i++) {
      const [x1, z1] = track[i];
      const [x2, z2] = track[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      const nx = -dz / len;
      const nz = dx / len;
      const steps = Math.max(1, Math.floor(len / 0.7));
      ctx.strokeStyle = '#5a4638';
      ctx.lineWidth = 2.2;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const mx = x1 + dx * t;
        const mz = z1 + dz * t;
        ctx.beginPath();
        ctx.moveTo(toPx(mx - nx * 1.05), toPx(mz - nz * 1.05));
        ctx.lineTo(toPx(mx + nx * 1.05), toPx(mz + nz * 1.05));
        ctx.stroke();
      }
      ctx.strokeStyle = '#c5ced6';
      ctx.lineWidth = 1.6;
      for (const offset of [-0.72, 0.72]) {
        ctx.beginPath();
        ctx.moveTo(toPx(x1 + nx * offset), toPx(z1 + nz * offset));
        ctx.lineTo(toPx(x2 + nx * offset), toPx(z2 + nz * offset));
        ctx.stroke();
      }
    }
  }

  for (const b of DOV_MAP_DATA.buildings) {
    if (b.polygon.length < 3) continue;
    ctx.beginPath();
    b.polygon.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(toPx(x), toPx(z));
      else ctx.lineTo(toPx(x), toPx(z));
    });
    ctx.closePath();
    ctx.fillStyle = b.kind === 'gong' || b.kind === 'hotel' ? '#5a4036' : b.kind === 'blast_furnace' ? '#4a342c' : '#454a4e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 72, 42, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const p0 = toPx(-DOV_WORLD / 2);
  const pSpan = DOV_WORLD * pxPerMeter;
  ctx.strokeStyle = 'rgba(90, 96, 102, 0.7)';
  ctx.lineWidth = 4;
  ctx.strokeRect(p0, p0, pSpan, pSpan);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function extrudeOsmPolygon(
  polygon: [number, number][],
  height: number,
  mat: THREE.Material,
  castShadow: boolean,
): THREE.Mesh {
  const shape = new THREE.Shape();
  polygon.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

function addBox(
  root: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  castShadow: boolean,
  ry = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

function addGong(root: THREE.Group, b: DovBuildingData, mats: DovMats, castShadow: boolean): void {
  const r = b.radius ?? 35.8;
  const g = new THREE.Group();
  g.position.set(b.cx, 0, b.cz);

  const shell = new THREE.Mesh(new THREE.CylinderGeometry(r, r, b.height, 48, 1, true), mats.rust);
  shell.position.y = b.height / 2;
  shell.castShadow = castShadow;
  shell.receiveShadow = true;
  g.add(shell);

  const inner = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.35, r - 0.35, b.height - 0.4, 40), mats.darkSteel);
  inner.position.y = b.height / 2;
  g.add(inner);

  // Raised bell roof, the silhouette left after the gasometer conversion.
  const roof = new THREE.Mesh(new THREE.SphereGeometry(r * 0.98, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), mats.roof);
  roof.position.y = b.height - 1.2;
  roof.scale.y = 0.42;
  roof.castShadow = castShadow;
  g.add(roof);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(10.3, 10.3, 2.4, 24), mats.glass);
  lantern.position.y = b.height + 3.4;
  g.add(lantern);

  // 32 lattice columns of the original wet gas holder.
  const colGeo = new THREE.BoxGeometry(0.7, b.height + 2.2, 1.15);
  for (let i = 0; i < 32; i++) {
    const ang = (i / 32) * Math.PI * 2;
    const col = new THREE.Mesh(colGeo, mats.darkSteel);
    col.position.set(Math.cos(ang) * (r + 0.55), (b.height + 2.2) / 2, Math.sin(ang) * (r + 0.55));
    col.rotation.y = -ang;
    col.castShadow = castShadow;
    g.add(col);
  }

  for (const y of [4.2, 12.5, 21.5, b.height + 0.4]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.7, 0.22, 6, 48), mats.darkSteel);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }

  // Glazed ground-floor foyer facing the furnace yard.
  const foyer = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.2, r + 0.2, 5.2, 28, 1, true, Math.PI * 0.15, Math.PI * 0.7), mats.glass);
  foyer.position.y = 2.7;
  g.add(foyer);

  root.add(g);
}

function addBlastFurnace(root: THREE.Group, b: DovBuildingData, mats: DovMats, castShadow: boolean): void {
  root.add(extrudeOsmPolygon(b.polygon, 8.5, mats.brick, castShadow));

  const g = new THREE.Group();
  g.position.set(b.cx, 0, b.cz);

  // Furnace shaft and bustle pipe.
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 7.2, 28, 18), mats.rust);
  stack.position.set(2.2, 18, 0);
  stack.castShadow = castShadow;
  g.add(stack);

  const bustle = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.7, 8, 22), mats.darkSteel);
  bustle.rotation.x = Math.PI / 2;
  bustle.position.set(2.2, 16.5, 0);
  g.add(bustle);

  // Three Cowper stoves west of the shaft, matching the VP1 group.
  for (const oz of [-9.5, -1.2, 7.2]) {
    const stove = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 26, 16), mats.rust);
    stove.position.set(-10.5, 13, oz);
    stove.castShadow = castShadow;
    g.add(stove);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(3.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.darkSteel);
    cap.position.set(-10.5, 26, oz);
    g.add(cap);
  }

  for (const y of [12, 20, 28, 34]) {
    const deck = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.28, 6, 22), mats.darkSteel);
    deck.rotation.x = Math.PI / 2;
    deck.position.set(2.2, y, 0);
    g.add(deck);
  }

  // Skip bridge rising to the furnace top.
  const skip = addBox(g, mats.darkSteel, 3.2, 1.1, 34, 16, 20, 2, castShadow);
  skip.rotation.z = -0.72;
  skip.rotation.y = 0.15;

  // Bolt Tower: glazed cylinder hung above the furnace, total height about 78 m.
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 5.6, 24, 20), mats.glass);
  tower.position.set(2.2, 58, 0);
  tower.castShadow = castShadow;
  g.add(tower);
  const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 1.2, 20), mats.darkSteel);
  towerCap.position.set(2.2, 70.4, 0);
  g.add(towerCap);

  // Spiral visitor walkway around the tower.
  const helix = new THREE.Group();
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const ang = t * Math.PI * 3.2;
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.7), mats.darkSteel);
    step.position.set(2.2 + Math.cos(ang) * 8.1, 48 + t * 20, Math.sin(ang) * 8.1);
    step.rotation.y = -ang;
    helix.add(step);
  }
  g.add(helix);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), mats.beacon);
  beacon.position.set(2.2, 71.6, 0);
  g.add(beacon);

  // Lattice corner columns of the furnace frame.
  for (const [ox, oz] of [
    [-6, -8],
    [10, -8],
    [-6, 8],
    [10, 8],
  ] as const) {
    addBox(g, mats.darkSteel, 0.7, 36, 0.7, ox, 18, oz, castShadow);
  }

  root.add(g);
}

function addHeadframe(root: THREE.Group, b: DovBuildingData, mats: DovMats, castShadow: boolean): void {
  root.add(extrudeOsmPolygon(b.polygon, 7.5, mats.brick, castShadow));
  const g = new THREE.Group();
  g.position.set(b.cx, 0, b.cz);

  const legH = 42;
  for (const side of [-1, 1]) {
    const leg = addBox(g, mats.darkSteel, 1.3, legH, 1.3, side * 6.5, legH / 2, 0, castShadow);
    leg.rotation.z = side * -0.08;
    addBox(g, mats.darkSteel, 1.1, legH * 0.92, 1.1, side * 4.2, legH * 0.46, 7.5, castShadow);
  }
  for (let i = 0; i < 7; i++) {
    const y = 6 + i * 5.2;
    addBox(g, mats.rust, 14, 0.35, 0.35, 0, y, 0, castShadow);
    addBox(g, mats.rust, 0.35, 0.35, 9, 0, y, 3.6, castShadow);
  }

  for (const ox of [-2.4, 2.4]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.38, 8, 20), mats.darkSteel);
    wheel.position.set(ox, 43.5, 0);
    wheel.rotation.y = Math.PI / 2;
    g.add(wheel);
  }
  addBox(g, mats.roof, 16, 1.1, 8, 0, 46.2, 2, castShadow);
  root.add(g);
}

function addWaterTower(root: THREE.Group, b: DovBuildingData, mats: DovMats, castShadow: boolean): void {
  const r = b.radius ?? 7.6;
  const g = new THREE.Group();
  g.position.set(b.cx, 0, b.cz);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.5, 18, 16), mats.brick);
  shaft.position.y = 9;
  shaft.castShadow = castShadow;
  g.add(shaft);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.88, 7.2, 18), mats.rust);
  tank.position.y = 22.2;
  tank.castShadow = castShadow;
  g.add(tank);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, 3.2, 18), mats.roof);
  cap.position.y = 27.4;
  g.add(cap);
  root.add(g);
}

function addRoofCap(root: THREE.Group, polygon: [number, number][], height: number, mat: THREE.Material): void {
  if (polygon.length < 3) return;
  const shape = new THREE.Shape();
  polygon.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = height + 0.05;
  mesh.receiveShadow = true;
  root.add(mesh);
}

function addFacadeWindows(
  root: THREE.Group,
  b: DovBuildingData,
  mats: DovMats,
  glass: boolean,
): void {
  const poly = b.polygon;
  if (poly.length < 3 || b.height < 5) return;
  const floors = Math.max(1, Math.min(glass ? 5 : 4, Math.floor((b.height - 1.6) / 3.1)));
  let placed = 0;
  for (let i = 0; i < poly.length && placed < 36; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 4.5) continue;
    const cols = Math.max(1, Math.min(7, Math.floor(len / 3.6)));
    const nx = -dz / len;
    const nz = dx / len;
    const midX = (x1 + x2) / 2;
    const midZ = (z1 + z2) / 2;
    const outward = (midX - b.cx) * nx + (midZ - b.cz) * nz >= 0 ? 1 : -1;
    const yaw = Math.atan2(dx, dz);
    for (let f = 0; f < floors; f++) {
      const y = 1.7 + f * 3.05;
      if (y > b.height - 1.1) continue;
      for (let c = 0; c < cols && placed < 36; c++) {
        const t = (c + 0.5) / cols;
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.85, 0.1), glass ? mats.glass : mats.window);
        win.position.set(x1 + dx * t + nx * outward * 0.08, y, z1 + dz * t + nz * outward * 0.08);
        win.rotation.y = yaw;
        root.add(win);
        placed++;
      }
    }
  }
}

function addHall(root: THREE.Group, b: DovBuildingData, mats: DovMats, castShadow: boolean): void {
  const brick = b.kind === 'substation' || b.kind === 'u6' || b.kind === 'hotel' || b.kind === 'museum';
  const mat = brick ? mats.brick : b.height >= 12 ? mats.hall : mats.concrete;
  root.add(extrudeOsmPolygon(b.polygon, b.height, mat, castShadow));
  addRoofCap(root, b.polygon, b.height, mats.roof);
  addFacadeWindows(root, b, mats, b.kind === 'u6' || b.kind === 'museum' || b.kind === 'hotel');

  if (b.kind === 'u6' || b.kind === 'museum') {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(b.kind === 'museum' ? 28 : 22, Math.min(12, b.height * 0.55), 0.35), mats.glass);
    glass.position.set(b.cx, Math.min(8, b.height * 0.42), b.cz + (b.kind === 'museum' ? 18 : 8));
    root.add(glass);
  }

  if (b.kind === 'substation') {
    addBox(root, mats.darkSteel, 8, 1.4, 3.2, b.cx, b.height + 1.1, b.cz, castShadow);
  }
}

function addChimney(
  root: THREE.Group,
  chim: { cx: number; cz: number; height: number; radius: number },
  mats: DovMats,
  castShadow: boolean,
): void {
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(chim.radius * 0.72, chim.radius, chim.height, 16), mats.steelChimney);
  stack.position.set(chim.cx, chim.height / 2, chim.cz);
  stack.castShadow = castShadow;
  stack.receiveShadow = true;
  root.add(stack);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(chim.radius * 0.78, chim.radius * 0.78, 1.4, 16), mats.darkSteel);
  band.position.set(chim.cx, chim.height - 2.2, chim.cz);
  root.add(band);
}

function addPipeRun(root: THREE.Group, pipe: DovPipelineData, mats: DovMats, castShadow: boolean): void {
  for (let i = 0; i < pipe.points.length - 1; i++) {
    const [x1, z1] = pipe.points[i];
    const [x2, z2] = pipe.points[i + 1];
    const edge = DOV_WORLD / 2 + 8;
    if ((Math.abs(x1) > edge && Math.abs(x2) > edge) || (Math.abs(z1) > edge && Math.abs(z2) > edge)) continue;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 1.2) continue;

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(pipe.radius, pipe.radius, len, 12), mats.pipe);
    cyl.position.set((x1 + x2) / 2, pipe.height, (z1 + z2) / 2);
    cyl.rotation.z = Math.PI / 2;
    cyl.rotation.y = -Math.atan2(dz, dx);
    cyl.castShadow = castShadow;
    root.add(cyl);

    const posts = Math.max(1, Math.floor(len / 14));
    for (let p = 0; p <= posts; p++) {
      const t = p / posts;
      const x = x1 + dx * t;
      const z = z1 + dz * t;
      if (Math.abs(x) > DOV_WORLD / 2 || Math.abs(z) > DOV_WORLD / 2) continue;
      addBox(root, mats.darkSteel, 0.45, pipe.height, 0.45, x, pipe.height / 2, z, castShadow);
      addBox(root, mats.darkSteel, 2.6, 0.28, 0.28, x, pipe.height - pipe.radius - 0.2, z, false, -Math.atan2(dz, dx));
    }
  }
}

function addRails(root: THREE.Group, mats: DovMats): void {
  for (const track of DOV_MAP_DATA.railways) {
    for (let i = 0; i < track.length - 1; i++) {
      const [x1, z1] = track[i];
      const [x2, z2] = track[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1) continue;
      const yaw = -Math.atan2(dz, dx);
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const nx = -dz / len;
      const nz = dx / len;
      for (const offset of [-0.72, 0.72]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.08), mats.rail);
        rail.position.set(mx + nx * offset, 0.08, mz + nz * offset);
        rail.rotation.y = yaw;
        root.add(rail);
      }
    }
  }
}

function addPerimeterFence(root: THREE.Group, mats: DovMats): void {
  const half = DOV_WORLD / 2;
  const postGeo = new THREE.BoxGeometry(0.18, 2.6, 0.18);
  for (let t = -half; t <= half; t += 8) {
    for (const [x, z] of [
      [t, -half],
      [t, half],
      [-half, t],
      [half, t],
    ] as const) {
      const post = new THREE.Mesh(postGeo, mats.darkSteel);
      post.position.set(x, 1.3, z);
      root.add(post);
    }
  }
}

interface DovMats {
  rust: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  hall: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  steelChimney: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  window: THREE.MeshStandardMaterial;
  pipe: THREE.MeshStandardMaterial;
  rail: THREE.MeshStandardMaterial;
  beacon: THREE.MeshBasicMaterial;
}

/**
 * Landmark architecture of Dolní oblast Vítkovice from the 1:1 OSM plan:
 * Gong gasometer, VP1 with Bolt Tower, Hlubina headframe, U6, water tower,
 * brick halls, pipe bridges, and yard rails.
 */
export function createDovArchitectureGroup(castShadow: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = 'dov-architecture';

  const brickMap = makeSurfaceTexture('brick');
  const metalMap = makeSurfaceTexture('metal');
  const concreteMap = makeSurfaceTexture('concrete');
  const rustMap = makeSurfaceTexture('rust');
  const mats: DovMats = {
    rust: new THREE.MeshStandardMaterial({ color: 0x7a4a34, map: rustMap, roughness: 0.74, metalness: 0.46 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x2c333b, map: metalMap, roughness: 0.48, metalness: 0.72 }),
    brick: new THREE.MeshStandardMaterial({ color: 0xc4846c, map: brickMap, roughness: 0.86, metalness: 0.03 }),
    hall: new THREE.MeshStandardMaterial({ color: 0xb7a898, map: metalMap, roughness: 0.68, metalness: 0.22 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xa4a8ab, map: concreteMap, roughness: 0.9, metalness: 0.03 }),
    steelChimney: new THREE.MeshStandardMaterial({ color: 0xb7bec4, map: metalMap, roughness: 0.4, metalness: 0.62 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x5c646c, map: metalMap, roughness: 0.62, metalness: 0.28 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xb7d4e0,
      roughness: 0.1,
      metalness: 0.28,
      transparent: true,
      opacity: 0.7,
      emissive: 0x1c3340,
      emissiveIntensity: 0.22,
    }),
    window: new THREE.MeshStandardMaterial({
      color: 0x7fa4b4,
      roughness: 0.16,
      metalness: 0.32,
      emissive: 0x1a303c,
      emissiveIntensity: 0.28,
    }),
    pipe: new THREE.MeshStandardMaterial({ color: 0x6d4a38, map: rustMap, roughness: 0.66, metalness: 0.55 }),
    rail: new THREE.MeshStandardMaterial({ color: 0xb7c0c8, roughness: 0.32, metalness: 0.82 }),
    beacon: new THREE.MeshBasicMaterial({ color: 0xff3b2f }),
  };

  for (const b of DOV_MAP_DATA.buildings) {
    if (b.kind === 'gong') addGong(root, b, mats, castShadow);
    else if (b.kind === 'blast_furnace') addBlastFurnace(root, b, mats, castShadow);
    else if (b.kind === 'headframe') addHeadframe(root, b, mats, castShadow);
    else if (b.kind === 'water_tower') addWaterTower(root, b, mats, castShadow);
    else addHall(root, b, mats, castShadow);
  }

  for (const pipe of DOV_MAP_DATA.pipelines) addPipeRun(root, pipe, mats, castShadow);
  for (const chim of DOV_MAP_DATA.chimneys ?? []) addChimney(root, chim, mats, castShadow);
  addRails(root, mats);
  addPerimeterFence(root, mats);
  return root;
}

function makeSurfaceTexture(kind: 'brick' | 'metal' | 'concrete' | 'rust'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  if (kind === 'brick') {
    ctx.fillStyle = '#8d5646';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      const shift = (y / 16) % 2 === 0 ? 0 : 16;
      for (let x = -16; x < 256; x += 32) {
        const tone = 118 + ((x * 13 + y * 7) % 28);
        ctx.fillStyle = `rgb(${tone + 36},${tone + 4},${tone - 10})`;
        ctx.fillRect(x + shift + 1, y + 1, 30, 14);
      }
    }
  } else if (kind === 'metal') {
    ctx.fillStyle = '#8b9094';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? '#9aa0a4' : '#7c8286';
      ctx.fillRect(x, 0, 4, 256);
    }
  } else if (kind === 'rust') {
    ctx.fillStyle = '#6a4030';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(120,62,36,0.45)' : 'rgba(48,32,24,0.35)';
      ctx.fillRect((i * 37) % 256, (i * 19) % 256, 28, 18);
    }
  } else {
    ctx.fillStyle = '#9aa0a4';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = 90 + (i * 17) % 40;
      ctx.fillStyle = `rgb(${v},${v},${v - 2})`;
      ctx.fillRect((i * 29) % 256, (i * 47) % 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(kind === 'brick' ? 3 : 2, kind === 'brick' ? 3 : 2);
  tex.needsUpdate = true;
  return tex;
}
