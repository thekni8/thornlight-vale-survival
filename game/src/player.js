// The lantern-keeper: movement, stamina, hunger and health, taking damage,
// healing, and swinging whatever tool is in hand.

import { PLAYER, TOOL_DAMAGE } from './config.js';
import { collide, inPond } from './world.js';
import { emptyInventory } from './crafting.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    hp: PLAYER.maxHp, hunger: 82, stamina: PLAYER.maxStamina,
    face: -Math.PI / 2, aim: -Math.PI / 2,
    tool: 'hands',
    tools: { axe: false, spear: false, torch: false },
    inv: emptyInventory(),
    hurtT: 0, invulnT: 0, swingT: 0, attackCd: 0, gatherCd: 0,
    walkPhase: 0, moving: false, sprinting: false, dead: false,
  };
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (p.dead) return;
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.gatherCd = Math.max(0, p.gatherCd - dt);

  let mx = 0;
  let my = 0;
  if (input.keys.has('left')) mx -= 1;
  if (input.keys.has('right')) mx += 1;
  if (input.keys.has('up')) my -= 1;
  if (input.keys.has('down')) my += 1;
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  const wantSprint = input.keys.has('sprint') && p.moving && p.stamina > 1;
  p.sprinting = wantSprint;

  let speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.speed;
  if (inPond(state.world, p.x, p.y)) speed *= 0.62;
  if (p.moving) {
    p.vx = (mx / len) * speed;
    p.vy = (my / len) * speed;
    p.walkPhase += dt * (wantSprint ? 13 : 9);
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  const next = collide(state.world, state.buildings, p.x + p.vx * dt, p.y + p.vy * dt, PLAYER.radius);
  p.x = next.x;
  p.y = next.y;

  // Aim follows the pointer; facing follows movement when not swinging.
  p.aim = Math.atan2(input.mouse.worldY - p.y, input.mouse.worldX - p.x);
  if (p.moving && p.swingT <= 0) p.face = Math.atan2(p.vy, p.vx);
  if (p.swingT > 0) p.face = p.aim;

  // Survival meters.
  p.hunger -= PLAYER.hungerDrain * dt;
  if (p.sprinting) {
    p.hunger -= PLAYER.sprintHungerDrain * dt;
    p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  } else {
    p.stamina = Math.min(PLAYER.maxStamina, p.stamina + PLAYER.staminaRegen * dt);
  }
  p.hunger = Math.max(0, Math.min(PLAYER.maxHunger, p.hunger));
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starveDamage * dt;
  } else if (p.hunger > 50 && p.hp > 0) {
    p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.fedHeal * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
  }
}

export function damagePlayer(state, amount, fromX, fromY) {
  const p = state.player;
  if (p.dead || p.invulnT > 0) return false;
  p.hp -= amount;
  p.hurtT = 0.45;
  p.invulnT = PLAYER.invulnSeconds;
  const dx = p.x - fromX;
  const dy = p.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  const next = collide(state.world, state.buildings, p.x + (dx / d) * 26, p.y + (dy / d) * 26, PLAYER.radius);
  p.x = next.x;
  p.y = next.y;
  if (p.hp <= 0) { p.hp = 0; p.dead = true; }
  return true;
}

export function healPlayer(p, amount) {
  p.hp = Math.min(PLAYER.maxHp, p.hp + amount);
}

export function feedPlayer(p, amount) {
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + amount);
}

export function toolDamage(p) {
  return TOOL_DAMAGE[p.tool] ?? TOOL_DAMAGE.hands;
}

export function selectTool(p, tool) {
  if (tool === 'hands' || p.tools[tool]) {
    p.tool = tool;
    return true;
  }
  return false;
}
