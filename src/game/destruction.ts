import * as THREE from 'three';
import type { CollisionPart, ObstacleType, RectObstacle } from './types';

export interface FractureVisual {
  group: THREE.Group;
  meshes: THREE.Mesh[];
}

export interface ChunkHitResult {
  broke: number;
  collapsed: number;
  remaining: number;
  fullyDestroyed: boolean;
}

const VISION_HEIGHT = 1.18;
const WALK_OVER_HEIGHT = 0.42;

function gridFor(obs: RectObstacle): { nx: number; ny: number; nz: number } {
  if (obs.type === 'container') return { nx: 4, ny: 2, nz: 2 };
  if (obs.type === 'barrier') {
    return obs.w >= obs.d ? { nx: 4, ny: obs.h > 1.4 ? 2 : 1, nz: 1 } : { nx: 1, ny: obs.h > 1.4 ? 2 : 1, nz: 4 };
  }
  if (obs.type === 'barrel') return { nx: 2, ny: 2, nz: 2 };
  return { nx: 2, ny: obs.h > 1.2 ? 2 : 1, nz: 2 };
}

function chunkColor(type: ObstacleType, styleIndex: number): number {
  if (type === 'crate') return 0x8a6743;
  if (type === 'barrier') return 0x9aa3ad;
  if (type === 'barrel') return 0xc2410c;
  return styleIndex % 2 === 0 ? 0x8f4331 : 0x3a5f78;
}

function chunkRoughness(type: ObstacleType): number {
  if (type === 'crate') return 0.86;
  if (type === 'barrier') return 0.92;
  if (type === 'barrel') return 0.48;
  return 0.42;
}

function chunkMetalness(type: ObstacleType): number {
  if (type === 'container' || type === 'barrel') return 0.62;
  return 0.08;
}

/** Split a destructible prop into a collision grid. Buildings stay solid. */
export function fractureObstacle(obs: RectObstacle): CollisionPart[] {
  if (obs.parts && obs.parts.length > 0) return obs.parts;
  const { nx, ny, nz } = gridFor(obs);
  const parts: CollisionPart[] = [];
  const cellHp = Math.max(18, (obs.maxHp / Math.max(1, nx * ny * nz)) * 1.15);
  for (let iy = 0; iy < ny; iy++) {
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const minX = obs.minX + (obs.w * ix) / nx;
        const maxX = obs.minX + (obs.w * (ix + 1)) / nx;
        const minZ = obs.minZ + (obs.d * iz) / nz;
        const maxZ = obs.minZ + (obs.d * (iz + 1)) / nz;
        const minY = (obs.h * iy) / ny;
        const maxY = (obs.h * (iy + 1)) / ny;
        parts.push({
          minX,
          maxX,
          minZ,
          maxZ,
          minY,
          maxY,
          hp: cellHp,
          alive: true,
          blocksVision: obs.blocksVision && maxY >= VISION_HEIGHT,
          ix,
          iy,
          iz,
        });
      }
    }
  }
  obs.parts = parts;
  syncObstacleFromParts(obs);
  return parts;
}

export function createFractureVisual(obs: RectObstacle): FractureVisual {
  const group = new THREE.Group();
  group.name = `fracture-${obs.id}`;
  const meshes: THREE.Mesh[] = [];
  const parts = obs.parts ?? [];
  const mat = new THREE.MeshStandardMaterial({
    color: chunkColor(obs.type, obs.styleIndex),
    roughness: chunkRoughness(obs.type),
    metalness: chunkMetalness(obs.type),
  });
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const w = Math.max(0.08, (p.maxX - p.minX) * 0.96);
    const h = Math.max(0.08, (p.maxY - p.minY) * 0.96);
    const d = Math.max(0.08, (p.maxZ - p.minZ) * 0.96);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((p.minX + p.maxX) * 0.5, (p.minY + p.maxY) * 0.5, (p.minZ + p.maxZ) * 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.partIndex = i;
    group.add(mesh);
    meshes.push(mesh);
  }
  return { group, meshes };
}

export function syncFractureVisual(obs: RectObstacle, visual: FractureVisual): void {
  const parts = obs.parts ?? [];
  for (let i = 0; i < visual.meshes.length; i++) {
    const part = parts[i];
    const mesh = visual.meshes[i];
    if (!part || !part.alive) {
      mesh.visible = false;
      continue;
    }
    mesh.visible = true;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const baseH = Math.max(0.06, mesh.geometry.boundingBox!.max.y - mesh.geometry.boundingBox!.min.y);
    const h = Math.max(0.06, part.maxY - part.minY);
    mesh.scale.y = h / baseH;
    mesh.position.y = (part.minY + part.maxY) * 0.5;
  }
}

function partCenter(p: CollisionPart): { x: number; y: number; z: number } {
  return {
    x: (p.minX + p.maxX) * 0.5,
    y: (p.minY + p.maxY) * 0.5,
    z: (p.minZ + p.maxZ) * 0.5,
  };
}

function collapseUnsupported(obs: RectObstacle): number {
  const parts = obs.parts;
  if (!parts) return 0;
  let collapsed = 0;
  // Upper cells fall when the cell directly below is gone.
  const byCell = new Map<string, CollisionPart>();
  for (const p of parts) byCell.set(`${p.ix},${p.iy},${p.iz}`, p);
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of parts) {
      if (!p.alive || p.iy === 0) continue;
      const below = byCell.get(`${p.ix},${p.iy - 1},${p.iz}`);
      if (below && below.alive && below.maxY >= p.minY - 0.08) continue;
      // Drop into rubble on the ground cell.
      const ground = byCell.get(`${p.ix},0,${p.iz}`);
      p.alive = false;
      collapsed++;
      changed = true;
      if (ground) {
        ground.alive = true;
        ground.maxY = Math.min(WALK_OVER_HEIGHT + 0.18, Math.max(ground.maxY, 0.34));
        ground.minY = 0;
        ground.hp = Math.max(ground.hp, 12);
        ground.blocksVision = false;
      }
    }
  }
  return collapsed;
}

/** Damage chunks around the impact, then collapse unsupported cover into rubble. */
export function damageFracturedObstacle(
  obs: RectObstacle,
  dmg: number,
  hitX: number,
  hitY: number,
  hitZ: number,
  blast: boolean,
): ChunkHitResult {
  if (!obs.parts || obs.parts.length === 0) fractureObstacle(obs);
  const parts = obs.parts!;
  const radius = blast ? Math.max(obs.w, obs.d, 1.6) * 0.85 : Math.max(0.55, Math.min(obs.w, obs.d) * 0.55);
  let broke = 0;
  for (const part of parts) {
    if (!part.alive) continue;
    const c = partCenter(part);
    const dx = c.x - hitX;
    const dy = c.y - hitY;
    const dz = c.z - hitZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > radius && !blast) continue;
    if (blast && dist > radius * 1.35) continue;
    const falloff = blast ? Math.max(0.22, 1 - dist / (radius * 1.35)) : Math.max(0.35, 1 - dist / radius);
    part.hp -= dmg * falloff;
    if (part.hp <= 0) {
      part.alive = false;
      broke++;
    }
  }

  const collapsed = collapseUnsupported(obs);
  syncObstacleFromParts(obs);
  const remaining = parts.filter((p) => p.alive).length;
  const fullyDestroyed = remaining === 0 || obs.hp <= 0;
  if (fullyDestroyed) {
    obs.destroyed = true;
    obs.hp = 0;
  }
  return { broke, collapsed, remaining, fullyDestroyed };
}

/** Rebuild AABB, height, and vision segments from surviving chunks. */
export function syncObstacleFromParts(obs: RectObstacle): void {
  const parts = obs.parts;
  if (!parts) return;
  const live = parts.filter((p) => p.alive);
  if (live.length === 0) {
    obs.destroyed = true;
    obs.h = 0;
    obs.blocksVision = false;
    obs.segments = [];
    return;
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let maxY = 0;
  let blocksVision = false;
  const segments: [number, number, number, number][] = [];
  for (const p of live) {
    minX = Math.min(minX, p.minX);
    maxX = Math.max(maxX, p.maxX);
    minZ = Math.min(minZ, p.minZ);
    maxZ = Math.max(maxZ, p.maxZ);
    maxY = Math.max(maxY, p.maxY);
    p.blocksVision = obs.type !== 'building' ? p.maxY >= VISION_HEIGHT : p.blocksVision;
    if (p.blocksVision) {
      blocksVision = true;
      segments.push(
        [p.minX, p.minZ, p.maxX, p.minZ],
        [p.maxX, p.minZ, p.maxX, p.maxZ],
        [p.maxX, p.maxZ, p.minX, p.maxZ],
        [p.minX, p.maxZ, p.minX, p.minZ],
      );
    }
  }
  obs.minX = minX;
  obs.maxX = maxX;
  obs.minZ = minZ;
  obs.maxZ = maxZ;
  obs.x = (minX + maxX) * 0.5;
  obs.z = (minZ + maxZ) * 0.5;
  obs.w = Math.max(0.05, maxX - minX);
  obs.d = Math.max(0.05, maxZ - minZ);
  obs.h = maxY;
  obs.blocksVision = blocksVision;
  obs.segments = segments.length > 0 ? segments : [
    [minX, minZ, maxX, minZ],
    [maxX, minZ, maxX, maxZ],
    [maxX, maxZ, minX, maxZ],
    [minX, maxZ, minX, minZ],
  ];
  obs.corners = [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];
  let hp = 0;
  for (const p of live) hp += Math.max(0, p.hp);
  obs.hp = hp;
}

export function liveSolidParts(obs: RectObstacle): CollisionPart[] {
  if (!obs.parts) return [];
  return obs.parts.filter((p) => p.alive && p.maxY >= WALK_OVER_HEIGHT);
}

export function disposeFractureVisual(visual: FractureVisual): void {
  visual.group.removeFromParent();
  for (const mesh of visual.meshes) {
    mesh.geometry.dispose();
  }
  const mat = visual.meshes[0]?.material;
  if (mat && !Array.isArray(mat)) mat.dispose();
}
