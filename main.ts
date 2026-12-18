// Lantern Duel — Festival of Four Suits, hand-in program.
//
// The game itself lives in game/ as plain static files (index.html plus its
// ES modules, no library, no network), so a desktop browser can play it
// fully offline. This script is only the delivery step: it copies game/ and
// screenshots/ from beside itself into the output directory and asks the
// vendored make.fun helper to summarise the bundle as dossier.json, which
// is what the judges read.
//
// The output directory is /output inside the grader's container. Anywhere
// else, point MAKEFUN_OUTPUT_DIR at a folder of your own, e.g.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// To just play it locally, run `node serve.ts` and open the printed URL.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Where this file sits, and where the bundle should land.
const entryHome = fileURLToPath(new URL('.', import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the playable files and the screenshots side by side.
mkdirSync(destination, { recursive: true });
cpSync(join(entryHome, 'game'), join(destination, 'game'), { recursive: true });
mkdirSync(join(destination, 'screenshots'), { recursive: true });
if (existsSync(join(entryHome, 'screenshots'))) {
  cpSync(join(entryHome, 'screenshots'), join(destination, 'screenshots'), { recursive: true });
}

// The scorer's ceilings: at most four screenshots of 256 KiB each, a game/
// tree of at most 993 entries and 48 MiB in total, no path inside game/
// longer than 1000 bytes, and the dossier text itself capped at 160 KiB.
const ceilings: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const summary = buildDossier(destination, ceilings);
  writeFileSync(join(destination, 'dossier.json'), summary);
  console.log(`Lantern Duel packaged and ready in ${destination} (dossier.json ${summary.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // A refusal means the bundle breaks one of the ceilings above; say which
  // one and fail the run so it gets fixed before submission, not after.
  console.error(`main.ts: dossier refused: ${err.message}`);
  process.exitCode = 1;
}
