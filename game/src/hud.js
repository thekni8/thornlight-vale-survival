// DOM HUD: survival bars, the day/night dial, objective line, hotbar and
// inventory counts, craft/build panels with mouse buttons, and toasts.

import { RECIPES, BUILDINGS, RESOURCE_LABEL, WIN_DAY } from './config.js';
import { phaseOf } from './weather.js';
import { costText, recipeStatus } from './crafting.js';
import { buildStatus, beaconReady } from './buildings.js';

export function objectiveFor(state) {
  const p = state.player;
  if (state.mode === 'victory') return 'Beacon lit — rescue is coming.';
  if (state.beaconLit) return 'Beacon lit — rescue is coming.';
  if (beaconReady(state)) {
    if (state.day >= WIN_DAY && state.cycleT < 0.16) return 'Light the beacon now — stand beside it!';
    return `Beacon ready. Light it at dawn on day ${WIN_DAY}.`;
  }
  const hasFire = state.buildings.some((b) => b.type === 'campfire');
  const hasBench = state.buildings.some((b) => b.type === 'workbench');
  if (state.cycleT >= 0.44 && state.cycleT < 0.97) return 'Survive the night — stay near firelight.';
  if (!p.tools.axe) return 'Gather wood, stone and fibre. Craft a stone axe (C).';
  if (!hasFire) return 'Build a campfire before dark (B).';
  if (!hasBench) return 'Build a workbench to unlock better gear (B).';
  if (!p.tools.spear) return 'Craft a thorn spear at the workbench (C).';
  return `Gather for the signal beacon. Dawn of day ${WIN_DAY} is the goal.`;
}

export function createHud(state, actions) {
  const el = (id) => document.getElementById(id);
  const hpBar = el('hp-fill');
  const hungerBar = el('hunger-fill');
  const staminaBar = el('stamina-fill');
  const hpText = el('hp-text');
  const hungerText = el('hunger-text');
  const dayText = el('day-text');
  const phaseText = el('phase-text');
  const dialHand = el('dial-hand');
  const objectiveEl = el('objective');
  const toastEl = el('toast');
  const hotbarEl = el('hotbar');
  const invEl = el('inventory');
  const craftPanel = el('craft-panel');
  const buildPanel = el('build-panel');
  const craftList = el('craft-list');
  const buildList = el('build-list');
  const hintEl = el('hint');

  el('btn-craft').addEventListener('click', () => actions.toggleCraft());
  el('btn-build').addEventListener('click', () => actions.toggleBuild());
  el('btn-eat').addEventListener('click', () => actions.eat());
  el('btn-bandage').addEventListener('click', () => actions.bandage());
  el('btn-pause').addEventListener('click', () => actions.pause());
  el('btn-mute').addEventListener('click', () => actions.mute());

  function renderPanels() {
    craftList.innerHTML = '';
    for (const recipe of RECIPES) {
      const status = recipeStatus(state, recipe);
      const row = document.createElement('div');
      row.className = 'panel-row';
      const owned = recipe.kind === 'tool' && state.player.tools[recipe.id];
      row.innerHTML = `<div class="panel-main"><span class="panel-name">${recipe.name}</span>` +
        `<span class="panel-cost">${owned ? 'Crafted' : costText(recipe.cost)}</span>` +
        `<span class="panel-blurb">${recipe.blurb}</span></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = status.why;
      btn.disabled = !status.ok;
      btn.addEventListener('click', () => actions.craft(recipe.id));
      row.appendChild(btn);
      craftList.appendChild(row);
    }
    buildList.innerHTML = '';
    for (const spec of BUILDINGS) {
      const status = buildStatus(state, spec.id);
      const row = document.createElement('div');
      row.className = 'panel-row';
      row.innerHTML = `<div class="panel-main"><span class="panel-name">${spec.name}</span>` +
        `<span class="panel-cost">${costText(spec.cost)}</span>` +
        `<span class="panel-blurb">${spec.blurb}</span></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = status.why;
      btn.disabled = !status.ok;
      btn.addEventListener('click', () => actions.startPlacing(spec.id));
      row.appendChild(btn);
      buildList.appendChild(row);
    }
  }

  const HOTBAR = [
    { key: 'axe', label: 'Axe', fallback: 'Hands' },
    { key: 'spear', label: 'Spear' },
    { key: 'torch', label: 'Torch' },
    { key: 'bandage', label: 'Bandage' },
    { key: 'food', label: 'Eat' },
  ];

  function renderHotbar() {
    hotbarEl.innerHTML = '';
    HOTBAR.forEach((slot, i) => {
      const div = document.createElement('div');
      const p = state.player;
      let label = slot.label;
      let count = '';
      let active = false;
      if (slot.key === 'axe') { label = p.tools.axe ? 'Axe' : 'Hands'; active = p.tool === 'axe' || p.tool === 'hands'; }
      if (slot.key === 'spear') { active = p.tool === 'spear'; if (!p.tools.spear) label = 'Spear —'; }
      if (slot.key === 'torch') { active = p.tool === 'torch'; if (!p.tools.torch) label = 'Torch —'; }
      if (slot.key === 'bandage') count = `×${p.inv.bandage}`;
      if (slot.key === 'food') count = `×${p.inv.cooked + p.inv.berries + p.inv.meat}`;
      div.className = `hotbar-slot${active ? ' active' : ''}`;
      div.innerHTML = `<span class="hotbar-key">${i + 1}</span><span class="hotbar-label">${label}</span><span class="hotbar-count">${count}</span>`;
      div.addEventListener('click', () => actions.hotbar(i));
      hotbarEl.appendChild(div);
    });
  }

  function renderInventory() {
    const inv = state.player.inv;
    const order = ['wood', 'stone', 'fibre', 'berries', 'meat', 'hide', 'cooked', 'bandage'];
    invEl.innerHTML = order
      .map((k) => `<span class="inv-item">${RESOURCE_LABEL[k]} <b>${inv[k]}</b></span>`)
      .join('');
  }

  let panelTimer = 0;
  let lastSignature = '';
  function panelSignature() {
    const p = state.player;
    return JSON.stringify([
      p.inv, p.tools, p.tool, p.hp > 99,
      state.buildings.length,
      state.buildings.some((b) => b.type === 'workbench'),
      state.craftOpen, state.buildOpen,
    ]);
  }
  function update(dt) {
    const p = state.player;
    hpBar.style.width = `${Math.max(0, p.hp)}%`;
    hungerBar.style.width = `${Math.max(0, p.hunger)}%`;
    staminaBar.style.width = `${Math.max(0, p.stamina)}%`;
    hpText.textContent = `Health ${Math.ceil(p.hp)}`;
    hungerText.textContent = `Hunger ${Math.ceil(p.hunger)}`;
    dayText.textContent = `Day ${state.day} of ${WIN_DAY}`;
    const weatherNote = state.weather.rain > 0.4 ? ' · Rain' : '';
    phaseText.textContent = `${phaseOf(state.cycleT)}${weatherNote}`;
    dialHand.style.transform = `rotate(${state.cycleT * 360 - 90}deg)`;
    objectiveEl.textContent = objectiveFor(state);
    toastEl.textContent = state.toastT > 0 ? state.toast : '';
    toastEl.style.opacity = state.toastT > 0 ? '1' : '0';
    hintEl.textContent = state.placing
      ? 'Click to place · Esc to cancel'
      : (state.highlight ? 'E — gather · Click — attack' : 'WASD move · E gather · C craft · B build');
    craftPanel.classList.toggle('open', state.craftOpen);
    buildPanel.classList.toggle('open', state.buildOpen);
    panelTimer -= dt;
    // Rebuild panels only when something they display actually changed, so
    // a button is never replaced under the player's cursor mid-click.
    if (panelTimer <= 0) {
      panelTimer = 0.25;
      const signature = panelSignature();
      if (signature !== lastSignature) {
        lastSignature = signature;
        renderPanels();
        renderHotbar();
        renderInventory();
      }
    }
  }

  return { update, renderPanels };
}
