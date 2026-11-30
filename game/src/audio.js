// Synthesized WebAudio sounds: no audio files, just oscillators and
// filtered noise for gathering, crafting, combat, fire and the endings.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let fireTimer = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(master);
    src.start(t0);
  }

  return {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    unlock() { ensure(); },
    gather() { noise(0.09, 0.18, 700); tone(180, 0.07, 'triangle', 0.1, 120); },
    pickup() { tone(660, 0.08, 'sine', 0.12, 880); },
    craft() { tone(420, 0.09, 'triangle', 0.16); tone(640, 0.12, 'triangle', 0.14, null, 0.07); },
    build() { noise(0.14, 0.2, 400); tone(140, 0.12, 'triangle', 0.16, 90); },
    swing() { noise(0.07, 0.08, 2400); },
    hit() { noise(0.08, 0.2, 900); tone(220, 0.08, 'square', 0.08, 140); },
    hurt() { tone(160, 0.16, 'sawtooth', 0.14, 90); },
    eat() { tone(300, 0.07, 'sine', 0.12, 380); tone(340, 0.07, 'sine', 0.1, 420, 0.09); },
    heal() { tone(520, 0.14, 'sine', 0.12, 760); },
    creature() { tone(110, 0.3, 'sawtooth', 0.05, 80); },
    win() {
      tone(523, 0.22, 'triangle', 0.18);
      tone(659, 0.22, 'triangle', 0.18, null, 0.16);
      tone(784, 0.4, 'triangle', 0.2, null, 0.32);
    },
    lose() {
      tone(330, 0.3, 'triangle', 0.16, 220);
      tone(220, 0.5, 'triangle', 0.16, 110, 0.25);
    },
    // Soft fire crackle while a campfire burns nearby.
    updateFire(dt, nearFire) {
      fireTimer -= dt;
      if (nearFire && fireTimer <= 0) {
        fireTimer = 0.12 + Math.random() * 0.25;
        noise(0.05, 0.03, 500 + Math.random() * 900);
      }
    },
  };
}
