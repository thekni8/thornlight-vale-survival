// Seeded world generation: the thorn-ringed vale, its resource nodes,
// decorative ground detail and the collision helpers every mover shares.

import { WORLD_W, WORLD_H, WORLD_SEED, NODE_TYPES } from './config.js';

// Small deterministic PRNG (mulberry32) so every run grows the same vale.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SPAWN = { x: WORLD_W / 2, y: WORLD_H / 2 };

function scatter(rng, count, minGap, placed) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 60) {
    guard++;
    const x = 90 + rng() * (WORLD_W - 180);
    const y = 90 + rng() * (WORLD_H - 180);
    if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < 120) continue;
    let ok = true;
    for (const p of placed) {
      if (Math.hypot(x - p.x, y - p.y) < minGap) { ok = false; break; }
    }
    if (ok) { out.push({ x, y }); placed.push({ x, y }); }
  }
  return out;
}

export function generateWorld(seed = WORLD_SEED) {
  const rng = makeRng(seed);
  const placed = [];
  const nodes = [];
  let id = 0;
  const addNodes = (type, spots) => {
    for (const s of spots) {
      nodes.push({
        id: id++, type, x: s.x, y: s.y,
        hp: NODE_TYPES[type].hp, maxHp: NODE_TYPES[type].hp,
        regrowT: 0, variant: rng(),
      });
    }
  };
  addNodes('tree', scatter(rng, 90, 70, placed));
  addNodes('rock', scatter(rng, 55, 80, placed));
  addNodes('bush', scatter(rng, 55, 65, placed));
  addNodes('reeds', scatter(rng, 50, 60, placed));

  // A starter cluster near spawn so the first minute teaches gathering.
  const starter = [
    { type: 'tree', x: SPAWN.x - 110, y: SPAWN.y - 70 },
    { type: 'rock', x: SPAWN.x + 120, y: SPAWN.y - 60 },
    { type: 'bush', x: SPAWN.x - 90, y: SPAWN.y + 95 },
    { type: 'reeds', x: SPAWN.x + 105, y: SPAWN.y + 90 },
    { type: 'tree', x: SPAWN.x + 190, y: SPAWN.y + 30 },
    { type: 'bush', x: SPAWN.x - 200, y: SPAWN.y + 10 },
  ];
  for (const s of starter) {
    nodes.push({
      id: id++, type: s.type, x: s.x, y: s.y,
      hp: NODE_TYPES[s.type].hp, maxHp: NODE_TYPES[s.type].hp,
      regrowT: 0, variant: rng(),
    });
  }

  const decor = [];
  for (let i = 0; i < 520; i++) {
    decor.push({
      kind: rng() < 0.72 ? 'grass' : (rng() < 0.6 ? 'flower' : 'patch'),
      x: 40 + rng() * (WORLD_W - 80),
      y: 40 + rng() * (WORLD_H - 80),
      s: 0.6 + rng() * 0.9,
      a: rng() * Math.PI * 2,
    });
  }
  const paths = [];
  for (let i = 0; i < 7; i++) {
    paths.push({
      x: 200 + rng() * (WORLD_W - 400),
      y: 200 + rng() * (WORLD_H - 400),
      rx: 120 + rng() * 220, ry: 40 + rng() * 70, a: rng() * Math.PI,
    });
  }
  const pond = { x: SPAWN.x - 520, y: SPAWN.y + 330, rx: 190, ry: 120 };

  return { w: WORLD_W, h: WORLD_H, nodes, decor, paths, pond, seed };
}

export function inPond(world, x, y) {
  const p = world.pond;
  const dx = (x - p.x) / p.rx;
  const dy = (y - p.y) / p.ry;
  return dx * dx + dy * dy < 1;
}

// Push a circle out of solid things: world bounds, live nodes, buildings.
// Returns the corrected position; movers call this after integrating.
export function collide(world, buildings, x, y, radius) {
  const m = 46;
  x = Math.max(m, Math.min(world.w - m, x));
  y = Math.max(m, Math.min(world.h - m, y));
  const push = (cx, cy, cr) => {
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy);
    const min = cr + radius;
    if (d > 0.001 && d < min) {
      x = cx + (dx / d) * min;
      y = cy + (dy / d) * min;
    }
  };
  for (const n of world.nodes) {
    if (n.hp > 0) push(n.x, n.y, NODE_TYPES[n.type].radius * 0.62);
  }
  for (const b of buildings) {
    if (b.type === 'campfire') continue; // you can stand by the fire
    push(b.x, b.y, b.radius * 0.8);
  }
  return { x, y };
}

export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}
