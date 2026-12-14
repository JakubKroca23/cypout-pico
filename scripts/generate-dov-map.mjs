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

// Heart of Dolní oblast Vítkovice: courtyard between Vysoká pec č.1, Trafostanice & Gong
const BBOX = {
  minLon: 18.2745,
  minLat: 49.8175,
  maxLon: 18.2825,
  maxLat: 49.8218,
};
const CENTER_LAT = 49.81915;
const CENTER_LON = 18.27835;
const SCALE = 0.42; // 1 game meter ≈ 2.38 real meters (~285m real span -> 120m arena)
const HALF_ARENA = 58.5;
const CLIP_VISUAL = 68;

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

  // Circular gasometer (Gong): 3 overlapping rectangles approximating a circle
  if (kind === 'gong') {
    const r = Math.min(w, d) * 0.5;
    return [
      [r2(cx), r2(cz), r2(r * 1.38), r2(r * 1.38)],
      [r2(cx), r2(cz), r2(r * 1.86), r2(r * 0.72)],
      [r2(cx), r2(cz), r2(r * 0.72), r2(r * 1.86)],
    ];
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
  const cellSize = 3.2;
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
  if (way.id === 78540797 || /gong/i.test(name)) return { kind: 'gong', height: 11.5, label: 'Aula Gong' };
  if (way.id === 78540952 || /vysoká pec/i.test(name))
    return { kind: 'blast_furnace', height: 15.0, label: 'Vysoká pec č. 1' };
  if (way.id === 242013755 || way.tags?.man_made === 'water_tower' || /vodárenská/i.test(name))
    return { kind: 'water_tower', height: 12.5, label: 'Vodárenská věž' };
  if (way.id === 78540844 || /trafostanice/i.test(name))
    return { kind: 'substation', height: 5.8, label: 'Trafostanice' };
  const levels = parseFloat(way.tags?.['building:levels'] || '');
  const h = Number.isFinite(levels) ? Math.min(12, Math.max(4.5, levels * 3.1)) : 5.6;
  return { kind: 'industrial', height: r2(h), label: name || 'Průmyslová hala' };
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
  const buildings = [];
  const roads = [];
  const railways = [];
  const pipelines = [];

  for (const w of ways) {
    const rawPts = (w.nodes || [])
      .map((id) => nodes.get(id))
      .filter(Boolean)
      .map((n) => project(n.lat, n.lon));
    if (rawPts.length < 2) continue;

    // 1. Buildings
    if (w.tags.building) {
      const poly = simplifyClosedPoly(rawPts, w.id === 78540797 ? 2.2 : 1.1);
      if (poly.length < 3) continue;
      const xs = poly.map((p) => p[0]);
      const zs = poly.map((p) => p[1]);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minZ = Math.min(...zs);
      const maxZ = Math.max(...zs);
      // Keep buildings overlapping the playable arena
      if (maxX < -HALF_ARENA || minX > HALF_ARENA || maxZ < -HALF_ARENA || minZ > HALF_ARENA) continue;
      if (maxX - minX < 2.2 || maxZ - minZ < 2.2) continue;

      const { kind, height, label } = classifyBuilding(w);
      const colliders = polyToColliderRects(poly, kind, { minX, maxX, minZ, maxZ });
      if (colliders.length === 0) continue;

      buildings.push({
        id: w.id,
        kind,
        name: label,
        height,
        cx: r2((minX + maxX) / 2),
        cz: r2((minZ + maxZ) / 2),
        radius: kind === 'gong' || kind === 'water_tower' ? r2(Math.min(maxX - minX, maxZ - minZ) * 0.5) : undefined,
        polygon: poly,
        colliders,
      });
      continue;
    }

    // 2. Overhead industrial pipelines
    if (w.tags.man_made === 'pipeline') {
      const pts = simplifyPolyline(rawPts, 1.2);
      if (polylineIntersectsBox(pts, CLIP_VISUAL)) {
        pipelines.push({
          id: w.id,
          height: r2(6.4 + (pipelines.length % 3) * 0.85),
          radius: 0.52,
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

  const out = {
    meta: {
      name: 'Dolní oblast Vítkovice',
      city: 'Ostrava',
      source: 'OpenStreetMap contributors (ODbL)',
      centerLat: CENTER_LAT,
      centerLon: CENTER_LON,
      scale: SCALE,
      worldSize: 120,
      generatedAt: new Date().toISOString(),
    },
    buildings,
    roads,
    railways,
    pipelines,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2));

  const totalColliders = buildings.reduce((s, b) => s + b.colliders.length, 0);
  console.log(`Wrote ${OUT_PATH}`);
  console.log(
    `Buildings: ${buildings.length} (colliders: ${totalColliders}), Roads: ${roads.length}, Railways: ${railways.length}, Pipelines: ${pipelines.length}`,
  );
  for (const b of buildings) {
    console.log(`  - [${b.kind}] ${b.name} @ (${b.cx}, ${b.cz}) h=${b.height}m colliders=${b.colliders.length}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
