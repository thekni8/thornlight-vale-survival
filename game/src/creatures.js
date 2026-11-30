// Vale creatures: territorial daytime Bramblebacks, night-hunting
// Gloomfangs that fear firelight, and harmless Mist Wisps. Includes
// spawning by phase, melee combat resolution and loot drops.

import { CREATURES, PLAYER } from './config.js';
import { collide } from './world.js';
import { lightAt } from './buildings.js';
import { damagePlayer, toolDamage } from './player.js';
import { dropLoot } from './resources.js';
import { isNight, isDuskOrNight } from './weather.js';

export function spawnCreature(state, kind, x, y) {
  const spec = CREATURES[kind];
  const c = {
    kind, x, y, homeX: x, homeY: y,
    hp: spec.hp, maxHp: spec.hp,
    vx: 0, vy: 0, flashT: 0, atkT: 0,
    wanderA: state.time + x * 0.01, seed: (x * 13 + y * 7) % 10,
  };
  state.creatures.push(c);
  return c;
}

function edgeSpawn(state) {
  const p = state.player;
  const a = state.rng() * Math.PI * 2;
  const dist = 560 + state.rng() * 220;
  const x = Math.max(70, Math.min(state.world.w - 70, p.x + Math.cos(a) * dist));
  const y = Math.max(70, Math.min(state.world.h - 70, p.y + Math.sin(a) * dist));
  return { x, y };
}

export function updateSpawning(state, dt) {
  state.spawnT -= dt;
  if (state.spawnT > 0) return;
  state.spawnT = 2.5;
  const count = (kind) => state.creatures.filter((c) => c.kind === kind).length;
  if (!isNight(state.cycleT) && count('bramble') < 3) {
    const s = edgeSpawn(state);
    spawnCreature(state, 'bramble', s.x, s.y);
  }
  if (isDuskOrNight(state.cycleT)) {
    const want = Math.min(2 + state.day, 6);
    if (count('gloom') < want) {
      const s = edgeSpawn(state);
      spawnCreature(state, 'gloom', s.x, s.y);
      state.audio.creature();
    }
    if (count('wisp') < 2) {
      const s = edgeSpawn(state);
      spawnCreature(state, 'wisp', s.x, s.y);
    }
  }
  // Dawn drives the night hunters off.
  if (!isDuskOrNight(state.cycleT)) {
    state.creatures = state.creatures.filter((c) => c.kind === 'bramble');
  }
}

function steer(state, c, tx, ty, speed, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const d = Math.hypot(dx, dy) || 1;
  c.vx += ((dx / d) * speed - c.vx) * Math.min(1, dt * 4);
  c.vy += ((dy / d) * speed - c.vy) * Math.min(1, dt * 4);
}

export function updateCreatures(state, dt) {
  const p = state.player;
  for (const c of state.creatures) {
    const spec = CREATURES[c.kind];
    c.flashT = Math.max(0, c.flashT - dt);
    c.atkT = Math.max(0, c.atkT - dt);
    const distP = Math.hypot(p.x - c.x, p.y - c.y);
    const lit = lightAt(state, c.x, c.y);

    if (c.kind === 'bramble') {
      if (lit > 0.45) {
        steer(state, c, c.x + (c.x - p.x), c.y + (c.y - p.y), spec.speed * 1.2, dt);
      } else if (distP < spec.aggro) {
        steer(state, c, p.x, p.y, spec.speed, dt);
      } else {
        c.wanderA += dt * 0.4;
        steer(state, c, c.homeX + Math.cos(c.wanderA) * 70, c.homeY + Math.sin(c.wanderA) * 70, spec.speed * 0.35, dt);
      }
    } else if (c.kind === 'gloom') {
      // Firelight slows and deters: in bright light it circles instead of closing.
      if (lit > 0.55 && distP > 46) {
        const orbit = Math.atan2(c.y - p.y, c.x - p.x) + dt * 1.6;
        steer(state, c, p.x + Math.cos(orbit) * 190, p.y + Math.sin(orbit) * 190, spec.speed * 0.55, dt);
      } else {
        const speed = spec.speed * (lit > 0.3 ? 0.62 : 1);
        steer(state, c, p.x, p.y, speed, dt);
      }
    } else {
      // Wisp: drifts, flees light, never attacks.
      c.wanderA += dt * 0.6;
      const tx = lit > 0.25 ? c.x + (c.x - p.x) : c.x + Math.cos(c.wanderA) * 120;
      const ty = lit > 0.25 ? c.y + (c.y - p.y) : c.y + Math.sin(c.wanderA) * 120;
      steer(state, c, tx, ty, spec.speed, dt);
    }

    const next = collide(state.world, state.buildings, c.x + c.vx * dt, c.y + c.vy * dt, spec.radius);
    c.x = next.x;
    c.y = next.y;

    // Melee contact.
    if (spec.damage > 0 && distP < spec.radius + PLAYER.radius + 6 && c.atkT <= 0) {
      c.atkT = 1.0;
      if (damagePlayer(state, spec.damage, c.x, c.y)) {
        state.audio.hurt();
        state.effects.push({ kind: 'hit', x: p.x, y: p.y - 10, t: 0, life: 0.3, colour: '#e85d4a' });
      }
    }
  }
}

// Player swing: everything in the aim arc takes damage and knockback.
export function playerAttack(state) {
  const p = state.player;
  if (p.attackCd > 0) return false;
  p.attackCd = PLAYER.attackCooldown;
  p.swingT = 0.22;
  p.face = p.aim;
  state.audio.swing();
  let hitAny = false;
  for (const c of state.creatures) {
    const dx = c.x - p.x;
    const dy = c.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > PLAYER.attackRange + CREATURES[c.kind].radius) continue;
    let diff = Math.atan2(dy, dx) - p.aim;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > PLAYER.attackArc && d > 30) continue;
    hitAny = true;
    c.hp -= toolDamage(p);
    c.flashT = 0.18;
    const kb = 150;
    c.vx += (dx / (d || 1)) * kb;
    c.vy += (dy / (d || 1)) * kb;
    state.effects.push({ kind: 'hit', x: c.x, y: c.y - 12, t: 0, life: 0.28, colour: '#ffd97a' });
    state.audio.hit();
    if (c.hp <= 0) {
      dropLoot(state, c.x, c.y, CREATURES[c.kind].drops);
      state.stats.kills += 1;
      c.dead = true;
    }
  }
  state.creatures = state.creatures.filter((c) => !c.dead);
  return hitAny;
}
