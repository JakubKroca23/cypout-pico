import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AIM_CAMERA_CONFIG,
  accumulateAimDelta,
  applyJoystickDeadzone,
  beginTouchLook,
  computeAimAccelMultiplier,
  computeMouseBaseRadPerPx,
  computeTouchBaseRadPerPx,
  createAimCarryState,
  createMouseDeadzoneState,
  createTouchLookState,
  hasTouchIdentifier,
  lerpAngle,
  moveTouchLook,
  processMouseDelta,
  resetAimCarry,
  stepAimCarry,
  updateSmoothedCameraYaw,
} from './aimCamera';
import { normalizeAngle } from './math';

const DEG2RAD = Math.PI / 180;

test('touch base sensitivity maps shorter viewport side to ~156 deg yaw', () => {
  const baseLandscape = computeTouchBaseRadPerPx(844, 390);
  const basePortrait = computeTouchBaseRadPerPx(390, 844);
  assert.ok(Math.abs(baseLandscape * 390 - 156 * DEG2RAD) < 1e-9);
  assert.equal(baseLandscape, basePortrait);
});

test('mouse base sensitivity maps one third of viewport width to 90 deg yaw', () => {
  const base = computeMouseBaseRadPerPx(1920);
  assert.ok(Math.abs(base * (1920 / 3) - 90 * DEG2RAD) < 1e-9);
});

test('velocity acceleration scales from 0.92x slow to 1.55x fast flick', () => {
  const slow = computeAimAccelMultiplier(2, 0.016); // 125 px/s < 280
  const atStart = computeAimAccelMultiplier(280 * 0.016, 0.016);
  const mid = computeAimAccelMultiplier((280 + 800) * 0.016, 0.016);
  const fast = computeAimAccelMultiplier(50, 0.016); // 3125 px/s > 1880

  assert.ok(Math.abs(slow - 0.92) < 1e-6);
  assert.ok(Math.abs(atStart - 0.92) < 1e-6);
  assert.ok(Math.abs(mid - (0.92 + 0.5 * (1.55 - 0.92))) < 1e-6);
  assert.ok(Math.abs(fast - 1.55) < 1e-6);
});

test('touch look slop ignores < 6 px movement and starts cleanly without jump', () => {
  const state = createTouchLookState();
  beginTouchLook(state, 1, 500, 300, 1000);

  assert.equal(moveTouchLook(state, 503, 302, 1016), null);
  assert.equal(state.engaged, false);

  // Crossing 6 px engages without emitting the initial slop jump
  assert.equal(moveTouchLook(state, 507, 300, 1032), null);
  assert.equal(state.engaged, true);

  // Subsequent drag produces exact relative delta
  const d = moveTouchLook(state, 517, 305, 1048);
  assert.ok(d);
  assert.equal(d.dx, 10);
  assert.equal(d.dy, 5);
  assert.ok(Math.abs(d.dtSec - 0.016) < 1e-6);
});

test('mouse deadzone ignores jitter <= 4 px and passes excess cleanly', () => {
  const dz = createMouseDeadzoneState();
  assert.equal(processMouseDelta(dz, 2, 1, 1000), null);
  assert.equal(processMouseDelta(dz, 1, 0, 1016), null);

  // Cumulative travel crosses 4 px -> engages and outputs excess
  const engaged = processMouseDelta(dz, 3, 0, 1032);
  assert.ok(engaged);
  assert.ok(engaged.dx > 0);

  // Once engaged, small 1 px tracking movements pass through
  const fine = processMouseDelta(dz, 1, -1, 1048);
  assert.ok(fine);
  assert.equal(fine.dx, 1);
  assert.equal(fine.dy, -1);

  // After idle reset (> 120 ms), 2 px jitter is ignored again
  assert.equal(processMouseDelta(dz, 2, 0, 1300), null);
});

test('lossless carry drains ~90% on touch and ~68% on mouse at 60 FPS with zero angle loss', () => {
  const dt60 = 1 / 60;

  const touchCarry = createAimCarryState();
  touchCarry.source = 'touch';
  touchCarry.carryYaw = 1.0;
  const t1 = stepAimCarry(touchCarry, 0, 0, dt60);
  assert.ok(Math.abs(t1.yaw - 0.9) < 0.01, `expected ~0.90, got ${t1.yaw}`);

  const mouseCarry = createAimCarryState();
  mouseCarry.source = 'mouse';
  mouseCarry.carryYaw = 1.0;
  const m1 = stepAimCarry(mouseCarry, 0, 0, dt60);
  assert.ok(Math.abs(m1.yaw - 0.68) < 0.01, `expected ~0.68, got ${m1.yaw}`);

  // Full drain conserves exact angle and zeroes below carrySnapEpsilonRad
  let yaw = m1.yaw;
  let pitch = m1.pitch;
  for (let i = 0; i < 40; i++) {
    const next = stepAimCarry(mouseCarry, yaw, pitch, dt60);
    yaw = next.yaw;
    pitch = next.pitch;
  }
  assert.equal(mouseCarry.carryYaw, 0);
  assert.ok(Math.abs(yaw - 1.0) < 1e-6);
});

test('pitch uses configured sensitivity ratio, clamps to configured min/max, and carry resets cleanly', () => {
  const carry = createAimCarryState();
  accumulateAimDelta(carry, 'touch', 100, 100, 0.016, 844, 390);
  assert.ok(Math.abs(carry.carryPitch / carry.carryYaw - AIM_CAMERA_CONFIG.pitchSensitivityRatio) < 1e-6);

  // Clamping to configured pitch limits
  carry.carryPitch = 5.0;
  const high = stepAimCarry(carry, 0, 0, 0.05);
  assert.ok(Math.abs(high.pitch - AIM_CAMERA_CONFIG.pitchMaxRad) < 1e-6);
  assert.equal(carry.carryPitch, 0);

  carry.carryPitch = -5.0;
  const low = stepAimCarry(carry, 0, 0, 0.05);
  assert.ok(Math.abs(low.pitch - AIM_CAMERA_CONFIG.pitchMinRad) < 1e-6);
  assert.equal(carry.carryPitch, 0);

  carry.carryYaw = 0.5;
  carry.carryPitch = 0.2;
  resetAimCarry(carry);
  assert.equal(carry.carryYaw, 0);
  assert.equal(carry.carryPitch, 0);
});

test('camera yaw smoothing is FPS-independent (30 vs 120 FPS) and wraps across +-PI', () => {
  let yaw30 = 0;
  for (let i = 0; i < 15; i++) {
    yaw30 = updateSmoothedCameraYaw(yaw30, 1.0, 1 / 30);
  }
  let yaw120 = 0;
  for (let i = 0; i < 60; i++) {
    yaw120 = updateSmoothedCameraYaw(yaw120, 1.0, 1 / 120);
  }
  assert.ok(Math.abs(yaw30 - yaw120) < 1e-6);

  // Shortest-arc wrap across +-PI
  const wrapped = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
  assert.ok(Math.abs(normalizeAngle(wrapped - Math.PI)) < 1e-6);
});

test('joystick deadzone applies 16% radial deadzone and rescales smoothly', () => {
  const inside = applyJoystickDeadzone(0.1, 0.1); // mag ~0.141 < 0.16
  assert.equal(inside.mag, 0);
  assert.equal(inside.x, 0);
  assert.equal(inside.y, 0);

  const edge = applyJoystickDeadzone(1, 0);
  assert.ok(Math.abs(edge.x - 1) < 1e-6);
  assert.equal(edge.y, 0);
  assert.ok(Math.abs(edge.mag - 1) < 1e-6);

  const mid = applyJoystickDeadzone(0.58, 0);
  assert.ok(Math.abs(mid.mag - (0.58 - AIM_CAMERA_CONFIG.joystickDeadzone) / (1 - AIM_CAMERA_CONFIG.joystickDeadzone)) < 1e-6);
});

test('hasTouchIdentifier accurately detects active and dropped multitouch IDs', () => {
  const activeTouches = [{ identifier: 10 }, { identifier: 22 }];
  assert.equal(hasTouchIdentifier(activeTouches, 10), true);
  assert.equal(hasTouchIdentifier(activeTouches, 22), true);
  assert.equal(hasTouchIdentifier(activeTouches, 99), false);
  assert.equal(hasTouchIdentifier([], 10), false);
});
