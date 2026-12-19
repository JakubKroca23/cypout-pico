import * as THREE from 'three';

export type DropStage = 'none' | 'plane' | 'freefall' | 'chute' | 'landed';

export const DROP_PLANE_ALT = 280;
export const DROP_PLANE_SPEED = 26;
export const DROP_AUTO_JUMP_SEC = 8;
export const DROP_FREEFALL_GRAVITY = 16;
export const DROP_FREEFALL_TERMINAL = 34;
export const DROP_FREEFALL_STEER = 18;
export const DROP_CHUTE_SINK = 6.2;
export const DROP_CHUTE_STEER = 12;
export const DROP_CHUTE_AUTO_ALT = 28;
export const DROP_CHUTE_MIN_ALT = 10;

export interface DropMotion {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/** Integrate freefall: gravity toward terminal speed, plus camera-relative steer. */
export function stepFreefall(m: DropMotion, dt: number, steerX: number, steerZ: number): void {
  m.vy = Math.max(-DROP_FREEFALL_TERMINAL, m.vy - DROP_FREEFALL_GRAVITY * dt);
  m.vx += steerX * DROP_FREEFALL_STEER * dt;
  m.vz += steerZ * DROP_FREEFALL_STEER * dt;
  const horiz = Math.hypot(m.vx, m.vz);
  if (horiz > DROP_FREEFALL_STEER) {
    m.vx *= DROP_FREEFALL_STEER / horiz;
    m.vz *= DROP_FREEFALL_STEER / horiz;
  }
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  m.z += m.vz * dt;
}

/** Integrate a deployed canopy: slow sink and tighter horizontal control. */
export function stepChute(m: DropMotion, dt: number, steerX: number, steerZ: number): void {
  m.vy += (-DROP_CHUTE_SINK - m.vy) * Math.min(1, dt * 3.4);
  const wantX = steerX * DROP_CHUTE_STEER;
  const wantZ = steerZ * DROP_CHUTE_STEER;
  m.vx += (wantX - m.vx) * Math.min(1, dt * 2.6);
  m.vz += (wantZ - m.vz) * Math.min(1, dt * 2.6);
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  m.z += m.vz * dt;
}

function mesh(
  geo: THREE.BufferGeometry,
  color: number,
  opts?: { metalness?: number; roughness?: number; emissive?: number },
): THREE.Mesh {
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color,
      metalness: opts?.metalness ?? 0.35,
      roughness: opts?.roughness ?? 0.55,
      emissive: opts?.emissive ?? 0x000000,
      emissiveIntensity: opts?.emissive ? 0.35 : 0,
    }),
  );
}

/** Low-poly cargo plane used for the opening flyover. Nose points along +X. */
export function createDropPlane(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dropPlane';
  const body = mesh(new THREE.BoxGeometry(16.5, 2.6, 2.8), 0x3d4a3a, { metalness: 0.42, roughness: 0.48 });
  const nose = mesh(new THREE.ConeGeometry(1.35, 3.2, 8), 0x2f3a30, { metalness: 0.4, roughness: 0.45 });
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 9.6;
  const wing = mesh(new THREE.BoxGeometry(3.4, 0.22, 16.2), 0x465444, { metalness: 0.38, roughness: 0.5 });
  wing.position.set(1.6, -0.85, 0);
  const tail = mesh(new THREE.BoxGeometry(2.4, 0.18, 6.2), 0x3a4638);
  tail.position.set(-7.2, 0.7, 0);
  const fin = mesh(new THREE.BoxGeometry(2.2, 2.6, 0.18), 0x3a4638);
  fin.position.set(-7.2, 2.1, 0);
  const door = mesh(new THREE.BoxGeometry(2.4, 1.7, 0.08), 0x10160f, { metalness: 0.1, roughness: 0.8 });
  door.position.set(-1.2, -0.15, 1.42);
  const lampL = mesh(new THREE.SphereGeometry(0.16, 8, 8), 0xfff4c8, { emissive: 0xffe7a0 });
  lampL.position.set(7.4, 0.2, 1.15);
  const lampR = lampL.clone();
  lampR.position.z = -1.15;
  g.add(body, nose, wing, tail, fin, door, lampL, lampR);
  return g;
}

/** Round canopy with suspension lines, origin at the harness. */
export function createParachute(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'parachute';
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({
      color: 0xd8dde4,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  canopy.position.y = 7.3;
  const stripe = new THREE.Mesh(
    new THREE.SphereGeometry(1.88, 16, 8, 0, Math.PI * 0.7, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xc2412d, roughness: 0.7, side: THREE.DoubleSide }),
  );
  stripe.position.y = 7.3;
  const lineMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.75 });
  const lines = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(Math.cos(a) * 1.6, 7.05, Math.sin(a) * 1.6),
      new THREE.Vector3(0, 1.7, 0),
    ]);
    lines.add(new THREE.Line(geo, lineMat));
  }
  g.add(canopy, stripe, lines);
  return g;
}

export function disposeDropObject(root: THREE.Object3D | null): void {
  if (!root) return;
  root.removeFromParent();
  root.traverse((obj) => {
    const meshObj = obj as THREE.Mesh;
    if (meshObj.geometry) meshObj.geometry.dispose();
    const mat = meshObj.material;
    if (!mat) return;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat.dispose();
  });
}
