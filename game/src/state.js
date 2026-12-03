// WordForge game state: screens, rounds, scoring, lives, hints and the
// forge itself. Rendering and input live elsewhere; this file only decides
// what happens when the player acts.

import { buildRound, lookupCompound } from './words.js';
import { mulberry32, randomSeed, shuffle } from './random.js';
import { sfx } from './audio.js';

export const TOTAL_ROUNDS = 5;
export const START_LIVES = 3;
export const HINTS_PER_GAME = 3;
const BEST_KEY = 'wordforge.best.score';

export function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch (err) {
    return 0;
  }
}

export function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch (err) {
    // Best score is a nicety; a blocked store must never break play.
  }
}

export function newState() {
  return {
    screen: 'title', // title | play | over
    seed: randomSeed(),
    roundIndex: 0,
    tiles: [],
    targets: [],
    forged: [], // { word, points } in forge order
    selected: [], // tile ids, in click order (first = prefix)
    lives: START_LIVES,
    score: 0,
    streak: 0,
    best: loadBest(),
    hintsLeft: HINTS_PER_GAME,
    hintPair: null, // { a, b, until } tile ids highlighted by a hint
    message: { text: 'Pick two tiles — first the front of the word, then the back.', tone: 'info' },
    banner: null, // { title, sub, until } big centre overlay
    won: false,
    shakeUntil: 0,
    shakeTiles: [],
    muted: false,
    plays: 0,
  };
}

export function startGame(state, seed) {
  const fresh = newState();
  fresh.best = state.best;
  fresh.muted = state.muted;
  fresh.seed = seed ?? randomSeed();
  fresh.screen = 'play';
  fresh.plays = state.plays + 1;
  Object.assign(state, fresh);
  loadRound(state);
  sfx.start();
}

export function loadRound(state) {
  const rand = mulberry32(state.seed + state.roundIndex * 7919);
  const { targets, tiles } = buildRound(state.roundIndex, rand, shuffle);
  state.targets = targets;
  state.tiles = tiles;
  state.selected = [];
  state.hintPair = null;
  state.message = {
    text: `Round ${state.roundIndex + 1} of ${TOTAL_ROUNDS} — forge all ${targets.length} words. Order matters!`,
    tone: 'info',
  };
}

export function tileById(state, id) {
  return state.tiles.find((t) => t.id === id) ?? null;
}

export function remainingTargets(state) {
  const done = new Set(state.forged.map((f) => f.word));
  return state.targets.filter((t) => !done.has(t.word));
}

export function selectTile(state, id) {
  if (state.screen !== 'play' || state.banner) return;
  const tile = tileById(state, id);
  if (!tile || tile.gone) return;
  const at = state.selected.indexOf(id);
  if (at >= 0) {
    state.selected.splice(at, 1);
    sfx.click();
    return;
  }
  if (state.selected.length >= 2) return;
  state.selected.push(id);
  sfx.select();
  if (state.selected.length === 2) attemptForge(state);
}

export function clearSelection(state) {
  state.selected = [];
}

function forgePoints(word, streak) {
  const base = 20 + 5 * word.length;
  const mult = 1 + 0.25 * streak;
  return Math.round(base * mult);
}

export function attemptForge(state) {
  const [firstId, secondId] = state.selected;
  const first = tileById(state, firstId);
  const second = tileById(state, secondId);
  state.selected = [];
  if (!first || !second || first.gone || second.gone) return;

  const word = lookupCompound(first.text, second.text);
  if (word) {
    // A real compound, forged in the right order.
    const points = forgePoints(word, state.streak);
    state.streak += 1;
    state.score += points;
    first.gone = true;
    second.gone = true;
    state.forged.push({ word, points });
    state.hintPair = null;
    state.message = {
      text: `Forged ${word.toUpperCase()}! +${points} points${state.streak > 1 ? ` — ${state.streak} in a row!` : ''}`,
      tone: 'good',
    };
    sfx.forge();
    if (state.forged.length >= state.targets.length) {
      const bonus = 25 * (state.roundIndex + 1);
      state.score += bonus;
      state.banner = {
        title: 'ROUND CLEAR!',
        sub: `Bonus +${bonus} — ${state.roundIndex + 1 < TOTAL_ROUNDS ? 'the forge burns hotter next round.' : 'you forged them all!'}`,
        until: performance.now() + 1900,
      };
      sfx.clear();
    }
    return;
  }

  // Right pair, wrong order: the word exists, just backwards.
  if (lookupCompound(second.text, first.text)) {
    state.message = {
      text: `Right pair, wrong order! ${second.text} + ${first.text} is the word — try it the other way round.`,
      tone: 'warn',
    };
    sfx.swap();
    return;
  }

  // No word at all: the forge sputters, a life is lost.
  state.lives -= 1;
  state.streak = 0;
  state.shakeTiles = [firstId, secondId];
  state.shakeUntil = performance.now() + 420;
  state.message = {
    text: `${first.text} + ${second.text} is not a word — the forge sputters. ${state.lives > 0 ? `${state.lives} ${state.lives === 1 ? 'life' : 'lives'} left.` : 'That was your last life.'}`,
    tone: 'bad',
  };
  sfx.wrong();
  if (state.lives <= 0) {
    finishGame(state, false);
  }
}

export function useHint(state) {
  if (state.screen !== 'play' || state.banner) return;
  if (state.hintsLeft <= 0) {
    state.message = { text: 'No hints left — trust your eyes, smith.', tone: 'warn' };
    return;
  }
  const left = remainingTargets(state);
  if (left.length === 0) return;
  const target = left[Math.floor(Math.random() * left.length)];
  const a = state.tiles.find((t) => !t.gone && t.text === target.first);
  const b = state.tiles.find((t) => !t.gone && t.text === target.second);
  if (!a || !b) return;
  state.hintsLeft -= 1;
  state.streak = 0;
  state.score = Math.max(0, state.score - 5);
  state.hintPair = { a: a.id, b: b.id, until: performance.now() + 2600 };
  state.message = {
    text: `Hint: the glowing pair forges a word. −5 points, ${state.hintsLeft} ${state.hintsLeft === 1 ? 'hint' : 'hints'} left.`,
    tone: 'info',
  };
  sfx.click();
}

export function advanceAfterBanner(state) {
  if (!state.banner) return;
  state.banner = null;
  if (state.screen !== 'play') return;
  if (state.roundIndex + 1 >= TOTAL_ROUNDS) {
    finishGame(state, true);
    return;
  }
  state.roundIndex += 1;
  loadRound(state);
}

export function finishGame(state, won) {
  state.won = won;
  state.screen = 'over';
  state.banner = null;
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.score);
  }
  if (won) sfx.clear();
  else sfx.over();
}
