// Mouse and keyboard input for WordForge: clicks land on the shapes the
// renderer drew (same layout), keys pick tiles by number so the game is
// fully playable without a mouse too.

import { VIEW_W, VIEW_H, layoutFor } from './render.js';
import { clearSelection, selectTile, startGame, useHint } from './state.js';
import { setMuted } from './audio.js';
import { sfx } from './audio.js';

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function bindInput(canvas, state, onAction) {
  function toGameCoords(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / r.width) * VIEW_W,
      y: ((ev.clientY - r.top) / r.height) * VIEW_H,
    };
  }

  canvas.addEventListener('click', (ev) => {
    const { x, y } = toGameCoords(ev);
    const layout = layoutFor(state);
    if (state.screen === 'title') {
      if (inside(layout.buttons.start, x, y)) {
        sfx.click();
        startGame(state);
        onAction('start');
      }
      return;
    }
    if (state.screen === 'over') {
      if (inside(layout.buttons.again, x, y)) {
        sfx.click();
        startGame(state);
        onAction('restart');
      }
      return;
    }
    // Play screen.
    if (inside(layout.buttons.mute, x, y)) {
      state.muted = !state.muted;
      setMuted(state.muted);
      sfx.click();
      return;
    }
    if (inside(layout.buttons.hint, x, y)) {
      useHint(state);
      onAction('hint');
      return;
    }
    for (const [id, rect] of layout.tiles) {
      if (inside(rect, x, y)) {
        selectTile(state, id);
        onAction('tile');
        return;
      }
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const key = ev.key.toLowerCase();
    if (key === 'm') {
      state.muted = !state.muted;
      setMuted(state.muted);
      return;
    }
    if (state.screen === 'title' && (key === 'enter' || key === ' ')) {
      ev.preventDefault();
      startGame(state);
      onAction('start');
      return;
    }
    if (state.screen === 'over' && (key === 'enter' || key === 'r')) {
      startGame(state);
      onAction('restart');
      return;
    }
    if (state.screen !== 'play') return;
    if (key === 'escape') {
      clearSelection(state);
      return;
    }
    if (key === 'h') {
      useHint(state);
      onAction('hint');
      return;
    }
    if (/^[0-9]$/.test(key)) {
      const alive = state.tiles.filter((t) => !t.gone);
      const idx = key === '0' ? 9 : Number(key) - 1;
      const tile = alive[idx];
      if (tile) {
        selectTile(state, tile.id);
        onAction('tile');
      }
    }
  });
}
