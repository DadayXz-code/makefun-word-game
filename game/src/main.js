// WordForge bootstrap: sizes the canvas, runs the frame loop, and honours
// the ?shot= states the screenshots are taken from, so each shot shows a
// real moment of the game (title, mid-round, end) with a fixed seed.

import { VIEW_W, VIEW_H, draw, layoutFor } from './render.js';
import { advanceAfterBanner, attemptForge, finishGame, loadRound, newState, selectTile, startGame } from './state.js';import { bindInput } from './input.js';
import { mulberry32, shuffle } from './random.js';
import { lookupCompound } from './words.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = newState();

// Scale the fixed 1280x720 scene to fit the window, keeping its ratio.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

bindInput(canvas, state, () => {});

function frame(now) {
  if (state.banner && now > state.banner.until) advanceAfterBanner(state);
  const layout = layoutFor(state);
  draw(ctx, state, layout, now);
  requestAnimationFrame(frame);
}

// --- screenshot states (?shot=start|play|end, ?seed=N) -------------------
function applyShot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;
  const seed = Number(params.get('seed') ?? '7') || 7;
  if (shot === 'start') {
    state.screen = 'title';
    return;
  }
  if (shot === 'play') {
    startGame(state, seed);
    // Play two real forges first, so the shot shows a round in progress:
    // forged words on the strip, points on the board, one tile picked.
    const rand = mulberry32(seed + 999);
    const order = shuffle(state.targets, rand);
    for (const target of order.slice(0, 2)) {
      const a = state.tiles.find((t) => !t.gone && t.text === target.first);
      const b = state.tiles.find((t) => !t.gone && t.text === target.second);
      if (!a || !b) continue;
      state.selected = [a.id, b.id];
      attemptForge(state);
    }
    state.banner = null;
    state.message = {
      text: 'Two words forged already — keep going, the streak is warming up.',
      tone: 'good',
    };
    return;
  }
  if (shot === 'end') {
    startGame(state, seed);
    // Play all five rounds for real, so the end shot shows a genuine win:
    // a real score and every word the game actually forged.
    for (let round = 0; round < 5; round += 1) {
      for (const target of state.targets.slice()) {
        const a = state.tiles.find((t) => !t.gone && t.text === target.first);
        const b = state.tiles.find((t) => !t.gone && t.text === target.second);
        if (!a || !b) continue;
        state.selected = [a.id, b.id];
        attemptForge(state);
      }
      if (state.screen === 'play') advanceAfterBanner(state);
    }
    return;
  }
  void lookupCompound;
  void loadRound;
}

applyShot();
requestAnimationFrame(frame);

// Test hook: the headless checks drive the game through this, no network.
window.__wordforge = { state, startGame, selectTile, attemptForge, layout: () => layoutFor(state) };
