import * as THREE from 'three';
import { FLASHLIGHTS, WEAPONS, type ClassKey, type FlashlightLevel, type LootType, type RectObstacle, type WeaponKey } from './types';
import type { ProceduralTextureSet } from './textures';
import { createHoloBeaconMaterial } from './shaders';
import {
  areQuaterniusAssetsReady,
  cloneQuaterniusLootModel,
  cloneQuaterniusWeapon,
  createQuaterniusSoldierParts,
  hasQuaterniusWeapon,
  type QuaterniusSoldierParts,
} from './quaterniusAssets';

export interface SoldierRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  weaponPivot: THREE.Group;
  supportArm?: THREE.Group;
  weaponMeshes: Record<WeaponKey, THREE.Group>;
  muzzleOffsets: Record<WeaponKey, THREE.Vector3>;
  muzzleFlash: THREE.Mesh;
  shieldDome: THREE.Mesh;
  reviveRing: THREE.Mesh;
  downedRing: THREE.Mesh;
  uavRing: THREE.Mesh;
  torsoMat: THREE.MeshStandardMaterial;
  hpBarFill: THREE.Mesh;
  armorBarFill: THREE.Mesh;
  armorBarBg: THREE.Mesh;
  hpBarGroup: THREE.Group;
  /** Present when using Quaternius skinned characters */
  quaternius?: QuaterniusSoldierParts;
}

export interface ObstacleMeshBundle {
  group: THREE.Group;
  primaryMat: THREE.MeshStandardMaterial;
}

export interface LootMeshBundle {
  group: THREE.Group;
  iconGroup: THREE.Group;
  beaconMat: THREE.ShaderMaterial;
  /** Screen-facing name plate (Sprite = always parallel to camera). */
  label: THREE.Sprite;
}

const WPN = {
  steel: new THREE.MeshStandardMaterial({ color: 0x1c222a, roughness: 0.28, metalness: 0.86 }),
  blued: new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.22, metalness: 0.9 }),
  polymer: new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.62, metalness: 0.18 }),
  tan: new THREE.MeshStandardMaterial({ color: 0x8a7048, roughness: 0.7, metalness: 0.08 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.78, metalness: 0.06 }),
  bakelite: new THREE.MeshStandardMaterial({ color: 0x8b4518, roughness: 0.48, metalness: 0.12 }),
  olive: new THREE.MeshStandardMaterial({ color: 0x4a5538, roughness: 0.68, metalness: 0.14 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0x1e3a4c,
    roughness: 0.08,
    metalness: 0.2,
    emissive: 0x0a2030,
    emissiveIntensity: 0.35,
  }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb08a3c, roughness: 0.35, metalness: 0.7 }),
};

function wbox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function wcyl(
  parent: THREE.Object3D,
  mat: THREE.Material,
  rt: number,
  rb: number,
  len: number,
  x: number,
  y: number,
  z: number,
  alongX = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, 10), mat);
  if (alongX) m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function mat(source: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  return source.clone();
}

function buildWeaponSubmodel(key: WeaponKey): THREE.Group {
  if (key === 'fists') return new THREE.Group();
  if (areQuaterniusAssetsReady() && hasQuaterniusWeapon(key)) {
    const cloned = cloneQuaterniusWeapon(key);
    if (cloned) return cloned;
  }

  const g = new THREE.Group();
  const steel = mat(WPN.steel);
  const blued = mat(WPN.blued);
  const polymer = mat(WPN.polymer);
  const tan = mat(WPN.tan);
  const wood = mat(WPN.wood);
  const bakelite = mat(WPN.bakelite);
  const olive = mat(WPN.olive);
  const glass = mat(WPN.glass);
  const brass = mat(WPN.brass);

  if (key === 'molotov') {
    wcyl(g, olive, 0.075, 0.075, 0.24, 0.12, 0.04, 0);
    wcyl(g, olive, 0.034, 0.045, 0.11, 0.28, 0.04, 0);
    wbox(g, tan, 0.07, 0.05, 0.045, 0.34, 0.05, 0);
    return g;
  }
  if (key === 'flamethrower') {
    wcyl(g, olive, 0.10, 0.10, 0.48, 0.03, -0.02, 0);
    wbox(g, steel, 0.45, 0.13, 0.13, 0.25, 0.10, 0);
    wcyl(g, blued, 0.05, 0.04, 0.35, 0.62, 0.10, 0);
    wbox(g, polymer, 0.08, 0.17, 0.075, 0.27, -0.035, 0);
    return g;
  }

  if (key === 'rpg') {
    wcyl(g, olive, 0.07, 0.07, 1.28, 0.28, 0.05, 0);
    wcyl(g, blued, 0.078, 0.09, 0.16, -0.4, 0.05, 0);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 10), bakelite);
    warhead.rotation.z = -Math.PI / 2;
    warhead.position.set(1.08, 0.05, 0);
    g.add(warhead);
    wbox(g, polymer, 0.12, 0.16, 0.08, 0.08, -0.08, 0);
    wbox(g, steel, 0.18, 0.05, 0.16, 0.02, 0.16, 0);
    wcyl(g, glass, 0.03, 0.03, 0.12, 0.02, 0.2, 0.05);
    return g;
  }

  if (key === 'g18') {
    wbox(g, polymer, 0.22, 0.11, 0.07, 0.12, 0.03, 0);
    wbox(g, blued, 0.2, 0.07, 0.065, 0.14, 0.08, 0);
    wcyl(g, steel, 0.016, 0.016, 0.16, 0.28, 0.07, 0);
    wbox(g, polymer, 0.07, 0.16, 0.055, 0.02, -0.06, 0);
    wbox(g, blued, 0.05, 0.12, 0.04, 0.02, -0.14, 0);
    wbox(g, steel, 0.04, 0.025, 0.035, 0.1, -0.02, 0);
    return g;
  }

  const isAk = key === 'ak74';
  const isShot = key === 'shotgun';
  const isSmg = key === 'smg';
  const isDmr = key === 'dmr';
  const isLmg = key === 'm249';
  const furniture = isAk ? wood : isShot ? tan : polymer;
  const length = isDmr ? 1.22 : isLmg ? 1.1 : isShot ? 0.98 : isSmg ? 0.72 : isAk ? 0.92 : 0.88;

  wbox(g, blued, length * 0.42, 0.12, 0.085, length * 0.18, 0.05, 0);
  wbox(g, furniture, length * 0.28, 0.09, 0.09, length * 0.42, 0.03, 0);
  wcyl(g, steel, isDmr ? 0.022 : 0.026, 0.024, length * 0.48, length * 0.68, 0.055, 0);
  wcyl(g, blued, 0.034, 0.03, 0.08, length * 0.9, 0.055, 0);

  if (!isSmg) {
    wbox(g, furniture, 0.26, 0.11, 0.072, -0.08, 0.02, 0);
    wbox(g, furniture, 0.08, 0.16, 0.07, -0.2, -0.02, 0);
  } else {
    wbox(g, polymer, 0.16, 0.08, 0.06, -0.06, 0.02, 0);
    wcyl(g, blued, 0.038, 0.038, 0.22, length * 0.82, 0.055, 0);
  }

  wbox(g, polymer, 0.07, 0.15, 0.055, 0.08, -0.08, 0);
  wbox(g, steel, 0.05, 0.03, 0.04, 0.16, -0.02, 0);

  if (isLmg) {
    wbox(g, olive, 0.2, 0.18, 0.2, 0.22, -0.12, 0.04);
    wbox(g, steel, 0.02, 0.12, 0.16, 0.48, -0.12, 0);
    wbox(g, steel, 0.02, 0.12, 0.16, 0.48, -0.12, 0.12);
  } else if (isAk) {
    wbox(g, bakelite, 0.08, 0.2, 0.05, 0.2, -0.12, 0);
    wbox(g, bakelite, 0.12, 0.08, 0.05, 0.16, -0.2, 0);
  } else if (isShot) {
    wcyl(g, blued, 0.028, 0.028, 0.42, 0.55, -0.02, 0);
    wbox(g, tan, 0.12, 0.06, 0.07, 0.38, -0.02, 0);
  } else {
    wbox(g, polymer, 0.06, 0.16, 0.05, 0.2, -0.12, 0);
  }

  if (isDmr || key === 'm4a1') {
    wcyl(g, blued, 0.032, 0.036, 0.22, 0.28, 0.14, 0);
    wcyl(g, glass, 0.028, 0.028, 0.04, 0.4, 0.14, 0);
    wbox(g, steel, 0.08, 0.04, 0.04, 0.28, 0.1, 0);
  }
  if (isSmg) {
    wbox(g, blued, 0.08, 0.05, 0.04, 0.16, 0.12, 0);
  }

  return g;
}

/**
 * Composite 10+ part tactical 3D operator pivoted at bottom-center (y = 0)
 */
interface ClassVisualKit {
  uniform: number;
  vest: number;
  helmet: number;
  boot: number;
  visor: number;
  accent: number;
  torsoScale: number;
  vestRough: number;
  vestMetal: number;
}

function classVisualKit(classKey: ClassKey, isAlly: boolean, teamId: number): ClassVisualKit {
  if (!isAlly) {
    const enemyUniform =
      teamId === 1 ? 0x5c3c35 : teamId === 2 ? 0x4e4238 : teamId === 3 ? 0x4b3b49 : 0x564633;
    return {
      uniform: enemyUniform,
      vest: 0x2d2422,
      helmet: 0x523730,
      boot: 0x1a1f26,
      visor: 0xf87171,
      accent: 0xef4444,
      torsoScale: classKey === 'tank' ? 1.18 : classKey === 'sniper' ? 0.94 : 1,
      vestRough: 0.48,
      vestMetal: 0.25,
    };
  }

  if (classKey === 'medic') {
    return {
      uniform: 0x3d6b58,
      vest: 0xdce7e0,
      helmet: 0x2f5a48,
      boot: 0x1a1f26,
      visor: 0x34d399,
      accent: 0xef4444,
      torsoScale: 0.96,
      vestRough: 0.42,
      vestMetal: 0.18,
    };
  }
  if (classKey === 'tank') {
    return {
      uniform: 0x3a4554,
      vest: 0x1b222c,
      helmet: 0x2a3340,
      boot: 0x12151a,
      visor: 0xf59e0b,
      accent: 0xf59e0b,
      torsoScale: 1.22,
      vestRough: 0.32,
      vestMetal: 0.55,
    };
  }
  if (classKey === 'sniper') {
    return {
      uniform: 0x3a3328,
      vest: 0x262017,
      helmet: 0x2c271e,
      boot: 0x16130f,
      visor: 0xf43f5e,
      accent: 0x6b8f3a,
      torsoScale: 0.92,
      vestRough: 0.7,
      vestMetal: 0.12,
    };
  }
  if (classKey === 'havir') {
    return {
      uniform: 0x36485e,
      vest: 0x2c3644,
      helmet: 0xeab308,
      boot: 0x3b352c,
      visor: 0xfef08a,
      accent: 0xfacc15,
      torsoScale: 1,
      vestRough: 0.48,
      vestMetal: 0.22,
    };
  }
  // Laco Horváth fallback kit (non-Quaternius path)
  return {
    uniform: 0x1c1917,
    vest: 0x44403c,
    helmet: 0xf59e0b,
    boot: 0x1a1f26,
    visor: 0xfde68a,
    accent: 0xf59e0b,
    torsoScale: 1,
    vestRough: 0.42,
    vestMetal: 0.35,
  };
}

function attachClassIdentityMeshes(
  bodyPivot: THREE.Group,
  classKey: ClassKey,
  kit: ClassVisualKit,
  vestMat: THREE.MeshStandardMaterial,
  castShadow: boolean,
): void {
  const s = kit.torsoScale;

  if (classKey === 'medic') {
    const crossMat = new THREE.MeshStandardMaterial({
      color: kit.accent,
      emissive: kit.accent,
      emissiveIntensity: 0.45,
      roughness: 0.4,
      metalness: 0.1,
    });
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.055, 0.055), crossMat);
    barH.position.set(0.29 * s, 0.98, 0);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.055), crossMat);
    barV.position.set(0.29 * s, 0.98, 0);
    bodyPivot.add(barH, barV);

    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.22), vestMat);
    pouch.position.set(0.18, 0.78, 0.22 * s);
    bodyPivot.add(pouch);
  }

  if (classKey === 'tank') {
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.28,
      metalness: 0.72,
    });
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.5 * s), plateMat);
    chest.position.set(0.22, 0.96, 0);
    chest.castShadow = castShadow;
    bodyPivot.add(chest);

    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.28), plateMat);
    pauldronL.position.set(0.06, 1.18, -0.4 * s);
    const pauldronR = pauldronL.clone();
    pauldronR.position.z = 0.4 * s;
    bodyPivot.add(pauldronL, pauldronR);

    const shinL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.18), plateMat);
    shinL.position.set(0.08, 0.32, -0.2);
    const shinR = shinL.clone();
    shinR.position.z = 0.2;
    bodyPivot.add(shinL, shinR);
  }

  if (classKey === 'sniper') {
    const ghillie = new THREE.MeshStandardMaterial({
      color: kit.accent,
      roughness: 0.92,
      metalness: 0.04,
    });
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), ghillie);
    hood.position.set(0.0, 1.5, 0);
    bodyPivot.add(hood);

    for (let i = 0; i < 5; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.04), ghillie);
      strip.position.set(-0.34 * s, 1.05, -0.14 + i * 0.07);
      strip.rotation.z = 0.35;
      bodyPivot.add(strip);
    }
  }

  if (classKey === 'assault' || classKey === 'havir') {
    const bandMat = new THREE.MeshStandardMaterial({
      color: kit.accent,
      emissive: kit.accent,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.2,
    });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.18), bandMat);
    band.position.set(0.05, 1.14, -0.36 * s);
    bodyPivot.add(band);

    const magPouch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.28), vestMat);
    magPouch.position.set(0.2, 0.82, 0);
    bodyPivot.add(magPouch);
  }
}

/** Centered, size-normalized weapon for the lobby showcase. */
export function createShowcaseWeapon(key: WeaponKey): THREE.Group {
  const raw = buildWeaponSubmodel(key);
  raw.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(raw);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  raw.position.sub(center);
  const wrap = new THREE.Group();
  wrap.add(raw);
  wrap.scale.setScalar(1.7 / maxDim);
  return wrap;
}

function attachSoldierFxAndWeapons(
  root: THREE.Group,
  bodyPivot: THREE.Group,
  weaponPivot: THREE.Group,
  classKey: ClassKey,
  isPlayer: boolean,
  isAlly: boolean,
  torsoMat: THREE.MeshStandardMaterial,
): Pick<
  SoldierRig,
  | 'weaponMeshes'
  | 'muzzleOffsets'
  | 'muzzleFlash'
  | 'shieldDome'
  | 'reviveRing'
  | 'downedRing'
  | 'uavRing'
  | 'hpBarFill'
  | 'armorBarFill'
  | 'armorBarBg'
  | 'hpBarGroup'
> {
  const weaponKeys = Object.keys(WEAPONS) as WeaponKey[];
  const weaponMeshes = {} as Record<WeaponKey, THREE.Group>;
  const muzzleOffsets = {} as Record<WeaponKey, THREE.Vector3>;
  const bounds = new THREE.Box3();
  for (const wk of weaponKeys) {
    const wm = buildWeaponSubmodel(wk);
    bounds.setFromObject(wm);
    muzzleOffsets[wk] = bounds.isEmpty()
      ? new THREE.Vector3()
      : new THREE.Vector3(bounds.max.x, THREE.MathUtils.lerp(bounds.min.y, bounds.max.y, 0.74), (bounds.min.z + bounds.max.z) * 0.5);
    wm.visible = false;
    weaponPivot.add(wm);
    weaponMeshes[wk] = wm;
  }

  const muzzleMat = new THREE.MeshBasicMaterial({
    color: 0xffe484,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 7).translate(0, 0.19, 0), muzzleMat);
  muzzleFlash.rotation.z = -Math.PI / 2;
  muzzleFlash.position.set(1.05, 0.04, 0);
  muzzleFlash.visible = false;
  weaponPivot.add(muzzleFlash);

  const shieldColor =
    classKey === 'medic'
      ? 0x34d399
      : classKey === 'tank'
        ? 0x22d3ee
        : classKey === 'sniper'
          ? 0x3b82f6
          : 0xfacc15;
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 18, 14),
    new THREE.MeshBasicMaterial({
      color: shieldColor,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  shieldDome.position.y = 0.92;
  shieldDome.visible = false;
  root.add(shieldDome);

  const downedRing = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.06, 28),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  downedRing.rotation.x = -Math.PI / 2;
  downedRing.position.y = 0.06;
  downedRing.visible = false;
  root.add(downedRing);

  const reviveRing = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.32, 28),
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  reviveRing.rotation.x = -Math.PI / 2;
  reviveRing.position.y = 0.07;
  reviveRing.visible = false;
  root.add(reviveRing);

  const uavRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.15, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
    }),
  );
  uavRing.rotation.x = -Math.PI / 2;
  uavRing.position.y = 0.1;
  uavRing.visible = false;
  root.add(uavRing);

  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.08, 0);
  const bgBar = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x0a0f16, transparent: true, opacity: 0.82, depthTest: false }),
  );
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.10),
    new THREE.MeshBasicMaterial({ color: isAlly ? 0x34d399 : 0xef4444, depthTest: false }),
  );
  hpBarFill.position.z = 0.01;

  // Thin sky-blue armor strip directly above HP bar so vest absorption is immediately readable
  const armorBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 0.09),
    new THREE.MeshBasicMaterial({ color: 0x0a0f16, transparent: true, opacity: 0.78, depthTest: false }),
  );
  armorBarBg.position.set(0, 0.135, 0);
  const armorBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.055),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false }),
  );
  armorBarFill.position.set(0, 0.135, 0.01);

  hpBarGroup.add(bgBar, hpBarFill, armorBarBg, armorBarFill);
  hpBarGroup.visible = !isPlayer;
  root.add(hpBarGroup);

  void bodyPivot;
  void torsoMat;

  return {
    weaponMeshes,
    muzzleOffsets,
    muzzleFlash,
    shieldDome,
    reviveRing,
    downedRing,
    uavRing,
    hpBarFill,
    armorBarFill,
    armorBarBg,
    hpBarGroup,
  };
}

export function createSoldierModel(
  teamId: number,
  classKey: ClassKey,
  isPlayer: boolean,
  textures: ProceduralTextureSet,
  castShadow: boolean,
): SoldierRig {
  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.015
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 20), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const isAlly = teamId === 0;

  if (areQuaterniusAssetsReady()) {
    const parts = createQuaterniusSoldierParts(classKey, castShadow, teamId);
    if (parts) {
      root.add(parts.bodyPivot);
      const fx = attachSoldierFxAndWeapons(
        root,
        parts.bodyPivot,
        parts.weaponPivot,
        classKey,
        isPlayer,
        isAlly,
        parts.torsoMat,
      );
      return {
        root,
        bodyPivot: parts.bodyPivot,
        leftLeg: parts.leftLeg,
        rightLeg: parts.rightLeg,
        weaponPivot: parts.weaponPivot,
        torsoMat: parts.torsoMat,
        quaternius: parts,
        ...fx,
      };
    }
  }

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const kit = classVisualKit(classKey, isAlly, teamId);

  const bootMat = new THREE.MeshStandardMaterial({ color: kit.boot, roughness: 0.82, metalness: 0.12 });
  const pantMat = new THREE.MeshStandardMaterial({ color: kit.uniform, roughness: 0.74, metalness: 0.08 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: kit.uniform, roughness: 0.72, metalness: 0.1 });
  const vestMat = new THREE.MeshStandardMaterial({
    color: kit.vest,
    roughness: kit.vestRough,
    metalness: kit.vestMetal,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: kit.helmet,
    roughness: 0.32,
    metalness: 0.28,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d6a4a, roughness: 0.62, metalness: 0.04 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.7, metalness: 0.08 });

  const s = kit.torsoScale;
  const hipZ = 0.13 * s;

  const buildLeg = (side: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(0.02, 0.5, side * hipZ);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11 * s, 0.28, 5, 8), pantMat);
    thigh.position.set(0, -0.08, 0);
    thigh.castShadow = castShadow;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.09 * s, 0.26, 5, 8), pantMat);
    shin.position.set(0.01, -0.38, 0);
    shin.castShadow = castShadow;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.16 * s), bootMat);
    boot.position.set(0.06, -0.58, 0);
    boot.castShadow = castShadow;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.17 * s), bootMat);
    sole.position.set(0.07, -0.66, 0);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.08 * s, 8, 6), pantMat);
    knee.position.set(0, -0.24, 0);
    leg.add(thigh, shin, boot, sole, knee);
    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.16, 0.38 * s), pantMat);
  pelvis.position.set(0, 0.58, 0);
  pelvis.castShadow = castShadow;
  bodyPivot.add(pelvis);

  const abdomen = new THREE.Mesh(new THREE.BoxGeometry(0.34 * s, 0.22, 0.42 * s), torsoMat);
  abdomen.position.set(0, 0.74, 0);
  abdomen.castShadow = castShadow;
  bodyPivot.add(abdomen);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4 * s, 0.34, 0.5 * s), torsoMat);
  chest.position.set(0.02, 1.0, 0);
  chest.castShadow = castShadow;
  bodyPivot.add(chest);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.36 * s), vestMat);
  plate.position.set(0.2, 1.0, 0);
  plate.castShadow = castShadow;
  bodyPivot.add(plate);

  const cummerbund = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.52 * s), vestMat);
  cummerbund.position.set(0.02, 0.84, 0);
  bodyPivot.add(cummerbund);

  for (let i = -1; i <= 1; i++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.1), vestMat);
    pouch.position.set(0.28, 0.9, i * 0.12 * s);
    bodyPivot.add(pouch);
  }

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.34 * s), vestMat);
  pack.position.set(-0.28 * s, 1.0, 0);
  pack.castShadow = castShadow;
  bodyPivot.add(pack);
  const packLid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.32 * s), vestMat);
  packLid.position.set(-0.29 * s, 1.22, 0);
  bodyPivot.add(packLid);

  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), WPN.polymer);
  radio.position.set(-0.12, 1.18, -0.26 * s);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), WPN.steel);
  antenna.position.set(-0.12, 1.36, -0.26 * s);
  bodyPivot.add(radio, antenna);

  const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 10, 8), torsoMat);
  leftShoulder.position.set(0.04, 1.16, -0.3 * s);
  leftShoulder.castShadow = castShadow;
  const rightShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 10, 8), torsoMat);
  rightShoulder.position.set(0.04, 1.16, 0.3 * s);
  rightShoulder.castShadow = castShadow;
  bodyPivot.add(leftShoulder, rightShoulder);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 8), skinMat);
  neck.position.set(0.03, 1.28, 0);
  bodyPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), skinMat);
  head.position.set(0.04, 1.46, 0);
  head.castShadow = castShadow;
  bodyPivot.add(head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat);
  helmet.position.set(0.03, 1.5, 0);
  helmet.castShadow = castShadow;
  bodyPivot.add(helmet);
  const helmetRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 14), helmetMat);
  helmetRim.rotation.x = Math.PI / 2;
  helmetRim.position.set(0.03, 1.42, 0);
  bodyPivot.add(helmetRim);
  const nvg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.16), WPN.blued);
  nvg.position.set(0.18, 1.56, 0);
  const nvgLensL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 8), WPN.glass);
  nvgLensL.rotation.z = Math.PI / 2;
  nvgLensL.position.set(0.24, 1.54, -0.04);
  const nvgLensR = nvgLensL.clone();
  nvgLensR.position.z = 0.04;
  bodyPivot.add(nvg, nvgLensL, nvgLensR);

  const visorColor = isPlayer ? kit.visor : isAlly ? 0x4ade80 : 0xf87171;
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorColor,
    emissive: visorColor,
    emissiveIntensity: 0.85,
    roughness: 0.1,
    metalness: 0.45,
    transparent: true,
    opacity: 0.82,
  });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.26), visorMat);
  visor.position.set(0.2, 1.44, 0);
  bodyPivot.add(visor);

  attachClassIdentityMeshes(bodyPivot, classKey, kit, vestMat, castShadow);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.18, 1.02, 0.18 * s);
  bodyPivot.add(weaponPivot);

  const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.2, 4, 8), torsoMat);
  upperArm.rotation.z = 1.05;
  upperArm.position.set(-0.02, 0.02, 0.04);
  const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), torsoMat);
  forearm.rotation.z = 1.25;
  forearm.position.set(0.16, -0.02, 0.02);
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), gloveMat);
  glove.position.set(0.3, -0.04, 0);
  weaponPivot.add(upperArm, forearm, glove);

  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(0.08, 1.08, -0.22 * s);
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 4, 8), torsoMat);
  lUpper.rotation.z = 0.9;
  lUpper.rotation.y = 0.45;
  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.2, 4, 8), torsoMat);
  lFore.position.set(0.22, -0.04, -0.08);
  lFore.rotation.z = 1.1;
  lFore.rotation.y = 0.5;
  const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), gloveMat);
  lGlove.position.set(0.36, -0.06, -0.12);
  leftArmGroup.add(lUpper, lFore, lGlove);
  bodyPivot.add(leftArmGroup);

  const fx = attachSoldierFxAndWeapons(root, bodyPivot, weaponPivot, classKey, isPlayer, isAlly, torsoMat);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    weaponPivot,
    supportArm: leftArmGroup,
    torsoMat,
    ...fx,
  };
}

/**
 * Composite 3D Corrugated Shipping Container
 */
export function createContainerMesh(
  obs: RectObstacle,
  textures: ProceduralTextureSet,
  castShadow: boolean,
): ObstacleMeshBundle {
  const group = new THREE.Group();
  group.position.set(obs.x, 0, obs.z);

  const map = textures.containerMaps[obs.styleIndex % textures.containerMaps.length];
  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap: textures.containerBump,
    bumpScale: 0.09,
    roughnessMap: textures.containerRoughness,
    roughness: 0.62,
    metalness: 0.38,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h, obs.d), primaryMat);
  hull.position.y = obs.h / 2;
  hull.castShadow = castShadow;
  hull.receiveShadow = true;
  group.add(hull);

  // Steel corner castings & top frame rails (varied metalness/roughness!)
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.34,
    metalness: 0.76,
  });
  const cornerGeo = new THREE.BoxGeometry(0.24, obs.h + 0.06, 0.24);
  const dx = obs.w / 2 - 0.1;
  const dz = obs.d / 2 - 0.1;
  [
    [-dx, -dz],
    [dx, -dz],
    [-dx, dz],
    [dx, dz],
  ].forEach(([cx, cz]) => {
    const post = new THREE.Mesh(cornerGeo, trimMat);
    post.position.set(cx, obs.h / 2 + 0.02, cz);
    post.castShadow = castShadow;
    group.add(post);
  });

  // Top rain-catching rails
  const railX = new THREE.Mesh(new THREE.BoxGeometry(obs.w + 0.04, 0.1, 0.12), trimMat);
  railX.position.set(0, obs.h + 0.03, -dz);
  const railX2 = railX.clone();
  railX2.position.z = dz;
  group.add(railX, railX2);

  return { group, primaryMat };
}

/**
 * Composite Extruded Concrete Jersey Barrier (trapezoidal sloped profile)
 */
export function createBarrierMesh(
  obs: RectObstacle,
  textures: ProceduralTextureSet,
  castShadow: boolean,
): ObstacleMeshBundle {
  const group = new THREE.Group();
  group.position.set(obs.x, 0, obs.z);

  const horiz = obs.w >= obs.d;
  const length = horiz ? obs.w : obs.d;
  const thick = horiz ? obs.d : obs.w;

  const shape = new THREE.Shape();
  shape.moveTo(-thick / 2, 0);
  shape.lineTo(thick / 2, 0);
  shape.lineTo(thick * 0.42, obs.h * 0.34);
  shape.lineTo(thick * 0.24, obs.h);
  shape.lineTo(-thick * 0.24, obs.h);
  shape.lineTo(-thick * 0.42, obs.h * 0.34);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.center();

  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.06,
    roughness: 0.86,
    metalness: 0.05,
  });

  const mesh = new THREE.Mesh(geo, primaryMat);
  mesh.position.y = obs.h / 2;
  if (horiz) mesh.rotation.y = Math.PI / 2;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Steel lifting loops on top
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x383f48, roughness: 0.42, metalness: 0.8 });
  const hookGeo = new THREE.TorusGeometry(0.11, 0.025, 6, 10, Math.PI);
  for (const offset of [-length * 0.3, length * 0.3]) {
    const hook = new THREE.Mesh(hookGeo, ironMat);
    hook.position.set(horiz ? offset : 0, obs.h - 0.02, horiz ? 0 : offset);
    if (!horiz) hook.rotation.y = Math.PI / 2;
    group.add(hook);
  }

  return { group, primaryMat };
}

/**
 * Composite Destructible Military Wooden Supply Crate
 */
export function createCrateMesh(
  obs: RectObstacle,
  textures: ProceduralTextureSet,
  castShadow: boolean,
): ObstacleMeshBundle {
  const group = new THREE.Group();
  group.position.set(obs.x, 0, obs.z);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.crateMap,
    bumpMap: textures.crateBump,
    bumpScale: 0.07,
    roughness: 0.84,
    metalness: 0.06,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h, obs.d), primaryMat);
  body.position.y = obs.h / 2;
  body.castShadow = castShadow;
  body.receiveShadow = true;
  group.add(body);

  // Iron corner brackets
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.4, metalness: 0.78 });
  const latch = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.24, 0.14, obs.d + 0.06), ironMat);
  latch.position.y = obs.h * 0.78;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(obs.w + 0.05, 0.1, obs.d * 0.14), ironMat);
  strap.position.y = obs.h * 0.25;
  group.add(latch, strap);

  return { group, primaryMat };
}

/**
 * Composite Ribbed Steel / Explosive Red Oil Barrel (LatheGeometry)
 */
export function createBarrelMesh(obs: RectObstacle, castShadow: boolean): ObstacleMeshBundle {
  const group = new THREE.Group();
  group.position.set(obs.x, 0, obs.z);

  const r = obs.w * 0.48;
  const h = obs.h;
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r, h * 0.3),
    new THREE.Vector2(r * 1.07, h * 0.34),
    new THREE.Vector2(r, h * 0.38),
    new THREE.Vector2(r, h * 0.62),
    new THREE.Vector2(r * 1.07, h * 0.66),
    new THREE.Vector2(r, h * 0.7),
    new THREE.Vector2(r, h),
    new THREE.Vector2(r * 0.86, h),
    new THREE.Vector2(r * 0.86, h * 0.94),
    new THREE.Vector2(0, h * 0.94),
  ];
  const latheGeo = new THREE.LatheGeometry(pts, 18);
  const primaryMat = new THREE.MeshStandardMaterial({
    color: obs.explosive ? 0x992323 : 0x2d4459,
    roughness: obs.explosive ? 0.42 : 0.56,
    metalness: 0.62,
  });

  const drum = new THREE.Mesh(latheGeo, primaryMat);
  drum.castShadow = castShadow;
  drum.receiveShadow = true;
  group.add(drum);

  if (obs.explosive) {
    const hazardBand = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.18, 16),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x7c2d12,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.3,
      }),
    );
    hazardBand.position.y = h * 0.5;
    group.add(hazardBand);
  }

  // Top bung cap
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.08, 8),
    new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.35, metalness: 0.82 }),
  );
  cap.position.set(r * 0.38, h * 0.96, 0.05);
  group.add(cap);

  return { group, primaryMat };
}

function lootLabelText(type: LootType, weaponKey?: WeaponKey, flashlightLevel: FlashlightLevel = 2): string {
  switch (type) {
    case 'medkit':
      return 'LÉKÁRNA';
    case 'armor':
      return 'VESTA';
    case 'ammo':
      return 'NÁBOJE';
    case 'grenade':
      return 'GRANÁT';
    case 'flashlight':
      return `BATERKA ${FLASHLIGHTS[flashlightLevel].range} m`;
    case 'stim':
      return 'ENERGÁČ';
    case 'supply':
      return 'KONTRABAND';
    case 'overcharge':
      return 'TURBO';
    case 'silencer':
      return 'TLUMIČ';
    case 'weapon':
      return weaponKey ? WEAPONS[weaponKey].name.toUpperCase() : 'ZBRAŇ';
    default:
      return 'LOOT';
  }
}

function createLootLabelSprite(text: string, colorHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  const padX = 28;
  ctx.font = 'bold 52px "Segoe UI", "Arial Narrow", Arial, sans-serif';
  const metrics = ctx.measureText(text);
  const tw = Math.min(456, metrics.width);
  const boxW = tw + padX * 2;
  const boxX = (512 - boxW) / 2;
  const boxY = 22;
  const boxH = 84;

  ctx.fillStyle = 'rgba(7, 12, 18, 0.88)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 5;
  const r = 22;
  ctx.beginPath();
  ctx.moveTo(boxX + r, boxY);
  ctx.arcTo(boxX + boxW, boxY, boxX + boxW, boxY + boxH, r);
  ctx.arcTo(boxX + boxW, boxY + boxH, boxX, boxY + boxH, r);
  ctx.arcTo(boxX, boxY + boxH, boxX, boxY, r);
  ctx.arcTo(boxX, boxY, boxX + boxW, boxY, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66, 456);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.85, 0.72, 1);
  sprite.position.y = 1.55;
  sprite.center.set(0.5, 0.5);
  return sprite;
}

/**
 * Glowing Holographic 3D Loot Pickups matching the reference concept
 */
export function createLootMesh(type: LootType, weaponKey?: WeaponKey, flashlightLevel: FlashlightLevel = 2): LootMeshBundle {
  const group = new THREE.Group();

  const colorHex =
    type === 'medkit'
      ? '#22c55e'
      : type === 'armor'
        ? '#38bdf8'
        : type === 'ammo'
          ? '#fb923c'
          : type === 'grenade'
            ? '#f87171'
            : type === 'flashlight'
              ? FLASHLIGHTS[flashlightLevel].color
              : type === 'stim'
                ? '#a3e635'
                : type === 'supply'
                  ? '#f59e0b'
                  : type === 'overcharge'
                    ? '#22d3ee'
                    : type === 'silencer'
                      ? '#c084fc'
                      : '#fbbf24';

  const beaconMat = createHoloBeaconMaterial(colorHex);
  const beaconSize = type === 'supply' ? 3.2 : 1.9;
  const beacon = new THREE.Mesh(new THREE.PlaneGeometry(beaconSize, beaconSize), beaconMat);
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.y = 0.035;
  group.add(beacon);

  const label = createLootLabelSprite(lootLabelText(type, weaponKey, flashlightLevel), colorHex);
  group.add(label);

  // Tall vertical flare pillar on rare Kontraband supply crates so squads contest them
  if (type === 'supply') {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.42, 8.5, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    pillar.position.y = 4.25;
    group.add(pillar);
  }

  const iconGroup = new THREE.Group();
  iconGroup.position.y = 0.42;
  group.add(iconGroup);

  const plasticGreen = new THREE.MeshStandardMaterial({ color: 0x1f6b3a, roughness: 0.45, metalness: 0.12 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0x3d4a38, roughness: 0.7, metalness: 0.08 });
  const ammoGreen = new THREE.MeshStandardMaterial({ color: 0x4a5530, roughness: 0.4, metalness: 0.35 });
  const fragOlive = new THREE.MeshStandardMaterial({ color: 0x4d5a32, roughness: 0.55, metalness: 0.25 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.35, metalness: 0.05 });

  const quaterniusLoot = areQuaterniusAssetsReady() ? cloneQuaterniusLootModel(type) : null;
  if (quaterniusLoot && type !== 'weapon') {
    iconGroup.add(quaterniusLoot);
    return { group, iconGroup, beaconMat, label };
  }

  if (type === 'medkit') {
    const caseBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.42), plasticGreen);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), WPN.steel);
    latch.position.set(0, 0.12, 0.18);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 10, Math.PI), WPN.steel);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.16, 0);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.06), white);
    crossH.position.set(0, 0.02, 0.22);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.22), white);
    crossV.position.set(0, 0.02, 0.22);
    iconGroup.add(caseBody, latch, handle, crossH, crossV);
  } else if (type === 'armor') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.1), canvas);
    const ceramic = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.06), WPN.polymer);
    ceramic.position.z = 0.06;
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.06), canvas);
    strapL.position.set(-0.16, 0.28, 0);
    const strapR = strapL.clone();
    strapR.position.x = 0.16;
    iconGroup.add(plate, ceramic, strapL, strapR);
  } else if (type === 'ammo') {
    const can = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.32), ammoGreen);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.34), WPN.olive);
    lid.position.y = 0.16;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 6, 10, Math.PI), WPN.steel);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.22, 0);
    const stencil = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.01), WPN.brass);
    stencil.position.set(0, 0.02, 0.165);
    iconGroup.add(can, lid, handle, stencil);
  } else if (type === 'grenade') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), fragOlive);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.08, 8), WPN.steel);
    collar.position.y = 0.16;
    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.08), WPN.blued);
    spoon.position.set(0.08, 0.18, 0);
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 10), WPN.brass);
    pin.position.set(0.04, 0.24, 0.04);
    iconGroup.add(body, collar, spoon, pin);
  } else if (type === 'flashlight') {
    const accent = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.35 });
    wcyl(iconGroup, WPN.polymer, 0.075, 0.075, 0.36, -0.055, 0, 0);
    wcyl(iconGroup, WPN.blued, 0.125, 0.08, 0.16, 0.175, 0, 0);
    wcyl(iconGroup, accent, 0.092, 0.092, 0.022, 0.262, 0, 0);
    wbox(iconGroup, accent, 0.065, 0.025, 0.047, -0.07, 0.077, 0);
  } else if (type === 'stim') {
    const canMat = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x65a30d,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.65,
    });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 12), canMat);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 12), WPN.steel);
    rim.position.y = 0.18;
    iconGroup.add(can, rim);
  } else if (type === 'supply') {
    const goldCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.54, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 }),
    );
    const goldBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.14, 0.66),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.65,
      }),
    );
    iconGroup.add(goldCase, goldBand);
  } else if (type === 'overcharge') {
    const cell = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.42, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.6,
      }),
    );
    iconGroup.add(cell);
  } else if (type === 'silencer') {
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.48, 12),
      new THREE.MeshStandardMaterial({
        color: 0x3b2f4a,
        emissive: 0xa855f7,
        emissiveIntensity: 0.65,
        roughness: 0.3,
        metalness: 0.72,
      }),
    );
    tube.rotation.z = Math.PI / 2;
    iconGroup.add(tube);
  } else {
    const wModel = buildWeaponSubmodel(weaponKey || 'm4a1');
    wModel.scale.setScalar(0.95);
    wModel.rotation.y = 0.15;
    iconGroup.add(wModel);
  }

  return { group, iconGroup, beaconMat, label };
}

/**
 * Natural outdoor industrial yard perimeter: chain-link fences, floodlight towers,
 * and distant backdrop containers so the arena blends seamlessly into atmospheric fog
 */
export function createPerimeterCompound(worldSize: number, textures: ProceduralTextureSet): THREE.Group {
  const compound = new THREE.Group();
  const half = worldSize / 2;

  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.48, metalness: 0.72 });
  const fenceMat = new THREE.MeshStandardMaterial({
    color: 0x627385,
    roughness: 0.5,
    metalness: 0.65,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
  });

  // Chain-link fence perimeter panels along all 4 sides
  const panelLen = 12;
  const countPerSide = Math.ceil(worldSize / panelLen);
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6);
  const fenceGeo = new THREE.PlaneGeometry(panelLen, 2.9);

  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < countPerSide; i++) {
      const t = -half + (i + 0.5) * panelLen;
      const post = new THREE.Mesh(postGeo, postMat);
      const panel = new THREE.Mesh(fenceGeo, fenceMat);

      if (side === 0) {
        post.position.set(t - panelLen / 2, 1.6, -half);
        panel.position.set(t, 1.5, -half);
      } else if (side === 1) {
        post.position.set(t - panelLen / 2, 1.6, half);
        panel.position.set(t, 1.5, half);
      } else if (side === 2) {
        post.position.set(-half, 1.6, t - panelLen / 2);
        panel.position.set(-half, 1.5, t);
        panel.rotation.y = Math.PI / 2;
      } else {
        post.position.set(half, 1.6, t - panelLen / 2);
        panel.position.set(half, 1.5, t);
        panel.rotation.y = Math.PI / 2;
      }
      compound.add(post, panel);
    }
  }

  // 8 Tall Industrial Floodlight Towers outside the fence for skyline landmarks
  const towerPositions: [number, number][] = [
    [-half - 4, -half - 4],
    [half + 4, -half - 4],
    [-half - 4, half + 4],
    [half + 4, half + 4],
    [0, -half - 5],
    [0, half + 5],
    [-half - 5, 0],
    [half + 5, 0],
  ];
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xd8ecff });
  for (const [tx, tz] of towerPositions) {
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 14, 8), postMat);
    pole.position.y = 7;
    tower.add(pole);

    const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 0.8), postMat);
    head.position.y = 14;
    head.lookAt(0, 12, 0);
    tower.add(head);

    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.48), lampGlowMat);
    lamp.position.set(0, 13.9, 0);
    lamp.lookAt(0, 2, 0);
    tower.add(lamp);

    compound.add(tower);
  }

  // Distant stacked container silhouettes outside playable fence for horizon depth
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.2;
    const rad = half + 10 + (i % 3) * 6;
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    const horiz = i % 2 === 0;
    const cw = horiz ? 9.5 : 3.6;
    const cd = horiz ? 3.6 : 9.5;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.containerMaps[i % textures.containerMaps.length],
      roughness: 0.7,
      metalness: 0.35,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(cw, 2.8, cd), mat);
    box.position.set(cx, 1.4, cz);
    compound.add(box);
    if (i % 3 === 0) {
      const box2 = new THREE.Mesh(new THREE.BoxGeometry(cw, 2.8, cd), mat);
      box2.position.set(cx, 4.2, cz);
      compound.add(box2);
    }
  }

  return compound;
}

/**
 * Rich, low-draw-call Ostrava industrial yard architecture & ground detailing:
 * - Painted tarmac roadways, dashed yellow lane stripes, central loading bay circle
 * - Overhead steel pipe-bridge / crane gantries spanning central lanes (walkable underneath)
 * - Instanced storm grates, rusted steel pipe stacks & glowing amber warning beacons
 */
export function createIndustrialYardDetails(worldSize: number): THREE.Group {
  const details = new THREE.Group();
  const half = worldSize / 2;

  // 1. Dark weathered tarmac crossroads
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x171d26,
    roughness: 0.78,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(8.2, worldSize - 6), roadMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.y = 0.014;
  roadNS.receiveShadow = true;
  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(worldSize - 6, 8.2), roadMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.y = 0.015;
  roadEW.receiveShadow = true;
  details.add(roadNS, roadEW);

  // 2. Central industrial loading bay ring + cross markings
  const paintYellow = new THREE.MeshStandardMaterial({
    color: 0xc9962c,
    roughness: 0.72,
    metalness: 0.05,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const bayRing = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.55, 36), paintYellow);
  bayRing.rotation.x = -Math.PI / 2;
  bayRing.position.y = 0.022;
  const bayInner = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.28, 24), paintYellow);
  bayInner.rotation.x = -Math.PI / 2;
  bayInner.position.y = 0.022;
  details.add(bayRing, bayInner);

  // 3. Instanced dashed yellow road centerlines (single draw call!)
  const dashGeo = new THREE.PlaneGeometry(0.28, 2.4);
  dashGeo.rotateX(-Math.PI / 2);
  const dashPositions: { x: number; z: number; rotY: number }[] = [];
  for (let d = -half + 8; d <= half - 8; d += 6.2) {
    if (Math.abs(d) < 7.5) continue;
    dashPositions.push({ x: 0, z: d, rotY: 0 });
    dashPositions.push({ x: d, z: 0, rotY: Math.PI / 2 });
  }
  const dashInst = new THREE.InstancedMesh(dashGeo, paintYellow, dashPositions.length);
  const tmpObj = new THREE.Object3D();
  dashPositions.forEach((p, idx) => {
    tmpObj.position.set(p.x, 0.021, p.z);
    tmpObj.rotation.set(0, p.rotY, 0);
    tmpObj.scale.set(1, 1, 1);
    tmpObj.updateMatrix();
    dashInst.setMatrixAt(idx, tmpObj.matrix);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  details.add(dashInst);

  // 4. Instanced recessed iron storm grates along roads (single draw call!)
  const grateGeo = new THREE.PlaneGeometry(1.35, 1.35);
  grateGeo.rotateX(-Math.PI / 2);
  const grateMat = new THREE.MeshStandardMaterial({
    color: 0x262f3b,
    roughness: 0.45,
    metalness: 0.78,
  });
  const grateCoords: [number, number][] = [
    [-3.8, -14], [3.8, -14], [-3.8, 14], [3.8, 14],
    [-16, -3.8], [-16, 3.8], [16, -3.8], [16, 3.8],
    [-3.8, -32], [3.8, 32], [-32, 3.8], [32, -3.8],
  ];
  const grateInst = new THREE.InstancedMesh(grateGeo, grateMat, grateCoords.length);
  grateCoords.forEach(([gx, gz], idx) => {
    tmpObj.position.set(gx, 0.02, gz);
    tmpObj.rotation.set(0, 0, 0);
    tmpObj.scale.set(1, 1, 1);
    tmpObj.updateMatrix();
    grateInst.setMatrixAt(idx, tmpObj.matrix);
  });
  grateInst.instanceMatrix.needsUpdate = true;
  details.add(grateInst);

  // 5. Overhead steel industrial pipe-bridge gantries (walkable underneath, dramatic silhouettes!)
  const gantrySteel = new THREE.MeshStandardMaterial({
    color: 0x2b3440,
    roughness: 0.44,
    metalness: 0.72,
  });
  const rustPipe = new THREE.MeshStandardMaterial({
    color: 0x5c3d2e,
    roughness: 0.65,
    metalness: 0.48,
  });
  const beaconAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  const gantrySpecs: { x: number; z: number; rotY: number; span: number }[] = [
    { x: 0, z: -18, rotY: 0, span: 11.5 },
    { x: 0, z: 18, rotY: 0, span: 11.5 },
    { x: -19, z: 0, rotY: Math.PI / 2, span: 11.5 },
    { x: 19, z: 0, rotY: Math.PI / 2, span: 11.5 },
  ];
  for (const g of gantrySpecs) {
    const arch = new THREE.Group();
    arch.position.set(g.x, 0, g.z);
    arch.rotation.y = g.rotY;

    const legGeo = new THREE.BoxGeometry(0.42, 5.2, 0.42);
    const legL = new THREE.Mesh(legGeo, gantrySteel);
    legL.position.set(-g.span / 2, 2.6, 0);
    const legR = new THREE.Mesh(legGeo, gantrySteel);
    legR.position.set(g.span / 2, 2.6, 0);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(g.span + 0.6, 0.48, 0.55), gantrySteel);
    beam.position.set(0, 5.1, 0);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, g.span + 0.4, 8), rustPipe);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 5.52, 0.12);

    // Subtle amber industrial clearance beacons on gantry top
    const lampL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), beaconAmber);
    lampL.position.set(-g.span / 2, 5.42, 0);
    const lampR = lampL.clone();
    lampR.position.x = g.span / 2;

    arch.add(legL, legR, beam, pipe, lampL, lampR);
    details.add(arch);
  }

  return details;
}
