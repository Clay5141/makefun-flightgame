// Valley Circuit -- hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/: plain files a desktop
// browser opens offline, no build step. This program's one job is to
// deliver it: copy game/ and screenshots/ into the output directory
// and write dossier.json there with the vendored make.fun library, so
// the sealed scorer sees exactly the bytes this repository holds.
//
// Run it the way the grader does, with MAKEFUN_OUTPUT_DIR standing in
// for /output outside the grading container:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });

const shotsHere = join(repoRoot, 'screenshots');
const shotsOut = join(outputDir, 'screenshots');
mkdirSync(shotsOut, { recursive: true });
if (existsSync(shotsHere)) {
  cpSync(shotsHere, shotsOut, { recursive: true });
}

// The caps below mirror the gate's own limits, so a hand-in this
// program writes is one the scorer can accept: dossier text capped,
// at most four screenshots of at most 256 KiB each, and game/ within
// its file-count, byte and path-length budgets.
const dossierText = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossierText);

console.log(`Valley Circuit handed in: game/ and screenshots/ copied to ${outputDir}, dossier.json written (${dossierText.length} bytes).`);
