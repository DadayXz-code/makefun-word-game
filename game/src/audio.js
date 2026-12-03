// Tiny WebAudio synth for WordForge: no audio files, every sound is an
// oscillator shaped by a gain envelope. Created lazily on the first user
// gesture so browsers never block it, and silenced entirely with M.

let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ctx() {
  if (!audioCtx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(freq, startAt, dur, type, vol) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ac.currentTime + startAt;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (err) {
    // Sound is garnish: a failed blip must never break the game.
  }
}

export const sfx = {
  start() {
    tone(392, 0, 0.1, 'triangle', 0.16);
    tone(523.25, 0.08, 0.1, 'triangle', 0.16);
    tone(659.25, 0.16, 0.16, 'triangle', 0.18);
  },
  click() {
    tone(660, 0, 0.07, 'triangle', 0.12);
  },
  select() {
    tone(520, 0, 0.08, 'triangle', 0.14);
  },
  forge() {
    tone(523.25, 0, 0.12, 'triangle', 0.18);
    tone(659.25, 0.09, 0.12, 'triangle', 0.18);
    tone(783.99, 0.18, 0.22, 'triangle', 0.2);
  },
  wrong() {
    tone(196, 0, 0.16, 'sawtooth', 0.1);
    tone(147, 0.1, 0.22, 'sawtooth', 0.1);
  },
  swap() {
    tone(440, 0, 0.1, 'sine', 0.14);
    tone(330, 0.09, 0.14, 'sine', 0.14);
  },
  clear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.09, 0.18, 'triangle', 0.16));
  },
  over() {
    [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, i * 0.16, 0.26, 'triangle', 0.15));
  },
};
