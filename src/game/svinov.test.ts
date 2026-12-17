import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCircleRectXZ } from './math';
import { createSvinovPropObstacle, createSvinovStaticObstacles, SVINOV_MAP_DATA } from './maps/svinovBuilder';

type Point = [x: number, z: number];
const radius = 0.68;
const solids = createSvinovStaticObstacles(0);
const obstacles = [
  ...solids,
  ...SVINOV_MAP_DATA.props.map((p, i) => createSvinovPropObstacle(solids.length + i, p)),
];

function assertWalkable(...points: Point[]): void {
  for (let i = 1; i < points.length; i++) {
    const [x0, z0] = points[i - 1];
    const [x1, z1] = points[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25));
    for (let step = 0; step <= steps; step++) {
      const x = x0 + (x1 - x0) * (step / steps);
      const z = z0 + (z1 - z0) * (step / steps);
      const hit = obstacles.find((o) => resolveCircleRectXZ({ x, z }, radius, o));
      assert.ok(!hit, `blocked by ${hit?.serial ?? hit?.type} at (${x.toFixed(2)}, ${z.toFixed(2)})`);
    }
  }
}

test('both Svinov crossings connect the forecourt to all four platforms and the east side', () => {
  assertWalkable([-60, -5], [94, -5]);
  assertWalkable([-56, 32], [-36, 32], [-36, 42], [94, 42]);
  for (const { cx } of SVINOV_MAP_DATA.platforms) {
    assertWalkable([cx, -11.8], [cx, 1.8]);
    assertWalkable([cx, 37], [cx, 47]);
  }
});

test('Svinov bus shelters and the ground route below the bridges are passable', () => {
  for (const shelter of SVINOV_MAP_DATA.buildings.filter((b) => b.kind === 'shelter')) {
    assertWalkable([shelter.cx, shelter.cz - 8], [shelter.cx, shelter.cz + 8]);
  }
  assertWalkable([-54, -85], [-54, -133]);
});

test('Svinov trains block their tracks lengthwise, not an imaginary crosswise rectangle', () => {
  for (const tr of SVINOV_MAP_DATA.trains) {
    const obstacle = solids.find((o) => o.serial === tr.label);
    assert.ok(obstacle, tr.label);
    assert.ok(SVINOV_MAP_DATA.tracks.some((t) => t.x === tr.cx));
    assert.ok(resolveCircleRectXZ({ x: tr.cx, z: tr.cz + tr.w * 0.45 }, radius, obstacle));
    assert.ok(!resolveCircleRectXZ({ x: tr.cx + tr.d / 2 + 1, z: tr.cz }, radius, obstacle));
  }
});
