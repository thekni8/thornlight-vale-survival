// Deterministic screenshot staging. With ?shot=cover|gather|night|dawn the
// game arranges a readable survival moment — gathered stumps, built shelter,
// night threats — so each screenshot is a real render of the game's code.

import { spawnCreature } from './creatures.js';

function place(state, type, x, y, extra = {}) {
  const radius = { campfire: 20, workbench: 24, tent: 26, wall: 20, beacon: 24 }[type];
  state.buildings.push({ type, x, y, radius, hp: type === 'wall' ? 60 : 999, lit: type === 'campfire', phase: 1.5, ...extra });
}

function depleteNear(state, type, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.world.nodes) {
    if (n.type !== type) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  if (best) { best.hp = 0; best.regrowT = 9999; }
  return best;
}

function moveNodeNear(state, type, x, y, hp) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.world.nodes) {
    if (n.type !== type) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  if (best) {
    best.x = x;
    best.y = y;
    best.hp = hp;
    best.regrowT = 0;
  }
  return best;
}

function baseCamp(state) {
  const p = state.player;
  place(state, 'campfire', p.x + 70, p.y + 55);
  place(state, 'tent', p.x - 120, p.y + 40);
  place(state, 'workbench', p.x - 95, p.y - 85);
  place(state, 'wall', p.x + 150, p.y - 40);
  place(state, 'wall', p.x + 150, p.y + 30);
  p.tools.axe = true;
  p.tools.spear = true;
  p.tools.torch = true;
  p.tool = 'spear';
  p.inv.wood = 9;
  p.inv.stone = 6;
  p.inv.fibre = 5;
  p.inv.berries = 4;
  p.inv.meat = 1;
  p.inv.hide = 1;
  p.inv.cooked = 2;
  p.inv.bandage = 1;
}

export function applyShot(state, shot) {
  const p = state.player;
  state.mode = 'playing';
  if (shot === 'cover') {
    state.day = 2;
    state.cycleT = 0.47; // dusk
    p.hp = 78;
    p.hunger = 64;
    p.stamina = 80;
    baseCamp(state);
    p.aim = -0.45;
    p.face = -0.45;
    moveNodeNear(state, 'tree', p.x - 150, p.y - 120, 0); // stump: gathered
    depleteNear(state, 'tree', p.x - 150, p.y - 120);
    moveNodeNear(state, 'bush', p.x + 90, p.y - 130, 0); // picked bush
    moveNodeNear(state, 'rock', p.x + 210, p.y + 90, 2);
    state.floaters.push({ x: p.x - 150, y: p.y - 160, text: '+2 Wood', t: 0, life: 99, colour: '#ffe9a3' });
    state.floaters.push({ x: p.x + 90, y: p.y - 165, text: '+3 Berries', t: 0, life: 99, colour: '#ffe9a3' });
    const gloom = spawnCreature(state, 'gloom', p.x + 470, p.y + 150);
    gloom.flashT = 0;
    spawnCreature(state, 'wisp', p.x - 300, p.y - 180);
    state.toast = 'Gloomfangs hunt at dusk — stay near the fire.';
    state.toastT = 999;
  } else if (shot === 'gather') {
    state.day = 1;
    state.cycleT = 0.2; // bright morning
    p.hp = 96;
    p.hunger = 72;
    p.tools.axe = true;
    p.tool = 'axe';
    p.swingT = 0.18;
    p.inv.wood = 6;
    p.inv.stone = 3;
    p.inv.fibre = 4;
    p.inv.berries = 3;
    const tree = moveNodeNear(state, 'tree', p.x + 70, p.y - 10, 2);
    state.highlight = tree;
    moveNodeNear(state, 'bush', p.x - 130, p.y + 60, 3);
    moveNodeNear(state, 'rock', p.x + 160, p.y + 80, 4);
    moveNodeNear(state, 'reeds', p.x - 170, p.y - 70, 3);
    spawnCreature(state, 'bramble', p.x + 420, p.y - 210);
    state.craftOpen = true;
    state.toast = 'Gather, then craft better tools.';
    state.toastT = 999;
  } else if (shot === 'night') {
    state.day = 2;
    state.cycleT = 0.66; // deep night
    p.hp = 66;
    p.hunger = 48;
    p.stamina = 55;
    baseCamp(state);
    p.swingT = 0.2;
    const g1 = spawnCreature(state, 'gloom', p.x + 250, p.y - 60);
    g1.hp = 12;
    g1.flashT = 0.16;
    g1.vx = 120;
    spawnCreature(state, 'gloom', p.x + 330, p.y + 130);
    spawnCreature(state, 'wisp', p.x - 260, p.y - 160);
    state.effects.push({ kind: 'hit', x: g1.x, y: g1.y - 12, t: 0.05, life: 0.4, colour: '#ffd97a' });
    state.toast = 'Hold the firelight until dawn.';
    state.toastT = 999;
  } else if (shot === 'dawn') {
    state.day = 4;
    state.cycleT = 0.055; // dawn of day 4
    p.hp = 84;
    p.hunger = 58;
    baseCamp(state);
    place(state, 'beacon', p.x + 40, p.y - 150);
    state.stats = { gathered: 132, crafted: 6, built: 9, kills: 7 };
    state.beaconLit = true;
    state.mode = 'victory';
    state.weather.rain = 0.25;
    moveNodeNear(state, 'tree', p.x - 200, p.y - 60, 0);
    state.toast = 'The beacon burns. Rescue is coming.';
    state.toastT = 999;
  }
  state.camera.x = Math.max(0, Math.min(state.world.w - 1280, p.x - 640));
  state.camera.y = Math.max(0, Math.min(state.world.h - 720, p.y - 360));
  if (shot === 'gather') {
    // Keep the player and the tree below the open craft panel.
    state.camera.y = Math.max(0, state.camera.y - 150);
  }
}
