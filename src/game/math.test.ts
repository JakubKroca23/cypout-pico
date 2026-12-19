import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aimDirectionFromMuzzleToRayPoint,
  aimDirectionFromYawPitch,
  applyTouchStickPitch,
  applyTouchStickWorldYaw,
  blendAimTowardTarget,
  bulletHitsSoldierCapsule,
  bulletSegmentHitsSoldierCapsule,
  resolveArcadeCombatAim,
  calculateDamageImpact,
  computeConeRaycastPointsXZ,
  evaluateMatchOutcome,
  fillRaytraced360DistancesXZ,
  fillRaytracedSectorDistancesXZ,
  hasLineOfSightXZ,
  darknessLightFactor,
  isPointVisibleInDarkness,
  isTargetOnAimRay,
  makeRectObstacle,
  moveInputToWorldXZ,
  ballisticDamageScale,
  normalizeAngle,
  pointToRayDistance,
  raycastObstaclesXZ,
  resolveCircleRectXZ,
  arenaPivotForPlayer,
  arenaYawForFacing,
  stickDeflection,
  thirdPersonOrbitPose,
  touchCameraYawFromFacing,
  updateFollowCameraYaw,
  yawRotateXZ,
} from './math';
import { FLASHLIGHTS, rollFlashlightLevel, type FlashlightLevel } from './types';

test('flashlight loot increases night detection distance without seeing through cover', () => {
  const wall = makeRectObstacle(1, 'container', 9, 0, 2, 4, 2.8, {
    blocksVision: true, destructible: false, hp: 100,
  });
  const sees = (level: FlashlightLevel, tx: number, obstacles: typeof wall[] = []) => isPointVisibleInDarkness({
    ox: 0, oz: 0, aimAngle: 0, tx, tz: 0, nearRadius: 4.4,
    coneRange: FLASHLIGHTS[level].range, halfConeAngle: FLASHLIGHTS[level].halfCone, obstacles, uavActive: false,
  });
  assert.equal(rollFlashlightLevel(0.1), 3);
  assert.equal(rollFlashlightLevel(0.8), 2);
  assert.equal(sees(1, 17), true);
  assert.equal(sees(1, 20), false);
  assert.equal(sees(2, 20), true);
  assert.equal(sees(2, 28), false);
  assert.equal(sees(3, 28), true);
  assert.equal(sees(3, 28, [wall]), false);
});

test('360° raytracing & sector range raycast stop at obstacles and wrap cleanly', () => {
  const wall = makeRectObstacle(1, 'container', 8, 0, 2, 4, 2.8, {
    blocksVision: true, destructible: false, hp: 100,
  });
  const lowBarrier = makeRectObstacle(2, 'barrier', 5, 0, 1, 3, 1.1, {
    blocksVision: false, destructible: false, hp: 100,
  });
  const dists = new Float32Array(64);
  const rgba = new Uint8Array(64 * 4);
  fillRaytraced360DistancesXZ(0, 0, 0, 20, [wall, lowBarrier], dists, rgba, true);
  // Center bin (index 32) aims straight ahead (+X), blocked at wall.minX = 7 (ignores non-vision-blocking lowBarrier)
  assert.ok(dists[32] > 6.8 && dists[32] < 7.2, `Expected ~7m ahead, got ${dists[32]}`);
  // Rear bin (index 0) aims behind (-X), unobstructed at full 20m
  assert.equal(dists[0], 20);
  assert.equal(rgba[0], 255);
  assert.ok(rgba[32 * 4] < 100);

  // Weapon range sector (visionOnly=false) stops at lowBarrier (x=4.5)
  const sector = new Float32Array(11);
  fillRaytracedSectorDistancesXZ(0, 0, 0, 0.3, 18, [wall, lowBarrier], sector, false);
  assert.ok(sector[5] > 4.3 && sector[5] < 4.7, `Expected bullet sector hit at ~4.5m, got ${sector[5]}`);
});

test('resolveCircleRectXZ pushes overlapping circle cleanly outside obstacle', () => {
  const wall = makeRectObstacle(1, 'container', 10, 10, 4, 2, 2.8, {
    blocksVision: true,
    destructible: false,
    hp: 400,
  });
  const pos = { x: 7.7, z: 10 };
  const hit = resolveCircleRectXZ(pos, 0.7, wall);
  assert.equal(hit, true);
  assert.ok(pos.x <= wall.minX - 0.69, `Expected pos.x (${pos.x}) <= ${wall.minX - 0.7}`);
});

test('destroyed obstacles no longer block movement or line of sight', () => {
  const crate = makeRectObstacle(2, 'crate', 5, 0, 2, 2, 1.3, {
    blocksVision: true,
    destructible: true,
    hp: 60,
  });
  assert.equal(hasLineOfSightXZ(0, 0, 10, 0, [crate], true), false);
  crate.destroyed = true;
  assert.equal(hasLineOfSightXZ(0, 0, 10, 0, [crate], true), true);
  const pos = { x: 5, z: 0 };
  assert.equal(resolveCircleRectXZ(pos, 0.6, crate), false);
});

test('raycastObstaclesXZ hits closest obstacle along ray with correct normal', () => {
  const near = makeRectObstacle(1, 'barrier', 6, 0, 2, 4, 1.1, {
    blocksVision: false,
    destructible: true,
    hp: 150,
  });
  const far = makeRectObstacle(2, 'container', 14, 0, 4, 4, 2.8, {
    blocksVision: true,
    destructible: true,
    hp: 350,
  });
  const hit = raycastObstaclesXZ(0, 0, 20, 0, [far, near], false);
  assert.ok(hit);
  assert.equal(hit.obs.id, 1);
  assert.ok(Math.abs(hit.x - 5) < 0.01);
  assert.equal(hit.nx, -1);
});

test('computeConeRaycastPointsXZ clips flashlight rays against vision-blocking containers', () => {
  const container = makeRectObstacle(1, 'container', 10, 0, 2, 6, 2.8, {
    blocksVision: true,
    destructible: true,
    hp: 360,
  });
  const pts = computeConeRaycastPointsXZ(0, 0, 0, 0.3, 25, [container], 10);
  assert.equal(pts.length, 11);
  // Center ray (index 5) must stop at container minX (x = 9)
  assert.ok(Math.abs(pts[5].x - 9) < 0.05, `Expected center ray clipped at x=9, got ${pts[5].x}`);
});

test('calculateDamageImpact absorbs 60% into armor and applies class shield mitigation', () => {
  const normal = calculateDamageImpact({
    hp: 100,
    armor: 80,
    incomingDamage: 50,
    shieldActive: false,
  });
  assert.equal(normal.armorAfter, 50);
  assert.equal(normal.hpAfter, 80);
  assert.equal(normal.downedOrEliminated, false);

  // Default / Assault shield: 55% reduction -> 45 applied (27 armor, 18 hp)
  const assaultShield = calculateDamageImpact({
    hp: 100,
    armor: 80,
    incomingDamage: 100,
    shieldActive: true,
    shieldReduction: 0.55,
  });
  assert.ok(Math.abs(assaultShield.appliedDamage - 45) < 1e-6);
  assert.ok(Math.abs(assaultShield.armorAfter - 53) < 1e-6);
  assert.ok(Math.abs(assaultShield.hpAfter - 82) < 1e-6);

  // Tank fortify: 35% reduction -> 65 applied (39 armor, 26 hp)
  const tankFortify = calculateDamageImpact({
    hp: 100,
    armor: 80,
    incomingDamage: 100,
    shieldActive: true,
    shieldReduction: 0.35,
  });
  assert.ok(Math.abs(tankFortify.appliedDamage - 65) < 1e-6);
  assert.ok(Math.abs(tankFortify.armorAfter - 41) < 1e-6);
  assert.ok(Math.abs(tankFortify.hpAfter - 74) < 1e-6);
});

test('evaluateMatchOutcome detects solo BR victory when only player remains', () => {
  const win = evaluateMatchOutcome([
    { teamId: 0, alive: true, isPlayer: true },
    { teamId: 1, alive: false, isPlayer: false },
    { teamId: 2, alive: false, isPlayer: false },
  ]);
  assert.deepEqual(win, { finished: true, victory: true, place: 1 });

  const loss = evaluateMatchOutcome([
    { teamId: 0, alive: false, isPlayer: true },
    { teamId: 1, alive: true, isPlayer: false },
    { teamId: 2, alive: true, isPlayer: false },
  ]);
  assert.deepEqual(loss, { finished: true, victory: false, place: 3 });
});

test('evaluateMatchOutcome squad win when player + ally remain alone', () => {
  const win = evaluateMatchOutcome([
    { teamId: 0, alive: true, isPlayer: true },
    { teamId: 0, alive: true, isPlayer: false },
    { teamId: 1, alive: false, isPlayer: false },
  ]);
  assert.deepEqual(win, { finished: true, victory: true, place: 1 });
});

test('normalizeAngle wraps angles cleanly into [-PI, PI]', () => {
  assert.ok(Math.abs(normalizeAngle(Math.PI * 3) - Math.PI) < 1e-6 || Math.abs(normalizeAngle(Math.PI * 3) + Math.PI) < 1e-6);
  assert.ok(Math.abs(normalizeAngle(-Math.PI * 2)) < 1e-6);
});

test('updateFollowCameraYaw respects deadzone and smoothly rotates toward player angle', () => {
  // Within deadzone -> zero camera drift
  const steady = updateFollowCameraYaw(0, 0.15, 0.25, 3.0, 2.0, 0.1);
  assert.equal(steady, 0);

  // Outside deadzone -> rotates smoothly toward player angle
  const turned = updateFollowCameraYaw(0, 1.2, 0.25, 3.0, 2.0, 0.1);
  assert.ok(turned > 0 && turned <= 0.2001, `Expected smooth capped rotation, got ${turned}`);
});

test('touch camera locks to facing so aim stays screen-up while world yaws', () => {
  const facing = -Math.PI * 0.25;
  assert.equal(touchCameraYawFromFacing(facing), facing);

  // Proportional stick look: deadzone holds still; larger deflection → faster yaw
  assert.equal(applyTouchStickWorldYaw(facing, 0, 0.1, 2.05, 0.2), facing);
  assert.equal(applyTouchStickWorldYaw(facing, 0.15, 0.1, 2.05, 0.2), facing);
  const slow = applyTouchStickWorldYaw(facing, 0.45, 0.1, 2.05, 0.2);
  const fast = applyTouchStickWorldYaw(facing, 1.0, 0.1, 2.05, 0.2);
  assert.ok(normalizeAngle(slow - facing) > 0, 'stick right should increase yaw');
  assert.ok(
    Math.abs(normalizeAngle(fast - facing)) > Math.abs(normalizeAngle(slow - facing)),
    'stronger stick should turn more per frame',
  );

  // After turn, camera yaw must equal facing (screen-up lock)
  assert.equal(touchCameraYawFromFacing(slow), slow);
});

test('touch pitch stick looks up/down with deadzone and clamps', () => {
  const base = 0.28;
  assert.equal(applyTouchStickPitch(base, 0, 0.1, 1.85, 0.16, -0.42, 1.05), base);
  assert.equal(applyTouchStickPitch(base, 0.1, 0.1, 1.85, 0.16, -0.42, 1.05), base);

  const down = applyTouchStickPitch(base, 0.8, 0.1, 1.85, 0.16, -0.42, 1.05);
  assert.ok(down > base, 'finger down should increase pitch (look down)');

  const up = applyTouchStickPitch(base, -0.8, 0.1, 1.85, 0.16, -0.42, 1.05);
  assert.ok(up < base, 'finger up should decrease pitch (look up)');

  const ceiling = applyTouchStickPitch(0.7, 1, 1.0, 5, 0.1, -0.35, 0.72);
  assert.equal(ceiling, 0.72);
  const floor = applyTouchStickPitch(-0.3, -1, 1.0, 5, 0.1, -0.35, 0.72);
  assert.equal(floor, -0.35);
});

test('thirdPersonOrbitPose sits behind the player with right shoulder bias', () => {
  const pose = thirdPersonOrbitPose(0, 1.45, 0, 0, 0.0, 3.5, 0.6, 1.2, 1.3);
  // Facing +X, pitch 0 → camera on -X behind, +right (+Z) shoulder
  assert.ok(pose.camX < -3.0, `expected behind on -X, got camX=${pose.camX}`);
  assert.ok(Math.abs(pose.camY - 1.45) < 1e-6, 'horizontal pitch keeps cam height at focus Y');
  assert.ok(pose.camZ > 0.4, 'right shoulder offset should push +Z');
  assert.ok(pose.lookX > 0, 'look point should be ahead along +X');

  const pitched = thirdPersonOrbitPose(0, 1.45, 0, 0, 0.6, 3.5, 0, 1.0, 1.3);
  assert.ok(pitched.camY > pose.camY, 'positive pitch raises the camera');
  assert.ok(Math.abs(pitched.camX) < Math.abs(pose.camX), 'pitch shortens horizontal back distance');
});

test('aimDirectionFromYawPitch aims up/down and along facing', () => {
  const flat = aimDirectionFromYawPitch(0, 0);
  assert.ok(Math.abs(flat.x - 1) < 1e-9 && Math.abs(flat.y) < 1e-9 && Math.abs(flat.z) < 1e-9);

  const up = aimDirectionFromYawPitch(0, Math.PI / 2);
  assert.ok(Math.abs(up.y - 1) < 1e-9 && Math.abs(up.x) < 1e-9);

  const down = aimDirectionFromYawPitch(Math.PI / 2, -0.3);
  assert.ok(down.y < 0 && down.z > 0.9);
});

test('aimDirectionFromMuzzleToRayPoint corrects third-person parallax', () => {
  // Camera behind/right of muzzle, looking along +X; aim point should pull right of parallel.
  const aim = aimDirectionFromMuzzleToRayPoint(
    0,
    1.15,
    0,
    -4,
    2.2,
    0.8,
    1,
    0,
    0,
    20,
  );
  assert.ok(aim.x > 0.95, `forward component ${aim.x}`);
  assert.ok(aim.z > 0.02, `should bias toward ray (z=${aim.z})`);
});

test('arcade combat aim stays horizontal under steep look-down camera', () => {
  // Steep arcade cam: reticle ray dives into the ground ahead of the muzzle.
  const camPitch = 0.78;
  const dive = aimDirectionFromMuzzleToRayPoint(
    0,
    1.15,
    0,
    -3.5,
    5.4,
    0.4,
    Math.cos(camPitch),
    -Math.sin(camPitch),
    0,
    28,
  );
  assert.ok(dive.y < -0.25, `reticle-matched aim must dive (y=${dive.y})`);

  const flat = resolveArcadeCombatAim({ yaw: 0, mx: 0, my: 1.15, mz: 0 });
  assert.ok(Math.abs(flat.y) < 1e-9, `yaw-only aim must be horizontal (y=${flat.y})`);
  assert.ok(Math.abs(flat.x - 1) < 1e-9);

  const assisted = resolveArcadeCombatAim({
    yaw: 0,
    mx: 0,
    my: 1.15,
    mz: 0,
    assistTx: 10,
    assistTy: 1.15,
    assistTz: 2,
    assistStrength: 0.5,
  });
  assert.ok(Math.abs(assisted.y) < 0.05, 'chest-height assist stays near-horizontal');
  assert.ok(assisted.z > 0.05);
});

test('blendAimTowardTarget pulls aim toward chest', () => {
  const blended = blendAimTowardTarget(1, 0, 0, 0, 1.15, 0, 10, 1.15, 2, 0.5);
  assert.ok(blended.z > 0.05, 'assist should add lateral pull');
  assert.ok(Math.abs(Math.hypot(blended.x, blended.y, blended.z) - 1) < 1e-6);
});

test('stickDeflection deadzones and eases near centre', () => {
  assert.equal(stickDeflection(0.08, 0.12, 1.45), 0);
  const near = Math.abs(stickDeflection(0.35, 0.12, 1.45));
  const far = Math.abs(stickDeflection(1, 0.12, 1.45));
  assert.ok(near < 0.45, `near centre should be soft (${near})`);
  assert.ok(Math.abs(far - 1) < 1e-6);
});

test('isTargetOnAimRay soft-locks enemies near the aim ray', () => {
  const dir = aimDirectionFromYawPitch(0, 0);
  assert.equal(
    isTargetOnAimRay({
      ox: 0,
      oy: 1.15,
      oz: 0,
      dirX: dir.x,
      dirY: dir.y,
      dirZ: dir.z,
      tx: 8,
      ty: 1.15,
      tz: 0.2,
      maxRange: 20,
      aimRadius: 1.05,
      targetRadius: 0.55,
    }),
    true,
  );
  assert.equal(
    isTargetOnAimRay({
      ox: 0,
      oy: 1.15,
      oz: 0,
      dirX: dir.x,
      dirY: dir.y,
      dirZ: dir.z,
      tx: 8,
      ty: 1.15,
      tz: 4.5,
      maxRange: 20,
      aimRadius: 1.05,
      targetRadius: 0.55,
    }),
    false,
  );

  const behind = pointToRayDistance(0, 1, 0, 1, 0, 0, -2, 1, 0);
  assert.equal(behind, null);
});

test('bulletHitsSoldierCapsule uses torso height band', () => {
  assert.equal(bulletHitsSoldierCapsule(0, 1.1, 0, 0, 0, 0.55), true);
  assert.equal(bulletHitsSoldierCapsule(0, 0.05, 0, 0, 0, 0.55), false);
  assert.equal(bulletHitsSoldierCapsule(0, 2.4, 0, 0, 0, 0.55), false);
  assert.equal(bulletHitsSoldierCapsule(3, 1.1, 0, 0, 0, 0.55), false);
});

test('bulletSegmentHitsSoldierCapsule catches a fast round that skips the torso point', () => {
  // Step starts before the soldier and ends past them; neither endpoint is inside the capsule.
  const hit = bulletSegmentHitsSoldierCapsule(-4, 1.15, 0, 4, 1.15, 0, 0, 0, 0.55, 0.09);
  assert.ok(hit);
  assert.ok(Math.abs(hit!.x) < 0.7);
  assert.equal(bulletSegmentHitsSoldierCapsule(-4, 1.15, 2.4, 4, 1.15, 2.4, 0, 0, 0.55, 0.09), null);
  assert.equal(bulletSegmentHitsSoldierCapsule(-4, 3.2, 0, 4, 3.2, 0, 0, 0, 0.55, 0.09), null);
});

test('arena pivot maps facing onto screen-up and keeps the player at the origin', () => {
  const samples = [0, -Math.PI * 0.25, 1.1, Math.PI * 0.8, -2.4];
  for (const facing of samples) {
    const yaw = arenaYawForFacing(facing);
    const forward = yawRotateXZ(Math.cos(facing), Math.sin(facing), yaw);
    assert.ok(Math.abs(forward.x) < 1e-6, `facing ${facing} screen x ${forward.x}`);
    assert.ok(Math.abs(forward.z + 1) < 1e-6, `facing ${facing} screen z ${forward.z}`);

    const px = 12.5;
    const pz = -7.25;
    const pivot = arenaPivotForPlayer(px, pz, facing);
    const world = yawRotateXZ(px, pz, pivot.yaw);
    assert.ok(Math.abs(world.x + pivot.x) < 1e-6);
    assert.ok(Math.abs(world.z + pivot.z) < 1e-6);
  }

  const turned = applyTouchStickWorldYaw(-0.4, 0.8, 0.1, 2.05, 0.2);
  const stillUp = yawRotateXZ(Math.cos(turned), Math.sin(turned), arenaYawForFacing(turned));
  assert.ok(Math.abs(stillUp.x) < 1e-6 && Math.abs(stillUp.z + 1) < 1e-6);
});

test('moveInputToWorldXZ is screen-relative to facing (stick up = along aim)', () => {
  // Facing +X (angle 0): stick up → +X, stick right → +Z
  const forward = moveInputToWorldXZ(0, 1, 0);
  assert.ok(Math.abs(forward.x - 1) < 1e-9 && Math.abs(forward.z) < 1e-9);

  const strafe = moveInputToWorldXZ(1, 0, 0);
  assert.ok(Math.abs(strafe.x) < 1e-9 && Math.abs(strafe.z - 1) < 1e-9);

  // Facing +Z (angle PI/2): stick up → +Z
  const alongZ = moveInputToWorldXZ(0, 1, Math.PI / 2);
  assert.ok(Math.abs(alongZ.x) < 1e-9 && Math.abs(alongZ.z - 1) < 1e-9);
});

test('isPointVisibleInDarkness reveals inside flashlight cone or near radius and hides behind walls or in darkness', () => {
  const container = makeRectObstacle(1, 'container', 10, 0, 2, 6, 2.8, {
    blocksVision: true,
    destructible: true,
    hp: 360,
  });

  // In front inside flashlight cone, before container -> visible
  assert.equal(
    isPointVisibleInDarkness({
      ox: 0,
      oz: 0,
      aimAngle: 0,
      tx: 7,
      tz: 0,
      nearRadius: 6,
      coneRange: 24,
      halfConeAngle: 0.4,
      obstacles: [container],
    }),
    true,
  );

  // In front inside flashlight cone, BEHIND container -> hidden
  assert.equal(
    isPointVisibleInDarkness({
      ox: 0,
      oz: 0,
      aimAngle: 0,
      tx: 14,
      tz: 0,
      nearRadius: 6,
      coneRange: 24,
      halfConeAngle: 0.4,
      obstacles: [container],
    }),
    false,
  );

  // Behind player, within close awareness radius -> visible
  assert.equal(
    isPointVisibleInDarkness({
      ox: 0,
      oz: 0,
      aimAngle: 0,
      tx: -4.5,
      tz: 0,
      nearRadius: 6,
      coneRange: 24,
      halfConeAngle: 0.4,
      obstacles: [container],
    }),
    true,
  );

  // Behind player, beyond close awareness radius -> hidden in darkness
  assert.equal(
    isPointVisibleInDarkness({
      ox: 0,
      oz: 0,
      aimAngle: 0,
      tx: -11,
      tz: 0,
      nearRadius: 6,
      coneRange: 24,
      halfConeAngle: 0.4,
      obstacles: [container],
    }),
    false,
  );

  // UAV active -> visible through walls & darkness
  assert.equal(
    isPointVisibleInDarkness({
      ox: 0,
      oz: 0,
      aimAngle: 0,
      tx: 14,
      tz: 0,
      nearRadius: 6,
      coneRange: 24,
      halfConeAngle: 0.4,
      obstacles: [container],
      uavActive: true,
    }),
    true,
  );

  // Soft peripheral band catches mid-range flank inside pad, not far horizon
  assert.equal(
    isPointVisibleInDarkness({
      ox: 0,
      oz: 0,
      aimAngle: 0,
      tx: 8,
      tz: 4.2,
      nearRadius: 6,
      coneRange: 24,
      halfConeAngle: 0.4,
      peripheralPad: 0.22,
      obstacles: [],
    }),
    true,
  );
  assert.equal(
    isPointVisibleInDarkness({
      ox: 0,
      oz: 0,
      aimAngle: 0,
      tx: 18,
      tz: 9,
      nearRadius: 6,
      coneRange: 24,
      halfConeAngle: 0.4,
      peripheralPad: 0.22,
      obstacles: [],
    }),
    false,
  );
});

test('darknessLightFactor peaks near player and along aim, fades in darkness', () => {
  const near = darknessLightFactor({
    ox: 0,
    oz: 0,
    aimAngle: 0,
    tx: 1.5,
    tz: 0,
    nearRadius: 6,
    coneRange: 24,
    halfConeAngle: 0.4,
  });
  const beam = darknessLightFactor({
    ox: 0,
    oz: 0,
    aimAngle: 0,
    tx: 8,
    tz: 0,
    nearRadius: 6,
    coneRange: 24,
    halfConeAngle: 0.4,
  });
  const dark = darknessLightFactor({
    ox: 0,
    oz: 0,
    aimAngle: 0,
    tx: -14,
    tz: 0,
    nearRadius: 6,
    coneRange: 24,
    halfConeAngle: 0.4,
  });
  assert.ok(near > 0.7);
  assert.ok(beam > 0.35);
  assert.ok(dark < 0.08);
});

test('shots past effective range lose damage but the scale stays positive', () => {
  assert.equal(ballisticDamageScale(40, 320, false), 1);
  const rifleFar = ballisticDamageScale(640, 320, false);
  const shotgunFar = ballisticDamageScale(80, 40, true);
  assert.ok(rifleFar < 1 && rifleFar >= 0.28);
  assert.ok(shotgunFar < rifleFar);
  assert.ok(shotgunFar >= 0.12);
});
