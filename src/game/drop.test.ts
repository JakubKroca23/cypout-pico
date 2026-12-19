import test from 'node:test';
import assert from 'node:assert/strict';
import { DROP_CHUTE_SINK, DROP_FREEFALL_TERMINAL, DROP_PLANE_ALT, stepChute, stepFreefall, type DropMotion } from './drop';

function motion(partial?: Partial<DropMotion>): DropMotion {
  return { x: 0, y: 90, z: 0, vx: 0, vy: 0, vz: 0, ...partial };
}

test('the opening jump starts well above the furnace skyline', () => {
  assert.ok(DROP_PLANE_ALT >= 240, `plane altitude ${DROP_PLANE_ALT}`);
});

test('freefall accelerates downward and respects terminal speed', () => {
  const m = motion();
  for (let i = 0; i < 180; i++) stepFreefall(m, 1 / 60, 0, 0);
  assert.ok(m.y < 40, `expected descent, y=${m.y}`);
  assert.ok(m.vy >= -DROP_FREEFALL_TERMINAL - 0.01);
  assert.ok(m.vy < -20);
});

test('chute sink is much slower than freefall', () => {
  const free = motion({ y: 40, vy: -28 });
  const chute = motion({ y: 40, vy: -28 });
  for (let i = 0; i < 60; i++) {
    stepFreefall(free, 1 / 60, 0, 0);
    stepChute(chute, 1 / 60, 0, 0);
  }
  assert.ok(chute.y > free.y + 8);
  assert.ok(Math.abs(chute.vy + DROP_CHUTE_SINK) < 1.2);
});

test('steer moves the jumper sideways while falling', () => {
  const m = motion();
  for (let i = 0; i < 45; i++) stepFreefall(m, 1 / 60, 1, 0);
  assert.ok(m.x > 4);
  assert.ok(Math.abs(m.z) < 0.2);
});
