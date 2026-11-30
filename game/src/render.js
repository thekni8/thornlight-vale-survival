// Canvas rendering: the vale ground, resource nodes with depletion states,
// built structures, creatures by silhouette, the lantern-keeper, firelight,
// rain, the minimap and edge threat indicators.

import { VIEW_W, VIEW_H, COLOURS, CREATURES } from './config.js';
import { lightLevel, darknessOf } from './weather.js';
import { fireRadius } from './buildings.js';

let lightCanvas = null;

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function groundColour(state) {
  const light = lightLevel(state.cycleT);
  if (light > 0.6) return mix(COLOURS.grassDay, COLOURS.dusk, (1 - light) * 0.4);
  return mix(COLOURS.grassDark, COLOURS.night, (0.6 - light) * 0.8);
}

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, state, cam) {
  const w = state.world;
  ctx.fillStyle = groundColour(state);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const wind = state.weather.wind;
  for (const p of w.paths) {
    ctx.fillStyle = COLOURS.path;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(p.x - cam.x, p.y - cam.y, p.rx, p.ry, p.a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Pond.
  const pond = w.pond;
  ctx.fillStyle = COLOURS.pondEdge;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx + 10, pond.ry + 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOURS.pond;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x - 30, pond.y - cam.y - 16, pond.rx * 0.4, pond.ry * 0.25, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Decor: grass tufts bend with the wind, flowers and pale patches.
  for (const d of w.decor) {
    const x = d.x - cam.x;
    const y = d.y - cam.y;
    if (x < -30 || y < -30 || x > VIEW_W + 30 || y > VIEW_H + 30) continue;
    if (d.kind === 'patch') {
      ctx.fillStyle = COLOURS.grassPatch;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(x, y, 26 * d.s, 12 * d.s, d.a, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (d.kind === 'flower') {
      circle(ctx, x, y, 3.2 * d.s, COLOURS.flower);
      circle(ctx, x + 6 * d.s, y + 3, 2.4 * d.s, '#e8a0b8');
    } else {
      ctx.strokeStyle = COLOURS.grassDark;
      ctx.lineWidth = 2;
      const bend = wind * 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3 + bend, y - 9 * d.s);
      ctx.moveTo(x + 3, y);
      ctx.lineTo(x + 4 + bend, y - 11 * d.s);
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x - 5 + bend, y - 7 * d.s);
      ctx.stroke();
    }
  }
  // Thorn boundary ring.
  ctx.strokeStyle = COLOURS.thorn;
  ctx.lineWidth = 26;
  ctx.strokeRect(20 - cam.x, 20 - cam.y, w.w - 40, w.h - 40);
  ctx.strokeStyle = '#4a3550';
  ctx.lineWidth = 3;
  for (let x = 30; x < w.w - 30; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x - cam.x, 22 - cam.y);
    ctx.lineTo(x + 10 - cam.x, 44 - cam.y);
    ctx.moveTo(x - cam.x, w.h - 22 - cam.y);
    ctx.lineTo(x + 10 - cam.x, w.h - 44 - cam.y);
    ctx.stroke();
  }
}

function drawNode(ctx, n, cam, highlighted, time) {
  const x = n.x - cam.x;
  const y = n.y - cam.y;
  if (x < -70 || y < -80 || x > VIEW_W + 70 || y > VIEW_H + 80) return;
  if (highlighted) {
    ctx.strokeStyle = '#ffe9a3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 30 + Math.sin(time * 6) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (n.type === 'tree') {
    if (n.hp <= 0) {
      ctx.fillStyle = COLOURS.stump;
      ctx.fillRect(x - 9, y - 6, 18, 12);
      circle(ctx, x, y - 6, 9, '#a8825a');
      return;
    }
    ctx.fillStyle = COLOURS.trunk;
    ctx.fillRect(x - 5, y - 4, 10, 18);
    const sway = Math.sin(time * 1.4 + n.variant * 9) * 1.5;
    circle(ctx, x + sway, y - 26, 24, COLOURS.pine);
    circle(ctx, x - 14 + sway, y - 14, 16, COLOURS.pine);
    circle(ctx, x + 14 + sway, y - 14, 16, COLOURS.pineLight);
    circle(ctx, x + sway, y - 34, 14, COLOURS.pineLight);
  } else if (n.type === 'rock') {
    ctx.fillStyle = n.hp <= 0 ? COLOURS.stoneDark : COLOURS.stone;
    ctx.beginPath();
    ctx.moveTo(x - 20, y + 10);
    ctx.lineTo(x - 10, y - 14);
    ctx.lineTo(x + 8, y - 18);
    ctx.lineTo(x + 20, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLOURS.stoneDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 10);
    ctx.lineTo(x + 2, y + 2);
    if (n.hp < n.maxHp) { ctx.moveTo(x + 8, y - 12); ctx.lineTo(x + 12, y + 4); }
    ctx.stroke();
  } else if (n.type === 'bush') {
    circle(ctx, x, y, 17, COLOURS.bush);
    circle(ctx, x - 11, y + 4, 11, COLOURS.bush);
    circle(ctx, x + 11, y + 4, 11, '#468c46');
    if (n.hp > 0) {
      const berries = 3 + Math.floor(n.hp);
      for (let i = 0; i < berries; i++) {
        const a = n.variant * 6 + i * 2.4;
        circle(ctx, x + Math.cos(a) * 10, y + Math.sin(a) * 7, 3.4, COLOURS.berry);
      }
    }
  } else {
    ctx.strokeStyle = COLOURS.reed;
    ctx.lineWidth = 3;
    const tall = n.hp > 0 ? 26 : 9;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 5, y + 8);
      ctx.lineTo(x + i * 6 + Math.sin(time * 2 + i) * 2, y + 8 - tall);
      ctx.stroke();
    }
    if (n.hp > 0) circle(ctx, x, y - tall, 3, '#c9b06a');
  }
  if (n.hp > 0 && n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 16, y - 52, 32, 5);
    ctx.fillStyle = '#ffe9a3';
    ctx.fillRect(x - 16, y - 52, 32 * (n.hp / n.maxHp), 5);
  }
}

function drawBuilding(ctx, b, state, cam) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  if (x < -90 || y < -110 || x > VIEW_W + 90 || y > VIEW_H + 90) return;
  const t = state.time + b.phase;
  if (b.type === 'campfire') {
    circle(ctx, x, y, 20, '#3a2e28');
    ctx.fillStyle = COLOURS.stoneDark;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * 19, y + Math.sin(a) * 13, 5, COLOURS.stone);
    }
    ctx.strokeStyle = COLOURS.trunk;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 5); ctx.lineTo(x + 10, y - 3);
    ctx.moveTo(x + 12, y + 5); ctx.lineTo(x - 10, y - 3);
    ctx.stroke();
    const flick = 1 + Math.sin(t * 11) * 0.14 + Math.sin(t * 23) * 0.08;
    const damp = 1 - state.weather.rain * 0.35;
    ctx.fillStyle = COLOURS.fireEdge;
    ctx.beginPath();
    ctx.ellipse(x, y - 12 * flick * damp, 11, 17 * flick * damp, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLOURS.fireMid;
    ctx.beginPath();
    ctx.ellipse(x, y - 10 * flick * damp, 7.5, 12 * flick * damp, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLOURS.fireCore;
    ctx.beginPath();
    ctx.ellipse(x, y - 7 * flick * damp, 4, 7 * flick * damp, 0, 0, Math.PI * 2);
    ctx.fill();
    // Embers drift with the wind.
    for (let i = 0; i < 5; i++) {
      const life = (t * 0.5 + i * 0.37) % 1;
      circle(ctx, x + Math.sin(i * 9 + t) * 4 + state.weather.wind * life * 26, y - 14 - life * 34, 1.8, COLOURS.fireMid);
    }
  } else if (b.type === 'workbench') {
    ctx.fillStyle = COLOURS.woodPlank;
    ctx.fillRect(x - 26, y - 8, 52, 14);
    ctx.fillRect(x - 22, y + 6, 7, 12);
    ctx.fillRect(x + 15, y + 6, 7, 12);
    ctx.fillStyle = COLOURS.stone;
    ctx.fillRect(x - 16, y - 15, 14, 7);
    ctx.strokeStyle = COLOURS.trunk;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 6, y - 14); ctx.lineTo(x + 18, y - 8);
    ctx.stroke();
  } else if (b.type === 'tent') {
    ctx.fillStyle = COLOURS.tentDark;
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 14);
    ctx.lineTo(x, y - 26);
    ctx.lineTo(x + 30, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLOURS.tent;
    ctx.beginPath();
    ctx.moveTo(x, y - 26);
    ctx.lineTo(x + 30, y + 14);
    ctx.lineTo(x, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a3520';
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 14);
    ctx.lineTo(x, y - 6);
    ctx.lineTo(x + 8, y + 14);
    ctx.closePath();
    ctx.fill();
  } else if (b.type === 'wall') {
    ctx.fillStyle = COLOURS.wall;
    ctx.fillRect(x - 22, y - 8, 44, 16);
    ctx.strokeStyle = COLOURS.wallThorn;
    ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 6, y - 6);
      ctx.lineTo(x + i * 6 + 4, y - 18);
      ctx.stroke();
    }
  } else if (b.type === 'beacon') {
    ctx.fillStyle = COLOURS.beacon;
    ctx.fillRect(x - 6, y - 44, 12, 52);
    ctx.fillRect(x - 16, y - 8, 32, 8);
    ctx.fillRect(x - 13, y - 54, 26, 12);
    if (state.beaconLit) {
      const pulse = 0.75 + Math.sin(t * 3) * 0.2;
      const grad = ctx.createLinearGradient(x, y - 50, x, y - 260);
      grad.addColorStop(0, `rgba(255,233,163,${0.85 * pulse})`);
      grad.addColorStop(1, 'rgba(255,233,163,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 50);
      ctx.lineTo(x + 9, y - 50);
      ctx.lineTo(x + 34, y - 260);
      ctx.lineTo(x - 34, y - 260);
      ctx.closePath();
      ctx.fill();
      circle(ctx, x, y - 48, 10, COLOURS.fireCore);
    } else {
      circle(ctx, x, y - 48, 6, '#5a4632');
    }
  }
}

function drawCreature(ctx, c, state, cam) {
  const x = c.x - cam.x;
  const y = c.y - cam.y;
  if (x < -80 || y < -80 || x > VIEW_W + 80 || y > VIEW_H + 80) return;
  const spec = CREATURES[c.kind];
  const flash = c.flashT > 0;
  const bob = Math.sin(state.time * 6 + c.seed) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + spec.radius * 0.8, spec.radius * 0.9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (c.kind === 'bramble') {
    circle(ctx, x, y + bob * 0.3, 24, flash ? '#ffffff' : COLOURS.bramble);
    ctx.strokeStyle = flash ? '#ffffff' : COLOURS.brambleDark;
    ctx.lineWidth = 4;
    for (let i = 0; i < 7; i++) {
      const a = -2.4 + i * 0.5;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 16, y + Math.sin(a) * 14);
      ctx.lineTo(x + Math.cos(a) * 28, y + Math.sin(a) * 24);
      ctx.stroke();
    }
    circle(ctx, x - 7, y - 3, 3, '#2a1a0a');
    circle(ctx, x + 7, y - 3, 3, '#2a1a0a');
    ctx.strokeStyle = '#2a1a0a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + 6, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (c.kind === 'gloom') {
    const body = flash ? '#ffffff' : COLOURS.gloom;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x, y + bob * 0.4, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ears and a lean muzzle make the silhouette read as a hunter.
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 10); ctx.lineTo(x - 16, y - 24); ctx.lineTo(x - 4, y - 14);
    ctx.moveTo(x + 12, y - 10); ctx.lineTo(x + 16, y - 24); ctx.lineTo(x + 4, y - 14);
    ctx.fill();
    circle(ctx, x - 6, y - 4, 3.2, '#ffd97a');
    circle(ctx, x + 6, y - 4, 3.2, '#ffd97a');
    ctx.fillStyle = flash ? '#ffffff' : COLOURS.gloomDark;
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 8); ctx.lineTo(x + 5, y + 8); ctx.lineTo(x, y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 4, y + 9, 2.4, 4);
    ctx.fillRect(x + 2, y + 9, 2.4, 4);
  } else {
    const glow = 0.55 + Math.sin(state.time * 3 + c.seed) * 0.2;
    ctx.globalAlpha = glow;
    circle(ctx, x, y + bob, 13, flash ? '#ffffff' : COLOURS.wisp);
    circle(ctx, x, y + bob, 7, '#ffffff');
    ctx.globalAlpha = 1;
  }
  if (c.hp < c.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 18, y - spec.radius - 14, 36, 5);
    ctx.fillStyle = '#e85d4a';
    ctx.fillRect(x - 18, y - spec.radius - 14, 36 * Math.max(0, c.hp / c.maxHp), 5);
  }
}

function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 15, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
  const hurt = p.hurtT > 0;
  // Swing arc.
  if (p.swingT > 0) {
    ctx.fillStyle = 'rgba(255,233,163,0.35)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 74, p.face - 0.9, p.face + 0.9);
    ctx.closePath();
    ctx.fill();
  }
  // Body and head.
  circle(ctx, x, y + bob * 0.4, 15, hurt ? '#ffffff' : COLOURS.coat);
  circle(ctx, x, y - 12 + bob * 0.4, 8.5, COLOURS.skin);
  ctx.fillStyle = COLOURS.coatDark;
  ctx.beginPath();
  ctx.arc(x, y - 14 + bob * 0.4, 8.5, Math.PI, Math.PI * 2);
  ctx.fill();
  // Tool toward aim.
  const tx = x + Math.cos(p.aim) * 20;
  const ty = y + Math.sin(p.aim) * 20;
  ctx.strokeStyle = '#5a4030';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(p.aim) * 8, y + Math.sin(p.aim) * 8);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  if (p.tool === 'axe') {
    ctx.fillStyle = COLOURS.stone;
    ctx.fillRect(tx - 3, ty - 7, 10, 8);
  } else if (p.tool === 'spear') {
    ctx.fillStyle = COLOURS.stone;
    ctx.beginPath();
    ctx.moveTo(tx + Math.cos(p.aim) * 12, ty + Math.sin(p.aim) * 12);
    ctx.lineTo(tx - Math.sin(p.aim) * 4, ty + Math.cos(p.aim) * 4);
    ctx.lineTo(tx + Math.sin(p.aim) * 4, ty - Math.cos(p.aim) * 4);
    ctx.closePath();
    ctx.fill();
  } else if (p.tool === 'torch') {
    circle(ctx, tx, ty - 4, 6, COLOURS.fireMid);
    circle(ctx, tx, ty - 5, 3.5, COLOURS.fireCore);
  }
  // Lantern on the other side.
  const lx = x - Math.cos(p.aim) * 4 - Math.sin(p.aim) * 14;
  const ly = y - Math.sin(p.aim) * 4 + Math.cos(p.aim) * 14;
  circle(ctx, lx, ly, 5, COLOURS.lantern);
  ctx.strokeStyle = '#5a4030';
  ctx.lineWidth = 2;
  ctx.strokeRect(lx - 4, ly - 5, 8, 10);
  if (p.invulnT > 0 && p.hurtT <= 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawLighting(ctx, state, cam) {
  const dark = darknessOf(state);
  if (dark <= 0.02) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(16,16,48,${dark})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const g = lctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  };
  for (const b of state.buildings) {
    if (b.type === 'campfire' && b.lit) hole(b.x - cam.x, b.y - cam.y, fireRadius(state, b), 0.95);
  }
  const p = state.player;
  hole(p.x - cam.x, p.y - cam.y, p.tool === 'torch' ? 170 : 120, 0.8);
  if (state.beaconLit) {
    const beacon = state.buildings.find((b) => b.type === 'beacon');
    if (beacon) hole(beacon.x - cam.x, beacon.y - cam.y, 240, 0.9);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm glow over firelight.
  ctx.globalCompositeOperation = 'lighter';
  for (const b of state.buildings) {
    if (b.type !== 'campfire' || !b.lit) continue;
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    const r = fireRadius(state, b) * 0.7;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,157,60,0.20)');
    g.addColorStop(1, 'rgba(255,157,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawRain(ctx, state) {
  const rain = state.weather.rain;
  if (rain < 0.05) return;
  ctx.strokeStyle = `rgba(190,215,255,${0.35 * rain})`;
  ctx.lineWidth = 2;
  const slant = state.weather.wind * 7;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = ((i * 173 + state.time * 340) % (VIEW_W + 60)) - 30;
    const y = ((i * 97 + state.time * 520) % (VIEW_H + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x + slant, y + 15);
  }
  ctx.stroke();
}

function drawMinimapAndThreats(ctx, state, cam) {
  const mw = 168;
  const mh = 122;
  const mx = VIEW_W - mw - 14;
  const my = VIEW_H - mh - 14;
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(255,233,163,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);
  const sx = mw / state.world.w;
  const sy = mh / state.world.h;
  ctx.fillStyle = '#3d7f8f';
  ctx.beginPath();
  ctx.ellipse(mx + state.world.pond.x * sx, my + state.world.pond.y * sy, state.world.pond.rx * sx, state.world.pond.ry * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const b of state.buildings) {
    ctx.fillStyle = b.type === 'campfire' ? '#ff9d3c' : (b.type === 'beacon' ? '#ffe9a3' : '#c9a86a');
    ctx.fillRect(mx + b.x * sx - 2, my + b.y * sy - 2, 4, 4);
  }
  for (const c of state.creatures) {
    ctx.fillStyle = c.kind === 'gloom' ? '#c93b4a' : (c.kind === 'bramble' ? '#e8a03c' : '#cfd8e8');
    circle(ctx, mx + c.x * sx, my + c.y * sy, 3, ctx.fillStyle);
  }
  ctx.fillStyle = '#ffffff';
  circle(ctx, mx + state.player.x * sx, my + state.player.y * sy, 3.5, '#ffffff');
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(mx + cam.x * sx, my + cam.y * sy, VIEW_W * sx, VIEW_H * sy);

  // Edge threat indicators for off-screen hunters.
  const p = state.player;
  for (const c of state.creatures) {
    if (c.kind !== 'gloom' && c.kind !== 'bramble') continue;
    const sxp = c.x - cam.x;
    const syp = c.y - cam.y;
    if (sxp > 20 && sxp < VIEW_W - 20 && syp > 20 && syp < VIEW_H - 20) continue;
    const ex = Math.max(26, Math.min(VIEW_W - 26, sxp));
    const ey = Math.max(96, Math.min(VIEW_H - 26, syp));
    const a = Math.atan2(c.y - p.y, c.x - p.x);
    ctx.fillStyle = c.kind === 'gloom' ? '#c93b4a' : '#e8a03c';
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(a) * 12, ey + Math.sin(a) * 12);
    ctx.lineTo(ex + Math.cos(a + 2.5) * 9, ey + Math.sin(a + 2.5) * 9);
    ctx.lineTo(ex + Math.cos(a - 2.5) * 9, ey + Math.sin(a - 2.5) * 9);
    ctx.closePath();
    ctx.fill();
  }
}

export function render(ctx, state) {
  const cam = state.camera;
  drawGround(ctx, state, cam);

  const highlighted = state.highlight;
  for (const n of state.world.nodes) drawNode(ctx, n, cam, n === highlighted, state.time);

  // Pickups.
  for (const pk of state.pickups) {
    const x = pk.x - cam.x;
    const y = pk.y - cam.y + Math.sin(state.time * 5 + pk.x) * 2;
    circle(ctx, x, y, 6, pk.resource === 'berries' ? COLOURS.berry : (pk.resource === 'meat' ? '#c96a5a' : '#c9b06a'));
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Entities sorted by y so overlap reads naturally.
  const drawables = [];
  for (const b of state.buildings) drawables.push({ y: b.y, fn: () => drawBuilding(ctx, b, state, cam) });
  for (const c of state.creatures) drawables.push({ y: c.y, fn: () => drawCreature(ctx, c, state, cam) });
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state, cam) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Placement ghost.
  if (state.placing) {
    const gx = state.input.mouse.worldX - cam.x;
    const gy = state.input.mouse.worldY - cam.y;
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = state.placementOk ? '#bfe8a8' : '#e85d4a';
    ctx.beginPath();
    ctx.arc(gx, gy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawLighting(ctx, state, cam);

  // Effects and floating labels sit above the darkness so they stay readable.
  for (const e of state.effects) {
    const x = e.x - cam.x;
    const y = e.y - cam.y;
    const k = 1 - e.t / e.life;
    ctx.strokeStyle = e.colour;
    ctx.globalAlpha = k;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 8 + (1 - k) * 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(f.text, x + 1, y + 1);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }

  drawRain(ctx, state);

  // Damage vignette.
  if (state.player.hurtT > 0) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    g.addColorStop(0, 'rgba(200,40,30,0)');
    g.addColorStop(1, `rgba(200,40,30,${0.4 * (state.player.hurtT / 0.45)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (state.mode === 'playing' || state.mode === 'paused') {
    drawMinimapAndThreats(ctx, state, cam);
  }
}
