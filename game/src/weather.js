// The day/night cycle and weather: phase names, light level, rain that
// darkens the vale and dampens fires, and wind that bends grass and embers.

import { CYCLE_SECONDS } from './config.js';

export function phaseOf(cycleT) {
  if (cycleT < 0.07) return 'Dawn';
  if (cycleT < 0.42) return 'Day';
  if (cycleT < 0.52) return 'Dusk';
  if (cycleT < 0.93) return 'Night';
  return 'Late night';
}

export function isNight(cycleT) {
  return cycleT >= 0.52 && cycleT < 0.97;
}

export function isDuskOrNight(cycleT) {
  return cycleT >= 0.44 && cycleT < 0.97;
}

// 0 at deep night, 1 at midday. Smooth ramps through dawn and dusk.
export function lightLevel(cycleT) {
  if (cycleT < 0.07) return 0.25 + (cycleT / 0.07) * 0.75;
  if (cycleT < 0.42) return 1;
  if (cycleT < 0.52) return 1 - ((cycleT - 0.42) / 0.1) * 0.85;
  if (cycleT < 0.93) return 0.15;
  return 0.15 + ((cycleT - 0.93) / 0.07) * 0.1;
}

export function createWeather() {
  return { rain: 0, rainTarget: 0, wind: 0, windPhase: 0, skyFlash: 0 };
}

export function updateWeather(state, dt) {
  const w = state.weather;
  const prevT = state.cycleT;
  state.cycleT += dt / CYCLE_SECONDS;
  if (state.cycleT >= 1) {
    state.cycleT -= 1;
    state.day += 1;
    state.onNewDay = true;
  }
  void prevT;

  // Rain comes in deterministic bands so a run can be planned around it:
  // roughly one wet stretch per day, easing in and out.
  const band = Math.floor(state.cycleT * 5) + state.day * 3;
  w.rainTarget = band % 4 === 2 ? 1 : 0;
  const rate = dt * 0.25;
  w.rain += Math.max(-rate, Math.min(rate, w.rainTarget - w.rain));

  w.windPhase += dt * 0.7;
  w.wind = 0.5 + 0.5 * Math.sin(w.windPhase) * Math.sin(w.windPhase * 0.37 + 1.3);
  w.skyFlash = Math.max(0, w.skyFlash - dt * 2);
}

// Darkness overlay strength for the renderer: night plus rain gloom.
export function darknessOf(state) {
  const base = 1 - lightLevel(state.cycleT);
  return Math.min(0.82, base * 0.78 + state.weather.rain * 0.08);
}
