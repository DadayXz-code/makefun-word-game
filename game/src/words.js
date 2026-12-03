// The word list behind WordForge: real English compound words, split into
// the two parts the player forges together, plus decoy parts that pair with
// nothing on the rack. Order matters: SUN + FLOWER is a word, but
// FLOWER + SUN is not, and the forge only accepts the right order.

export const COMPOUNDS = [
  ['SUN', 'FLOWER'], ['SUN', 'SHINE'], ['SUN', 'SET'], ['SUN', 'BEAM'],
  ['SUN', 'RISE'], ['MOON', 'LIGHT'], ['MOON', 'BEAM'], ['MOON', 'SHINE'],
  ['STAR', 'FISH'], ['STAR', 'LIGHT'], ['SEA', 'SHELL'], ['SEA', 'FOOD'],
  ['SEA', 'SIDE'], ['RAIN', 'BOW'], ['RAIN', 'DROP'], ['RAIN', 'COAT'],
  ['FIRE', 'WORK'], ['FIRE', 'FLY'], ['FIRE', 'PLACE'], ['BUTTER', 'FLY'],
  ['CUP', 'CAKE'], ['PAN', 'CAKE'], ['TEA', 'CUP'], ['TEA', 'SPOON'],
  ['BOOK', 'MARK'], ['BOOK', 'WORM'], ['KEY', 'BOARD'], ['FOOT', 'BALL'],
  ['BASE', 'BALL'], ['BASKET', 'BALL'], ['DAY', 'LIGHT'], ['NIGHT', 'TIME'],
  ['HOME', 'WORK'], ['HOME', 'TOWN'], ['WATER', 'MELON'], ['STRAW', 'BERRY'],
  ['BLACK', 'BERRY'], ['BLUE', 'BERRY'], ['GRAPE', 'FRUIT'], ['PASS', 'WORD'],
  ['TOOTH', 'BRUSH'], ['HAIR', 'CUT'], ['AIR', 'PLANE'], ['AIR', 'PORT'],
  ['LIGHT', 'HOUSE'], ['LADY', 'BUG'], ['DRAGON', 'FLY'], ['JELLY', 'FISH'],
  ['SNOW', 'MAN'], ['SNOW', 'FLAKE'], ['WOOD', 'PECKER'], ['GRAND', 'MOTHER'],
  ['RAIN', 'STORM'], ['WIND', 'MILL'], ['WIND', 'SHIELD'], ['SEA', 'GULL'],
  ['SEA', 'HORSE'],
];

// Parts that look combinable but form no compound with anything on the rack.
// Chosen so they do not accidentally pair with a real compound part either
// (no THUNDER + BOLT, no SILVER + FISH, no PAPER + WORK in this list).
export const DECOYS = [
  'THUNDER', 'BRIDGE', 'MONKEY', 'CRYSTAL', 'TIGER', 'GUITAR',
  'VELVET', 'MARBLE', 'COPPER', 'JUNGLE', 'DESERT', 'PLANET',
];

// How each round is built: how many compounds to forge, how many decoys.
export const ROUND_PLAN = [
  { compounds: 3, decoys: 0 },
  { compounds: 4, decoys: 0 },
  { compounds: 5, decoys: 1 },
  { compounds: 5, decoys: 2 },
  { compounds: 6, decoys: 2 },
];

// 'A|B' -> the forged word, for fast lookup of any ordered pair.
const PAIR_TO_WORD = new Map();
for (const [a, b] of COMPOUNDS) PAIR_TO_WORD.set(`${a}|${b}`, (a + b).toLowerCase());

export function lookupCompound(first, second) {
  return PAIR_TO_WORD.get(`${first}|${second}`) ?? null;
}

export function isRealCompound(first, second) {
  return PAIR_TO_WORD.has(`${first}|${second}`);
}

// Build one round: pick compounds whose parts never repeat inside the round,
// add decoys, shuffle the tiles, and reject the whole rack if any two tiles
// would forge a compound that is not one of this round's targets (so the
// player is never punished for finding a real word we forgot to list).
export function buildRound(roundIndex, rand, shuffle) {
  const plan = ROUND_PLAN[Math.min(roundIndex, ROUND_PLAN.length - 1)];
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const pool = shuffle(COMPOUNDS, rand);
    const used = new Set();
    const targets = [];
    for (const [a, b] of pool) {
      if (targets.length >= plan.compounds) break;
      if (used.has(a) || used.has(b)) continue;
      used.add(a);
      used.add(b);
      targets.push({ first: a, second: b, word: (a + b).toLowerCase() });
    }
    if (targets.length < plan.compounds) continue;

    const decoyPool = shuffle(DECOYS, rand);
    const decoys = decoyPool.slice(0, plan.decoys);
    const texts = [];
    for (const t of targets) texts.push(t.first, t.second);
    for (const d of decoys) texts.push(d);

    // Every ordered pair of distinct tiles must either be a target compound
    // or no compound at all; otherwise this rack is unfair, so re-roll it.
    let clean = true;
    for (let i = 0; i < texts.length && clean; i += 1) {
      for (let j = 0; j < texts.length && clean; j += 1) {
        if (i === j) continue;
        const word = lookupCompound(texts[i], texts[j]);
        if (!word) continue;
        const isTarget = targets.some((t) => t.word === word);
        if (!isTarget) clean = false;
      }
    }
    if (!clean) continue;

    const tiles = shuffle(
      texts.map((text, i) => ({
        id: i,
        text,
        kind: decoys.includes(text) ? 'decoy' : 'part',
        gone: false,
      })),
      rand,
    );
    return { targets, tiles };
  }
  throw new Error('could not build a fair rack');
}
