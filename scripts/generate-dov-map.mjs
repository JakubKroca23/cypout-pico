#!/usr/bin/env node
/**
 * Fetches real OpenStreetMap data for Dolní oblast Vítkovice (Ostrava)
 * and compiles a compact, offline-ready tactical map JSON for Echo Zone.
 *
 * Usage:
 *   node scripts/generate-dov-map.mjs
 *   node scripts/generate-dov-map.mjs --input /tmp/dov-core.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'src/game/maps/dovMapData.json');

// Full Dolní oblast Vítkovice visitor site plus Důl Hlubina and Hotel VP1, at 1:1.
const BBOX = {
  minLon: 18.2751,
  minLat: 49.8168,
  maxLon: 18.2851,
  maxLat: 49.8229,
};
const CENTER_LAT = 49.81974;
const CENTER_LON = 18.27916;
const SCALE = 1; // 1 game meter = 1 real meter
const WORLD_SIZE = 780;
const HALF_ARENA = 386;
const CLIP_VISUAL = 408;
// Keep the heritage yard and Hlubina, not the neighbouring rolling mill.
const SITE = { minX: -250, maxX: 392, minZ: -330, maxZ: 310 };

const M_PER_LAT = 111320;
const M_PER_LON = 111320 * Math.cos((CENTER_LAT * Math.PI) / 180);

const r2 = (n) => Math.round(n * 100) / 100;

function project(lat, lon) {
  return [r2((lon - CENTER_LON) * M_PER_LON * SCALE), r2(-(lat - CENTER_LAT) * M_PER_LAT * SCALE)];
}

function simplifyClosedPoly(pts, minDist = 1.0) {
  if (pts.length <= 4) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    const cur = pts[i];
    if (Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) >= minDist) {
      out.push(cur);
    }
  }
  if (out.length > 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(last[0] - first[0], last[1] - first[1]) < 0.3) {
      out.pop();
    }
  }
  return out;
}

function simplifyPolyline(pts, minDist = 0.9) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    const cur = pts[i];
    if (Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) >= minDist) {
      out.push(cur);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Decomposes an arbitrary 2D building polygon into a small set of axis-aligned
 * collider rectangles [cx, cz, w, d] clamped to the playable arena.
 */
function polyToColliderRects(poly, kind, bounds) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const w = maxX - minX;
  const d = maxZ - minZ;

  // Circular gasometer (Gong): horizontal slices that follow the real 72 m cylinder.
  if (kind === 'gong') {
    const r = Math.min(w, d) * 0.5;
    const slices = 8;
    const rects = [];
    for (let i = 0; i < slices; i++) {
      const z0 = -r + (i * 2 * r) / slices;
      const z1 = z0 + (2 * r) / slices;
      const zm = (z0 + z1) * 0.5;
      const half = Math.sqrt(Math.max(0, r * r - zm * zm));
      if (half < 1.2) continue;
      rects.push([r2(cx), r2(cz + zm), r2(half * 1.96), r2((z1 - z0) * 1.04)]);
    }
    return rects;
  }

  // Small circular water tower: single inscribed square
  if (kind === 'water_tower') {
    const r = Math.min(w, d) * 0.5;
    return [[r2(cx), r2(cz), r2(r * 1.65), r2(r * 1.65)]];
  }

  // Clamp sampling domain to playable arena
  const cMinX = Math.max(-HALF_ARENA, minX);
  const cMaxX = Math.min(HALF_ARENA, maxX);
  const cMinZ = Math.max(-HALF_ARENA, minZ);
  const cMaxZ = Math.min(HALF_ARENA, maxZ);
  if (cMaxX - cMinX < 1.5 || cMaxZ - cMinZ < 1.5) return [];

  // For compact buildings, check fill ratio — if > 0.78, single AABB is already faithful
  const cellSize = 4.4;
  const cols = Math.max(1, Math.round((cMaxX - cMinX) / cellSize));
  const rows = Math.max(1, Math.round((cMaxZ - cMinZ) / cellSize));
  const cw = (cMaxX - cMinX) / cols;
  const cd = (cMaxZ - cMinZ) / rows;

  const grid = Array.from({ length: rows }, () => new Array(cols).fill(false));
  let filled = 0;
  for (let r = 0; r < rows; r++) {
    const sz = cMinZ + (r + 0.5) * cd;
    for (let c = 0; c < cols; c++) {
      const sx = cMinX + (c + 0.5) * cw;
      if (pointInPoly(sx, sz, poly)) {
        grid[r][c] = true;
        filled++;
      }
    }
  }

  if (filled === 0) return [];
  const fillRatio = filled / (rows * cols);
  if (fillRatio >= 0.8 && cMaxX - cMinX <= 26 && cMaxZ - cMinZ <= 26) {
    return [[r2((cMinX + cMaxX) / 2), r2((cMinZ + cMaxZ) / 2), r2(cMaxX - cMinX), r2(cMaxZ - cMinZ)]];
  }

  // Greedy maximal rectangle packing on the boolean grid
  const used = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const rects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!grid[r][c] || used[r][c]) continue;
      let cEnd = c;
      while (cEnd + 1 < cols && grid[r][cEnd + 1] && !used[r][cEnd + 1]) cEnd++;
      let rEnd = r;
      outer: while (rEnd + 1 < rows) {
        for (let cc = c; cc <= cEnd; cc++) {
          if (!grid[rEnd + 1][cc] || used[rEnd + 1][cc]) break outer;
        }
        rEnd++;
      }
      for (let rr = r; rr <= rEnd; rr++) {
        for (let cc = c; cc <= cEnd; cc++) used[rr][cc] = true;
      }
      const x0 = cMinX + c * cw;
      const x1 = cMinX + (cEnd + 1) * cw;
      const z0 = cMinZ + r * cd;
      const z1 = cMinZ + (rEnd + 1) * cd;
      if (x1 - x0 >= 1.4 && z1 - z0 >= 1.4) {
        rects.push([r2((x0 + x1) / 2), r2((z0 + z1) / 2), r2(x1 - x0), r2(z1 - z0)]);
      }
    }
  }
  return rects;
}

function classifyBuilding(way) {
  const name = way.tags?.name || '';
  const tagged = parseFloat(way.tags?.height || '');
  if (way.id === 78540797 || /gong/i.test(name)) return { kind: 'gong', height: 28, label: 'Aula Gong' };
  if (way.id === 78540952 || /vysoká pec/i.test(name))
    return { kind: 'blast_furnace', height: 46, label: 'Vysoká pec č. 1' };
  if (way.id === 76997540 || /těžní věž/i.test(name))
    return { kind: 'headframe', height: 44, label: 'Těžní věž Hlubina' };
  if (way.id === 78540806 || /malý svět techniky|u6/i.test(name))
    return { kind: 'u6', height: Number.isFinite(tagged) ? tagged : 22, label: 'Malý svět techniky U6' };
  if (way.id === 242013755 || way.tags?.man_made === 'water_tower' || /vodárenská/i.test(name))
    return { kind: 'water_tower', height: Number.isFinite(tagged) ? tagged : 30, label: 'Vodárenská věž' };
  if (way.id === 78540844 || /trafostanice/i.test(name))
    return { kind: 'substation', height: 12, label: 'Trafostanice' };
  if (way.id === 78540988 || /velký svět techniky/i.test(name))
    return { kind: 'museum', height: Number.isFinite(tagged) ? tagged : 16, label: 'Velký svět techniky' };
  if (way.id === 78540833 || /hotel vp1|^vp1$/i.test(name) || way.tags?.tourism === 'hotel')
    return { kind: 'hotel', height: Number.isFinite(tagged) ? tagged : 22, label: 'Hotel VP1' };
  if (Number.isFinite(tagged) && tagged > 2) {
    return { kind: 'industrial', height: r2(Math.min(36, tagged)), label: name || 'Průmyslová hala' };
  }
  const levels = parseFloat(way.tags?.['building:levels'] || '');
  if (Number.isFinite(levels)) {
    return { kind: 'industrial', height: r2(Math.min(28, Math.max(6, levels * 3.3))), label: name || 'Průmyslová hala' };
  }
  const building = way.tags?.building || '';
  const fallback = building === 'warehouse' ? 9 : building === 'civic' || building === 'hotel' ? 14 : 11;
  return { kind: 'industrial', height: fallback, label: name || 'Průmyslová hala' };
}

function polylineIntersectsBox(pts, limit) {
  return pts.some(([x, z]) => Math.abs(x) <= limit && Math.abs(z) <= limit);
}

async function loadOsmJson() {
  const inputIdx = process.argv.indexOf('--input');
  if (inputIdx !== -1 && process.argv[inputIdx + 1]) {
    return JSON.parse(fs.readFileSync(process.argv[inputIdx + 1], 'utf8'));
  }
  const url = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${BBOX.minLon},${BBOX.minLat},${BBOX.maxLon},${BBOX.maxLat}`;
  console.log('Fetching OSM data:', url);
  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'echo-zone-storm-ops/1.0' },
  });
  if (!res.ok) throw new Error(`OSM API HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const osm = await loadOsmJson();
  const nodes = new Map();
  for (const el of osm.elements) {
    if (el.type === 'node') nodes.set(el.id, el);
  }

  const ways = osm.elements.filter((el) => el.type === 'way' && el.tags);
  const wayById = new Map(ways.map((w) => [w.id, w]));
  const buildings = [];
  const roads = [];
  const railways = [];
  const pipelines = [];
  const chimneys = [];
  const seenBuildings = new Set();

  const pushBuilding = (w, rawPts) => {
    if (seenBuildings.has(w.id)) return;
    const poly = simplifyClosedPoly(rawPts, w.id === 78540797 ? 2.2 : 1.1);
    if (poly.length < 3) return;
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    if (cx < SITE.minX || cx > SITE.maxX || cz < SITE.minZ || cz > SITE.maxZ) return;
    if (maxX < -CLIP_VISUAL || minX > CLIP_VISUAL || maxZ < -CLIP_VISUAL || minZ > CLIP_VISUAL) return;
    if (maxX - minX < 2.2 || maxZ - minZ < 2.2) return;

    const { kind, height, label } = classifyBuilding(w);
    const colliders = polyToColliderRects(poly, kind, { minX, maxX, minZ, maxZ });
    const overlapsArena = maxX >= -HALF_ARENA && minX <= HALF_ARENA && maxZ >= -HALF_ARENA && minZ <= HALF_ARENA;
    if (colliders.length === 0 && !overlapsArena) return;

    seenBuildings.add(w.id);
    buildings.push({
      id: w.id,
      kind,
      name: label,
      height,
      cx: r2(cx),
      cz: r2(cz),
      radius: kind === 'gong' || kind === 'water_tower' ? r2(Math.min(maxX - minX, maxZ - minZ) * 0.5) : undefined,
      polygon: poly,
      colliders,
    });
  };

  for (const w of ways) {
    const rawPts = (w.nodes || [])
      .map((id) => nodes.get(id))
      .filter(Boolean)
      .map((n) => project(n.lat, n.lon));
    if (rawPts.length < 2) continue;

    // 1. Buildings
    if (w.tags.building) {
      pushBuilding(w, rawPts);
      continue;
    }

    if (w.tags.man_made === 'chimney') {
      const xs = rawPts.map((p) => p[0]);
      const zs = rawPts.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      if (cx >= SITE.minX && cx <= SITE.maxX && cz >= SITE.minZ && cz <= SITE.maxZ) {
        const tagged = parseFloat(w.tags.height || '');
        chimneys.push({
          id: w.id,
          cx: r2(cx),
          cz: r2(cz),
          height: Number.isFinite(tagged) ? tagged : 42,
          radius: r2(Math.max(1.4, Math.min(3.2, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * 0.45))),
        });
      }
      continue;
    }

    // 2. Overhead industrial pipelines
    if (w.tags.man_made === 'pipeline') {
      const pts = simplifyPolyline(rawPts, 1.2);
      if (polylineIntersectsBox(pts, CLIP_VISUAL)) {
        pipelines.push({
          id: w.id,
          height: r2(7.4 + (pipelines.length % 3) * 0.7),
          radius: 0.95,
          points: pts,
        });
      }
      continue;
    }

    // 3. Railway tracks
    if (w.tags.railway && w.tags.railway !== 'platform') {
      const pts = simplifyPolyline(rawPts, 1.2);
      if (polylineIntersectsBox(pts, CLIP_VISUAL)) {
        railways.push(pts);
      }
      continue;
    }

    // 4. Roads & footpaths
    if (w.tags.highway) {
      const hw = w.tags.highway;
      const kind =
        hw === 'trunk' || hw === 'primary' || hw === 'secondary' || hw === 'residential'
          ? 'main'
          : hw === 'service' || hw === 'unclassified' || hw === 'track'
            ? 'service'
            : 'footway';
      const width = kind === 'main' ? 5.2 : kind === 'service' ? 3.4 : 1.9;
      const pts = simplifyPolyline(rawPts, 1.0);
      if (polylineIntersectsBox(pts, CLIP_VISUAL)) {
        roads.push({ kind, width, points: pts });
      }
    }
  }

  for (const rel of osm.elements) {
    if (rel.type !== 'relation' || !rel.tags?.building) continue;
    const outer = (rel.members || []).find((m) => m.role === 'outer' && m.type === 'way');
    if (!outer) continue;
    const way = wayById.get(outer.ref);
    if (!way) continue;
    const rawPts = (way.nodes || [])
      .map((id) => nodes.get(id))
      .filter(Boolean)
      .map((n) => project(n.lat, n.lon));
    if (rawPts.length < 3) continue;
    pushBuilding({ ...way, id: rel.id, tags: { ...way.tags, ...rel.tags } }, rawPts);
  }

  const out = {
    meta: {
      name: 'Dolní oblast Vítkovice',
      city: 'Ostrava',
      source: 'OpenStreetMap contributors (ODbL)',
      centerLat: CENTER_LAT,
      centerLon: CENTER_LON,
      scale: SCALE,
      worldSize: WORLD_SIZE,
      generatedAt: new Date().toISOString(),
    },
    buildings,
    roads,
    railways,
    pipelines,
    chimneys,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2));

  const totalColliders = buildings.reduce((s, b) => s + b.colliders.length, 0);
  console.log(`Wrote ${OUT_PATH}`);
  console.log(
    `Buildings: ${buildings.length} (colliders: ${totalColliders}), Roads: ${roads.length}, Railways: ${railways.length}, Pipelines: ${pipelines.length}, Chimneys: ${chimneys.length}`,
  );
  for (const b of buildings) {
    console.log(`  - [${b.kind}] ${b.name} @ (${b.cx}, ${b.cz}) h=${b.height}m colliders=${b.colliders.length}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
