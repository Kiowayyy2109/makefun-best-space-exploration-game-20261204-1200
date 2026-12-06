// Ember Reach — make.fun entry program (Node 22, standard library only).
// Hands the game in: copies game/ and screenshots/ from this repository
// to the output directory and writes /output/dossier.json with the kit's
// buildDossier, exactly as the scorer rebuilds it. Runs twice in the
// grader; both runs must write the same bytes, so every step here is
// a plain deterministic copy — no timestamps, no randomness, no network.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const repoDir = dirname(fileURLToPath(import.meta.url));

mkdirSync(outDir, { recursive: true });

for (const name of ['game', 'screenshots']) {
  const target = join(outDir, name);
  rmSync(target, { recursive: true, force: true });
  cpSync(join(repoDir, name), target, { recursive: true });
}

writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

// The grader runs this program twice and requires identical bytes.
// Rebuild the dossier from the files just written and refuse to hand
// in a mismatch instead of silently shipping a nondeterministic one.
const written = readFileSync(join(outDir, 'dossier.json'));
const rebuilt = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
if (!written.equals(rebuilt)) {
  throw new Error('dossier is not deterministic: rebuild differs from the written file');
}
