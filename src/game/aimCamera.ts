import { clamp, normalizeAngle } from './math';

const DEG2RAD = Math.PI / 180;

/**
 * Single tunable configuration for 3D camera & aiming (touch drag + desktop pointer-lock mouse).
 */
export const AIM_CAMERA_CONFIG = {
  // 1) Screen split & floating left joystick
  screenSplitRatio: 0.5,
  joystickMaxRadiusPx: 104,
  joystickDeadzone: 0.16,

  // 2) Relative drag / mouse slop & deadzone
  touchSlopPx: 6,
  mouseDeadzonePx: 4,
  mouseIdleResetMs: 120,
  mouseMaxSpikePx: 400,

  // 3) Display-independent sensitivity & restricted vertical pitch range
  touchYawDegPerShortSide: 156,
  mouseYawDegPerThirdWidth: 90,
  pitchSensitivityRatio: 0.38,
  pitchMinRad: -8 * DEG2RAD,
  pitchMaxRad: 50 * DEG2RAD,
  defaultPitchRad: 0.42,

  // 4) Velocity acceleration (slow = precise, fast = flick)
  accelSpeedStartPxPerSec: 280,
  accelSpeedRangePxPerSec: 1600,
  accelMinMult: 0.92,
  accelMaxMult: 1.55,
  minInputDtSec: 0.004,
  maxInputDtSec: 0.05,

  // 5) Lossless carry smoothing: k = 1 - exp(-rate * dt)
  // Touch: ~90% per frame at 60 FPS (-60 * ln(0.10) ≈ 138.16)
  touchCatchupRate: 138.16,
  // Mouse: ~68% per frame at 60 FPS (-60 * ln(0.32) ≈ 68.37)
  mouseCatchupRate: 68.37,
  carrySnapEpsilonRad: 0.00002,

  // 6) Camera follow smoothing
  cameraYawSmoothRate: 6.5,
} as const;

export type AimCameraConfig = typeof AIM_CAMERA_CONFIG;
export type AimInputSource = 'touch' | 'mouse';

export interface AimCarryState {
  carryYaw: number;
  carryPitch: number;
  source: AimInputSource;
}

export interface TouchLookState {
  active: boolean;
  id: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastTimeMs: number;
  engaged: boolean;
}

export interface MouseDeadzoneState {
  engaged: boolean;
  accX: number;
  accY: number;
  lastEventMs: number;
}

/** Shortest-arc angular interpolation. */
export function lerpAngle(current: number, target: number, t: number): number {
  const diff = normalizeAngle(target - current);
  return normalizeAngle(current + diff * clamp(t, 0, 1));
}

/** Touch yaw sensitivity in rad/px derived from the shorter viewport side (~156° across min(w, h)). */
export function computeTouchBaseRadPerPx(
  viewportWidth: number,
  viewportHeight: number,
  config: AimCameraConfig = AIM_CAMERA_CONFIG,
): number {
  const shortSide = Math.max(1, Math.min(viewportWidth, viewportHeight));
  return (config.touchYawDegPerShortSide * DEG2RAD) / shortSide;
}

/** Mouse yaw sensitivity in rad/px derived from one third of viewport width (= 90°). */
export function computeMouseBaseRadPerPx(
  viewportWidth: number,
  config: AimCameraConfig = AIM_CAMERA_CONFIG,
): number {
  const thirdWidth = Math.max(1, viewportWidth / 3);
  return (config.mouseYawDegPerThirdWidth * DEG2RAD) / thirdWidth;
}

/** Speed-based aim acceleration multiplier: slow drag = 0.92x, fast flick = 1.55x. */
export function computeAimAccelMultiplier(
  deltaPx: number,
  dtSec: number,
  config: AimCameraConfig = AIM_CAMERA_CONFIG,
): number {
  const safeDt = clamp(dtSec, config.minInputDtSec, config.maxInputDtSec);
  const speed = Math.abs(deltaPx) / safeDt;
  const a = clamp(
    (speed - config.accelSpeedStartPxPerSec) / config.accelSpeedRangePxPerSec,
    0,
    1,
  );
  return config.accelMinMult + a * (config.accelMaxMult - config.accelMinMult);
}

/** Radial joystick deadzone (16% default) with smooth rescaling to [0, 1]. */
export function applyJoystickDeadzone(
  dx: number,
  dy: number,
  deadzone: number = AIM_CAMERA_CONFIG.joystickDeadzone,
): { x: number; y: number; mag: number } {
  const len = Math.hypot(dx, dy);
  if (len <= deadzone) return { x: 0, y: 0, mag: 0 };
  const rescaled = clamp((len - deadzone) / Math.max(1e-6, 1 - deadzone), 0, 1);
  const scale = rescaled / len;
  return { x: dx * scale, y: dy * scale, mag: rescaled };
}

export function createAimCarryState(): AimCarryState {
  return { carryYaw: 0, carryPitch: 0, source: 'touch' };
}

export function resetAimCarry(state: AimCarryState): void {
  state.carryYaw = 0;
  state.carryPitch = 0;
}

/**
 * Accumulates relative touch/mouse movement into the lossless carry buffer.
 */
export function accumulateAimDelta(
  state: AimCarryState,
  source: AimInputSource,
  dxPx: number,
  dyPx: number,
  dtSec: number,
  viewportWidth: number,
  viewportHeight: number,
  config: AimCameraConfig = AIM_CAMERA_CONFIG,
): void {
  const base =
    source === 'touch'
      ? computeTouchBaseRadPerPx(viewportWidth, viewportHeight, config)
      : computeMouseBaseRadPerPx(viewportWidth, config);
  const multX = computeAimAccelMultiplier(dxPx, dtSec, config);
  const multY = computeAimAccelMultiplier(dyPx, dtSec, config);
  state.carryYaw += dxPx * base * multX;
  state.carryPitch += dyPx * base * config.pitchSensitivityRatio * multY;
  state.source = source;
}

/**
 * FPS-independent lossless carry drain: applies a fraction of carry each frame
 * and retains the remainder until within `carrySnapEpsilonRad`.
 */
export function stepAimCarry(
  state: AimCarryState,
  yaw: number,
  pitch: number,
  dtSec: number,
  config: AimCameraConfig = AIM_CAMERA_CONFIG,
): { yaw: number; pitch: number } {
  const rate = state.source === 'touch' ? config.touchCatchupRate : config.mouseCatchupRate;
  const k = 1 - Math.exp(-rate * dtSec);

  let nextYaw = yaw;
  if (Math.abs(state.carryYaw) < config.carrySnapEpsilonRad) {
    nextYaw = normalizeAngle(nextYaw + state.carryYaw);
    state.carryYaw = 0;
  } else {
    const stepYaw = state.carryYaw * k;
    state.carryYaw -= stepYaw;
    nextYaw = normalizeAngle(nextYaw + stepYaw);
  }

  let nextPitch = pitch;
  if (Math.abs(state.carryPitch) < config.carrySnapEpsilonRad) {
    nextPitch = clamp(nextPitch + state.carryPitch, config.pitchMinRad, config.pitchMaxRad);
    state.carryPitch = 0;
  } else {
    const stepPitch = state.carryPitch * k;
    state.carryPitch -= stepPitch;
    const unclamped = nextPitch + stepPitch;
    nextPitch = clamp(unclamped, config.pitchMinRad, config.pitchMaxRad);
    if (unclamped !== nextPitch) {
      state.carryPitch = 0;
    }
  }

  return { yaw: nextYaw, pitch: nextPitch };
}

/** Smoothly follows player yaw with framerate-independent exponential smoothing. */
export function updateSmoothedCameraYaw(
  cameraYaw: number,
  playerYaw: number,
  dtSec: number,
  config: AimCameraConfig = AIM_CAMERA_CONFIG,
): number {
  const t = 1 - Math.exp(-config.cameraYawSmoothRate * dtSec);
  return lerpAngle(cameraYaw, playerYaw, t);
}

export function createTouchLookState(): TouchLookState {
  return {
    active: false,
    id: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTimeMs: 0,
    engaged: false,
  };
}

export function beginTouchLook(
  state: TouchLookState,
  id: number,
  clientX: number,
  clientY: number,
  nowMs: number,
): void {
  state.active = true;
  state.id = id;
  state.startX = clientX;
  state.startY = clientY;
  state.lastX = clientX;
  state.lastY = clientY;
  state.lastTimeMs = nowMs;
  state.engaged = false;
}

export function moveTouchLook(
  state: TouchLookState,
  clientX: number,
  clientY: number,
  nowMs: number,
  config: AimCameraConfig = AIM_CAMERA_CONFIG,
): { dx: number; dy: number; dtSec: number } | null {
  if (!state.active) return null;
  if (!state.engaged) {
    const dist = Math.hypot(clientX - state.startX, clientY - state.startY);
    if (dist < config.touchSlopPx) return null;
    state.engaged = true;
    state.lastX = clientX;
    state.lastY = clientY;
    state.lastTimeMs = nowMs;
    return null;
  }
  const dx = clientX - state.lastX;
  const dy = clientY - state.lastY;
  const dtSec = clamp((nowMs - state.lastTimeMs) / 1000, config.minInputDtSec, config.maxInputDtSec);
  state.lastX = clientX;
  state.lastY = clientY;
  state.lastTimeMs = nowMs;
  if (dx === 0 && dy === 0) return null;
  return { dx, dy, dtSec };
}

export function resetTouchLook(state: TouchLookState): void {
  state.active = false;
  state.id = -1;
  state.startX = 0;
  state.startY = 0;
  state.lastX = 0;
  state.lastY = 0;
  state.lastTimeMs = 0;
  state.engaged = false;
}

/** Returns true when a touch identifier is still present in the active touch list. */
export function hasTouchIdentifier(
  touches: ArrayLike<{ identifier: number }>,
  id: number,
): boolean {
  for (let i = 0; i < touches.length; i++) {
    if (touches[i].identifier === id) return true;
  }
  return false;
}

export function createMouseDeadzoneState(): MouseDeadzoneState {
  return { engaged: false, accX: 0, accY: 0, lastEventMs: 0 };
}

export function resetMouseDeadzone(state: MouseDeadzoneState): void {
  state.engaged = false;
  state.accX = 0;
  state.accY = 0;
  state.lastEventMs = 0;
}

/**
 * Processes pointer-lock `movementX/Y` with a 4 px deadzone and spike guard.
 */
export function processMouseDelta(
  state: MouseDeadzoneState,
  rawDx: number,
  rawDy: number,
  nowMs: number,
  config: AimCameraConfig = AIM_CAMERA_CONFIG,
): { dx: number; dy: number; dtSec: number } | null {
  if (
    Math.abs(rawDx) > config.mouseMaxSpikePx ||
    Math.abs(rawDy) > config.mouseMaxSpikePx
  ) {
    return null;
  }
  const elapsedMs = state.lastEventMs > 0 ? nowMs - state.lastEventMs : 16.67;
  if (elapsedMs > config.mouseIdleResetMs) {
    state.engaged = false;
    state.accX = 0;
    state.accY = 0;
  }
  const dtSec = clamp(elapsedMs / 1000, config.minInputDtSec, config.maxInputDtSec);
  state.lastEventMs = nowMs;

  if (!state.engaged) {
    state.accX += rawDx;
    state.accY += rawDy;
    const dist = Math.hypot(state.accX, state.accY);
    if (dist < config.mouseDeadzonePx) {
      return null;
    }
    state.engaged = true;
    const excess = dist - config.mouseDeadzonePx;
    if (excess <= 0) return null;
    const scale = excess / dist;
    return { dx: state.accX * scale, dy: state.accY * scale, dtSec };
  }

  if (rawDx === 0 && rawDy === 0) return null;
  return { dx: rawDx, dy: rawDy, dtSec };
}
