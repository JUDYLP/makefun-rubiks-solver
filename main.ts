// Entry for make.fun rubiks-cube-solver-01: reads /input/<id>/cube.txt,
// writes /output/<id>/solution.txt. Six-orientation two-phase solver;
// all search budgets are deterministic node counts (never the wall clock),
// so two runs produce byte-identical output.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildAll, solve6Facelets, MOVES } from './solve6.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
buildAll();
for (const id of readdirSync(I).sort()) {
  // Per-cube isolation: one bad instance must never abort the whole set.
  let text = '';
  try {
    const cube = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
    const r = solve6Facelets(cube, { workPerOrient: 9000000, maxDepthSlack: 5, candLimit: 1200, tryLimit: 150, p2CapNodes: 1200000 });
    if (r) text = r.moves.map((m) => MOVES[m]).join(' ');
  } catch { /* leave this cube unanswered, keep going */ }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), text + '\n');
}
