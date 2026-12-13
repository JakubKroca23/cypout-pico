import * as THREE from 'three';
import type { ClassKey, LootType, RectObstacle, WeaponKey } from './types';
import type { ProceduralTextureSet } from './textures';
import { createHoloBeaconMaterial } from './shaders';

export interface SoldierRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  weaponPivot: THREE.Group;
  weaponMeshes: Record<WeaponKey, THREE.Group>;
  muzzleFlash: THREE.Mesh;
  shieldDome: THREE.Mesh;
  reviveRing: THREE.Mesh;
  downedRing: THREE.Mesh;
  uavRing: THREE.Mesh;
  torsoMat: THREE.MeshStandardMaterial;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
}

export interface ObstacleMeshBundle {
  group: THREE.Group;
  primaryMat: THREE.MeshStandardMaterial;
}

export interface LootMeshBundle {
  group: THREE.Group;
  iconGroup: THREE.Group;
  beaconMat: THREE.ShaderMaterial;
}

// Shared reusable weapon geometry builder
function buildWeaponSubmodel(key: WeaponKey): THREE.Group {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1b2129,
    roughness: 0.34,
    metalness: 0.78,
  });
  const gunTrim = new THREE.MeshStandardMaterial({
    color: 0x3b4652,
    roughness: 0.45,
    metalness: 0.55,
  });

  if (key === 'rpg') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.35, 10), new THREE.MeshStandardMaterial({ color: 0x3d4b37, roughness: 0.6, metalness: 0.35 }));
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0.32, 0.04, 0);
    g.add(tube);

    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 10), new THREE.MeshStandardMaterial({ color: 0x8f3418, roughness: 0.45, metalness: 0.4 }));
    warhead.rotation.z = -Math.PI / 2;
    warhead.position.set(1.12, 0.04, 0);
    g.add(warhead);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.055, 0.2, 8), darkMetal);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.set(-0.38, 0.04, 0);
    g.add(exhaust);
    return g;
  }

  const length =
    key === 'dmr' ? 1.18 : key === 'm249' ? 1.08 : key === 'shotgun' ? 0.96 : key === 'g18' ? 0.42 : 0.86;
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(length * 0.56, 0.13, 0.09), darkMetal);
  receiver.position.set(length * 0.24, 0.02, 0);
  g.add(receiver);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, length * 0.58, 8), darkMetal);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(length * 0.66, 0.04, 0);
  g.add(barrel);

  if (key !== 'g18') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.075), gunTrim);
    stock.position.set(-0.1, 0.0, 0);
    g.add(stock);
  }

  if (key === 'm249') {
    const boxMag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), new THREE.MeshStandardMaterial({ color: 0x4b593c, roughness: 0.72, metalness: 0.15 }));
    boxMag.position.set(0.26, -0.1, 0.02);
    g.add(boxMag);
  } else if (key === 'dmr') {
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 8), gunTrim);
    scope.rotation.z = Math.PI / 2;
    scope.position.set(0.24, 0.12, 0);
    g.add(scope);
  } else if (key === 'smg') {
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.26, 8), gunTrim);
    suppressor.rotation.z = Math.PI / 2;
    suppressor.position.set(length * 0.88, 0.04, 0);
    g.add(suppressor);
  } else if (key === 'ak74') {
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.085), new THREE.MeshStandardMaterial({ color: 0x734424, roughness: 0.72, metalness: 0.1 }));
    handguard.position.set(0.46, 0.02, 0);
    g.add(handguard);
  }

  return g;
}

/**
 * Composite 10+ part tactical 3D operator pivoted at bottom-center (y = 0)
 */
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

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const isAlly = teamId === 0;
  const baseUniform = isAlly
    ? classKey === 'medic'
      ? 0x3b5848
      : classKey === 'tank'
        ? 0x374754
        : 0x475943
    : teamId === 1
      ? 0x5c3c35
      : teamId === 2
        ? 0x4e4238
        : teamId === 3
          ? 0x4b3b49
          : 0x564633;

  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1a1f26, roughness: 0.85, metalness: 0.1 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: baseUniform, roughness: 0.78, metalness: 0.12 });
  const vestMat = new THREE.MeshStandardMaterial({
    color: isAlly ? 0x26312a : 0x2d2422,
    roughness: 0.48,
    metalness: 0.25,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: isAlly ? 0x3b4d38 : 0x523730,
    roughness: 0.36,
    metalness: 0.22,
  });

  // 1 & 2. Articulated legs + combat boots
  const legGeo = new THREE.CapsuleGeometry(0.14, 0.38, 6, 10);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(0, 0.34, -0.2);
  leftLeg.castShadow = castShadow;
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.position.set(0, 0.34, 0.2);
  rightLeg.castShadow = castShadow;
  bodyPivot.add(rightLeg);

  // 3. Torso + tactical plate carrier
  const torsoScale = classKey === 'tank' ? 1.15 : 1.0;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46 * torsoScale, 0.62, 0.58 * torsoScale), torsoMat);
  torso.position.set(0, 0.92, 0);
  torso.castShadow = castShadow;
  bodyPivot.add(torso);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.51 * torsoScale, 0.44, 0.48 * torsoScale), vestMat);
  plate.position.set(0.02, 0.96, 0);
  plate.castShadow = castShadow;
  bodyPivot.add(plate);

  // 4. Tactical backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.4), vestMat);
  pack.position.set(-0.34 * torsoScale, 0.95, 0);
  pack.castShadow = castShadow;
  bodyPivot.add(pack);

  // 5. Shoulder pads
  const shoulderGeo = new THREE.SphereGeometry(0.17 * torsoScale, 10, 8);
  const leftShoulder = new THREE.Mesh(shoulderGeo, torsoMat);
  leftShoulder.position.set(0.04, 1.14, -0.34 * torsoScale);
  bodyPivot.add(leftShoulder);
  const rightShoulder = new THREE.Mesh(shoulderGeo, torsoMat);
  rightShoulder.position.set(0.04, 1.14, 0.34 * torsoScale);
  bodyPivot.add(rightShoulder);

  // 6. Head + combat helmet + glowing tactical visor
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), helmetMat);
  head.position.set(0.03, 1.44, 0);
  head.castShadow = castShadow;
  bodyPivot.add(head);

  const helmetRim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.08, 14), vestMat);
  helmetRim.position.set(0.02, 1.43, 0);
  bodyPivot.add(helmetRim);

  const visorColor = isPlayer ? 0x67e8f9 : isAlly ? 0x4ade80 : 0xf87171;
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorColor,
    emissive: visorColor,
    emissiveIntensity: 1.4,
    roughness: 0.12,
    metalness: 0.5,
  });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.3), visorMat);
  visor.position.set(0.22, 1.41, 0);
  bodyPivot.add(visor);

  // 7. Weapon pivot (arms + weapon models + muzzle flash)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.16, 1.04, 0.2);
  bodyPivot.add(weaponPivot);

  const armGeo = new THREE.BoxGeometry(0.38, 0.13, 0.13);
  const rightArm = new THREE.Mesh(armGeo, torsoMat);
  rightArm.position.set(0.12, -0.02, 0.06);
  weaponPivot.add(rightArm);

  const leftArm = new THREE.Mesh(armGeo, torsoMat);
  leftArm.position.set(0.24, -0.03, -0.26);
  leftArm.rotation.y = 0.55;
  weaponPivot.add(leftArm);

  const weaponKeys: WeaponKey[] = ['m4a1', 'ak74', 'shotgun', 'smg', 'dmr', 'm249', 'rpg', 'g18'];
  const weaponMeshes = {} as Record<WeaponKey, THREE.Group>;
  for (const wk of weaponKeys) {
    const wm = buildWeaponSubmodel(wk);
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
  const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 7), muzzleMat);
  muzzleFlash.rotation.z = -Math.PI / 2;
  muzzleFlash.position.set(1.26, 0.04, 0);
  muzzleFlash.visible = false;
  weaponPivot.add(muzzleFlash);

  // 8. Class Ability Shield / Aura Dome
  const shieldColor = classKey === 'medic' ? 0x34d399 : classKey === 'sniper' ? 0xf43f5e : 0x38bdf8;
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 18, 14),
    new THREE.MeshBasicMaterial({
      color: shieldColor,
      transparent: true,
      opacity: 0.22,
      wireframe: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  shieldDome.position.y = 0.92;
  shieldDome.visible = false;
  root.add(shieldDome);

  // 9. Downed & Revive ground progress rings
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

  // 10. UAV Sniper scan highlight ring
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

  // Floating world HP bar for teammates & spotted hostiles
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.25, 0);
  const bgBar = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 0.18),
    new THREE.MeshBasicMaterial({ color: 0x0a0f16, transparent: true, opacity: 0.78, depthTest: false }),
  );
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.11),
    new THREE.MeshBasicMaterial({ color: isAlly ? 0x38bdf8 : 0xef4444, depthTest: false }),
  );
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(bgBar, hpBarFill);
  hpBarGroup.visible = !isPlayer;
  root.add(hpBarGroup);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    weaponPivot,
    weaponMeshes,
    muzzleFlash,
    shieldDome,
    reviveRing,
    downedRing,
    uavRing,
    torsoMat,
    hpBarFill,
    hpBarGroup,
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

/**
 * Glowing Holographic 3D Loot Pickups matching the reference concept
 */
export function createLootMesh(type: LootType, weaponKey?: WeaponKey): LootMeshBundle {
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
            : type === 'scope'
              ? '#a855f7'
              : '#fbbf24';

  const beaconMat = createHoloBeaconMaterial(colorHex);
  const beacon = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), beaconMat);
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.y = 0.04;
  group.add(beacon);

  const iconGroup = new THREE.Group();
  iconGroup.position.y = 0.65;
  group.add(iconGroup);

  const holoMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.4,
    transparent: true,
    opacity: 0.92,
  });

  if (type === 'medkit') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.55), holoMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    iconGroup.add(box, crossH, crossV);
  } else if (type === 'armor') {
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.32), holoMat);
    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.3), holoMat);
    shoulderL.position.set(-0.24, 0.38, 0);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 0.24;
    iconGroup.add(vest, shoulderL, shoulderR);
  } else if (type === 'ammo') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.44, 0.46), holoMat);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.5), new THREE.MeshBasicMaterial({ color: 0xffedd5 }));
    lid.position.y = 0.22;
    iconGroup.add(box, lid);
  } else if (type === 'grenade') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), holoMat);
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    fuse.position.y = 0.34;
    iconGroup.add(body, fuse);
  } else if (type === 'scope') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.72, 12), holoMat);
    tube.rotation.z = Math.PI / 2;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.18, 12), new THREE.MeshBasicMaterial({ color: 0xe9d5ff }));
    lens.rotation.z = Math.PI / 2;
    lens.position.x = 0.34;
    iconGroup.add(tube, lens);
  } else {
    const wModel = buildWeaponSubmodel(weaponKey || 'm4a1');
    wModel.scale.setScalar(1.15);
    wModel.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).material = holoMat;
      }
    });
    iconGroup.add(wModel);
  }

  return { group, iconGroup, beaconMat };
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
