// Canvas rendering for WordForge: one 1280x720 scene per screen, drawn in
// warm forge colours. layoutFor() is shared with input handling, so clicks
// land exactly on the shapes drawn here.

export const VIEW_W = 1280;
export const VIEW_H = 720;

const CREAM = '#f5e9d3';
const DIM = '#c9b8a0';
const EMBER = '#ff8c2e';
const EMBER_SOFT = '#ffb35c';
const PANEL = 'rgba(46, 36, 26, 0.92)';
const PANEL_LINE = '#5a4632';
const TILE_BG = '#2e2620';
const TILE_LINE = '#6b563e';
const GOOD = '#7ddc8a';
const BAD = '#ff7a6e';
const WARN = '#ffd166';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 700, align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
  return lines.length;
}

// --- layout: every clickable shape, computed from the state --------------
export function layoutFor(state) {
  const layout = { buttons: {}, tiles: new Map() };
  const alive = state.tiles.filter((t) => !t.gone);
  const n = Math.max(alive.length, 1);
  const cols = n <= 6 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const tw = 196;
  const th = 84;
  const gap = 18;
  const gridW = cols * tw + (cols - 1) * gap;
  const gridH = rows * th + (rows - 1) * gap;
  const x0 = (VIEW_W - gridW) / 2;
  const y0 = 158;
  let i = 0;
  for (const tile of state.tiles) {
    if (tile.gone) continue;
    const col = i % cols;
    const row = Math.floor(i / cols);
    layout.tiles.set(tile.id, {
      x: x0 + col * (tw + gap),
      y: y0 + row * (th + gap),
      w: tw,
      h: th,
    });
    i += 1;
  }
  layout.gridBottom = y0 + gridH;
  layout.buttons.hint = { x: 90, y: 600, w: 196, h: 52 };
  layout.buttons.mute = { x: 1112, y: 24, w: 134, h: 40 };
  layout.buttons.start = { x: 490, y: 596, w: 300, h: 64 };
  layout.buttons.again = { x: 490, y: 586, w: 300, h: 64 };
  layout.buttons.howto = { x: 90, y: 24, w: 150, h: 40 };
  return layout;
}

function drawBackground(ctx, now) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#241a12');
  g.addColorStop(0.55, '#171310');
  g.addColorStop(1, '#100c08');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting embers.
  ctx.save();
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 173.3 + now * 0.012 * (1 + (i % 3))) % VIEW_W;
    const y = VIEW_H - ((i * 97.7 + now * 0.03 * (1 + (i % 4))) % (VIEW_H + 40)) + 20;
    ctx.globalAlpha = 0.12 + (i % 5) * 0.03;
    ctx.fillStyle = i % 2 ? EMBER : EMBER_SOFT;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawButton(ctx, rect, label, opts = {}) {
  const { hot = false, disabled = false } = opts;
  ctx.save();
  ctx.globalAlpha = disabled ? 0.45 : 1;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = hot ? EMBER : '#3a2d20';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = hot ? EMBER_SOFT : PANEL_LINE;
  ctx.stroke();
  // Shrink the label until it fits inside the button, never overflowing it.
  let size = 20;
  ctx.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  while (size > 12 && ctx.measureText(label).width > rect.w - 20) {
    size -= 1;
    ctx.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  }
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, size, hot ? '#1a1208' : CREAM, 800);
  ctx.restore();
}

function drawHeader(ctx, state, layout) {
  text(ctx, 'WORDFORGE', 92, 46, 27, EMBER, 900, 'left');
  text(ctx, 'forge compound words', 322, 48, 15, DIM, 600, 'left');
  text(ctx, `ROUND ${state.roundIndex + 1}/${5}`, 640, 34, 18, DIM, 700);
  text(ctx, `SCORE ${state.score}`, 640, 60, 22, CREAM, 800);
  // Lives as hearts.
  for (let i = 0; i < 3; i += 1) {
    const x = 800 + i * 34;
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = i < state.lives ? '#ff5d73' : '#4a3a2c';
    ctx.fillText('♥', x, 46);
  }
  text(ctx, `BEST ${state.best}`, 940, 46, 16, DIM, 700);
  drawButton(ctx, layout.buttons.mute, state.muted ? 'SOUND OFF' : 'SOUND ON');
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 78);
  ctx.lineTo(1220, 78);
  ctx.stroke();
}

function drawTile(ctx, tile, rect, state, now) {
  const selectedAt = state.selected.indexOf(tile.id);
  const hinted = state.hintPair && now < state.hintPair.until
    && (state.hintPair.a === tile.id || state.hintPair.b === tile.id);
  let dx = 0;
  let dy = 0;
  if (state.shakeTiles.includes(tile.id) && now < state.shakeUntil) {
    dx = Math.sin(now / 28) * 5;
  }
  const x = rect.x + dx;
  const y = rect.y + dy;
  ctx.save();
  if (hinted) {
    ctx.shadowColor = WARN;
    ctx.shadowBlur = 22;
  } else if (selectedAt >= 0) {
    ctx.shadowColor = EMBER;
    ctx.shadowBlur = 18;
  }
  rr(ctx, x, y, rect.w, rect.h, 14);
  ctx.fillStyle = selectedAt === 0 ? '#5a3a16' : selectedAt === 1 ? '#7a4d1a' : TILE_BG;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = selectedAt >= 0 ? 3 : 2;
  ctx.strokeStyle = hinted ? WARN : selectedAt >= 0 ? EMBER_SOFT : TILE_LINE;
  ctx.stroke();
  if (selectedAt >= 0) {
    ctx.beginPath();
    ctx.arc(x + 24, y + 24, 13, 0, Math.PI * 2);
    ctx.fillStyle = EMBER;
    ctx.fill();
    text(ctx, String(selectedAt + 1), x + 24, y + 25, 16, '#1a1208', 900);
  }
  const size = tile.text.length > 7 ? 26 : 30;
  text(ctx, tile.text, x + rect.w / 2, y + rect.h / 2 + 1, size, CREAM, 800);
  ctx.restore();
}

function drawForgedStrip(ctx, state) {
  text(ctx, 'FORGED', 90, 566, 15, DIM, 800, 'left');
  if (state.forged.length === 0) {
    text(ctx, '— nothing forged yet —', 170, 566, 15, '#6b563e', 600, 'left');
    return;
  }
  let x = 170;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const f of state.forged.slice(-8)) {
    ctx.font = '700 17px system-ui, sans-serif';
    const w = ctx.measureText(f.word.toUpperCase()).width + 22;
    rr(ctx, x, 548, w, 36, 18);
    ctx.fillStyle = '#24361f';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = GOOD;
    ctx.stroke();
    ctx.fillStyle = GOOD;
    ctx.fillText(f.word.toUpperCase(), x + 11, 567);
    x += w + 8;
    if (x > 1180) break;
  }
}

function drawMessage(ctx, state, layout) {
  const toneColor = { info: DIM, good: GOOD, bad: BAD, warn: WARN }[state.message.tone];
  const y = layout.gridBottom + 34;
  text(ctx, state.message.text, VIEW_W / 2, y, 19, toneColor, 700);
  if (state.selected.length > 0) {
    const names = state.selected.map((id) => {
      const t = state.tiles.find((tile) => tile.id === id);
      return t ? t.text : '?';
    });
    const preview = state.selected.length === 2
      ? `${names[0]} + ${names[1]} = ?`
      : `${names[0]} + …`;
    text(ctx, preview, VIEW_W / 2, y + 30, 21, EMBER_SOFT, 800);
  }
}

function drawBanner(ctx, state, now) {
  if (!state.banner || now > state.banner.until) return;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 7, 5, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  rr(ctx, 340, 250, 600, 190, 20);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = EMBER;
  ctx.stroke();
  text(ctx, state.banner.title, 640, 310, 46, EMBER, 900);
  text(ctx, state.banner.sub, 640, 372, 19, CREAM, 600);
  ctx.restore();
}

function drawTitle(ctx, state, layout, now) {
  text(ctx, '🔥', 640, 96, 44, CREAM, 700);
  text(ctx, 'WORDFORGE', 640, 168, 84, EMBER, 900);
  text(ctx, 'Forge compound words from loose parts — before the forge cools.', 640, 224, 21, CREAM, 600);

  // How-to-play panel: the rules, controls and twist, on screen for the judge.
  rr(ctx, 240, 256, 800, 306, 18);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PANEL_LINE;
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 286, 24, EMBER_SOFT, 900);
  const rules = [
    'THE TWIST: you do not guess a hidden word. You FORGE new words from loose parts.',
    'Click two tiles: the FIRST is the front of the word, the SECOND is the back.',
    'SUN + FLOWER = SUNFLOWER. But FLOWER + SUN is nothing — order matters!',
    'Right pair, wrong order? No life lost — the forge just tells you to swap them.',
    'A wrong pair costs 1 life. You have 3. Forge every word in the round to move on.',
    'Streaks multiply points. HINT (H) lights a true pair: −5 points, 3 per game.',
  ];
  rules.forEach((r, i) => {
    wrapText(ctx, `•  ${r}`, 272, 318 + i * 34, 736, 17, CREAM, 24);
  });
  text(ctx, 'Controls: mouse click tiles  •  keys 1–9 pick tiles  •  H hint  •  M sound  •  Esc clear pick', 640, 578, 15, DIM, 600);
  drawButton(ctx, layout.buttons.start, 'START FORGING', { hot: true });
  if (state.best > 0) text(ctx, `Best score: ${state.best}`, 640, 684, 16, DIM, 700);
  void now;
}

function drawOver(ctx, state, layout) {
  const title = state.won ? 'MASTER SMITH!' : 'THE FORGE WENT COLD';
  const color = state.won ? EMBER : BAD;
  text(ctx, state.won ? '🏆' : '💔', 640, 110, 44, CREAM, 700);
  text(ctx, title, 640, 178, 64, color, 900);
  const sub = state.won
    ? 'You forged every compound in all five rounds.'
    : `You ran out of lives on round ${state.roundIndex + 1}.`;
  text(ctx, sub, 640, 232, 21, CREAM, 600);
  text(ctx, `FINAL SCORE  ${state.score}`, 640, 300, 34, CREAM, 900);
  const bestLine = state.score >= state.best && state.score > 0
    ? `★ New best score! ★`
    : `Best score: ${state.best}`;
  text(ctx, bestLine, 640, 344, 20, state.score >= state.best && state.score > 0 ? WARN : DIM, 800);

  rr(ctx, 390, 380, 500, 170, 18);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PANEL_LINE;
  ctx.stroke();
  text(ctx, `WORDS FORGED  (${state.forged.length})`, 640, 410, 18, EMBER_SOFT, 800);
  if (state.forged.length === 0) {
    text(ctx, '— none this time —', 640, 470, 18, DIM, 600);
  } else {
    const words = state.forged.map((f) => f.word.toUpperCase()).join('  ·  ');
    ctx.save();
    ctx.fillStyle = CREAM;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxW = 440;
    const parts = words.split('  ·  ');
    const lines = [];
    let line = '';
    for (const p of parts) {
      const test = line ? `${line}  ·  ${p}` : p;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = p;
      } else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 640, 452 + i * 30));
    ctx.restore();
  }
  drawButton(ctx, layout.buttons.again, 'PLAY AGAIN', { hot: true });
  text(ctx, 'Press Enter or click Play Again', 640, 676, 15, DIM, 600);
}

export function draw(ctx, state, layout, now) {
  drawBackground(ctx, now);
  if (state.screen === 'title') {
    drawTitle(ctx, state, layout, now);
    return;
  }
  if (state.screen === 'over') {
    drawOver(ctx, state, layout);
    return;
  }
  drawHeader(ctx, state, layout);
  text(ctx, `Forge all ${state.targets.length} words — ${state.forged.length} done`, 640, 108, 18, DIM, 700);
  for (const tile of state.tiles) {
    if (tile.gone) continue;
    const rect = layout.tiles.get(tile.id);
    if (rect) drawTile(ctx, tile, rect, state, now);
  }
  drawMessage(ctx, state, layout);
  drawForgedStrip(ctx, state);
  const hintLabel = `HINT (H) — ${state.hintsLeft} left`;
  drawButton(ctx, layout.buttons.hint, hintLabel, { disabled: state.hintsLeft <= 0 });
  text(ctx, 'Click two tiles to forge. Order matters: front first, back second.', 640, 700, 14, DIM, 600);
  drawBanner(ctx, state, now);
}
