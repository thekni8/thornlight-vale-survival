// Inventory, crafting recipes, eating and bandaging, and the shared
// cost checks that both the craft panel and the build panel rely on.

import { RECIPES, RESOURCE_LABEL } from './config.js';
import { healPlayer, feedPlayer } from './player.js';

export function emptyInventory() {
  return { wood: 0, stone: 0, fibre: 0, berries: 0, meat: 0, hide: 0, cooked: 0, bandage: 0 };
}

export function costText(cost) {
  return Object.entries(cost)
    .map(([k, v]) => `${v} ${RESOURCE_LABEL[k]}`)
    .join(' · ');
}

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] ?? 0) >= v);
}

export function payCost(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
}

export function hasWorkbench(state) {
  return state.buildings.some((b) => b.type === 'workbench');
}

export function nearCampfire(state, range = 130) {
  const p = state.player;
  return state.buildings.some(
    (b) => b.type === 'campfire' && Math.hypot(b.x - p.x, b.y - p.y) < range,
  );
}

export function recipeStatus(state, recipe) {
  const p = state.player;
  if (recipe.kind === 'tool' && p.tools[recipe.id]) return { ok: false, why: 'Crafted' };
  if (recipe.needsWorkbench && !hasWorkbench(state)) return { ok: false, why: 'Needs workbench' };
  if (recipe.needsFire && !nearCampfire(state)) return { ok: false, why: 'Stand by a campfire' };
  if (!canAfford(p.inv, recipe.cost)) return { ok: false, why: 'Missing materials' };
  return { ok: true, why: 'Craft' };
}

export function craft(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  const status = recipeStatus(state, recipe);
  if (!status.ok) return false;
  const p = state.player;
  payCost(p.inv, recipe.cost);
  if (recipe.kind === 'tool') {
    p.tools[recipe.id] = true;
    if (recipe.id === 'axe' || recipe.id === 'spear') p.tool = recipe.id;
    if (recipe.id === 'torch') p.tool = 'torch';
  } else {
    p.inv[recipe.id] += 1;
  }
  state.stats.crafted += 1;
  state.floaters.push({
    x: p.x, y: p.y - 34, text: recipe.name, t: 0, life: 1.3, colour: '#ffd97a',
  });
  state.audio.craft();
  return true;
}

// Q key / Eat button: cooked food first, then berries, then raw meat.
export function eatFood(state) {
  const p = state.player;
  const menu = [
    ['cooked', 45, 6],
    ['berries', 16, 0],
    ['meat', 22, 0],
  ];
  for (const [key, hunger, hp] of menu) {
    if (p.inv[key] > 0) {
      p.inv[key] -= 1;
      feedPlayer(p, hunger);
      if (hp) healPlayer(p, hp);
      state.floaters.push({
        x: p.x, y: p.y - 32, text: `Ate ${RESOURCE_LABEL[key]}`, t: 0, life: 1.1, colour: '#bfe8a8',
      });
      state.audio.eat();
      return true;
    }
  }
  return false;
}

export function useBandage(state) {
  const p = state.player;
  if (p.inv.bandage <= 0 || p.hp >= 100) return false;
  p.inv.bandage -= 1;
  healPlayer(p, 30);
  state.floaters.push({
    x: p.x, y: p.y - 32, text: '+30 health', t: 0, life: 1.1, colour: '#bfe8a8',
  });
  state.audio.heal();
  return true;
}
