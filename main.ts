// WordForge entrypoint (Node 22, standard library only): hands the game in.
// It copies this repository's game/ and screenshots/ into /output and writes
// /output/dossier.json with the vendored make.fun library, so the judge can
// read the game. Run locally with MAKEFUN_OUTPUT_DIR=<dir> node main.ts.
//
// Safety note from an earlier bounty: never delete /output itself. The
// grader runs with a read-only filesystem outside /output, so this program
// only ever clears the *contents* of the output directory, one child at a
// time, and recreates what it needs inside it.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear the output directory's contents, never the directory itself.
mkdirSync(out, { recursive: true });
for (const child of readdirSync(out)) {
  rmSync(join(out, child), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The dossier house's caps: text capped at 160 KiB, at most 4 screenshots of
// at most 256 KiB each, game/ at most 993 entries and 48 MiB in all.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true }).length;
  const shots = readdirSync(join(out, 'screenshots')).length;
  console.log(`wrote ${join(out, 'dossier.json')} (${gameFiles} game entries, ${shots} screenshots)`);
} catch (err) {
  console.error(`main.ts: no dossier.json written: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
