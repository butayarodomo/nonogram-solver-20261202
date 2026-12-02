// Reproducible local benchmark and independent clue validator for main.ts.
// Usage: node bench.ts <input_dir> [output_dir]

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const inputDir = resolve(process.argv[2] ?? '../nonogram-solver-01-run-20261202-kit/practice/input');
const tmpOut = process.argv[3] ? resolve(process.argv[3]) : mkdtempSync(join(tmpdir(), 'nono-bench-'));
const ownTmp = !process.argv[3];

function validate(puzzleTxt: string, solTxt: string): { ok: boolean; W: number; H: number } {
  const pl = puzzleTxt.trim().split('\n');
  const [W, H] = pl[0]!.trim().split(/\s+/).map(Number) as [number, number];
  const parseClue = (s: string) => (s.trim() === '0' ? [] : s.trim().split(/\s+/).map(Number));
  const rows = pl.slice(1, 1 + H).map(parseClue);
  const cols = pl.slice(1 + H, 1 + H + W).map(parseClue);
  const sl = solTxt.split('\n');
  if (sl.at(-1) === '') sl.pop();
  if (sl.length !== H) return { ok: false, W, H };
  const eq = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
  for (let y = 0; y < H; y++) {
    if (sl[y]!.length !== W || !/^[#.]+$/.test(sl[y]!)) return { ok: false, W, H };
    const runs: number[] = [];
    let r = 0;
    for (let x = 0; x < W; x++) {
      if (sl[y]![x] === '#') r++;
      else if (r) { runs.push(r); r = 0; }
    }
    if (r) runs.push(r);
    if (!eq(runs, rows[y]!)) return { ok: false, W, H };
  }
  for (let x = 0; x < W; x++) {
    const runs: number[] = [];
    let r = 0;
    for (let y = 0; y < H; y++) {
      if (sl[y]![x] === '#') r++;
      else if (r) { runs.push(r); r = 0; }
    }
    if (r) runs.push(r);
    if (!eq(runs, cols[x]!)) return { ok: false, W, H };
  }
  return { ok: true, W, H };
}

try {
  const t0 = performance.now();
  execFileSync(process.execPath, [resolve('main.ts')], {
    env: { ...process.env, MAKEFUN_INPUT_DIR: inputDir, MAKEFUN_OUTPUT_DIR: tmpOut },
    stdio: 'inherit',
  });
  const elapsed = performance.now() - t0;
  let solved = 0;
  const ids = readdirSync(inputDir).sort();
  for (const id of ids) {
    const pTxt = readFileSync(join(inputDir, id, 'puzzle.txt'), 'utf8');
    const sTxt = readFileSync(join(tmpOut, id, 'solution.txt'), 'utf8');
    const v = validate(pTxt, sTxt);
    if (v.ok) solved++;
    console.log(`${id} (${v.W}x${v.H}): ${v.ok ? 'PASS' : 'FAIL'}`);
  }
  console.log(`Total: ${solved}/${ids.length} solved in ${elapsed.toFixed(1)} ms`);
  if (solved !== ids.length) process.exit(1);
} finally {
  if (ownTmp) rmSync(tmpOut, { recursive: true, force: true });
}
