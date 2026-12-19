import assert from 'node:assert/strict';
import test from 'node:test';
import { DOV_MAP_DATA, DOV_WORLD } from './maps/dovBuilder';
import { mapWorldSize } from './types';

test('Dolní Vítkovice is a 1:1 plan with the core landmarks inside the arena', () => {
  assert.equal(DOV_MAP_DATA.meta.scale, 1);
  assert.equal(mapWorldSize('dov'), DOV_WORLD);
  assert.equal(DOV_WORLD, 780);

  const byKind = (kind: string) => DOV_MAP_DATA.buildings.find((b) => b.kind === kind);
  const gong = byKind('gong');
  const furnace = byKind('blast_furnace');
  const headframe = byKind('headframe');
  const u6 = byKind('u6');
  const museum = byKind('museum');
  const hotel = byKind('hotel');
  assert.ok(gong && furnace && headframe && u6 && museum && hotel);

  for (const landmark of [gong, furnace, headframe, u6, museum, hotel]) {
    assert.ok(Math.abs(landmark!.cx) < 386, `${landmark!.name} x ${landmark!.cx}`);
    assert.ok(Math.abs(landmark!.cz) < 386, `${landmark!.name} z ${landmark!.cz}`);
    assert.ok(landmark!.colliders.length > 0, `${landmark!.name} has cover`);
  }

  // Real spacing: Gong is east of VP1 by roughly 190 m, headframe sits north of the yard.
  assert.ok(gong!.cx - furnace!.cx > 150);
  assert.ok(headframe!.cz < furnace!.cz - 140);
  assert.ok(museum!.cx > u6!.cx + 60);
  assert.ok(hotel!.cz > gong!.cz + 80);
  assert.ok((gong!.radius ?? 0) > 34 && (gong!.radius ?? 0) < 42);
  assert.ok(DOV_MAP_DATA.buildings.length >= 45);
  assert.ok(DOV_MAP_DATA.pipelines.length >= 4);
  assert.ok(DOV_MAP_DATA.railways.length >= 1);
});
