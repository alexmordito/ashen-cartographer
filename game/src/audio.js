// audio.js — tiny WebAudio synth for Ashen Cartographer.
// No audio files: every sound is an oscillator blip, generated live.
// Audio starts only after a user gesture (browser autoplay rules).

let ctx = null;

function audioCtx() {
  if (ctx) {
    // Browsers start audio suspended until a gesture; resume when allowed.
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch (e) {
    ctx = null;
  }
  return ctx;
}

function blip(freq, dur, type, vol, when) {
  const ac = audioCtx();
  if (!ac) return;
  try {
    const t = ac.currentTime + (when || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol || 0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch (e) { /* audio is cosmetic; never break the game */ }
}

export function playCardSound() {
  blip(520, 0.09, 'triangle', 0.07);
  blip(780, 0.12, 'triangle', 0.05, 0.05);
}

export function playHitSound() {
  blip(140, 0.16, 'sawtooth', 0.09);
  blip(90, 0.2, 'square', 0.05, 0.03);
}

export function playBlockSound() {
  blip(300, 0.1, 'sine', 0.06);
}

export function playWinSound() {
  blip(392, 0.14, 'triangle', 0.07);
  blip(523, 0.14, 'triangle', 0.07, 0.12);
  blip(659, 0.22, 'triangle', 0.07, 0.24);
}

export function playLoseSound() {
  blip(220, 0.3, 'sawtooth', 0.06);
  blip(165, 0.4, 'sawtooth', 0.05, 0.18);
}

export function playClickSound() {
  blip(660, 0.05, 'sine', 0.04);
}

export function playTurnSound() {
  blip(440, 0.08, 'triangle', 0.05);
  blip(330, 0.1, 'triangle', 0.05, 0.07);
}
