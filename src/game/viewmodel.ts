import * as THREE from 'three';
import { createViewmodelWeapon } from './models';
import type { WeaponKey } from './types';

const REST_X = 0.28;
const REST_Y = -0.33;
const REST_Z = -0.3;

/** First-person weapon held in camera space, cropped like a real viewmodel. */
export class FirstPersonViewmodel {
  readonly root = new THREE.Group();
  private weapon: THREE.Group | null = null;
  private weaponKey: WeaponKey | null = null;
  private kick = 0;
  private sway = 0;
  private readonly flash: THREE.PointLight;
  private readonly flashMesh: THREE.Mesh;
  private readonly hands: THREE.Group;

  constructor() {
    this.root.name = 'fpsViewmodel';
    this.root.position.set(REST_X, REST_Y, REST_Z);
    this.flash = new THREE.PointLight(0xffd089, 0, 4.5, 2);
    this.flash.position.set(0.01, 0.03, -0.72);
    this.root.add(this.flash);
    this.flashMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff1c2, transparent: true, opacity: 0.0, depthWrite: false }),
    );
    this.flashMesh.position.copy(this.flash.position);
    this.root.add(this.flashMesh);
    this.hands = createViewmodelHands();
    this.root.add(this.hands);
  }

  setWeapon(key: WeaponKey): void {
    if (this.weaponKey === key && this.weapon) return;
    if (this.weapon) {
      this.root.remove(this.weapon);
      this.weapon = null;
    }
    this.weaponKey = key;
    this.hands.visible = key !== 'fists';
    if (key === 'fists') return;
    const mesh = createViewmodelWeapon(key);
    // Quaternius barrels point along +X; camera looks down -Z, so yaw +90° aims the muzzle forward.
    mesh.rotation.y = Math.PI / 2;
    frameViewmodelWeapon(mesh, key);
    mesh.traverse((obj) => {
      const meshObj = obj as THREE.Mesh;
      if (!meshObj.isMesh) return;
      const mats = Array.isArray(meshObj.material) ? meshObj.material : [meshObj.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std && 'envMapIntensity' in std) std.envMapIntensity = 0.55;
        if (std && 'emissiveIntensity' in std) std.emissiveIntensity = Math.min(std.emissiveIntensity ?? 0, 0.35);
      }
    });
    this.weapon = mesh;
    this.root.add(mesh);
  }

  kickRecoil(amount: number): void {
    this.kick = Math.min(0.18, this.kick + amount);
  }

  update(
    dt: number,
    opts: {
      visible: boolean;
      moving: number;
      reloading: boolean;
      pitch: number;
      muzzleHot: boolean;
    },
  ): void {
    this.root.visible = opts.visible;
    if (!opts.visible) return;
    this.sway += dt * (2.2 + opts.moving * 7.5);
    this.kick = Math.max(0, this.kick - dt * 1.8);
    const bobX = Math.sin(this.sway) * 0.01 * opts.moving;
    const bobY = Math.abs(Math.cos(this.sway)) * 0.008 * opts.moving;
    const reloadDrop = opts.reloading ? 0.14 : 0;
    this.root.position.set(REST_X + bobX, REST_Y - bobY - reloadDrop - this.kick * 0.28, REST_Z + this.kick * 0.7);
    this.root.rotation.x = -0.04 + this.kick * 0.7 + (opts.reloading ? 0.32 : 0);
    this.root.rotation.y = 0.06;
    this.root.rotation.z = 0.04 + bobX * 0.7;
    this.flash.intensity = opts.muzzleHot ? 7.5 : Math.max(0, this.flash.intensity - dt * 40);
    const flashMat = this.flashMesh.material as THREE.MeshBasicMaterial;
    flashMat.opacity = opts.muzzleHot ? 0.95 : Math.max(0, flashMat.opacity - dt * 14);
    this.flashMesh.visible = flashMat.opacity > 0.02;
    void opts.pitch;
  }

  dispose(): void {
    this.root.removeFromParent();
    if (this.weapon) this.root.remove(this.weapon);
    this.flashMesh.geometry.dispose();
    (this.flashMesh.material as THREE.Material).dispose();
    this.hands.traverse((obj) => {
      const meshObj = obj as THREE.Mesh;
      if (!meshObj.isMesh) return;
      meshObj.geometry.dispose();
      const mat = meshObj.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else (mat as THREE.Material).dispose();
    });
  }
}

/** Scale and shift the gun so the stock crops at the camera and only the forward half stays in frame. */
function frameViewmodelWeapon(mesh: THREE.Group, key: WeaponKey): void {
  mesh.scale.setScalar(1);
  mesh.position.set(0, 0, 0);
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3());
  const length = Math.max(size.x, size.y, size.z, 0.001);
  const targetLen = key === 'g18' || key === 'molotov' ? 0.38 : key === 'rpg' || key === 'flamethrower' ? 0.86 : 0.74;
  mesh.scale.setScalar(targetLen / length);
  mesh.updateMatrixWorld(true);
  const framed = new THREE.Box3().setFromObject(mesh);
  const center = framed.getCenter(new THREE.Vector3());
  // After yaw, the stock sits on +Z. Push the rear behind the near plane so the gun is cropped.
  const rearLocal = 0.46;
  mesh.position.set(-center.x, -center.y - 0.03, rearLocal - framed.max.z);
}

function createViewmodelHands(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'fpsHands';
  const skin = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.62, metalness: 0.08 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x2c3338, roughness: 0.78, metalness: 0.05 });
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.28), sleeve);
  rightArm.position.set(0.02, -0.1, 0.16);
  rightArm.rotation.x = 0.35;
  const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, 0.09), skin);
  rightHand.position.set(0.015, -0.05, 0.02);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.26), sleeve);
  leftArm.position.set(-0.1, -0.12, -0.08);
  leftArm.rotation.set(0.55, 0.35, -0.2);
  const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.08), skin);
  leftHand.position.set(-0.07, -0.05, -0.2);
  g.add(rightArm, rightHand, leftArm, leftHand);
  return g;
}
