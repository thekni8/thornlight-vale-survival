// Gathering: hitting resource nodes, depletion and regrowth states,
// creature drops, and the floating pickup labels that make loot readable.

import { NODE_TYPES, RESOURCE_LABEL, TOOL_GATHER } from './config.js';
import { nearestNode } from './world.js';

export function highlightedNode(state) {
  const p = state.player;
  return nearestNode(state.world, p.x, p.y, 86);
}

// One gather swing at the highlighted node. Returns a result describing
// what happened so the caller can play sounds and float labels.
export function gatherOnce(state) {
  const p = state.player;
  if (p.gatherCd > 0) return null;
  const node = highlightedNode(state);
  if (!node) return null;
  p.gatherCd = 0.34;
  p.swingT = 0.22;
  p.face = Math.atan2(node.y - p.y, node.x - p.x);
  const spec = NODE_TYPES[node.type];
  const yieldCount = TOOL_GATHER[p.tool] ?? 1;
  node.hp -= 1;
  p.inv[spec.resource] += yieldCount;
  state.stats.gathered += yieldCount;
  const depleted = node.hp <= 0;
  if (depleted) node.regrowT = spec.regrow;
  state.floaters.push({
    x: node.x, y: node.y - 26, text: `+${yieldCount} ${RESOURCE_LABEL[spec.resource]}`,
    t: 0, life: 1.1, colour: '#ffe9a3',
  });
  state.effects.push({ kind: 'spark', x: node.x, y: node.y - 8, t: 0, life: 0.3, colour: '#d8e8b0' });
  return { node, resource: spec.resource, yieldCount, depleted };
}

export function updateNodes(state, dt) {
  for (const n of state.world.nodes) {
    if (n.hp <= 0 && n.regrowT > 0) {
      n.regrowT -= dt;
      if (n.regrowT <= 0) n.hp = n.maxHp;
    }
  }
}

export function dropLoot(state, x, y, drops) {
  for (const [resource, count] of Object.entries(drops)) {
    state.pickups.push({
      x: x + (Math.sin(state.time * 7 + x) * 14), y: y + (Math.cos(state.time * 5 + y) * 10),
      resource, count, t: 0,
    });
  }
}

export function updatePickups(state, dt) {
  const p = state.player;
  const kept = [];
  for (const pk of state.pickups) {
    pk.t += dt;
    const d = Math.hypot(pk.x - p.x, pk.y - p.y);
    if (d < 70) {
      pk.x += (p.x - pk.x) * Math.min(1, dt * 6);
      pk.y += (p.y - pk.y) * Math.min(1, dt * 6);
    }
    if (d < 24) {
      p.inv[pk.resource] += pk.count;
      state.floaters.push({
        x: p.x, y: p.y - 30, text: `+${pk.count} ${RESOURCE_LABEL[pk.resource]}`,
        t: 0, life: 1.1, colour: '#bfe8a8',
      });
      state.audio.pickup();
    } else if (pk.t < 90) {
      kept.push(pk);
    }
  }
  state.pickups = kept;
}

export function updateFloaters(state, dt) {
  for (const f of state.floaters) { f.t += dt; f.y -= dt * 26; }
  state.floaters = state.floaters.filter((f) => f.t < f.life);
  for (const e of state.effects) e.t += dt;
  state.effects = state.effects.filter((e) => e.t < e.life);
}
