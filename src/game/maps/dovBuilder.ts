import * as THREE from 'three';
import dovRaw from './dovMapData.json';
import { WORLD_SIZE } from '../types';

export interface DovBuildingData {
  id: number;
  kind: 'gong' | 'blast_furnace' | 'water_tower' | 'substation' | 'industrial';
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
}

export const DOV_MAP_DATA = dovRaw as unknown as DovMapData;

const GROUND_SPAN = WORLD_SIZE + 80; // 200m x 200m ground plane

/**
 * Generates a 1:1 world-mapped wet industrial ground texture from real OSM
 * roads, footpaths, railway tracks, and building foundations of Dolní Vítkovice.
 */
export function createDovGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const toPx = (worldCoord: number) => ((worldCoord + GROUND_SPAN / 2) / GROUND_SPAN) * S;
  const pxPerMeter = S / GROUND_SPAN;

  // Base dark damp industrial concrete / slag yard
  ctx.fillStyle = '#1f252d';
  ctx.fillRect(0, 0, S, S);

  // Subtle deterministic industrial grit & slag variation
  let seed = 18278;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 9000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const sz = 1 + rand() * 2.6;
    const v = 24 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v + 2},${v + 3},${v + 7})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Subtle rust/ore dust patches around industrial yard
  for (let i = 0; i < 45; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 14 + rand() * 38;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(92, 48, 30, 0.14)');
    grad.addColorStop(1, 'rgba(92, 48, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Concrete courtyard grid slabs
  ctx.strokeStyle = 'rgba(10, 14, 19, 0.32)';
  ctx.lineWidth = 1;
  const slabStep = 8 * pxPerMeter;
  for (let p = 0; p <= S; p += slabStep) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();
  }

  // Draw OSM footpaths & plaza walkways
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const road of DOV_MAP_DATA.roads) {
    if (road.kind !== 'footway' || road.points.length < 2) continue;
    ctx.beginPath();
    road.points.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(toPx(x), toPx(z));
      else ctx.lineTo(toPx(x), toPx(z));
    });
    ctx.strokeStyle = '#2d343e';
    ctx.lineWidth = Math.max(4, road.width * pxPerMeter * 1.15);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(130, 145, 162, 0.18)';
    ctx.lineWidth = Math.max(2, road.width * pxPerMeter * 0.72);
    ctx.stroke();
  }

  // Draw OSM service & main roads (curbs + wet asphalt + markings)
  for (const road of DOV_MAP_DATA.roads) {
    if (road.kind === 'footway' || road.points.length < 2) continue;
    const wPx = Math.max(7, road.width * pxPerMeter);

    // Curb border
    ctx.beginPath();
    road.points.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(toPx(x), toPx(z));
      else ctx.lineTo(toPx(x), toPx(z));
    });
    ctx.strokeStyle = '#3b444f';
    ctx.lineWidth = wPx + 3.5;
    ctx.stroke();

    // Dark wet asphalt fill
    ctx.strokeStyle = road.kind === 'main' ? '#171c23' : '#1b212a';
    ctx.lineWidth = wPx;
    ctx.stroke();

    // Faded industrial yellow/white lane markings on main/service roads
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = road.kind === 'main' ? 'rgba(218, 174, 62, 0.34)' : 'rgba(165, 180, 198, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // Draw OSM industrial railway tracks (wooden sleepers + twin steel rails)
  for (const track of DOV_MAP_DATA.railways) {
    if (track.length < 2) continue;
    // Gravel ballast bed
    ctx.beginPath();
    track.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(toPx(x), toPx(z));
      else ctx.lineTo(toPx(x), toPx(z));
    });
    ctx.strokeStyle = '#2a2422';
    ctx.lineWidth = 11;
    ctx.stroke();

    // Sleepers
    for (let i = 0; i < track.length - 1; i++) {
      const [x1, z1] = track[i];
      const [x2, z2] = track[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      const nx = -dz / len;
      const nz = dx / len;
      const steps = Math.max(1, Math.floor(len / 0.85));
      ctx.strokeStyle = '#3b2c24';
      ctx.lineWidth = 2;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const mx = x1 + dx * t;
        const mz = z1 + dz * t;
        ctx.beginPath();
        ctx.moveTo(toPx(mx - nx * 0.9), toPx(mz - nz * 0.9));
        ctx.lineTo(toPx(mx + nx * 0.9), toPx(mz + nz * 0.9));
        ctx.stroke();
      }
      // Twin steel rails
      ctx.strokeStyle = '#7b8794';
      ctx.lineWidth = 1.4;
      for (const offset of [-0.45, 0.45]) {
        ctx.beginPath();
        ctx.moveTo(toPx(x1 + nx * offset), toPx(z1 + nz * offset));
        ctx.lineTo(toPx(x2 + nx * offset), toPx(z2 + nz * offset));
        ctx.stroke();
      }
    }
  }

  // Dark concrete foundation pads under each OSM building
  for (const b of DOV_MAP_DATA.buildings) {
    if (b.polygon.length < 3) continue;
    ctx.beginPath();
    b.polygon.forEach(([x, z], idx) => {
      if (idx === 0) ctx.moveTo(toPx(x), toPx(z));
      else ctx.lineTo(toPx(x), toPx(z));
    });
    ctx.closePath();
    ctx.fillStyle = '#14181e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(202, 118, 56, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Arena perimeter yellow/orange hazard border at ±60m
  const p0 = toPx(-WORLD_SIZE / 2);
  const pSpan = WORLD_SIZE * pxPerMeter;
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(p0, p0, pSpan, pSpan);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Extrudes a 2D OSM polygon (in world X/Z meters) into a 3D Three.js mesh standing on y=0.
 */
function extrudeOsmPolygon(
  polygon: [number, number][],
  height: number,
  mat: THREE.Material,
  castShadow: boolean,
): THREE.Mesh {
  const shape = new THREE.Shape();
  polygon.forEach(([x, z], i) => {
    // RotateX(-PI/2) maps (shapeX, shapeY, extrudeZ) -> (shapeX, extrudeZ, -shapeY)
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds the full 3D visual architecture of Dolní oblast Vítkovice from OSM data:
 * Aula Gong, Vysoká pec č. 1 (+ Bolt Tower), Trafostanice, Vodárenská věž,
 * industrial halls, and elevated overhead steel pipelines.
 */
export function createDovArchitectureGroup(castShadow: boolean): THREE.Group {
  const root = new THREE.Group();

  const rustSteelMat = new THREE.MeshStandardMaterial({
    color: 0x4b3228,
    roughness: 0.82,
    metalness: 0.48,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262c34,
    roughness: 0.65,
    metalness: 0.66,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x4f2e26,
    roughness: 0.88,
    metalness: 0.12,
  });
  const hallMat = new THREE.MeshStandardMaterial({
    color: 0x2c343e,
    roughness: 0.78,
    metalness: 0.34,
  });
  const roofTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1b2028,
    roughness: 0.6,
    metalness: 0.55,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff9b42,
    emissive: 0xff6a1a,
    emissiveIntensity: 1.65,
    roughness: 0.3,
    metalness: 0.1,
  });
  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.35,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });

  for (const b of DOV_MAP_DATA.buildings) {
    if (b.kind === 'gong') {
      // Iconic circular gasometer — Multifunkční aula Gong
      const r = b.radius ?? 16.2;
      const g = new THREE.Group();
      g.position.set(b.cx, 0, b.cz);

      const shell = new THREE.Mesh(new THREE.CylinderGeometry(r, r, b.height, 36), rustSteelMat);
      shell.position.y = b.height / 2;
      shell.castShadow = castShadow;
      shell.receiveShadow = true;
      g.add(shell);

      // Subtle glowing auditorium gallery band
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.12, r + 0.12, 1.35, 36), glassGlowMat);
      band.position.y = b.height - 2.2;
      g.add(band);

      // Top steel ring & domed roof cap
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r * 1.02, 1.2, 36), roofTrimMat);
      roof.position.y = b.height + 0.6;
      g.add(roof);

      // Vertical exterior steel ribs (gasometer signature silhouette)
      const ribGeo = new THREE.BoxGeometry(0.45, b.height + 0.8, 0.75);
      const ribCount = 20;
      for (let i = 0; i < ribCount; i++) {
        const ang = (i / ribCount) * Math.PI * 2;
        const rib = new THREE.Mesh(ribGeo, darkSteelMat);
        rib.position.set(Math.cos(ang) * (r + 0.2), b.height / 2 + 0.2, Math.sin(ang) * (r + 0.2));
        rib.rotation.y = -ang;
        g.add(rib);
      }

      root.add(g);
      continue;
    }

    if (b.kind === 'blast_furnace') {
      // Vysoká pec č. 1 + Bolt Tower industrial complex
      const baseMesh = extrudeOsmPolygon(b.polygon, 6.5, darkSteelMat, castShadow);
      root.add(baseMesh);

      const g = new THREE.Group();
      g.position.set(b.cx, 0, b.cz);

      // Main blast furnace stack
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.6, 17.5, 16), rustSteelMat);
      stack.position.set(1.5, 8.75, 0.5);
      stack.castShadow = castShadow;
      g.add(stack);

      // Twin cowper hot-blast stoves beside the furnace
      for (const [ox, oz] of [
        [-5.2, -4.5],
        [-5.2, 1.5],
        [-5.2, 7.0],
      ]) {
        const stove = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 14.5, 14), rustSteelMat);
        stove.position.set(ox, 7.25, oz);
        g.add(stove);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), darkSteelMat);
        cap.position.set(ox, 14.5, oz);
        g.add(cap);
      }

      // Steel catwalk rings around furnace
      for (const y of [8.5, 13.0, 17.2]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.32, 6, 20), darkSteelMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(1.5, y, 0.5);
        g.add(ring);
      }

      // Bolt Tower illuminated observation crown on top of VP1
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.0, 2.6, 14), warmGlowMat);
      crown.position.set(1.5, 19.0, 0.5);
      g.add(crown);

      const crownCap = new THREE.Mesh(new THREE.ConeGeometry(3.7, 2.2, 14), darkSteelMat);
      crownCap.position.set(1.5, 21.4, 0.5);
      g.add(crownCap);

      // Furnace molten-orange side glow strip
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.2, 1.8), warmGlowMat);
      slit.position.set(6.4, 4.2, 0.5);
      g.add(slit);

      // Aviation beacon on top
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), beaconMat);
      beacon.position.set(1.5, 22.8, 0.5);
      g.add(beacon);

      root.add(g);
      continue;
    }

    if (b.kind === 'water_tower') {
      const r = b.radius ?? 3.2;
      const g = new THREE.Group();
      g.position.set(b.cx, 0, b.cz);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.85, 8.8, 16), brickMat);
      shaft.position.y = 4.4;
      shaft.castShadow = castShadow;
      g.add(shaft);

      const tank = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.05, 3.6, 16), rustSteelMat);
      tank.position.y = 10.6;
      g.add(tank);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 1.2, 1.8, 16), darkSteelMat);
      cap.position.y = 13.3;
      g.add(cap);

      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), beaconMat);
      beacon.position.y = 14.3;
      g.add(beacon);

      root.add(g);
      continue;
    }

    // Trafostanice & general industrial halls extruded directly from OSM polygons
    const mat = b.kind === 'substation' ? brickMat : hallMat;
    const mesh = extrudeOsmPolygon(b.polygon, b.height, mat, castShadow);
    root.add(mesh);

    // Subtle dark steel roof edge / vents on Trafostanice
    if (b.kind === 'substation') {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.1, 3.2), darkSteelMat);
      vent.position.set(b.cx, b.height + 0.55, b.cz);
      root.add(vent);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 0.35), warmGlowMat);
      glow.position.set(b.cx, b.height - 1.4, b.cz - 4.9);
      root.add(glow);
    }
  }

  // Real OSM overhead industrial pipelines crisscrossing the courtyard above player height
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c2e,
    roughness: 0.74,
    metalness: 0.58,
  });

  for (const pipe of DOV_MAP_DATA.pipelines) {
    for (let i = 0; i < pipe.points.length - 1; i++) {
      const [x1, z1] = pipe.points[i];
      const [x2, z2] = pipe.points[i + 1];
      // Skip segments completely outside visual arena
      if (
        (Math.abs(x1) > 66 && Math.abs(x2) > 66) ||
        (Math.abs(z1) > 66 && Math.abs(z2) > 66)
      ) {
        continue;
      }
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 1.0) continue;

      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(pipe.radius, pipe.radius, len, 10), pipeMat);
      cyl.position.set((x1 + x2) / 2, pipe.height, (z1 + z2) / 2);
      cyl.rotation.z = Math.PI / 2;
      cyl.rotation.y = -Math.atan2(dz, dx);
      root.add(cyl);

      // Subtle red industrial marker at pipe junctions inside the yard
      if (Math.abs(x1) < 52 && Math.abs(z1) < 52 && i % 2 === 0) {
        const marker = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), beaconMat);
        marker.position.set(x1, pipe.height + pipe.radius + 0.25, z1);
        root.add(marker);
      }
    }
  }

  return root;
}
