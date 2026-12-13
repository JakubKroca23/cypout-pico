import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { ClassKey, LootType, WeaponKey } from './types';

const CHAR_URL: Record<ClassKey, string> = {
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
  scope: '/assets/quaternius/loot/loot_scope.glb',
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

async function loadGltf(url: string): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }> {
  const loader = new GLTFLoader();
  return loader.loadAsync(url);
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

function protectTemplateGeometries(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) {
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

export interface QuaterniusSoldierParts {
  modelRoot: THREE.Object3D;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  weaponPivot: THREE.Group;
  mixer: THREE.AnimationMixer;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  torsoMat: THREE.MeshStandardMaterial;
}

interface ClassTintKit {
  uniform: number;
  vest: number;
  helmet: number;
  accent: number;
}

const SKIN_TONE = 0xc49a78;
const SKIN_TONE_DEEP = 0xa87858;

function classTintKit(classKey: ClassKey, isAlly: boolean, teamId: number): ClassTintKit {
  if (!isAlly) {
    const enemyUniform =
      teamId === 1 ? 0xc45a48 : teamId === 2 ? 0xb89050 : teamId === 3 ? 0x9868a8 : 0xb89840;
    return {
      uniform: enemyUniform,
      vest: 0x2a1e1a,
      helmet: 0x7a4838,
      accent: 0xff3333,
    };
  }
  if (classKey === 'medic') {
    return { uniform: 0x2db87a, vest: 0xe8f5ec, helmet: 0x1a5a44, accent: 0xe02020 };
  }
  if (classKey === 'tank') {
    return { uniform: 0x4a6a90, vest: 0x0e141c, helmet: 0x1c2838, accent: 0xf0a010 };
  }
  if (classKey === 'sniper') {
    return { uniform: 0x7a6238, vest: 0x18140c, helmet: 0x322818, accent: 0x8aba28 };
  }
  return { uniform: 0x4a8a38, vest: 0x141c12, helmet: 0x2e4a28, accent: 0x20b0f0 };
}

function tintClassMaterials(root: THREE.Object3D, kit: ClassTintKit): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const raw of mats) {
      const mat = raw as THREE.MeshStandardMaterial;
      if (!mat?.isMeshStandardMaterial) continue;
      const name = (mat.name || '').toLowerCase();
      if (name === 'face' || name === 'skin') {
        mat.color.setHex(name === 'face' ? SKIN_TONE : SKIN_TONE_DEEP);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        mat.metalness = 0.02;
        mat.roughness = 0.72;
      } else if (name === 'hair') {
        mat.color.setHex(0x3a2818);
        mat.roughness = 0.85;
        mat.metalness = 0.02;
      } else if (name === 'main') {
        mat.color.setHex(kit.uniform);
        mat.emissive.setHex(kit.accent);
        mat.emissiveIntensity = 0.14;
        mat.roughness = 0.55;
        mat.metalness = 0.12;
      } else if (name === 'helmet' || name === 'darkgreen' || name === 'brown') {
        mat.color.setHex(kit.helmet);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        mat.metalness = 0.32;
        mat.roughness = 0.42;
      } else if (name === 'black' || name === 'grey' || name === 'gray') {
        mat.color.setHex(kit.vest);
        mat.metalness = 0.4;
        mat.roughness = 0.45;
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      } else if (name === 'details') {
        mat.color.setHex(kit.accent);
        mat.emissive.setHex(kit.accent);
        mat.emissiveIntensity = 0.35;
      }
      mat.needsUpdate = true;
    }
  });
}

function makeEye(): THREE.Group {
  const eye = new THREE.Group();
  eye.name = 'ExpressiveEye';

  // Mostly dark sclera + big black pupil — readable without neon glow.
  const white = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x2a2420,
      roughness: 0.55,
      metalness: 0.05,
      emissive: 0x000000,
      emissiveIntensity: 0,
    }),
  );
  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x1a1410,
      roughness: 0.4,
      metalness: 0.08,
      emissive: 0x000000,
      emissiveIntensity: 0,
    }),
  );
  iris.position.z = 0.028;
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0x030304,
      roughness: 0.35,
      metalness: 0.05,
    }),
  );
  pupil.position.z = 0.042;
  const highlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.007, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xd8d0c4 }),
  );
  highlight.position.set(0.01, 0.012, 0.055);

  eye.add(white, iris, pupil, highlight);
  return eye;
}

/** Quaternius packs have blank faces — bolt expressive eyes onto the Head bone. */
function attachExpressiveEyes(modelRoot: THREE.Object3D, classKey: ClassKey): void {
  const head = modelRoot.getObjectByName('Head');
  if (!head) return;

  // Head-local: face sits ~ (0, 0.45, 0.45); sniper hood sits slightly lower.
  const y = classKey === 'sniper' ? 0.34 : 0.41;
  const z = classKey === 'sniper' ? 0.42 : 0.5;
  const x = 0.095;

  const left = makeEye();
  left.position.set(-x, y, z);
  const right = makeEye();
  right.position.set(x, y, z);
  head.add(left, right);
}

export function createQuaterniusSoldierParts(
  classKey: ClassKey,
  castShadow: boolean,
  teamId = 0,
): QuaterniusSoldierParts | null {
  if (!areQuaterniusAssetsReady()) return null;
  const tpl = charTemplates.get(classKey);
  if (!tpl) return null;

  const bodyPivot = new THREE.Group();
  // Quaternius faces +Z; game facing is +X.
  bodyPivot.rotation.y = -Math.PI / 2;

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
  attachExpressiveEyes(modelRoot, classKey);

  // Never scale the skinned root — wrap it.
  const scaleWrap = new THREE.Group();
  scaleWrap.scale.setScalar(0.55);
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

  return {
    modelRoot,
    bodyPivot,
    leftLeg: upperLegL ?? new THREE.Object3D(),
    rightLeg: upperLegR ?? new THREE.Object3D(),
    weaponPivot,
    mixer,
    idleAction,
    walkAction,
    torsoMat: torsoMat ?? new THREE.MeshStandardMaterial({ color: 0x4a6140 }),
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
