import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRectObstacle, raycastObstaclesFlight, raycastObstaclesXZ, resolveCircleRectXZ } from './math';
import { damageFracturedObstacle, fractureObstacle } from './destruction';

test('fractured cover keeps collision on surviving chunks and opens a hole', () => {
  const wall = makeRectObstacle(1, 'barrier', 6, 0, 4, 1.2, 1.6, {
    blocksVision: true,
    destructible: true,
    hp: 220,
  });
  fractureObstacle(wall);
  assert.ok(wall.parts && wall.parts.length > 1);

  const hit = raycastObstaclesXZ(0, 0, 12, 0, [wall], false);
  assert.ok(hit);

  // Knock out the chunks the ray actually crosses, then the same ray should pass.
  for (const part of wall.parts!) {
    if (part.minZ <= 0 && part.maxZ >= 0) {
      part.alive = false;
      part.hp = 0;
    }
  }
  const through = raycastObstaclesXZ(0, 0, 12, 0, [wall], false);
  assert.equal(through, null);

  const pos = { x: 6, z: 0 };
  assert.equal(resolveCircleRectXZ(pos, 0.35, wall), false);
});

test('bullets clear rubble that is shorter than the flight height', () => {
  const crate = makeRectObstacle(2, 'crate', 5, 0, 1.8, 1.8, 1.4, {
    blocksVision: true,
    destructible: true,
    hp: 160,
  });
  fractureObstacle(crate);
  damageFracturedObstacle(crate, 400, 5, 1.1, 0, true);
  const high = raycastObstaclesFlight(0, 0, 1.55, 10, 0, 1.55, [crate]);
  const low = raycastObstaclesFlight(0, 0, 0.22, 10, 0, 0.22, [crate]);
  if (!crate.destroyed && crate.h > 0.3) {
    assert.equal(high, null);
    assert.ok(low);
  } else {
    assert.equal(high, null);
    assert.equal(low, null);
  }
});
