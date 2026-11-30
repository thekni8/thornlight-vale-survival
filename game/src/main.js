// Thornlight Vale boot: builds the run state, wires every module together,
// runs the fixed-step loop and the title/playing/pause/death/victory states.

import { VIEW_W, VIEW_H, WIN_DAY } from './config.js';
import { generateWorld, SPAWN, makeRng } from './world.js';
import { createPlayer, updatePlayer, selectTool } from './player.js';
import { gatherOnce, updateNodes, updatePickups, updateFloaters, highlightedNode } from './resources.js';
import { craft, eatFood, useBandage, nearCampfire } from './crafting.js';
import { placeBuilding, placementValid, updateBuildings } from './buildings.js';
import { updateCreatures, updateSpawning, playerAttack } from './creatures.js';
import { createWeather, updateWeather, phaseOf } from './weather.js';
import { createInput, clearOneShots, wasPressed } from './input.js';
import { render } from './render.js';
import { createHud, objectiveFor } from './hud.js';
import { createAudio } from './audio.js';
import { saveResult, bestText } from './storage.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas, VIEW_W, VIEW_H);

function newState() {
  const world = generateWorld();
  const state = {
    mode: 'title',
    time: 0,
    day: 1,
    cycleT: 0.14,
    onNewDay: false,
    world,
    player: createPlayer(SPAWN.x, SPAWN.y),
    buildings: [],
    creatures: [],
    pickups: [],
    effects: [],
    floaters: [],
    camera: { x: SPAWN.x - VIEW_W / 2, y: SPAWN.y - VIEW_H / 2 },
    weather: createWeather(),
    audio: createAudio(),
    input,
    rng: makeRng(987654321),
    stats: { gathered: 0, crafted: 0, built: 0, kills: 0 },
    toast: '',
    toastT: 0,
    craftOpen: false,
    buildOpen: false,
    placing: null,
    placementOk: false,
    highlight: null,
    beaconLit: false,
    spawnT: 1,
    resultSaved: false,
  };
  return state;
}

const state = newState();
const shot = new URLSearchParams(location.search).get('shot');
const shotMode = Boolean(shot);
if (shot) applyShot(state, shot);

const overlays = {
  title: document.getElementById('title-screen'),
  pause: document.getElementById('pause-screen'),
  death: document.getElementById('death-screen'),
  victory: document.getElementById('victory-screen'),
};
const deathStats = document.getElementById('death-stats');
const victoryStats = document.getElementById('victory-stats');
document.getElementById('best-line').textContent = bestText();

function toast(text, seconds = 4) {
  state.toast = text;
  state.toastT = seconds;
}

function startRun() {
  const fresh = newState();
  fresh.mode = 'playing';
  fresh.audio = state.audio;
  Object.assign(state, fresh);
  state.audio.unlock();
  toast('Gather wood, stone and fibre before dark.', 5);
}

function hotbarAction(index) {
  const p = state.player;
  if (index === 0) selectTool(p, p.tools.axe ? 'axe' : 'hands');
  else if (index === 1) { if (!selectTool(p, 'spear')) toast('Craft a spear first (needs a workbench).', 3); }
  else if (index === 2) { if (!selectTool(p, 'torch')) toast('Craft a torch first.', 3); }
  else if (index === 3) { if (!useBandage(state)) toast('No bandage, or health is full.', 3); }
  else if (index === 4) { if (!eatFood(state)) toast('No food. Gather berries or hunt.', 3); }
}

const hud = createHud(state, {
  toggleCraft: () => { state.craftOpen = !state.craftOpen; state.buildOpen = false; hud.renderPanels(); },
  toggleBuild: () => { state.buildOpen = !state.buildOpen; state.craftOpen = false; hud.renderPanels(); },
  eat: () => { if (!eatFood(state)) toast('No food. Gather berries or hunt.', 3); },
  bandage: () => { if (!useBandage(state)) toast('No bandage, or health is full.', 3); },
  pause: () => togglePause(),
  mute: () => { const m = state.audio.toggleMute(); toast(m ? 'Sound off.' : 'Sound on.', 2); },
  craft: (id) => { if (craft(state, id)) hud.renderPanels(); },
  startPlacing: (id) => { state.placing = id; state.buildOpen = false; toast('Click to place. Esc cancels.', 3); },
  hotbar: hotbarAction,
});

function togglePause() {
  if (state.mode === 'playing') state.mode = 'paused';
  else if (state.mode === 'paused') state.mode = 'playing';
}

document.getElementById('btn-start').addEventListener('click', startRun);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-restart-pause').addEventListener('click', startRun);
document.getElementById('btn-restart-death').addEventListener('click', startRun);
document.getElementById('btn-restart-victory').addEventListener('click', startRun);

function handleKeys() {
  if (wasPressed(input, 'KeyM')) {
    const m = state.audio.toggleMute();
    toast(m ? 'Sound off.' : 'Sound on.', 2);
  }
  if (state.mode === 'title') {
    if (wasPressed(input, 'Enter') || wasPressed(input, 'Space')) startRun();
    return;
  }
  if (state.mode === 'dead' || state.mode === 'victory') {
    if (wasPressed(input, 'Enter')) startRun();
    return;
  }
  if (wasPressed(input, 'Escape') || wasPressed(input, 'KeyP')) {
    if (state.placing) state.placing = null;
    else togglePause();
    return;
  }
  if (state.mode !== 'playing') return;

  if (wasPressed(input, 'KeyC')) { state.craftOpen = !state.craftOpen; state.buildOpen = false; hud.renderPanels(); }
  if (wasPressed(input, 'KeyB')) { state.buildOpen = !state.buildOpen; state.craftOpen = false; hud.renderPanels(); }
  if (wasPressed(input, 'KeyQ')) { if (!eatFood(state)) toast('No food. Gather berries or hunt.', 3); }
  if (wasPressed(input, 'KeyH')) { if (!useBandage(state)) toast('No bandage, or health is full.', 3); }
  for (let i = 1; i <= 5; i++) {
    if (wasPressed(input, `Digit${i}`)) hotbarAction(i - 1);
  }
  if (input.keys.has('gather')) {
    const result = gatherOnce(state);
    if (result) state.audio.gather();
  }
  if (wasPressed(input, 'Space')) playerAttack(state);
}

function handleMouse() {
  if (state.mode !== 'playing') return;
  if (state.placing) {
    state.placementOk = placementValid(state, state.placing, input.mouse.worldX, input.mouse.worldY);
    if (input.mouse.clicked) {
      if (placeBuilding(state, state.placing, input.mouse.worldX, input.mouse.worldY)) {
        state.placing = null;
      } else {
        toast('Cannot build there.', 2.5);
      }
    }
    return;
  }
  if (input.mouse.clicked || input.mouse.down) playerAttack(state);
}

function step(dt) {
  state.time += dt;
  // Screenshot staging holds the arranged moment still (fire still flickers
  // off state.time) so staged threats and hit flashes stay in frame.
  if (shotMode) { state.toastT = 999; return; }
  state.toastT = Math.max(0, state.toastT - dt);
  handleKeys();
  if (state.mode === 'playing') {
    updateWeather(state, dt);
    if (state.onNewDay) {
      state.onNewDay = false;
      toast(state.day >= WIN_DAY ? `Dawn of day ${state.day} — light the beacon!` : `Day ${state.day}.`, 5);
    }
    const p = state.player;
    input.mouse.worldX = input.mouse.x + state.camera.x;
    input.mouse.worldY = input.mouse.y + state.camera.y;
    updatePlayer(state, dt, input);
    state.highlight = highlightedNode(state);
    handleMouse();
    updateNodes(state, dt);
    updateSpawning(state, dt);
    updateCreatures(state, dt);
    updateBuildings(state, dt);
    updatePickups(state, dt);
    state.audio.updateFire(dt, nearCampfire(state, 200));
    if (p.dead && state.mode === 'playing') {
      state.mode = 'dead';
      state.audio.lose();
    }
  }
  updateFloaters(state, dt);
  // Camera follows the player, clamped to the vale.
  const p = state.player;
  state.camera.x = Math.max(0, Math.min(state.world.w - VIEW_W, p.x - VIEW_W / 2));
  state.camera.y = Math.max(0, Math.min(state.world.h - VIEW_H, p.y - VIEW_H / 2));
  if (state.mode !== 'playing') {
    input.mouse.worldX = input.mouse.x + state.camera.x;
    input.mouse.worldY = input.mouse.y + state.camera.y;
  }
}

function syncOverlays() {
  overlays.title.classList.toggle('visible', state.mode === 'title');
  overlays.pause.classList.toggle('visible', state.mode === 'paused');
  overlays.death.classList.toggle('visible', state.mode === 'dead');
  overlays.victory.classList.toggle('visible', state.mode === 'victory');
  if ((state.mode === 'dead' || state.mode === 'victory') && !state.resultSaved) {
    state.resultSaved = true;
    const won = state.mode === 'victory';
    saveResult({ days: state.day, won, kills: state.stats.kills });
    const line = `Survived to day ${state.day} · ${state.stats.kills} creatures felled · ${state.stats.gathered} gathered · ${state.stats.built} built`;
    deathStats.textContent = line;
    victoryStats.textContent = line;
  }
}

// Fixed-step loop: simulation at 60 Hz, render each animation frame.
const STEP = 1 / 60;
let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  acc += elapsed;
  while (acc >= STEP) {
    step(STEP);
    clearOneShots(input);
    acc -= STEP;
  }
  render(ctx, state);
  hud.update(elapsed);
  syncOverlays();
}

// Exposed for local playtesting and screenshot staging checks.
window.thornlight = { state, startRun, objectiveFor, phaseOf };

requestAnimationFrame(frame);
