// Thornlight Vale — tuning constants, palette, recipes and creature stats.
// Everything the survival loop balances on lives here so the other modules
// stay about behaviour, not magic numbers.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1900;
export const WORLD_SEED = 20261130;

export const CYCLE_SECONDS = 150; // one full day/night cycle
export const WIN_DAY = 4; // light the beacon at dawn on this day

export const PLAYER = {
  radius: 16,
  speed: 172,
  sprintSpeed: 252,
  maxHp: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerDrain: 0.42, // per second
  sprintHungerDrain: 0.35,
  staminaDrain: 19,
  staminaRegen: 15,
  starveDamage: 1.3,
  fedHeal: 0.55,
  invulnSeconds: 0.85,
  gatherRange: 78,
  attackRange: 92,
  attackArc: 1.15, // radians, half-angle around the aim
  attackCooldown: 0.38,
};

export const TOOL_DAMAGE = { hands: 5, axe: 13, spear: 19 };
export const TOOL_GATHER = { hands: 1, axe: 2, spear: 1 };

export const NODE_TYPES = {
  tree: { resource: 'wood', hp: 4, radius: 17, regrow: 95, label: 'Pine tree' },
  rock: { resource: 'stone', hp: 4, radius: 18, regrow: 125, label: 'Stone outcrop' },
  bush: { resource: 'berries', hp: 3, radius: 15, regrow: 65, label: 'Berry bush' },
  reeds: { resource: 'fibre', hp: 3, radius: 13, regrow: 50, label: 'Reed bed' },
};

export const RESOURCE_LABEL = {
  wood: 'Wood',
  stone: 'Stone',
  fibre: 'Fibre',
  berries: 'Berries',
  meat: 'Meat',
  hide: 'Hide',
  cooked: 'Cooked food',
  bandage: 'Bandage',
};

export const RECIPES = [
  { id: 'axe', name: 'Stone axe', cost: { wood: 2, stone: 1, fibre: 1 }, kind: 'tool',
    blurb: 'Gathers twice as fast, hits harder.' },
  { id: 'spear', name: 'Thorn spear', cost: { wood: 3, stone: 2, fibre: 2 }, kind: 'tool',
    needsWorkbench: true, blurb: 'Long reach, heavy hits. Needs a workbench.' },
  { id: 'torch', name: 'Torch', cost: { wood: 1, fibre: 2 }, kind: 'tool',
    blurb: 'A bigger light that makes Gloomfangs hesitate.' },
  { id: 'bandage', name: 'Bandage', cost: { fibre: 2 }, kind: 'item',
    blurb: 'Restores 30 health when used.' },
  { id: 'cooked', name: 'Cooked meat', cost: { meat: 1 }, kind: 'item',
    needsFire: true, blurb: 'Cook at a campfire. Restores 45 hunger.' },
];

export const BUILDINGS = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, radius: 20,
    light: 185, blurb: 'Light, cooking and safety from the dark.' },
  { id: 'workbench', name: 'Workbench', cost: { wood: 6, stone: 2 }, radius: 24,
    blurb: 'Unlocks the spear and the signal beacon.' },
  { id: 'tent', name: 'Tent', cost: { wood: 5, fibre: 5 }, radius: 26,
    blurb: 'Rest beside it to heal slowly.' },
  { id: 'wall', name: 'Thorn wall', cost: { wood: 4 }, radius: 20,
    blurb: 'Blocks creatures. Build a ring of them.' },
  { id: 'beacon', name: 'Signal beacon', cost: { wood: 12, stone: 8, fibre: 6 }, radius: 24,
    needsWorkbench: true, blurb: 'Light it at dawn on day 4 to win.' },
];

export const CREATURES = {
  bramble: { name: 'Brambleback', hp: 34, speed: 74, damage: 8, radius: 24,
    drops: { meat: 2, hide: 1 }, aggro: 190 },
  gloom: { name: 'Gloomfang', hp: 24, speed: 118, damage: 12, radius: 19,
    drops: { meat: 1 }, aggro: 620 },
  wisp: { name: 'Mist Wisp', hp: 8, speed: 55, damage: 0, radius: 12,
    drops: { fibre: 2 }, aggro: 0 },
};

export const COLOURS = {
  grassDay: '#4d7c4a',
  grassPatch: '#578a4e',
  grassDark: '#3d6b40',
  path: '#8a7a55',
  pond: '#3d7f8f',
  pondEdge: '#6fae9e',
  thorn: '#2e2130',
  trunk: '#6b4a2f',
  pine: '#2f6b3f',
  pineLight: '#3f8a4d',
  stump: '#8a6a45',
  stone: '#9aa3a8',
  stoneDark: '#6f787e',
  bush: '#3c7a3c',
  berry: '#c93b4a',
  reed: '#7fae5a',
  flower: '#e8d06a',
  skin: '#e8b98a',
  coat: '#b4552d',
  coatDark: '#8a3d20',
  lantern: '#ffd97a',
  fireCore: '#ffe9a3',
  fireMid: '#ff9d3c',
  fireEdge: '#e85d26',
  tent: '#c9a86a',
  tentDark: '#a8894f',
  woodPlank: '#8a5f36',
  wall: '#5a4030',
  wallThorn: '#3a2a3a',
  beacon: '#7a5a38',
  bramble: '#c98a3c',
  brambleDark: '#8a5a24',
  gloom: '#6a4a9e',
  gloomDark: '#402a66',
  wisp: '#cfd8e8',
  night: '#141433',
  dusk: '#5a3a5e',
  dawn: '#e8a06a',
};
