// Thornlight Vale hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR, or /output), then writes dossier.json with the
// vendored dossier builder under this competition's limits. The output
// directory itself is never removed — only its contents are cleared — so
// the program works when the output path is a mounted directory.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function clearContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  const entries = readdirSync(from, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dst);
    } else if (entry.isFile()) {
      copyFileSync(src, dst);
    } else {
      throw new Error(`refusing to copy non-file entry: ${src}`);
    }
  }
}

function main(): void {
  const gameFrom = join(here, 'game');
  const shotsFrom = join(here, 'screenshots');
  if (!existsSync(gameFrom) || !statSync(gameFrom).isDirectory()) {
    throw new Error(`missing game directory beside main.ts: ${gameFrom}`);
  }
  if (!existsSync(shotsFrom) || !statSync(shotsFrom).isDirectory()) {
    throw new Error(`missing screenshots directory beside main.ts: ${shotsFrom}`);
  }

  clearContents(outputDir);
  copyTree(gameFrom, join(outputDir, 'game'));
  copyTree(shotsFrom, join(outputDir, 'screenshots'));

  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`wrote ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);
}

main();
