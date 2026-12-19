import type { CollisionPart, RectObstacle } from './types';

export interface Vec2 {
  x: number;
  z: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function dist2D(x1: number, z1: number, x2: number, z2: number): number {
  return Math.hypot(x2 - x1, z2 - z1);
}

/**
 * Damage left after a round flies past its effective range.
 * The projectile keeps going; only the hit gets weaker.
 */
export function ballisticDamageScale(distance: number, effectiveRange: number, steep: boolean): number {
  if (!(effectiveRange > 0) || distance <= effectiveRange) return 1;
  const extra = (distance - effectiveRange) / effectiveRange;
  const drop = steep ? 0.9 : 0.55;
  return Math.max(steep ? 0.12 : 0.28, 1 - extra * drop);
}

export function distSq2D(x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  return dx * dx + dz * dz;
}

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

const WALK_OVER_HEIGHT = 0.42;

function solidParts(rect: { parts?: CollisionPart[] }): CollisionPart[] | null {
  if (!rect.parts || rect.parts.length === 0) return null;
  return rect.parts.filter((p) => p.alive && p.maxY >= WALK_OVER_HEIGHT);
}

function resolveCircleAabbXZ(
  pos: { x: number; z: number },
  radius: number,
  rect: Pick<RectObstacle, 'minX' | 'maxX' | 'minZ' | 'maxZ'>,
): boolean {
  const closestX = clamp(pos.x, rect.minX, rect.maxX);
  const closestZ = clamp(pos.z, rect.minZ, rect.maxZ);
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const dSq = dx * dx + dz * dz;

  if (dSq >= radius * radius) return false;

  const d = Math.sqrt(dSq);
  if (d > 1e-5) {
    const push = radius - d;
    pos.x += (dx / d) * push;
    pos.z += (dz / d) * push;
  } else {
    const left = pos.x - rect.minX;
    const right = rect.maxX - pos.x;
    const top = pos.z - rect.minZ;
    const bottom = rect.maxZ - pos.z;
    const m = Math.min(left, right, top, bottom);
    if (m === left) pos.x = rect.minX - radius;
    else if (m === right) pos.x = rect.maxX + radius;
    else if (m === top) pos.z = rect.minZ - radius;
    else pos.z = rect.maxZ + radius;
  }
  return true;
}

export function resolveCircleRectXZ(
  pos: { x: number; z: number },
  radius: number,
  rect: Pick<RectObstacle, 'minX' | 'maxX' | 'minZ' | 'maxZ' | 'destroyed'> & { parts?: CollisionPart[] },
): boolean {
  if (rect.destroyed) return false;
  const parts = solidParts(rect);
  if (parts) {
    let hit = false;
    for (let i = 0; i < parts.length; i++) {
      if (resolveCircleAabbXZ(pos, radius, parts[i])) hit = true;
    }
    return hit;
  }
  const closestX = clamp(pos.x, rect.minX, rect.maxX);
  const closestZ = clamp(pos.z, rect.minZ, rect.maxZ);
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const dSq = dx * dx + dz * dz;

  if (dSq >= radius * radius) return false;

  const d = Math.sqrt(dSq);
  if (d > 1e-5) {
    const push = radius - d;
    pos.x += (dx / d) * push;
    pos.z += (dz / d) * push;
  } else {
    const left = pos.x - rect.minX;
    const right = rect.maxX - pos.x;
    const top = pos.z - rect.minZ;
    const bottom = rect.maxZ - pos.z;
    const m = Math.min(left, right, top, bottom);
    if (m === left) pos.x = rect.minX - radius;
    else if (m === right) pos.x = rect.maxX + radius;
    else if (m === top) pos.z = rect.minZ - radius;
    else pos.z = rect.maxZ + radius;
  }
  return true;
}

export function segmentRectIntersectXZ(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  rect: Pick<RectObstacle, 'minX' | 'maxX' | 'minZ' | 'maxZ' | 'destroyed'>,
): { t: number; x: number; z: number; nx: number; nz: number } | null {
  if (rect.destroyed) return null;
  const dx = x2 - x1;
  const dz = z2 - z1;
  let t0 = 0;
  let t1 = 1;
  let nx = 0;
  let nz = 0;

  const checks: [number, number, number, number][] = [
    [-dx, x1 - rect.minX, -1, 0],
    [dx, rect.maxX - x1, 1, 0],
    [-dz, z1 - rect.minZ, 0, -1],
    [dz, rect.maxZ - z1, 0, 1],
  ];

  for (let i = 0; i < 4; i++) {
    const [p, q, cnx, cnz] = checks[i];
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return null;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return null;
        if (t > t0) {
          t0 = t;
          nx = cnx;
          nz = cnz;
        }
      } else {
        if (t < t0) return null;
        if (t < t1) t1 = t;
      }
    }
  }

  return {
    t: t0,
    x: x1 + dx * t0,
    z: z1 + dz * t0,
    nx,
    nz,
  };
}

export function raySegmentIntersect2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): number | null {
  const sx = x2 - x1;
  const sz = z2 - z1;
  const denom = dx * sz - dz * sx;
  if (Math.abs(denom) < 1e-7) return null;
  const qpx = x1 - ox;
  const qpz = z1 - oz;
  const t = (qpx * sz - qpz * sx) / denom;
  const u = (qpx * dz - qpz * dx) / denom;
  if (t >= 0 && u >= 0 && u <= 1) return t;
  return null;
}

export function raycastObstaclesXZ(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  obstacles: RectObstacle[],
  visionOnly = false,
): { t: number; x: number; z: number; nx: number; nz: number; obs: RectObstacle } | null {
  let best: { t: number; x: number; z: number; nx: number; nz: number; obs: RectObstacle } | null = null;
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minZ = Math.min(z1, z2);
  const maxZ = Math.max(z1, z2);

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.destroyed) continue;
    if (visionOnly && !obs.blocksVision) continue;
    if (obs.maxX < minX || obs.minX > maxX || obs.maxZ < minZ || obs.minZ > maxZ) continue;
    if (obs.parts && obs.parts.length > 0) {
      for (let p = 0; p < obs.parts.length; p++) {
        const part = obs.parts[p];
        if (!part.alive) continue;
        if (visionOnly && !part.blocksVision) continue;
        const hit = segmentRectIntersectXZ(x1, z1, x2, z2, {
          minX: part.minX,
          maxX: part.maxX,
          minZ: part.minZ,
          maxZ: part.maxZ,
          destroyed: false,
        });
        if (hit && (!best || hit.t < best.t)) best = { ...hit, obs };
      }
      continue;
    }
    const hit = segmentRectIntersectXZ(x1, z1, x2, z2, obs);
    if (hit && (!best || hit.t < best.t)) {
      best = { ...hit, obs };
    }
  }
  return best;
}

/**
 * Height-aware cover hit for a 3D bullet segment.
 * Surviving chunks block only when the flight height crosses that chunk.
 */
export function raycastObstaclesFlight(
  x1: number,
  z1: number,
  y1: number,
  x2: number,
  z2: number,
  y2: number,
  obstacles: RectObstacle[],
): { t: number; x: number; z: number; y: number; nx: number; nz: number; obs: RectObstacle; maxY: number } | null {
  let best: { t: number; x: number; z: number; y: number; nx: number; nz: number; obs: RectObstacle; maxY: number } | null =
    null;
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minZ = Math.min(z1, z2);
  const maxZ = Math.max(z1, z2);
  const yLo = Math.min(y1, y2);
  const yHi = Math.max(y1, y2);

  const consider = (
    obs: RectObstacle,
    rect: { minX: number; maxX: number; minZ: number; maxZ: number },
    partMinY: number,
    partMaxY: number,
  ) => {
    if (yHi < partMinY - 0.04 || yLo > partMaxY + 0.12) return;
    const hit = segmentRectIntersectXZ(x1, z1, x2, z2, { ...rect, destroyed: false });
    if (!hit) return;
    const y = y1 + (y2 - y1) * hit.t;
    if (y < partMinY - 0.04 || y > partMaxY + 0.12) return;
    if (!best || hit.t < best.t) {
      best = { t: hit.t, x: hit.x, z: hit.z, y, nx: hit.nx, nz: hit.nz, obs, maxY: partMaxY };
    }
  };

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.destroyed) continue;
    if (obs.maxX < minX || obs.minX > maxX || obs.maxZ < minZ || obs.minZ > maxZ) continue;
    if (obs.parts && obs.parts.length > 0) {
      for (let p = 0; p < obs.parts.length; p++) {
        const part = obs.parts[p];
        if (!part.alive) continue;
        consider(obs, part, part.minY, part.maxY);
      }
    } else {
      consider(obs, obs, 0, obs.h);
    }
  }
  return best;
}

export function hasLineOfSightXZ(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  obstacles: RectObstacle[],
  visionOnly = true,
): boolean {
  return raycastObstaclesXZ(x1, z1, x2, z2, obstacles, visionOnly) === null;
}

export function computeConeRaycastPointsXZ(
  ox: number,
  oz: number,
  aimAngle: number,
  halfAngle: number,
  range: number,
  obstacles: RectObstacle[],
  steps = 28,
): Vec2[] {
  const nearbySegs: [number, number, number, number][] = [];
  const pad = range + 2;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.destroyed || !o.blocksVision) continue;
    if (o.minX > ox + pad || o.maxX < ox - pad || o.minZ > oz + pad || o.maxZ < oz - pad) continue;
    for (let s = 0; s < o.segments.length; s++) {
      nearbySegs.push(o.segments[s]);
    }
  }

  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = aimAngle - halfAngle + (halfAngle * 2 * i) / steps;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    let closest = range;
    for (let s = 0; s < nearbySegs.length; s++) {
      const seg = nearbySegs[s];
      const t = raySegmentIntersect2D(ox, oz, dx, dz, seg[0], seg[1], seg[2], seg[3]);
      if (t !== null && t < closest) closest = t;
    }
    pts.push({ x: ox + dx * closest, z: oz + dz * closest });
  }
  return pts;
}

/**
 * Raytraces 360° around (ox, oz) relative to `aimAngle` and writes normalized
 * hit distances into an RGBA Uint8Array (1D texture) plus raw distances in meters.
 * Bin `i` corresponds to relative angle `-PI + (2 * PI * (i + 0.5)) / rayCount`,
 * so `u = 0.5` points straight along `aimAngle` and wraps cleanly across `-PI/+PI`.
 */
export function fillRaytraced360DistancesXZ(
  ox: number,
  oz: number,
  aimAngle: number,
  maxRange: number,
  obstacles: RectObstacle[],
  outMeters: Float32Array,
  outRgba?: Uint8Array,
  visionOnly = true,
): void {
  const rayCount = outMeters.length;
  if (rayCount <= 0) return;

  const nearbySegs: [number, number, number, number][] = [];
  const pad = maxRange + 2;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.destroyed) continue;
    if (visionOnly && !o.blocksVision) continue;
    if (o.minX > ox + pad || o.maxX < ox - pad || o.minZ > oz + pad || o.maxZ < oz - pad) continue;
    for (let s = 0; s < o.segments.length; s++) {
      nearbySegs.push(o.segments[s]);
    }
  }

  const invRange = maxRange > 0.001 ? 1 / maxRange : 0;
  const twoPi = Math.PI * 2;
  for (let i = 0; i < rayCount; i++) {
    const relAng = -Math.PI + (twoPi * (i + 0.5)) / rayCount;
    const a = aimAngle + relAng;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    let closest = maxRange;
    for (let s = 0; s < nearbySegs.length; s++) {
      const seg = nearbySegs[s];
      const t = raySegmentIntersect2D(ox, oz, dx, dz, seg[0], seg[1], seg[2], seg[3]);
      if (t !== null && t < closest) closest = t;
    }
    outMeters[i] = closest;
    if (outRgba) {
      const norm = Math.max(0, Math.min(255, Math.round(closest * invRange * 255)));
      const idx = i * 4;
      outRgba[idx] = norm;
      outRgba[idx + 1] = norm;
      outRgba[idx + 2] = norm;
      outRgba[idx + 3] = 255;
    }
  }
}

/**
 * Raytraces an angular firing sector `[-halfAngle, +halfAngle]` around `aimAngle`
 * out to `maxRange` and writes hit distances in meters into `outMeters`.
 */
export function fillRaytracedSectorDistancesXZ(
  ox: number,
  oz: number,
  aimAngle: number,
  halfAngle: number,
  maxRange: number,
  obstacles: RectObstacle[],
  outMeters: Float32Array,
  visionOnly = false,
): void {
  const count = outMeters.length;
  if (count <= 0) return;

  const nearbySegs: [number, number, number, number][] = [];
  const pad = maxRange + 2;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.destroyed) continue;
    if (visionOnly && !o.blocksVision) continue;
    if (o.minX > ox + pad || o.maxX < ox - pad || o.minZ > oz + pad || o.maxZ < oz - pad) continue;
    for (let s = 0; s < o.segments.length; s++) {
      nearbySegs.push(o.segments[s]);
    }
  }

  const denom = Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const a = aimAngle - halfAngle + (halfAngle * 2 * i) / denom;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    let closest = maxRange;
    for (let s = 0; s < nearbySegs.length; s++) {
      const seg = nearbySegs[s];
      const t = raySegmentIntersect2D(ox, oz, dx, dz, seg[0], seg[1], seg[2], seg[3]);
      if (t !== null && t < closest) closest = t;
    }
    outMeters[i] = closest;
  }
}

/**
 * Smoothly rotates camera yaw to follow the player's facing angle once
 * the player looks beyond a forward deadzone cone, capped to a comfortable
 * max angular speed so looking around corners feels steady and natural.
 */
export function updateFollowCameraYaw(
  currentYaw: number,
  playerAngle: number,
  deadzoneRad: number,
  followLambda: number,
  maxSpeedRadPerSec: number,
  dt: number,
): number {
  const diff = normalizeAngle(playerAngle - currentYaw);
  const absDiff = Math.abs(diff);
  if (absDiff <= deadzoneRad) return currentYaw;

  const excess = diff - Math.sign(diff) * deadzoneRad;
  const rawStep = excess * (1 - Math.exp(-followLambda * dt));
  const maxStep = maxSpeedRadPerSec * dt;
  const clampedStep = clamp(rawStep, -maxStep, maxStep);
  return normalizeAngle(currentYaw + clampedStep);
}

/**
 * Minimap / gameplay facing authority. The 3D view does not orbit this yaw:
 * the arena group is spun instead (`arenaYawForFacing`) so the rendered
 * character stays glued to screen-up.
 */
export function touchCameraYawFromFacing(facingAngle: number): number {
  return facingAngle;
}

/**
 * Battle-royale `viewRot = -angle - PI/2` as a Three.js arena yaw.
 *
 * The touch camera stays on +Z looking toward -Z, so screen-up is scene (0, -1).
 * Rotating the arena by `facing + PI/2` maps world facing `(cos a, sin a)` onto
 * that axis. The character mesh is counter-rotated from the camera's actual
 * screen-up each frame, so it cannot yaw relative to the view.
 */
export function arenaYawForFacing(facingAngle: number): number {
  return facingAngle + Math.PI / 2;
}

/** Three.js positive-Y rotation of an XZ point (column 0 of Matrix4.makeRotationY). */
export function yawRotateXZ(x: number, z: number, yaw: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    x: x * c + z * s,
    z: -x * s + z * c,
  };
}

/**
 * Arena pivot that keeps the player at the scene origin while their facing
 * points down screen-up (-Z).
 */
export function arenaPivotForPlayer(
  px: number,
  pz: number,
  facingAngle: number,
): { x: number; z: number; yaw: number } {
  const yaw = arenaYawForFacing(facingAngle);
  const spun = yawRotateXZ(px, pz, yaw);
  return { x: -spun.x, z: -spun.z, yaw };
}

/**
 * Stick deflection with deadzone + ease-in curve.
 * exponent > 1 = finer control near centre, full speed at the rim.
 */
export function stickDeflection(
  value: number,
  deadzone: number,
  exponent = 1.45,
): number {
  const a = Math.abs(value);
  if (a <= deadzone) return 0;
  const t = (a - deadzone) / Math.max(1e-6, 1 - deadzone);
  return Math.sign(value) * Math.pow(clamp(t, 0, 1), exponent);
}

/**
 * Right-look stick: horizontal deflection (−1…1) → continuous world yaw rate.
 * Hold further from center to turn faster; deadzone keeps small jitter from turning.
 */
export function applyTouchStickWorldYaw(
  currentAngle: number,
  stickDx: number,
  dt: number,
  yawSpeedRadPerSec: number,
  deadzone: number,
  responseExponent = 1.45,
): number {
  const signed = stickDeflection(stickDx, deadzone, responseExponent);
  if (signed === 0) return currentAngle;
  // Stick right (positive dx) increases yaw so the arena turn matches finger
  // direction under the fixed screen-up camera (character stays facing up).
  return normalizeAngle(currentAngle + signed * yawSpeedRadPerSec * dt);
}

/**
 * Right-look stick vertical: finger down (positive dy) looks down (higher pitch).
 * Used for a mild view nudge around the fixed arcade pitch — not combat aim.
 */
export function applyTouchStickPitch(
  currentPitch: number,
  stickDy: number,
  dt: number,
  pitchSpeedRadPerSec: number,
  deadzone: number,
  minPitch: number,
  maxPitch: number,
  responseExponent = 1.45,
): number {
  const signed = stickDeflection(stickDy, deadzone, responseExponent);
  if (signed === 0) return currentPitch;
  return clamp(currentPitch + signed * pitchSpeedRadPerSec * dt, minPitch, maxPitch);
}

/**
 * Unit direction from muzzle to a point along the camera/reticle ray.
 * Fixes third-person shoulder-cam parallax so bullets land under the crosshair.
 */
export function aimDirectionFromMuzzleToRayPoint(
  mx: number,
  my: number,
  mz: number,
  rayOx: number,
  rayOy: number,
  rayOz: number,
  rayDx: number,
  rayDy: number,
  rayDz: number,
  aimDistance: number,
): { x: number; y: number; z: number } {
  const ax = rayOx + rayDx * aimDistance;
  const ay = rayOy + rayDy * aimDistance;
  const az = rayOz + rayDz * aimDistance;
  let vx = ax - mx;
  let vy = ay - my;
  let vz = az - mz;
  const len = Math.hypot(vx, vy, vz) || 1;
  return { x: vx / len, y: vy / len, z: vz / len };
}

/**
 * Soft sticky assist: blend current aim toward a target chest when the reticle
 * ray already passes near them. strength 0 = none, 1 = full snap.
 */
export function blendAimTowardTarget(
  aimX: number,
  aimY: number,
  aimZ: number,
  mx: number,
  my: number,
  mz: number,
  tx: number,
  ty: number,
  tz: number,
  strength: number,
): { x: number; y: number; z: number } {
  const s = clamp(strength, 0, 1);
  if (s <= 0) {
    const len = Math.hypot(aimX, aimY, aimZ) || 1;
    return { x: aimX / len, y: aimY / len, z: aimZ / len };
  }
  let txv = tx - mx;
  let tyv = ty - my;
  let tzv = tz - mz;
  const tLen = Math.hypot(txv, tyv, tzv) || 1;
  txv /= tLen;
  tyv /= tLen;
  tzv /= tLen;
  let ax = aimX * (1 - s) + txv * s;
  let ay = aimY * (1 - s) + tyv * s;
  let az = aimZ * (1 - s) + tzv * s;
  const aLen = Math.hypot(ax, ay, az) || 1;
  return { x: ax / aLen, y: ay / aLen, z: az / aLen };
}

/**
 * PUBG-style orbit camera behind the player.
 * yaw 0 faces +X; pitch 0 is horizontal, positive pitch looks down (camera rises).
 */
export function thirdPersonOrbitPose(
  px: number,
  py: number,
  pz: number,
  yaw: number,
  pitch: number,
  distance: number,
  shoulder: number,
  lookAhead: number,
  lookHeight: number,
): { camX: number; camY: number; camZ: number; lookX: number; lookY: number; lookZ: number } {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const backX = cosY * cosP;
  const backZ = sinY * cosP;
  // Screen-right relative to facing on XZ
  const rx = -sinY;
  const rz = cosY;
  return {
    camX: px - backX * distance + rx * shoulder,
    camY: py + sinP * distance,
    camZ: pz - backZ * distance + rz * shoulder,
    lookX: px + cosY * lookAhead + rx * shoulder * 0.35,
    lookY: py + lookHeight,
    lookZ: pz + sinY * lookAhead + rz * shoulder * 0.35,
  };
}

/** @deprecated Prefer applyTouchStickWorldYaw — swipe deltas felt jumpy on touch. */
export function applyTouchLookDeltaYaw(
  currentAngle: number,
  deltaPixelsX: number,
  radPerPixel: number,
): number {
  if (Math.abs(deltaPixelsX) < 0.15) return currentAngle;
  return normalizeAngle(currentAngle + deltaPixelsX * radPerPixel);
}

/**
 * Screen-relative move → world XZ velocity direction (unit-ish).
 * screenX: +right on screen, screenY: +up on screen (already flipped from touch dy).
 * Port of battle-royale `moveInputToWorld` with facing = aim.
 */
export function moveInputToWorldXZ(
  screenX: number,
  screenY: number,
  facingAngle: number,
): { x: number; z: number } {
  const fx = Math.cos(facingAngle);
  const fz = Math.sin(facingAngle);
  // Right relative to facing on XZ (same as camera-right when camYaw === facing).
  const rx = -fz;
  const rz = fx;
  return {
    x: rx * screenX + fx * screenY,
    z: rz * screenX + fz * screenY,
  };
}

/**
 * Unit aim direction from yaw (0 = +X) and elevation (positive = up).
 * Matches Three.js XZ facing used elsewhere in the sim.
 */
export function aimDirectionFromYawPitch(
  yaw: number,
  elevation: number,
): { x: number; y: number; z: number } {
  const cosE = Math.cos(elevation);
  return {
    x: Math.cos(yaw) * cosE,
    y: Math.sin(elevation),
    z: Math.sin(yaw) * cosE,
  };
}

/**
 * Arcade fixed look-down combat aim: yaw only (elevation 0).
 * Camera pitch must not tilt bullets into the ground — soft assist stays at chest height.
 */
export function resolveArcadeCombatAim(params: {
  yaw: number;
  mx: number;
  my: number;
  mz: number;
  assistTx?: number;
  assistTy?: number;
  assistTz?: number;
  assistStrength?: number;
}): { x: number; y: number; z: number } {
  let aim = aimDirectionFromYawPitch(params.yaw, 0);
  const strength = params.assistStrength ?? 0;
  if (
    strength > 0 &&
    params.assistTx !== undefined &&
    params.assistTy !== undefined &&
    params.assistTz !== undefined
  ) {
    aim = blendAimTowardTarget(
      aim.x,
      aim.y,
      aim.z,
      params.mx,
      params.my,
      params.mz,
      params.assistTx,
      params.assistTy,
      params.assistTz,
      strength,
    );
  }
  return aim;
}

/**
 * Closest distance from a point to a ray (origin + t*dir, t>=0).
 * Returns null when the point is behind the origin.
 */
export function pointToRayDistance(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  px: number,
  py: number,
  pz: number,
): { t: number; dist: number } | null {
  const vx = px - ox;
  const vy = py - oy;
  const vz = pz - oz;
  const t = vx * dx + vy * dy + vz * dz;
  if (t < 0) return null;
  const cx = ox + dx * t;
  const cy = oy + dy * t;
  const cz = oz + dz * t;
  return { t, dist: Math.hypot(px - cx, py - cy, pz - cz) };
}

/** Soldier torso hit band (metres above ground). */
export const SOLDIER_HIT_Y_MIN = 0.25;
export const SOLDIER_HIT_Y_MAX = 1.85;
export const SOLDIER_CHEST_Y = 1.15;

/**
 * True when a target chest is close enough to the aim ray for soft autofire lock.
 * `aimRadius` is metres of allowed miss at the target.
 * Also rejects rays whose closest point misses the torso height band (looking over heads).
 */
export function isTargetOnAimRay(params: {
  ox: number;
  oy: number;
  oz: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  tx: number;
  ty: number;
  tz: number;
  maxRange: number;
  aimRadius: number;
  targetRadius: number;
}): boolean {
  const hit = pointToRayDistance(
    params.ox,
    params.oy,
    params.oz,
    params.dirX,
    params.dirY,
    params.dirZ,
    params.tx,
    params.ty,
    params.tz,
  );
  if (!hit || hit.t > params.maxRange) return false;
  const closestY = params.oy + params.dirY * hit.t;
  if (closestY < SOLDIER_HIT_Y_MIN - 0.15 || closestY > SOLDIER_HIT_Y_MAX + 0.2) {
    return false;
  }
  const slack = params.aimRadius + params.targetRadius * 0.85;
  return hit.dist <= slack;
}

/** Bullet hits a standing soldier if inside horizontal radius and torso height band. */
export function bulletHitsSoldierCapsule(
  bx: number,
  by: number,
  bz: number,
  sx: number,
  sz: number,
  soldierRadius: number,
  bulletRadius = 0.26,
): boolean {
  if (by < SOLDIER_HIT_Y_MIN || by > SOLDIER_HIT_Y_MAX) return false;
  return distSq2D(bx, bz, sx, sz) < (soldierRadius + bulletRadius) ** 2;
}

/**
 * Swept soldier hit along a bullet step. Fast rounds skip a point test, so the
 * flight segment is intersected with the standing torso cylinder.
 */
export function bulletSegmentHitsSoldierCapsule(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  sx: number,
  sz: number,
  soldierRadius: number,
  bulletRadius = 0.09,
  soldierY = 0,
): { t: number; x: number; y: number; z: number } | null {
  const r = soldierRadius + bulletRadius;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const fx = x0 - sx;
  const fz = z0 - sz;
  const a = dx * dx + dz * dz;
  let tHit = 0;
  if (a < 1e-10) {
    if (fx * fx + fz * fz > r * r) return null;
  } else {
    const b = 2 * (fx * dx + fz * dz);
    const c = fx * fx + fz * fz - r * r;
    const disc = b * b - 4 * a * c;
    if (c <= 0) {
      tHit = 0;
    } else {
      if (disc < 0) return null;
      const sqrt = Math.sqrt(disc);
      const tEnter = (-b - sqrt) / (2 * a);
      const tExit = (-b + sqrt) / (2 * a);
      if (tExit < 0 || tEnter > 1) return null;
      tHit = clamp(tEnter, 0, 1);
    }
  }
  const y = y0 + (y1 - y0) * tHit;
  const localY = y - soldierY;
  if (localY < SOLDIER_HIT_Y_MIN || localY > SOLDIER_HIT_Y_MAX) {
    // Grazing the cylinder outside the torso band is a miss unless an endpoint is inside.
    const startHit = bulletHitsSoldierCapsule(x0, y0 - soldierY, z0, sx, sz, soldierRadius, bulletRadius);
    const endHit = bulletHitsSoldierCapsule(x1, y1 - soldierY, z1, sx, sz, soldierRadius, bulletRadius);
    if (!startHit && !endHit) return null;
    const t = startHit ? 0 : 1;
    return {
      t,
      x: startHit ? x0 : x1,
      y: startHit ? y0 : y1,
      z: startHit ? z0 : z1,
    };
  }
  return {
    t: tHit,
    x: x0 + dx * tHit,
    y,
    z: z0 + dz * tHit,
  };
}

/**
 * Pure darkness / fog-of-war visibility check:
 * Visible if UAV active, or within close awareness radius (with LOS),
 * or inside the flashlight main cone / soft peripheral band (with LOS).
 *
 * Peripheral band: slightly wider than the hard beam, but only at mid range —
 * catches flank threats without turning the whole yard into a spotlight.
 */
export function isPointVisibleInDarkness(params: {
  ox: number;
  oz: number;
  aimAngle: number;
  tx: number;
  tz: number;
  nearRadius: number;
  coneRange: number;
  halfConeAngle: number;
  /** Extra half-angle beyond the hard beam (default ~18% of hard cone). */
  peripheralPad?: number;
  obstacles: RectObstacle[];
  uavActive?: boolean;
}): boolean {
  if (params.uavActive) return true;
  const dx = params.tx - params.ox;
  const dz = params.tz - params.oz;
  const dist = Math.hypot(dx, dz);
  const maxR = Math.max(params.nearRadius, params.coneRange);

  if (dist > maxR) {
    return false;
  }

  if (dist <= params.nearRadius) {
    return hasLineOfSightXZ(params.ox, params.oz, params.tx, params.tz, params.obstacles, true);
  }

  if (dist > params.coneRange) {
    return false;
  }

  const angToTarget = Math.atan2(dz, dx);
  const angDiff = Math.abs(normalizeAngle(angToTarget - params.aimAngle));
  const hardHalf = params.halfConeAngle;
  const periPad = params.peripheralPad ?? hardHalf * 0.22;
  const periHalf = hardHalf + periPad;

  // Soft peripheral: only up to ~62% of cone range so edges don't light the horizon
  const inHardCone = angDiff <= hardHalf;
  const inPeripheral = !inHardCone && angDiff <= periHalf && dist <= params.coneRange * 0.62;

  if (!inHardCone && !inPeripheral) return false;
  return hasLineOfSightXZ(params.ox, params.oz, params.tx, params.tz, params.obstacles, true);
}

/** 0..1 how strongly a world point sits in personal aura / flashlight (for tracks & VFX). */
export function darknessLightFactor(params: {
  ox: number;
  oz: number;
  aimAngle: number;
  tx: number;
  tz: number;
  nearRadius: number;
  coneRange: number;
  halfConeAngle: number;
}): number {
  const dx = params.tx - params.ox;
  const dz = params.tz - params.oz;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return 1;

  const nearT = 1 - Math.min(1, dist / Math.max(0.5, params.nearRadius * 1.15));
  const near = nearT * nearT;

  const angToTarget = Math.atan2(dz, dx);
  const angDiff = Math.abs(normalizeAngle(angToTarget - params.aimAngle));
  const angT = 1 - Math.min(1, angDiff / Math.max(0.08, params.halfConeAngle * 1.15));
  const distT = 1 - Math.min(1, dist / Math.max(1, params.coneRange));
  const cone = angT * angT * distT * distT;

  return Math.max(0, Math.min(1, 1 - (1 - near) * (1 - cone)));
}

export interface DamageResult {
  hpAfter: number;
  armorAfter: number;
  appliedDamage: number;
  downedOrEliminated: boolean;
}

export function calculateDamageImpact(params: {
  hp: number;
  armor: number;
  incomingDamage: number;
  shieldActive: boolean;
  shieldReduction?: number;
  ignoreArmor?: boolean;
}): DamageResult {
  let dmg = Math.max(0, params.incomingDamage);
  if (params.shieldActive && !params.ignoreArmor) {
    const reduction = clamp(params.shieldReduction ?? 0.55, 0, 0.9);
    dmg *= 1 - reduction;
  }

  let armorAfter = params.armor;
  let hpDmg = dmg;
  if (!params.ignoreArmor && armorAfter > 0) {
    const absorbed = Math.min(armorAfter, dmg * 0.6);
    armorAfter = Math.max(0, armorAfter - absorbed);
    hpDmg = dmg - absorbed;
  }

  const hpAfter = Math.max(0, params.hp - hpDmg);
  return {
    hpAfter,
    armorAfter,
    appliedDamage: dmg,
    downedOrEliminated: hpAfter <= 0,
  };
}

export function evaluateMatchOutcome(
  units: { teamId: number; alive: boolean; isPlayer: boolean }[],
): { finished: boolean; victory: boolean; place: number } {
  const player = units.find((u) => u.isPlayer);
  const aliveTeams = new Set<number>();
  for (const u of units) {
    if (u.alive) aliveTeams.add(u.teamId);
  }
  const playerTeamAlive = aliveTeams.has(0);

  if (!player || !player.alive) {
    return {
      finished: true,
      victory: false,
      place: clamp(aliveTeams.size + (playerTeamAlive ? 0 : 1), 1, 6),
    };
  }
  if (aliveTeams.size <= 1 && playerTeamAlive) {
    return {
      finished: true,
      victory: true,
      place: 1,
    };
  }
  return {
    finished: false,
    victory: false,
    place: aliveTeams.size,
  };
}

export function makeRectObstacle(
  id: number,
  type: RectObstacle['type'],
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  opts: {
    blocksVision: boolean;
    destructible: boolean;
    hp: number;
    explosive?: boolean;
    reinforced?: boolean;
    bulletDmgMult?: number;
    blastDmgMult?: number;
    styleIndex?: number;
    serial?: string;
  },
): RectObstacle {
  const minX = x - w / 2;
  const maxX = x + w / 2;
  const minZ = z - d / 2;
  const maxZ = z + d / 2;
  return {
    id,
    type,
    x,
    z,
    w,
    d,
    h,
    minX,
    maxX,
    minZ,
    maxZ,
    blocksVision: opts.blocksVision,
    destructible: opts.destructible,
    explosive: opts.explosive,
    reinforced: opts.reinforced,
    bulletDmgMult: opts.bulletDmgMult,
    blastDmgMult: opts.blastDmgMult,
    hp: opts.hp,
    maxHp: opts.hp,
    destroyed: false,
    styleIndex: opts.styleIndex ?? 0,
    serial: opts.serial ?? '',
    segments: [
      [minX, minZ, maxX, minZ],
      [maxX, minZ, maxX, maxZ],
      [maxX, maxZ, minX, maxZ],
      [minX, maxZ, minX, minZ],
    ],
    corners: [
      [minX, minZ],
      [maxX, minZ],
      [maxX, maxZ],
      [minX, maxZ],
    ],
  };
}
