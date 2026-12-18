import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { ClassKey, LootType, WeaponKey } from './types';

const CHAR_URL: Record<Exclude<ClassKey, 'havir'>, string> = {
  assault: '/assets/quaternius/chars/char_assault.glb',
  medic: '/assets/quaternius/chars/char_medic.glb',
  tank: '/assets/quaternius/chars/char_tank.glb',
  sniper: '/assets/quaternius/chars/char_sniper.glb',
};

const WPN_URL: Partial<Record<WeaponKey, string>> = {
  m4a1: '/assets/quaternius/weapons/wpn_m4a1.glb',
  ak74: '/assets/quaternius/weapons/wpn_ak74.glb',
  shotgun: '/assets/quaternius/weapons/wpn_shotgun.glb',
  smg: '/assets/quaternius/weapons/wpn_smg.glb',
  dmr: '/assets/quaternius/weapons/wpn_dmr.glb',
  m249: '/assets/quaternius/weapons/wpn_m249.glb',
  g18: '/assets/quaternius/weapons/wpn_g18.glb',
};

const LOOT_URL: Partial<Record<LootType, string>> = {
  medkit: '/assets/quaternius/loot/loot_medkit.glb',
  armor: '/assets/quaternius/loot/loot_armor.glb',
  ammo: '/assets/quaternius/loot/loot_ammo.glb',
  grenade: '/assets/quaternius/loot/loot_grenade.glb',
  stim: '/assets/quaternius/loot/loot_can.glb',
  overcharge: '/assets/quaternius/loot/loot_battery.glb',
  silencer: '/assets/quaternius/loot/loot_silencer.glb',
};

export interface QuaterniusCharTemplate {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

/** Quaternius GLB characters / weapons / loot (CC0). */
export const QUATERNIUS_ENABLED = true;

let ready = false;
let loading: Promise<boolean> | null = null;
const charTemplates = new Map<ClassKey, QuaterniusCharTemplate>();
const weaponTemplates = new Map<WeaponKey, THREE.Object3D>();
const lootTemplates = new Map<LootType, THREE.Object3D>();
/** Geometry UUIDs owned by cached templates — never dispose these. */
const protectedGeoIds = new Set<string>();

function normalizeClipName(name: string): string {
  const parts = name.split('|');
  return (parts[parts.length - 1] || name).toLowerCase();
}

const BASE_URL = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

async function loadGltf(url: string): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }> {
  const loader = new GLTFLoader();
  const resolved = url.startsWith(BASE_URL) ? url : `${BASE_URL}${url.replace(/^\/+/, '')}`;
  return loader.loadAsync(resolved);
}

function fixQuaterniusMaterial(m: THREE.Material): void {
  // Blender→GLB left baseColor alpha=0 + alphaMode MASK → every fragment discarded.
  const mat = m as THREE.MeshStandardMaterial;
  mat.opacity = 1;
  mat.transparent = false;
  mat.alphaTest = 0;
  mat.depthWrite = true;
  mat.side = THREE.DoubleSide;
  if (mat.isMeshStandardMaterial) {
    // Source pack is near-black linear — lift value a bit but keep saturation high (not washed out).
    if (mat.color) {
      const c = mat.color;
      const hsl = { h: 0, s: 0, l: 0 };
      c.getHSL(hsl);
      if (hsl.l < 0.12) c.setHSL(hsl.h, Math.min(1, hsl.s + 0.25), 0.22);
      else if (hsl.l > 0.85) c.setHSL(hsl.h, Math.max(hsl.s, 0.35), 0.62);
      else c.setHSL(hsl.h, Math.min(1, hsl.s + 0.18), hsl.l);
    }
    mat.metalness = Math.min(mat.metalness ?? 0, 0.45);
    mat.roughness = THREE.MathUtils.clamp(mat.roughness ?? 0.55, 0.28, 0.78);
  }
  mat.needsUpdate = true;
}

function cloneInstanceMaterial(m: THREE.Material): THREE.Material {
  const cloned = m.clone();
  // Material.clone copies userData; instance mats must be disposable.
  cloned.userData = { ...cloned.userData, sharedTemplate: false };
  fixQuaterniusMaterial(cloned);
  return cloned;
}

function markQuaterniusMesh(mesh: THREE.Mesh, cloneGeo: boolean): void {
  mesh.userData.fromQuaternius = true;
  mesh.frustumCulled = false;
  if (cloneGeo && mesh.geometry) {
    mesh.geometry = mesh.geometry.clone();
  }
  if (mesh.material) {
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => cloneInstanceMaterial(m));
    } else {
      mesh.material = cloneInstanceMaterial(mesh.material);
    }
  }
}

function ensureBoxUVs(geo: THREE.BufferGeometry): void {
  if (geo.getAttribute('uv')) return;
  const pos = geo.getAttribute('position');
  if (!pos) return;
  const norm = geo.getAttribute('normal');
  const uvs = new Float32Array(pos.count * 2);
  const scale = 1.65;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm ? Math.abs(norm.getX(i)) : 0;
    const ny = norm ? Math.abs(norm.getY(i)) : 0;
    const nz = norm ? Math.abs(norm.getZ(i)) : 1;
    let u = 0;
    let v = 0;
    if (ny >= nx && ny >= nz) {
      u = x * scale;
      v = z * scale;
    } else if (nx >= ny && nx >= nz) {
      u = z * scale;
      v = y * scale;
    } else {
      u = x * scale;
      v = y * scale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

interface CharPbrTextures {
  fabricBump: THREE.CanvasTexture;
  fabricRough: THREE.CanvasTexture;
  kevlarBump: THREE.CanvasTexture;
  kevlarRough: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
}

let cachedCharTextures: CharPbrTextures | null = null;

function getCharPbrTextures(): CharPbrTextures | null {
  if (cachedCharTextures) return cachedCharTextures;
  if (typeof document === 'undefined') return null;

  const makeTex = (draw: (ctx: CanvasRenderingContext2D, s: number) => void, repeat = 3): THREE.CanvasTexture => {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d')!;
    draw(ctx, s);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.needsUpdate = true;
    return tex;
  };

  // Ripstop tactical fabric weave
  const fabricBump = makeTex((ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = y % 16 === 0 ? '#a8a8a8' : '#8c8c8c';
      ctx.fillRect(0, y, s, 1);
    }
    for (let x = 0; x < s; x += 4) {
      ctx.fillStyle = x % 16 === 0 ? '#a6a6a6' : '#747474';
      ctx.fillRect(x, 0, 1, s);
    }
    // Subtle organic grain
    for (let i = 0; i < 600; i++) {
      const v = 110 + ((i * 37) % 36);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 53) % s, (i * 97) % s, 2, 2);
    }
  }, 4);

  const fabricRough = makeTex((ctx, s) => {
    ctx.fillStyle = '#b4b4b4';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      ctx.fillStyle = '#9e9e9e';
      ctx.fillRect(0, y, s, 2);
      ctx.fillRect(y, 0, 2, s);
    }
  }, 4);

  // Ballistic Kevlar / carbon hex weave
  const kevlarBump = makeTex((ctx, s) => {
    ctx.fillStyle = '#686868';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 8) {
      for (let x = 0; x < s; x += 8) {
        const shift = (y / 8) % 2 === 0 ? 0 : 4;
        ctx.fillStyle = '#a4a4a4';
        ctx.fillRect((x + shift) % s, y, 4, 4);
        ctx.fillStyle = '#505050';
        ctx.fillRect((x + shift + 4) % s, y + 4, 4, 4);
      }
    }
  }, 5);

  const kevlarRough = makeTex((ctx, s) => {
    ctx.fillStyle = '#7c7c7c';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 8) {
      for (let x = 0; x < s; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? '#5c5c5c' : '#969696';
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }, 5);

  // Brushed armor steel
  const metalBump = makeTex((ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 180; i++) {
      const y = (i * 29) % s;
      const v = 100 + ((i * 19) % 55);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, s, 1);
    }
  }, 2);

  cachedCharTextures = { fabricBump, fabricRough, kevlarBump, kevlarRough, metalBump };
  return cachedCharTextures;
}

function protectTemplateGeometries(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) {
      ensureBoxUVs(mesh.geometry);
      protectedGeoIds.add(mesh.geometry.uuid);
      mesh.userData.fromQuaternius = true;
      mesh.frustumCulled = false;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      if (!m) continue;
      fixQuaterniusMaterial(m);
      m.userData.sharedTemplate = true;
    }
  });
}

function brightenMaterials(root: THREE.Object3D, emissiveBoost = 0.12): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      fixQuaterniusMaterial(m);
      const std = m as THREE.MeshStandardMaterial;
      if (!std?.isMeshStandardMaterial) continue;
      std.envMapIntensity = 1.35;
      if (emissiveBoost > 0) {
        std.emissive = std.color.clone().multiplyScalar(0.25);
        std.emissiveIntensity = emissiveBoost;
      }
      std.needsUpdate = true;
    }
  });
}

/** Rich tactical weapon palette — source GLB metals are near-black. */
function tintWeaponMaterials(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const raw of mats) {
      const mat = raw as THREE.MeshStandardMaterial;
      if (!mat?.isMeshStandardMaterial) continue;
      const name = (mat.name || '').toLowerCase();
      if (name === 'glass') {
        mat.color.setHex(0x1a4058);
        mat.emissive.setHex(0x0a2840);
        mat.emissiveIntensity = 0.35;
        mat.metalness = 0.15;
        mat.roughness = 0.12;
        mat.transparent = true;
        mat.opacity = 0.85;
        mat.alphaTest = 0;
      } else if (name === 'darkwood') {
        mat.color.setHex(0x7a4a28);
        mat.metalness = 0.05;
        mat.roughness = 0.82;
        mat.emissive.setHex(0x3a2010);
        mat.emissiveIntensity = 0.06;
      } else if (name === 'green') {
        mat.color.setHex(0x4a5c32);
        mat.metalness = 0.12;
        mat.roughness = 0.62;
      } else if (name === 'lightmetal') {
        mat.color.setHex(0x8a949e);
        mat.metalness = 0.78;
        mat.roughness = 0.28;
      } else if (name === 'metal' || name === 'mainlight') {
        mat.color.setHex(0x5a6570);
        mat.metalness = 0.82;
        mat.roughness = 0.32;
      } else if (name === 'darkmetal' || name === 'maindark') {
        mat.color.setHex(0x1e262e);
        mat.metalness = 0.88;
        mat.roughness = 0.26;
      } else if (name === 'grey' || name === 'gray') {
        mat.color.setHex(0x3a424c);
        mat.metalness = 0.35;
        mat.roughness = 0.5;
      } else if (name === 'black' || name === 'black2') {
        mat.color.setHex(0x14181e);
        mat.metalness = 0.2;
        mat.roughness = 0.55;
      } else if (name === 'main') {
        mat.color.setHex(0x2a3830);
        mat.metalness = 0.4;
        mat.roughness = 0.48;
      } else {
        // Unknown slot — push toward readable gunmetal
        mat.color.setHex(0x3a444e);
        mat.metalness = 0.65;
        mat.roughness = 0.4;
      }
      mat.needsUpdate = true;
    }
  });
}

function countMeshes(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) n += 1;
  });
  return n;
}

function prepareWeaponRoot(scene: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  const model = scene.clone(true);
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) markQuaterniusMesh(mesh, true);
  });
  tintWeaponMaterials(model);
  // Quaternius guns ~3 units long; FistR lives inside 0.55 scaleWrap.
  model.scale.setScalar(0.55);
  model.position.set(0.12, 0.02, 0.04);
  g.add(model);
  protectTemplateGeometries(g);
  return g;
}

function prepareLootRoot(scene: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  const model = scene.clone(true);
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) markQuaterniusMesh(mesh, true);
  });
  // Center and size for world pickups.
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);
  model.position.sub(center);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  model.scale.setScalar(0.55 / maxDim);
  model.position.y += 0.28;
  brightenMaterials(model, 0.22);
  g.add(model);
  protectTemplateGeometries(g);
  return g;
}

export function areQuaterniusAssetsReady(): boolean {
  return QUATERNIUS_ENABLED && ready;
}

function templatesStillValid(): boolean {
  const sample = charTemplates.get('assault');
  if (!sample) return false;
  let ok = false;
  sample.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute('position');
    if (pos && pos.count > 0) ok = true;
  });
  return ok && weaponTemplates.size > 0 && lootTemplates.size > 0;
}

function resetCaches(): void {
  ready = false;
  loading = null;
  charTemplates.clear();
  weaponTemplates.clear();
  lootTemplates.clear();
  protectedGeoIds.clear();
}

export async function loadQuaterniusAssets(): Promise<boolean> {
  if (!QUATERNIUS_ENABLED) return false;
  if (ready && templatesStillValid()) return true;
  if (ready) resetCaches();
  if (loading) return loading;

  loading = (async () => {
    try {
      await Promise.all([
        ...Object.entries(CHAR_URL).map(async ([key, url]) => {
          const gltf = await loadGltf(url);
          protectTemplateGeometries(gltf.scene);
          charTemplates.set(key as ClassKey, {
            scene: gltf.scene,
            animations: gltf.animations,
          });
        }),
        ...Object.entries(WPN_URL).map(async ([key, url]) => {
          const gltf = await loadGltf(url!);
          weaponTemplates.set(key as WeaponKey, prepareWeaponRoot(gltf.scene));
        }),
        ...Object.entries(LOOT_URL).map(async ([key, url]) => {
          const gltf = await loadGltf(url!);
          lootTemplates.set(key as LootType, prepareLootRoot(gltf.scene));
        }),
      ]);
      ready = templatesStillValid();
      console.info(
        '[quaternius] ready=',
        ready,
        'chars=',
        charTemplates.size,
        'weapons=',
        weaponTemplates.size,
        'loot=',
        lootTemplates.size,
      );
      return ready;
    } catch (err) {
      console.warn('[quaternius] asset load failed, procedural fallback', err);
      resetCaches();
      return false;
    }
  })();

  return loading;
}

export function hasQuaterniusWeapon(key: WeaponKey): boolean {
  return areQuaterniusAssetsReady() && weaponTemplates.has(key);
}

export function cloneQuaterniusWeapon(key: WeaponKey): THREE.Group | null {
  const tpl = weaponTemplates.get(key);
  if (!tpl || !areQuaterniusAssetsReady()) return null;
  const cloned = tpl.clone(true) as THREE.Group;
  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    // Instance-unique materials; keep geometry (already unique in weapon templates).
    markQuaterniusMesh(mesh, false);
  });
  tintWeaponMaterials(cloned);
  return countMeshes(cloned) > 0 ? cloned : null;
}

export function cloneQuaterniusLootModel(type: LootType): THREE.Object3D | null {
  const tpl = lootTemplates.get(type);
  if (!tpl || !areQuaterniusAssetsReady()) return null;
  const cloned = tpl.clone(true);
  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    markQuaterniusMesh(mesh, false);
  });
  brightenMaterials(cloned, 0.28);
  return countMeshes(cloned) > 0 ? cloned : null;
}

/**
 * Dispose instance resources without destroying shared Quaternius template buffers.
 * Quaternius meshes: never dispose geometry (shared with templates / sibling clones).
 * Materials on Quaternius clones are instance-owned and safe to dispose.
 */
export function safeDisposeQuaterniusObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    const fromQ = !!mesh.userData.fromQuaternius;
    const geo = mesh.geometry;
    if (geo && !fromQ && !protectedGeoIds.has(geo.uuid)) {
      geo.dispose();
    }

    // Only dispose materials we cloned for this instance (Quaternius or unique procedural).
    // Skip anything still tagged as a shared template material.
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      if (!m || m.userData?.sharedTemplate) continue;
      m.dispose();
    }
  });
}

export interface QuaterniusSpeechRig {
  classKey: ClassKey;
  head: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  torso: THREE.Object3D | null;
  upperArmL: THREE.Object3D | null;
  lowerArmL: THREE.Object3D | null;
  upperArmR: THREE.Object3D | null;
  lowerArmR: THREE.Object3D | null;
  /** Exact deltas applied last frame so we cleanly undo them before mixer.update() */
  prevHeadDelta: THREE.Quaternion;
  prevTorsoDelta: THREE.Quaternion;
  prevUpperArmLDelta: THREE.Quaternion;
  prevLowerArmLDelta: THREE.Quaternion;
  prevLowerArmRDelta: THREE.Quaternion;
  hasAppliedPose: boolean;
  browL: THREE.Object3D | null;
  browR: THREE.Object3D | null;
  browBaseY: number;
  mouthCavity: THREE.Mesh | null;
  lowerLip: THREE.Object3D | null;
  lowerLipBaseY: number;
  balaclava: THREE.Mesh | null;
  balaclavaBaseY: number;
  /** Smoothed speech envelope (0..1) */
  speechWeight: number;
  /** Smoothed real-time mouth openness (0..1) */
  mouthOpen: number;
}

export interface QuaterniusSoldierParts {
  modelRoot: THREE.Object3D;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  weaponPivot: THREE.Group;
  leftHand: THREE.Object3D | null;
  mixer: THREE.AnimationMixer;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  torsoMat: THREE.MeshStandardMaterial;
  speech: QuaterniusSpeechRig;
}

interface ClassTintKit {
  uniform: number;
  pants: number;
  vest: number;
  helmet: number;
  accent: number;
  visor: number;
  iris: number;
  skinFace?: number;
  skinDeep?: number;
  hair?: number;
}

const SKIN_TONE = 0xd6a682;
const SKIN_TONE_DEEP = 0xb88460;

function classTintKit(classKey: ClassKey, isAlly: boolean, teamId: number): ClassTintKit {
  if (!isAlly) {
    const enemyUniform =
      teamId === 1 ? 0x7c3a32 : teamId === 2 ? 0x765d3c : teamId === 3 ? 0x654672 : 0x6e5b38;
    return {
      uniform: enemyUniform,
      pants: 0x423836,
      vest: 0x322927,
      helmet: 0x52342c,
      accent: 0xef4444,
      visor: 0xff3b3b,
      iris: 0x5a2a24,
    };
  }
  if (classKey === 'medic') {
    // Socka: faded shabby tracksuit grey-green + worn sweatpants
    return {
      uniform: 0x62706b,
      pants: 0x6e665c,
      vest: 0x454c54,
      helmet: 0x574c46,
      accent: 0x34d399,
      visor: 0x34d399,
      iris: 0x4f5a4a,
    };
  }
  if (classKey === 'tank') {
    // Čaroděj z Přívozu: grimy street hoodie + washed cargo pants + glowing cyan energy
    return {
      uniform: 0x4a4540,
      pants: 0x4b5868,
      vest: 0x322f2c,
      helmet: 0x3b3632,
      accent: 0x22d3ee,
      visor: 0x22d3ee,
      iris: 0x155e75,
    };
  }
  if (classKey === 'sniper') {
    // Chachar: dark streetwear hoodie + slate pants + Baník blue/white accents
    return {
      uniform: 0x3a4c64,
      pants: 0x465468,
      vest: 0x2a3342,
      helmet: 0x2b394f,
      accent: 0x3b82f6,
      visor: 0x60a5fa,
      iris: 0x334e68,
    };
  }
  if (classKey === 'havir') {
    return {
      uniform: 0x36485e,
      pants: 0x3e526a,
      vest: 0x2c3644,
      helmet: 0xeab308,
      accent: 0xfacc15,
      visor: 0xfef08a,
      iris: 0x3b4e5c,
    };
  }
  // Laco Horváth: glossy black/gold 3-stripe tracksuit + rich warm bronze complexion + jet hair
  return {
    uniform: 0x141210,
    pants: 0x1c1917,
    vest: 0x292524,
    helmet: 0xfbbf24,
    accent: 0xfbbf24,
    visor: 0xfde68a,
    iris: 0x2d1b12,
    skinFace: 0x9e6c45,
    skinDeep: 0x7d5131,
    hair: 0x0c0907,
  };
}

function tintClassMaterials(root: THREE.Object3D, kit: ClassTintKit): void {
  const pbr = getCharPbrTextures();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const raw of mats) {
      const mat = raw as THREE.MeshStandardMaterial;
      if (!mat?.isMeshStandardMaterial) continue;
      const name = (mat.name || '').toLowerCase();
      if (name === 'face' || name === 'skin') {
        const face = kit.skinFace ?? SKIN_TONE;
        const deep = kit.skinDeep ?? SKIN_TONE_DEEP;
        mat.color.setHex(name === 'face' ? face : deep);
        mat.emissive.setHex(0x28140a);
        mat.emissiveIntensity = 0.08;
        mat.metalness = 0.02;
        mat.roughness = 0.68;
        mat.bumpMap = null;
        mat.roughnessMap = null;
      } else if (name === 'hair') {
        mat.color.setHex(kit.hair ?? 0x3a2a1c);
        mat.roughness = 0.84;
        mat.metalness = 0.04;
      } else if (name === 'main') {
        mat.color.setHex(kit.uniform);
        mat.emissive.setHex(kit.uniform);
        mat.emissiveIntensity = 0.14;
        mat.roughness = 0.72;
        mat.metalness = 0.06;
        if (pbr) {
          mat.bumpMap = pbr.fabricBump;
          mat.bumpScale = 0.032;
          mat.roughnessMap = pbr.fabricRough;
        }
      } else if (name === 'helmet') {
        mat.color.setHex(kit.helmet);
        mat.emissive.setHex(kit.helmet);
        mat.emissiveIntensity = 0.08;
        mat.metalness = 0.28;
        mat.roughness = 0.36;
        if (pbr) {
          mat.bumpMap = pbr.kevlarBump;
          mat.bumpScale = 0.022;
          mat.roughnessMap = pbr.kevlarRough;
        }
      } else if (name === 'darkgreen' || name === 'brown' || name === 'grey' || name === 'gray') {
        // Leg / pants materials across Quaternius character packs — keep clearly readable matte fabric!
        mat.color.setHex(kit.pants);
        mat.emissive.setHex(kit.pants);
        mat.emissiveIntensity = 0.14;
        mat.metalness = 0.06;
        mat.roughness = 0.78;
        if (pbr) {
          mat.bumpMap = pbr.fabricBump;
          mat.bumpScale = 0.028;
          mat.roughnessMap = pbr.fabricRough;
        }
      } else if (name === 'black') {
        // Boots / belts / trim — readable charcoal leather, never invisible pitch-black
        mat.color.setHex(kit.vest);
        mat.emissive.setHex(kit.vest);
        mat.emissiveIntensity = 0.12;
        mat.metalness = 0.14;
        mat.roughness = 0.62;
        if (pbr) {
          mat.bumpMap = pbr.kevlarBump;
          mat.bumpScale = 0.024;
          mat.roughnessMap = pbr.kevlarRough;
        }
      } else if (name === 'details') {
        mat.color.setHex(kit.accent);
        mat.emissive.setHex(kit.accent);
        mat.emissiveIntensity = 0.55;
        mat.metalness = 0.35;
        mat.roughness = 0.28;
      }
      mat.envMapIntensity = 1.45;
      mat.needsUpdate = true;
    }
  });
}

function makeGearMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  castShadow: boolean,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function makeEye(irisColor: number, manic = false): THREE.Group {
  const eye = new THREE.Group();
  eye.name = 'ExpressiveEye';

  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(manic ? 0.082 : 0.048, 14, 12),
    new THREE.MeshStandardMaterial({
      color: manic ? 0xfee2e2 : 0xe6e0d6,
      roughness: 0.2,
      metalness: 0.02,
      emissive: manic ? 0x450a0a : 0x000000,
      emissiveIntensity: manic ? 0.16 : 0,
    }),
  );
  sclera.scale.set(manic ? 1.18 : 1.05, manic ? 1.16 : 0.84, manic ? 0.78 : 0.72);

  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(manic ? 0.064 : 0.032, 14, 12),
    new THREE.MeshStandardMaterial({
      color: irisColor,
      roughness: 0.15,
      metalness: 0.08,
      emissive: manic ? 0x22d3ee : 0x000000,
      emissiveIntensity: manic ? 0.55 : 0,
    }),
  );
  iris.position.z = manic ? 0.028 : 0.02;

  // Massive blown-out jet-black dilated pupil for Pikožrout!
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(manic ? 0.056 : 0.019, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x020305,
      roughness: 0.08,
      metalness: 0.05,
    }),
  );
  pupil.position.z = manic ? 0.044 : 0.034;

  const highlight = new THREE.Mesh(
    new THREE.SphereGeometry(manic ? 0.013 : 0.008, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  highlight.position.set(manic ? 0.02 : 0.012, manic ? 0.022 : 0.013, manic ? 0.088 : 0.044);

  eye.add(sclera, iris, pupil, highlight);
  if (manic) {
    const highlight2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
    );
    highlight2.position.set(-0.018, -0.016, 0.086);
    eye.add(highlight2);
  }
  return eye;
}

/**
 * Attach authentic Ostrava character faces & headgear onto the Head bone:
 * - Laco Horváth (assault): thick black hair + gold tooth vibe + heavy stache + gold chain
 * - Socka (medic): shabby knit beanie (kulich) + tired eyes + lit cigarette
 * - Perníkář (tank): wide manic bloodshot eyes + spiky messy hair + crooked cracked shades
 * - Chachar (sniper): dark balaclava + sleek street shades
 */
interface HeadgearSpeechParts {
  browL: THREE.Object3D | null;
  browR: THREE.Object3D | null;
  browBaseY: number;
  mouthCavity: THREE.Mesh | null;
  lowerLip: THREE.Object3D | null;
  lowerLipBaseY: number;
  balaclava: THREE.Mesh | null;
  balaclavaBaseY: number;
}

function attachTacticalHeadgear(
  modelRoot: THREE.Object3D,
  classKey: ClassKey,
  kit: ClassTintKit,
  castShadow: boolean,
): HeadgearSpeechParts {
  const empty: HeadgearSpeechParts = {
    browL: null,
    browR: null,
    browBaseY: 0,
    mouthCavity: null,
    lowerLip: null,
    lowerLipBaseY: 0,
    balaclava: null,
    balaclavaBaseY: 0,
  };
  const head = modelRoot.getObjectByName('Head');
  if (!head) return empty;

  const pbr = getCharPbrTextures();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1b222c,
    roughness: 0.3,
    metalness: 0.82,
    bumpMap: pbr?.metalBump ?? null,
    bumpScale: 0.015,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: kit.visor,
    emissive: kit.visor,
    emissiveIntensity: 0.75,
    roughness: 0.14,
    metalness: 0.45,
    transparent: true,
    opacity: 0.85,
  });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.85, metalness: 0.02 });
  const maskMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    roughness: 0.82,
    metalness: 0.04,
    bumpMap: pbr?.fabricBump ?? null,
    bumpScale: 0.024,
  });

  const y = classKey === 'sniper' ? 0.34 : 0.41;
  const z = classKey === 'sniper' ? 0.42 : 0.49;
  const isManic = classKey === 'tank';
  const x = isManic ? 0.112 : 0.098;

  // Eyes & eyebrows tailored per persona
  const left = makeEye(kit.iris, isManic);
  left.position.set(-x, y, z);
  const right = makeEye(kit.iris, isManic);
  right.position.set(x, y, z);
  head.add(left, right);

  const browBaseY = y + (isManic ? 0.088 : 0.062);
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.025, 0.032), browMat);
  browL.position.set(-x, browBaseY, z + 0.022);
  browL.rotation.z = classKey === 'medic' ? 0.12 : isManic ? -0.26 : -0.14;
  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.025, 0.032), browMat);
  browR.position.set(x, browBaseY, z + 0.022);
  browR.rotation.z = classKey === 'medic' ? -0.06 : isManic ? 0.26 : 0.14;
  head.add(browL, browR);

  // Articulated 3D mouth for lip-sync speech in lobby (cavity + teeth + moving lower lip/jaw)
  const mouthY = y - 0.165;
  const mouthZ = z + 0.018;
  const mouthW = isManic ? 0.175 : 0.145;
  const mouthCavityMat = new THREE.MeshStandardMaterial({
    color: 0x2a080c,
    roughness: 0.9,
    metalness: 0.02,
  });
  const mouthCavity = new THREE.Mesh(new THREE.BoxGeometry(mouthW, 0.024, 0.024), mouthCavityMat);
  mouthCavity.position.set(0, mouthY, mouthZ);

  // Subtle upper teeth strip inside mouth (visible when talking!)
  const teethMat = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.35 });
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(mouthW * 0.78, 0.016, 0.016), teethMat);
  teeth.position.set(0, mouthY + 0.014, mouthZ + 0.004);

  // Lower lip / jaw group that drops down while speaking
  const lowerLipBaseY = mouthY - 0.016;
  const lowerLip = new THREE.Group();
  lowerLip.position.set(0, lowerLipBaseY, mouthZ + 0.008);
  const lipMesh = new THREE.Mesh(
    new THREE.BoxGeometry(mouthW * 0.92, 0.022, 0.024),
    new THREE.MeshStandardMaterial({ color: 0x9c6252, roughness: 0.75 }),
  );
  lowerLip.add(lipMesh);

  if (classKey !== 'sniper') {
    head.add(mouthCavity, teeth, lowerLip);
  }
  let balaclavaRef: THREE.Mesh | null = null;
  const balaclavaBaseY = y - 0.13;

  if (classKey === 'havir') {
    const hardHatMat = new THREE.MeshStandardMaterial({
      color: kit.helmet,
      roughness: 0.28,
      metalness: 0.18,
    });
    const dome = makeGearMesh(
      new THREE.SphereGeometry(0.41, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hardHatMat,
      castShadow,
    );
    dome.position.set(0, y + 0.14, 0.02);
    const ridge = makeGearMesh(new THREE.BoxGeometry(0.11, 0.12, 0.68), hardHatMat, castShadow);
    ridge.position.set(0, y + 0.48, 0.02);
    const brim = makeGearMesh(new THREE.CylinderGeometry(0.45, 0.46, 0.04, 16), hardHatMat, castShadow);
    brim.position.set(0, y + 0.15, 0.06);
    brim.scale.set(0.95, 1, 1.15);
    const lampBody = makeGearMesh(new THREE.CylinderGeometry(0.085, 0.095, 0.13, 12), darkMetal, castShadow);
    lampBody.rotation.x = Math.PI / 2;
    lampBody.position.set(0, y + 0.28, z + 0.04);
    const lampGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.03, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfef08a,
        emissiveIntensity: 1.8,
        roughness: 0.08,
      }),
    );
    lampGlow.rotation.x = Math.PI / 2;
    lampGlow.position.set(0, y + 0.28, z + 0.11);

    const sootMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95, transparent: true, opacity: 0.65 });
    const smudgeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.02), sootMat);
    smudgeL.position.set(-0.14, y - 0.09, z + 0.01);
    smudgeL.rotation.z = 0.22;
    const smudgeR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.02), sootMat);
    smudgeR.position.set(0.13, y - 0.11, z + 0.01);
    smudgeR.rotation.z = -0.18;
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.03), browMat);
    stache.position.set(0, mouthY + 0.032, mouthZ + 0.016);
    head.add(dome, ridge, brim, lampBody, lampGlow, smudgeL, smudgeR, stache);
  } else if (classKey === 'assault') {
    // === LACO HORVÁTH: Thick black hair + heavy stache + gold tooth glint ===
    const hairMat = new THREE.MeshStandardMaterial({
      color: kit.hair ?? 0x140f0c,
      roughness: 0.88,
      metalness: 0.04,
    });
    const hairDome = makeGearMesh(
      new THREE.SphereGeometry(0.39, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
      castShadow,
    );
    hairDome.position.set(0, y + 0.16, -0.02);
    hairDome.scale.set(1.02, 1.12, 1.08);
    const fringe = makeGearMesh(new THREE.BoxGeometry(0.42, 0.1, 0.16), hairMat, castShadow);
    fringe.position.set(0, y + 0.22, z - 0.02);
    fringe.rotation.x = -0.35;
    const sideL = makeGearMesh(new THREE.BoxGeometry(0.1, 0.22, 0.18), hairMat, castShadow);
    sideL.position.set(-0.28, y + 0.02, 0.02);
    const sideR = sideL.clone();
    sideR.position.x = 0.28;

    // Thick street mustache + goatee
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.038, 0.038), hairMat);
    stache.position.set(0, mouthY + 0.034, mouthZ + 0.018);
    const goatee = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.032), hairMat);
    goatee.position.set(0, mouthY - 0.055, mouthZ + 0.012);

    // Gold-rimmed aviator shades perched slightly low so eyes/brows stay expressive
    const goldFrameMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      metalness: 0.95,
      roughness: 0.16,
    });
    const aviatorLensMat = new THREE.MeshStandardMaterial({
      color: 0x291708,
      roughness: 0.12,
      metalness: 0.8,
      transparent: true,
      opacity: 0.72,
    });
    const bridge = makeGearMesh(new THREE.BoxGeometry(0.35, 0.018, 0.035), goldFrameMat, false);
    bridge.position.set(0, y + 0.03, z + 0.048);
    const avL = makeGearMesh(new THREE.CylinderGeometry(0.072, 0.064, 0.016, 10), aviatorLensMat, false);
    avL.rotation.x = Math.PI / 2;
    avL.position.set(-0.095, y - 0.005, z + 0.055);
    const avR = avL.clone();
    avR.position.x = 0.095;
    const rimL = makeGearMesh(new THREE.TorusGeometry(0.072, 0.011, 6, 14), goldFrameMat, false);
    rimL.position.set(-0.095, y - 0.005, z + 0.06);
    const rimR = rimL.clone();
    rimR.position.x = 0.095;

    // Gold tooth flash in the grin
    const goldTooth = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.032, 0.022),
      goldFrameMat,
    );
    goldTooth.position.set(0.045, 0.012, 0.03);
    teeth.add(goldTooth);

    head.add(hairDome, fringe, sideL, sideR, stache, goatee, bridge, avL, avR, rimL, rimR);
  } else if (classKey === 'medic') {
    // === SOCKA: Worn knit beanie (kulich) + lit cigarette in mouth ===
    const beanieMat = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      roughness: 0.94,
      metalness: 0.02,
      bumpMap: pbr?.fabricBump ?? null,
      bumpScale: 0.045,
    });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.9 });
    const beanieTop = makeGearMesh(
      new THREE.SphereGeometry(0.39, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      beanieMat,
      castShadow,
    );
    beanieTop.position.set(0, y + 0.15, 0.0);
    beanieTop.scale.set(1, 1.18, 1);
    const beanieCuff = makeGearMesh(new THREE.TorusGeometry(0.37, 0.068, 8, 16), beanieMat, castShadow);
    beanieCuff.rotation.x = Math.PI / 2;
    beanieCuff.position.set(0, y + 0.16, 0.01);
    const beanieStripe = makeGearMesh(new THREE.TorusGeometry(0.38, 0.024, 6, 16), stripeMat, false);
    beanieStripe.rotation.x = Math.PI / 2;
    beanieStripe.position.set(0, y + 0.23, 0.01);
    const pom = makeGearMesh(new THREE.SphereGeometry(0.08, 8, 6), beanieMat, castShadow);
    pom.position.set(0, y + 0.62, -0.04);

    // Lit cigarette sticking out of mouth corner (parented to lowerLip so it bobs while talking!)
    const cigPaper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.85 }),
    );
    cigPaper.rotation.x = Math.PI / 2;
    cigPaper.rotation.z = -0.22;
    cigPaper.position.set(0.085, 0.008, 0.045);
    const cigEmber = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0xff4500, emissive: 0xf97316, emissiveIntensity: 2.0 }),
    );
    cigEmber.position.set(0.105, 0.008, 0.115);
    lowerLip.add(cigPaper, cigEmber);

    head.add(beanieTop, beanieCuff, beanieStripe, pom);
  } else if (classKey === 'tank') {
    // === PERNÍKÁŘ (NA PIKU): Spiky manic hair tufts + crooked dark street shades pushed up + jaw gritted ===
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x261d15, roughness: 0.9 });
    const spikes: [number, number, number, number, number][] = [
      [-0.14, y + 0.36, 0.12, 0.2, 0.35],
      [0.0, y + 0.42, 0.16, -0.1, 0.0],
      [0.16, y + 0.35, 0.1, 0.15, -0.35],
      [-0.22, y + 0.28, -0.04, -0.2, 0.5],
      [0.21, y + 0.27, -0.05, -0.15, -0.5],
    ];
    for (const [sx, sy, sz, rx, rz] of spikes) {
      const tuft = makeGearMesh(new THREE.ConeGeometry(0.085, 0.24, 6), hairMat, castShadow);
      tuft.position.set(sx, sy, sz);
      tuft.rotation.set(rx, 0, rz);
      head.add(tuft);
    }

    // Crooked cheap dark shades perched on forehead so manic eyes stay visible
    const shadesBar = makeGearMesh(new THREE.BoxGeometry(0.36, 0.03, 0.05), darkMetal, false);
    shadesBar.position.set(0, y + 0.18, z + 0.03);
    shadesBar.rotation.z = 0.09;
    const lensL = makeGearMesh(new THREE.BoxGeometry(0.13, 0.075, 0.025), visorMat, false);
    lensL.position.set(-0.095, y + 0.17, z + 0.045);
    lensL.rotation.z = 0.09;
    const lensR = lensL.clone();
    lensR.position.set(0.095, y + 0.19, z + 0.045);
    head.add(shadesBar, lensL, lensR);
  } else if (classKey === 'sniper') {
    // === CHACHAR: Street balaclava + sleek dark sunglasses ===
    const balaclava = makeGearMesh(new THREE.BoxGeometry(0.34, 0.17, 0.14), maskMat, castShadow);
    balaclava.position.set(0, balaclavaBaseY, z - 0.01);
    balaclavaRef = balaclava;
    const shades = makeGearMesh(new THREE.BoxGeometry(0.35, 0.08, 0.06), darkMetal, false);
    shades.position.set(0, y + 0.01, z + 0.045);
    const lens = makeGearMesh(new THREE.BoxGeometry(0.31, 0.052, 0.03), visorMat, false);
    lens.position.set(0, y + 0.01, z + 0.072);
    head.add(balaclava, shades, lens);
  }

  return {
    browL,
    browR,
    browBaseY,
    mouthCavity: classKey === 'sniper' ? null : mouthCavity,
    lowerLip: classKey === 'sniper' ? null : lowerLip,
    lowerLipBaseY,
    balaclava: balaclavaRef,
    balaclavaBaseY,
  };
}

/**
 * Attach authentic Ostrava character gear onto skeleton bones (Torso, ShoulderL, ShoulderR):
 * - Laco Horváth (assault): gold chain + track stripes + bling medallion (NO soldier vest!)
 * - Socka (medic): plastic shopping bag (igelitka) on back + 2L green PET bottle + bandage wrap
 * - Perníkář (tank): duct-taped scrap road-sign chest armor + glowing cyan "piko" crystal vials
 * - Chachar (sniper): blue/white Ostrava scarf + street sling pack
 */
function attachTacticalGear(
  modelRoot: THREE.Object3D,
  classKey: ClassKey,
  kit: ClassTintKit,
  castShadow: boolean,
): void {
  const torso = modelRoot.getObjectByName('Torso');
  if (!torso) return;

  const pbr = getCharPbrTextures();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.34,
    metalness: 0.78,
    bumpMap: pbr?.metalBump ?? null,
    bumpScale: 0.022,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.82, metalness: 0.04 });

  if (classKey === 'havir') {
    const hiVisMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.25,
    });
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      bumpMap: pbr?.fabricBump ?? null,
      bumpScale: 0.025,
    });
    const chestBand = makeGearMesh(new THREE.BoxGeometry(0.66, 0.09, 0.56), hiVisMat, false);
    chestBand.position.set(0, 0.14, 0.02);
    const waistBand = makeGearMesh(new THREE.BoxGeometry(0.64, 0.08, 0.54), hiVisMat, false);
    waistBand.position.set(0, -0.04, 0.02);
    const suspL = makeGearMesh(new THREE.BoxGeometry(0.09, 0.52, 0.56), strapMat, false);
    suspL.position.set(-0.2, 0.26, 0.02);
    const suspR = suspL.clone();
    suspR.position.x = 0.2;
    const battery = makeGearMesh(new THREE.BoxGeometry(0.18, 0.22, 0.14), steelMat, castShadow);
    battery.position.set(-0.36, -0.06, -0.06);
    torso.add(chestBand, waistBand, suspL, suspR, battery);

    const pickGroup = new THREE.Group();
    pickGroup.position.set(0.04, 0.26, -0.34);
    pickGroup.rotation.z = -0.52;
    const handle = makeGearMesh(new THREE.CylinderGeometry(0.036, 0.04, 1.38, 8), woodMat, castShadow);
    const headIron = makeGearMesh(new THREE.BoxGeometry(0.76, 0.11, 0.08), steelMat, castShadow);
    headIron.position.set(0, 0.58, 0);
    const tipL = makeGearMesh(new THREE.ConeGeometry(0.055, 0.26, 6), steelMat, castShadow);
    tipL.rotation.z = Math.PI / 2 + 0.18;
    tipL.position.set(-0.46, 0.55, 0);
    const tipR = tipL.clone();
    tipR.rotation.z = -Math.PI / 2 - 0.18;
    tipR.position.x = 0.46;
    pickGroup.add(handle, headIron, tipL, tipR);
    torso.add(pickGroup);
  } else if (classKey === 'assault') {
    // === LACO: Gold track stripes + thick bling chain + medallion ===
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.92,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.35,
    });

    // Tracksuit side/chest gold stripes
    const chestBand = makeGearMesh(new THREE.BoxGeometry(0.62, 0.07, 0.54), stripeMat, false);
    chestBand.position.set(0, 0.16, 0.02);
    const waistBand = makeGearMesh(new THREE.BoxGeometry(0.6, 0.06, 0.52), stripeMat, false);
    waistBand.position.set(0, -0.02, 0.02);
    const stripeL = makeGearMesh(new THREE.BoxGeometry(0.07, 0.55, 0.52), stripeMat, false);
    stripeL.position.set(-0.24, 0.22, 0.02);
    const stripeR = stripeL.clone();
    stripeR.position.x = 0.24;
    torso.add(chestBand, waistBand, stripeL, stripeR);

    // Thick gold chain around the neck / upper chest
    const chainRing = makeGearMesh(new THREE.TorusGeometry(0.22, 0.028, 8, 18), goldMat, false);
    chainRing.rotation.x = Math.PI / 2.4;
    chainRing.position.set(0, 0.48, 0.12);
    const chainDrop = makeGearMesh(new THREE.TorusGeometry(0.16, 0.022, 8, 16), goldMat, false);
    chainDrop.rotation.x = Math.PI / 2.15;
    chainDrop.position.set(0, 0.36, 0.18);
    // Big medallion
    const medal = makeGearMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 12), goldMat, castShadow);
    medal.rotation.x = Math.PI / 2;
    medal.position.set(0, 0.28, 0.28);
    const medalCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.8,
        metalness: 1,
        roughness: 0.12,
      }),
    );
    medalCore.rotation.x = Math.PI / 2;
    medalCore.position.set(0, 0.28, 0.3);
    torso.add(chainRing, chainDrop, medal, medalCore);

    // Hip pouch / phone case bling
    const pouch = makeGearMesh(new THREE.BoxGeometry(0.16, 0.2, 0.12), steelMat, castShadow);
    pouch.position.set(-0.34, -0.04, -0.04);
    torso.add(pouch);

    // Chunky gold wristwatch on left wrist/forearm
    const armL = modelRoot.getObjectByName('LowerArmL') ?? modelRoot.getObjectByName('ShoulderL');
    if (armL) {
      const watchBand = makeGearMesh(new THREE.TorusGeometry(0.11, 0.026, 6, 12), goldMat, false);
      watchBand.rotation.x = Math.PI / 2;
      watchBand.position.set(0, -0.14, 0);
      const watchFace = makeGearMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 10), goldMat, false);
      watchFace.position.set(0, -0.14, 0.1);
      watchFace.rotation.x = Math.PI / 2;
      armL.add(watchBand, watchFace);
    }
  } else if (classKey === 'medic') {
    // === SOCKA: Plastic igelitka shopping bag on back + 2L green PET bottle + bandage wrap ===
    const bagMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.32,
      metalness: 0.06,
    });
    const bagStripeMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
    const bagRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });

    // Crumpled plastic igelitka slung on back
    const bagBody = makeGearMesh(new THREE.BoxGeometry(0.54, 0.58, 0.26), bagMat, castShadow);
    bagBody.position.set(0.02, 0.16, -0.4);
    bagBody.rotation.z = 0.08;
    const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.27), bagStripeMat);
    stripe1.position.set(0.02, 0.22, -0.4);
    stripe1.rotation.z = 0.08;
    const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.27), bagRedMat);
    stripe2.position.set(0.02, 0.11, -0.4);
    stripe2.rotation.z = 0.08;
    // Bag loop handles
    const handleL = makeGearMesh(new THREE.TorusGeometry(0.09, 0.02, 6, 10, Math.PI), bagMat, false);
    handleL.position.set(-0.14, 0.46, -0.4);
    const handleR = handleL.clone();
    handleR.position.x = 0.18;

    // 2L green PET bottle (Braník vibe) sticking out of the igelitka
    const bottleMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: 0x15803d,
      emissiveIntensity: 0.22,
      roughness: 0.18,
      transparent: true,
      opacity: 0.9,
    });
    const bottle = makeGearMesh(new THREE.CylinderGeometry(0.085, 0.095, 0.42, 10), bottleMat, castShadow);
    bottle.position.set(0.22, 0.5, -0.38);
    bottle.rotation.z = -0.25;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.05, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
    );
    cap.position.set(0.27, 0.72, -0.38);
    cap.rotation.z = -0.25;

    // Simple white bandage cross-strap on chest
    const bandageMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
    const bandage = makeGearMesh(new THREE.BoxGeometry(0.14, 0.62, 0.54), bandageMat, false);
    bandage.position.set(0, 0.2, 0.02);
    bandage.rotation.z = 0.62;

    torso.add(bagBody, stripe1, stripe2, handleL, handleR, bottle, cap, bandage);
  } else if (classKey === 'tank') {
    // === SMAŽÁK S HRANOLKAMA (typický perníkář): Duct-taped scrap road-sign chest armor + glowing cyan piko vials + canister ===
    const scrapMat = new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      roughness: 0.55,
      metalness: 0.72,
      bumpMap: pbr?.metalBump ?? null,
      bumpScale: 0.03,
    });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, roughness: 0.35, metalness: 0.35 });
    const pikoMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.75,
      roughness: 0.12,
      metalness: 0.2,
    });

    // Crooked scrap metal sheet strapped to chest with silver duct tape
    const scrapPlate = makeGearMesh(new THREE.BoxGeometry(0.64, 0.52, 0.1), scrapMat, castShadow);
    scrapPlate.position.set(0.02, 0.2, 0.32);
    scrapPlate.rotation.z = -0.07;
    const tape1 = makeGearMesh(new THREE.BoxGeometry(0.7, 0.08, 0.58), tapeMat, false);
    tape1.position.set(0, 0.32, 0.04);
    tape1.rotation.z = 0.12;
    const tape2 = makeGearMesh(new THREE.BoxGeometry(0.7, 0.08, 0.58), tapeMat, false);
    tape2.position.set(0, 0.06, 0.04);
    tape2.rotation.z = -0.1;

    // Dual glowing neon-cyan piko crystal vials taped to chest
    const chestVialL = makeGearMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 8), pikoMat, false);
    chestVialL.position.set(-0.2, 0.22, 0.4);
    chestVialL.rotation.z = 0.22;
    const chestVialR = makeGearMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.26, 8), pikoMat, false);
    chestVialR.position.set(0.22, 0.16, 0.39);
    chestVialR.rotation.z = -0.18;

    // Improvised backpack canister feeding glowing cyan piko energy
    const backTank = makeGearMesh(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 10), pikoMat, castShadow);
    backTank.position.set(0, 0.22, -0.4);
    const backTape = makeGearMesh(new THREE.BoxGeometry(0.42, 0.1, 0.34), tapeMat, false);
    backTape.position.set(0, 0.22, -0.36);

    torso.add(scrapPlate, tape1, tape2, chestVialL, chestVialR, backTank, backTape);

    // Improvised scrap shoulder guard on left shoulder only (asymmetric street tweaker silhouette)
    const shoulderL = modelRoot.getObjectByName('ShoulderL');
    if (shoulderL) {
      const scrapPad = makeGearMesh(new THREE.BoxGeometry(0.3, 0.2, 0.34), scrapMat, castShadow);
      scrapPad.position.set(0.17, 0.08, 0);
      scrapPad.rotation.z = 0.18;
      const padTape = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.36), tapeMat);
      padTape.position.set(0.17, 0.08, 0);
      shoulderL.add(scrapPad, padTape);
    }
  } else if (classKey === 'sniper') {
    // === CHACHAR: Blue & white Ostrava ultras scarf + sleek street sling bag ===
    const blueMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.82,
      bumpMap: pbr?.fabricBump ?? null,
      bumpScale: 0.03,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.82,
      bumpMap: pbr?.fabricBump ?? null,
      bumpScale: 0.03,
    });
    const bagMat = new THREE.MeshStandardMaterial({
      color: 0x141923,
      roughness: 0.55,
      metalness: 0.2,
      bumpMap: pbr?.kevlarBump ?? null,
      bumpScale: 0.025,
    });

    // Blue/white scarf collar + hanging tail
    const scarfRing = makeGearMesh(new THREE.TorusGeometry(0.28, 0.085, 8, 16), blueMat, castShadow);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.48, 0.04);
    const scarfTailB = makeGearMesh(new THREE.BoxGeometry(0.15, 0.42, 0.05), blueMat, castShadow);
    scarfTailB.position.set(-0.12, 0.24, 0.33);
    scarfTailB.rotation.z = 0.08;
    const scarfTailW = makeGearMesh(new THREE.BoxGeometry(0.15, 0.14, 0.055), whiteMat, false);
    scarfTailW.position.set(-0.13, 0.16, 0.335);
    scarfTailW.rotation.z = 0.08;

    // Compact dark street sling backpack
    const sling = makeGearMesh(new THREE.BoxGeometry(0.42, 0.5, 0.2), bagMat, castShadow);
    sling.position.set(0.05, 0.2, -0.38);
    sling.rotation.z = -0.12;
    const slingAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.05, 0.03),
      new THREE.MeshStandardMaterial({ color: kit.accent, emissive: kit.accent, emissiveIntensity: 0.5 }),
    );
    slingAccent.position.set(0.05, 0.3, -0.49);
    slingAccent.rotation.z = -0.12;

    torso.add(scarfRing, scarfTailB, scarfTailW, sling, slingAccent);
  }

  // === CHUNKY 3D BOOTS / SNEAKERS ON FootL & FootR (clearly visible in lobby & gameplay) ===
  const footL = modelRoot.getObjectByName('FootL');
  const footR = modelRoot.getObjectByName('FootR');
  const bootUpperColor =
    classKey === 'assault'
      ? 0x0c0a09
      : classKey === 'medic'
        ? 0x4b5563
        : classKey === 'tank'
          ? 0x2d2a28
          : classKey === 'havir' ? 0x3b352c : 0x1e293b;
  const bootSoleColor =
    classKey === 'assault'
      ? 0xf59e0b
      : classKey === 'medic'
        ? 0xe2e8f0
        : classKey === 'tank'
          ? 0x0891b2
          : classKey === 'havir' ? 0xd97706 : 0x334155;
  const bootUpperMat = new THREE.MeshStandardMaterial({
    color: bootUpperColor,
    emissive: bootUpperColor,
    emissiveIntensity: 0.16,
    roughness: 0.65,
    metalness: 0.15,
  });
  const bootSoleMat = new THREE.MeshStandardMaterial({
    color: bootSoleColor,
    emissive: bootSoleColor,
    emissiveIntensity: 0.18,
    roughness: 0.55,
    metalness: 0.12,
  });

  const buildBoot = (): THREE.Group => {
    // FootL/FootR bone axes in Quaternius GLB: X = width, +Y = forward (toes), +Z = up (ankle)
    const g = new THREE.Group();
    const sole = makeGearMesh(new THREE.BoxGeometry(0.28, 0.46, 0.07), bootSoleMat, false);
    sole.position.set(0, 0.12, 0.02);
    const upper = makeGearMesh(new THREE.BoxGeometry(0.25, 0.40, 0.18), bootUpperMat, castShadow);
    upper.position.set(0, 0.10, 0.13);
    const toeCap = makeGearMesh(new THREE.BoxGeometry(0.23, 0.15, 0.13), bootSoleMat, false);
    toeCap.position.set(0, 0.28, 0.11);
    const ankle = makeGearMesh(new THREE.CylinderGeometry(0.135, 0.145, 0.22, 10), bootUpperMat, castShadow);
    ankle.rotation.x = Math.PI / 2;
    ankle.position.set(0, -0.02, 0.24);
    g.add(sole, upper, toeCap, ankle);
    return g;
  };
  if (footL) footL.add(buildBoot());
  if (footR) footR.add(buildBoot());
}

export function createQuaterniusSoldierParts(
  classKey: ClassKey,
  castShadow: boolean,
  teamId = 0,
): QuaterniusSoldierParts | null {
  if (!areQuaterniusAssetsReady()) return null;
  const tpl = charTemplates.get(classKey === 'havir' ? 'assault' : classKey);
  if (!tpl) return null;

  const bodyPivot = new THREE.Group();
  // Quaternius faces +Z; game facing is +X (Three Y+: +Z → +X needs +90°).
  bodyPivot.rotation.y = Math.PI / 2;

  const modelRoot = cloneSkinned(tpl.scene);
  modelRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.userData.fromQuaternius = true;
    mesh.frustumCulled = false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => cloneInstanceMaterial(m));
      } else {
        mesh.material = cloneInstanceMaterial(mesh.material);
      }
    }
  });
  brightenMaterials(modelRoot, 0.04);
  const kit = classTintKit(classKey, teamId === 0, teamId);
  tintClassMaterials(modelRoot, kit);
  const headSpeech = attachTacticalHeadgear(modelRoot, classKey, kit, castShadow);
  attachTacticalGear(modelRoot, classKey, kit, castShadow);

  // Never scale the skinned root — wrap it. Class-tuned silhouette scale.
  const scaleWrap = new THREE.Group();
  const classScale = classKey === 'tank' ? 0.59 : classKey === 'sniper' ? 0.535 : 0.555;
  scaleWrap.scale.setScalar(classScale);
  scaleWrap.add(modelRoot);
  bodyPivot.add(scaleWrap);

  if (countMeshes(modelRoot) === 0) return null;

  let fistR: THREE.Object3D | undefined;
  let upperLegL: THREE.Object3D | undefined;
  let upperLegR: THREE.Object3D | undefined;
  let torsoMat: THREE.MeshStandardMaterial | undefined;

  modelRoot.traverse((obj) => {
    if (obj.name === 'FistR') fistR = obj;
    if (obj.name === 'UpperLegL') upperLegL = obj;
    if (obj.name === 'UpperLegR') upperLegR = obj;
    const mesh = obj as THREE.Mesh;
    if (!torsoMat && mesh.isMesh) {
      const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if ((m as THREE.MeshStandardMaterial)?.isMeshStandardMaterial) {
        torsoMat = m as THREE.MeshStandardMaterial;
      }
    }
  });

  const weaponPivot = new THREE.Group();
  weaponPivot.rotation.set(0, Math.PI / 2, Math.PI / 2);
  weaponPivot.position.set(0.06, -0.02, 0.02);
  (fistR ?? bodyPivot).add(weaponPivot);

  const mixer = new THREE.AnimationMixer(modelRoot);
  let idleAction: THREE.AnimationAction | null = null;
  let walkAction: THREE.AnimationAction | null = null;
  for (const clip of tpl.animations) {
    const n = normalizeClipName(clip.name);
    if (n === 'idle') idleAction = mixer.clipAction(clip);
    if (n === 'walk') walkAction = mixer.clipAction(clip);
  }
  idleAction?.reset().play().setEffectiveWeight(1);
  if (walkAction) {
    walkAction.reset().play().setEffectiveWeight(0);
  }

  const speech: QuaterniusSpeechRig = {
    classKey,
    head: modelRoot.getObjectByName('Head') ?? null,
    neck: modelRoot.getObjectByName('Neck') ?? null,
    torso: modelRoot.getObjectByName('Torso') ?? null,
    upperArmL: modelRoot.getObjectByName('UpperArmL') ?? null,
    lowerArmL: modelRoot.getObjectByName('LowerArmL') ?? null,
    upperArmR: modelRoot.getObjectByName('UpperArmR') ?? null,
    lowerArmR: modelRoot.getObjectByName('LowerArmR') ?? null,
    prevHeadDelta: new THREE.Quaternion(),
    prevTorsoDelta: new THREE.Quaternion(),
    prevUpperArmLDelta: new THREE.Quaternion(),
    prevLowerArmLDelta: new THREE.Quaternion(),
    prevLowerArmRDelta: new THREE.Quaternion(),
    hasAppliedPose: false,
    browL: headSpeech.browL,
    browR: headSpeech.browR,
    browBaseY: headSpeech.browBaseY,
    mouthCavity: headSpeech.mouthCavity,
    lowerLip: headSpeech.lowerLip,
    lowerLipBaseY: headSpeech.lowerLipBaseY,
    balaclava: headSpeech.balaclava,
    balaclavaBaseY: headSpeech.balaclavaBaseY,
    speechWeight: 0,
    mouthOpen: 0,
  };

  return {
    modelRoot,
    bodyPivot,
    leftLeg: upperLegL ?? new THREE.Object3D(),
    rightLeg: upperLegR ?? new THREE.Object3D(),
    weaponPivot,
    leftHand: modelRoot.getObjectByName('FistL') ?? null,
    mixer,
    idleAction,
    walkAction,
    torsoMat: torsoMat ?? new THREE.MeshStandardMaterial({ color: 0x4a6140 }),
    speech,
  };
}

export function updateQuaterniusLocomotion(
  parts: Pick<QuaterniusSoldierParts, 'mixer' | 'idleAction' | 'walkAction'>,
  speedMag: number,
  dt: number,
): void {
  parts.mixer.update(dt);
  const walkW = Math.min(1, speedMag / 3.2);
  parts.idleAction?.setEffectiveWeight(1 - walkW);
  if (parts.walkAction) {
    parts.walkAction.setEffectiveWeight(walkW);
    parts.walkAction.setEffectiveTimeScale(0.85 + walkW * 0.45);
  }
}

const _speechEuler = new THREE.Euler();
const _speechQuat = new THREE.Quaternion();
const _speechInvQuat = new THREE.Quaternion();

function undoLocalBoneDelta(bone: THREE.Object3D | null, prevDelta: THREE.Quaternion): void {
  if (!bone) return;
  _speechInvQuat.copy(prevDelta).invert();
  bone.quaternion.multiply(_speechInvQuat);
  prevDelta.identity();
}

function applyLocalBoneDelta(
  bone: THREE.Object3D | null,
  prevDelta: THREE.Quaternion,
  rx: number,
  ry: number,
  rz: number,
): void {
  if (!bone) return;
  _speechEuler.set(rx, ry, rz, 'XYZ');
  _speechQuat.setFromEuler(_speechEuler);
  prevDelta.copy(_speechQuat);
  bone.quaternion.multiply(_speechQuat);
}

/**
 * Cleanly undoes the previous frame's speech gesture deltas BEFORE mixer.update(dt)
 * so Three.js PropertyMixer caching on static bones can NEVER accumulate rotations.
 */
export function resetQuaterniusSpeechPose(parts: Pick<QuaterniusSoldierParts, 'speech'>): void {
  const sp = parts.speech;
  if (!sp.hasAppliedPose) return;
  undoLocalBoneDelta(sp.head, sp.prevHeadDelta);
  undoLocalBoneDelta(sp.torso, sp.prevTorsoDelta);
  undoLocalBoneDelta(sp.upperArmL, sp.prevUpperArmLDelta);
  undoLocalBoneDelta(sp.lowerArmL, sp.prevLowerArmLDelta);
  undoLocalBoneDelta(sp.lowerArmR, sp.prevLowerArmRDelta);
  sp.hasAppliedPose = false;
}

/**
 * Drives real-time lip-sync mouth movement and expressive upper-body/arm
 * gesticulation in the lobby, layered via reversible local quaternion deltas on top of Idle.
 */
export function updateQuaterniusSpeech(
  parts: Pick<QuaterniusSoldierParts, 'speech'>,
  voiceLevel: number,
  isSpeaking: boolean,
  elapsedTime: number,
  dt: number,
): void {
  const sp = parts.speech;
  const targetWeight = isSpeaking ? 1 : 0;
  const weightRate = isSpeaking ? 9 : 6;
  sp.speechWeight += (targetWeight - sp.speechWeight) * (1 - Math.exp(-weightRate * dt));

  const targetOpen = isSpeaking ? Math.min(1, Math.max(0, voiceLevel)) : 0;
  sp.mouthOpen += (targetOpen - sp.mouthOpen) * (1 - Math.exp(-24 * dt));

  const w = sp.speechWeight;
  const open = sp.mouthOpen;
  const isManic = sp.classKey === 'tank';
  const isCool = sp.classKey === 'sniper';
  const isShrug = sp.classKey === 'medic';
  const pace = isManic ? 1.35 : isShrug ? 0.9 : 1.05;
  const t = elapsedTime * pace;

  // 1. Mouth cavity, lower lip (and Socka's cigarette!) or Chachar's balaclava jaw motion
  if (sp.mouthCavity) {
    sp.mouthCavity.scale.y = 0.28 + open * (isManic ? 3.0 : 2.4);
    sp.mouthCavity.scale.x = 1.0 - open * 0.14;
  }
  if (sp.lowerLip) {
    sp.lowerLip.position.y = sp.lowerLipBaseY - open * (isManic ? 0.064 : 0.05);
  }
  if (sp.balaclava) {
    sp.balaclava.scale.y = 1.0 + open * 0.24;
    sp.balaclava.position.y = sp.balaclavaBaseY - open * 0.018;
  }

  // 2. Eyebrow emphasis on louder syllables
  if (sp.browL && sp.browR) {
    const browLift = open * (isManic ? 0.032 : 0.022);
    sp.browL.position.y = sp.browBaseY + browLift;
    sp.browR.position.y = sp.browBaseY + browLift * (isShrug ? 0.6 : 1.0);
  }

  if (w < 0.005) return;

  // 3. Expressive head nods, turns & tilts
  applyLocalBoneDelta(
    sp.head,
    sp.prevHeadDelta,
    (Math.sin(t * 4.8) * 0.09 + open * 0.12) * w,
    Math.sin(t * 2.2) * (isManic ? 0.18 : 0.12) * w,
    Math.cos(t * 2.8) * (isCool ? 0.11 : 0.08) * w,
  );

  // 4. Subtle emphatic torso sway & lean
  applyLocalBoneDelta(
    sp.torso,
    sp.prevTorsoDelta,
    (0.04 + open * 0.045) * w,
    Math.sin(t * 2.0) * 0.07 * w,
    Math.sin(t * 2.6) * 0.035 * w,
  );

  // 5. Expressive, non-clipping left-arm & forearm gestures
  applyLocalBoneDelta(
    sp.upperArmL,
    sp.prevUpperArmLDelta,
    0,
    Math.sin(t * 3.4) * 0.12 * w,
    (0.10 + Math.cos(t * 2.8) * 0.10 + open * 0.12) * w,
  );
  applyLocalBoneDelta(
    sp.lowerArmL,
    sp.prevLowerArmLDelta,
    (0.12 + Math.sin(t * 4.8 + 0.5) * 0.16 + open * 0.18) * w,
    0,
    Math.cos(t * 3.6) * 0.10 * w,
  );

  // 6. Subtle weapon-hand accent on louder syllables
  applyLocalBoneDelta(
    sp.lowerArmR,
    sp.prevLowerArmRDelta,
    (0.05 + open * 0.09) * w,
    0,
    0,
  );

  sp.hasAppliedPose = true;
}
