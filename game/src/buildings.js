// Built structures: campfire, workbench, tent, thorn wall and the signal
// beacon — placement rules, light radii, shelter healing and the win check.

import { BUILDINGS, WIN_DAY } from './config.js';
import { canAfford, payCost, hasWorkbench } from './crafting.js';
import { healPlayer } from './player.js';

export function buildingSpec(type) {
  return BUILDINGS.find((b) => b.id === type);
}

export function buildStatus(state, type) {
  const spec = buildingSpec(type);
  if (!spec) return { ok: false, why: 'Unknown' };
  if (spec.needsWorkbench && !hasWorkbench(state)) return { ok: false, why: 'Needs workbench' };
  if (!canAfford(state.player.inv, spec.cost)) return { ok: false, why: 'Missing materials' };
  return { ok: true, why: 'Build' };
}

export function placementValid(state, type, x, y) {
  const spec = buildingSpec(type);
  const p = state.player;
  if (Math.hypot(x - p.x, y - p.y) > 240) return false;
  if (x < 70 || y < 70 || x > state.world.w - 70 || y > state.world.h - 70) return false;
  for (const n of state.world.nodes) {
    if (n.hp > 0 && Math.hypot(n.x - x, n.y - y) < spec.radius + 16) return false;
  }
  for (const b of state.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < spec.radius + b.radius + 6) return false;
  }
  return true;
}

export function placeBuilding(state, type, x, y) {
  const status = buildStatus(state, type);
  if (!status.ok) return false;
  if (!placementValid(state, type, x, y)) return false;
  const spec = buildingSpec(type);
  payCost(state.player.inv, spec.cost);
  state.buildings.push({
    type, x, y, radius: spec.radius, hp: type === 'wall' ? 60 : 999,
    lit: type === 'campfire', phase: state.time % 10,
  });
  state.stats.built += 1;
  state.audio.build();
  state.floaters.push({
    x, y: y - 30, text: spec.name, t: 0, life: 1.3, colour: '#ffd97a',
  });
  return true;
}

export function campfires(state) {
  return state.buildings.filter((b) => b.type === 'campfire' && b.lit);
}

// Firelight radius, dampened by rain. Creatures and the renderer share this.
export function fireRadius(state, fire) {
  const base = buildingSpec('campfire').light;
  return base * (1 - state.weather.rain * 0.28);
}

export function lightAt(state, x, y) {
  let light = 0;
  for (const f of campfires(state)) {
    const d = Math.hypot(f.x - x, f.y - y);
    const r = fireRadius(state, f);
    if (d < r) light = Math.max(light, 1 - d / r);
  }
  const p = state.player;
  const lanternR = p.tool === 'torch' ? 150 : 105;
  const pd = Math.hypot(p.x - x, p.y - y);
  if (pd < lanternR) light = Math.max(light, (1 - pd / lanternR) * 0.8);
  return light;
}

export function updateBuildings(state, dt) {
  const p = state.player;
  // Resting by a tent heals slowly while fed.
  for (const b of state.buildings) {
    if (b.type === 'tent' && Math.hypot(b.x - p.x, b.y - p.y) < 95 && p.hunger > 20) {
      healPlayer(p, 1.6 * dt);
    }
  }
  // Beacon: light it at dawn on day 4 (or a later dawn) to win.
  const beacon = state.buildings.find((b) => b.type === 'beacon');
  if (beacon && !state.beaconLit) {
    const dawn = state.cycleT < 0.16;
    if (state.day >= WIN_DAY && dawn && Math.hypot(beacon.x - p.x, beacon.y - p.y) < 90) {
      state.beaconLit = true;
      state.mode = 'victory';
      state.audio.win();
    }
  }
}

export function beaconReady(state) {
  return state.buildings.some((b) => b.type === 'beacon');
}
