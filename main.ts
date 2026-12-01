// Ember Isle — make.fun entry program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into the output
// directory and writes /output/dossier.json with the vendored make.fun
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Clear stale copies first: without this, a re-run over an old output dir
// would merge with the previous game/ and screenshots/, so a deleted file
// could survive into the dossier and two runs could disagree.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = listRefusals(out, caps);
  console.error(`main.ts: no dossier.json written (${found.length} reason${found.length === 1 ? '' : 's'}):`);
  for (const line of found) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// A short, independent check of the same caps buildDossier enforces, so a
// local run prints every problem at once instead of only the first one.
function listRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  // Walk game/: count entries, sum bytes, watch path lengths, find index.html.
  const gameDir = join(dir, 'game');
  let entries = 0;
  let totalBytes = 0;
  let indexBytes: number | undefined;
  const stack: string[] = [''];
  let gameOk = true;
  try {
    if (!lstatSync(gameDir).isDirectory()) gameOk = false;
  } catch {
    gameOk = false;
  }
  if (!gameOk) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        found.push(`dossier: game/${rel} cannot be read`);
        continue;
      }
      for (const e of listing) {
        const p = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(p) > (caps.game_path_max_bytes ?? 1000)) {
          found.push(`dossier cap: game/${p} path is over ${n(caps.game_path_max_bytes ?? 1000)} bytes`);
        }
        entries++;
        const full = join(gameDir, p);
        if (e.isDirectory()) stack.push(p);
        else if (e.isFile()) {
          const size = lstatSync(full).size;
          totalBytes += size;
          if (p === 'index.html') indexBytes = size;
        } else {
          found.push(`dossier: game/${p} is a link or special file (plain files only)`);
        }
      }
    }
    if (entries > (caps.game_max_files ?? 993)) found.push(`dossier cap: game/ has ${n(entries)} entries (max ${n(caps.game_max_files ?? 993)})`);
    if (totalBytes > (caps.game_max_bytes ?? 50331648)) found.push(`dossier cap: game/ files total ${n(totalBytes)} bytes (max ${n(caps.game_max_bytes ?? 50331648)})`);
    if (indexBytes === undefined) found.push('dossier: game/index.html is missing');
    else if (indexBytes > 1048576) found.push(`dossier cap: game/index.html is ${n(indexBytes)} bytes (max 1,048,576)`);
  }

  // Check screenshots/: count, names, sizes, PNG/JPEG magic bytes.
  const shotsDir = join(dir, 'screenshots');
  let shotsOk = true;
  try {
    if (!lstatSync(shotsDir).isDirectory()) shotsOk = false;
  } catch {
    shotsOk = false;
  }
  if (!shotsOk) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = caps.screenshots?.max ?? 4;
    const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
    if (names.length === 0) found.push('dossier: screenshots/ holds no image');
    if (names.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(names.length)} files (max ${n(maxShots)})`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: bad name (letters, digits, . _ -, 1-128 chars)`);
      }
      const full = join(shotsDir, name);
      const size = lstatSync(full).size;
      if (size > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(full, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  if (found.length === 0) found.push('main.ts: no refusal found by the local check');
  return found;
}
