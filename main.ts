// Paper Lanterns: Ember Duel — make.fun hand-in program (Node 22, standard library only).
// The game lives in game/ as plain static files a desktop browser plays offline.
// This program copies game/ and screenshots/ beside this file into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json with the kit's buildDossier, so the judge reads exactly the
// screenshots and source outline of the game that ships in this repository.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, dossierCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const shotCount = existsSync(join(outputDir, 'screenshots'))
    ? 'screenshots copied'
    : 'no screenshots directory';
  console.log(`Paper Lanterns: Ember Duel handed in — game/ copied, ${shotCount}, dossier.json ${dossier.byteLength} bytes.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier refused — ${err.message}`);
  process.exitCode = 1;
}
