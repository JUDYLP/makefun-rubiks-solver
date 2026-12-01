// Two-phase (Kociemba) solver — independent implementation built on the
// verified cubie model in cubie.mjs / cube.mjs. Coordinates, move tables and
// pruning tables are all generated at runtime from the model itself.
import { Cubie, fromFacelets } from './cubie.mjs';
import { solved, applyMove, MOVES } from './cube.mjs';

// ---------- cubie multiplication ----------
// Move cubies: the cubie state produced by applying each move to solved.
const moveCubies = MOVES.map((m) => fromFacelets(applyMove(solved(), m)));

// compose(state, moveCubie): cubie state after applying `moveCubie`'s move to `state`.
// Convention verified against the facelet model in tm0.mjs.
export function compose(s, b) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[i] = s.cp[b.cp[i]];
    co[i] = (s.co[b.cp[i]] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = s.ep[b.ep[i]];
    eo[i] = (s.eo[b.ep[i]] + b.eo[i]) % 2;
  }
  return new Cubie(cp, co, ep, eo);
}
export function applyMoveCubie(s, mi) { return compose(s, moveCubies[mi]); }

// ---------- coordinates ----------
// twist: base-3 of co[0..6] (co[7] is determined by the sum rule)
export function getTwist(c) { let t = 0; for (let i = 0; i < 7; i++) t = t * 3 + c.co[i]; return t; }
export function setTwist(c, t) {
  let sum = 0;
  for (let i = 6; i >= 0; i--) { c.co[i] = t % 3; sum += c.co[i]; t = (t / 3) | 0; }
  c.co[7] = (3 - (sum % 3)) % 3;
}
// flip: base-2 of eo[0..10]
export function getFlip(c) { let f = 0; for (let i = 0; i < 11; i++) f = f * 2 + c.eo[i]; return f; }
export function setFlip(c, f) {
  let sum = 0;
  for (let i = 10; i >= 0; i--) { c.eo[i] = f % 2; sum += c.eo[i]; f = (f / 2) | 0; }
  c.eo[11] = (2 - (sum % 2)) % 2;
}
// UDSlice: colex rank of the position set of slice edges (values 8..11)
const Cnk = [];
for (let n = 0; n <= 12; n++) { Cnk.push([]); for (let k = 0; k <= 12; k++) Cnk[n].push(k === 0 ? 1 : (n === 0 ? 0 : Cnk[n - 1][k - 1] + Cnk[n - 1][k])); }
const isSliceEdge = (e) => e >= 8;
export function getSlice(c) {
  // rank the position set in reversed position indices (q = 11 - i) so that the
  // solved set {8,9,10,11} maps to coordinate 0 (it is the phase-1 goal).
  const pos = [];
  for (let i = 0; i < 12; i++) if (isSliceEdge(c.ep[i])) pos.push(11 - i);
  pos.sort((a, b) => a - b);
  let s = 0;
  for (let j = 0; j < 4; j++) s += Cnk[pos[j]][j + 1];
  return s;
}
export function setSlice(c, s) {
  const qpos = [];
  let rem = s;
  for (let j = 3; j >= 0; j--) {
    let p = j;
    while (Cnk[p + 1][j + 1] <= rem) p++;
    qpos.push(p); rem -= Cnk[p][j + 1];
  }
  qpos.reverse();
  const pos = qpos.map((q) => 11 - q);
  const inPos = new Set(pos);
  let si = 8, ui = 0;
  for (let i = 0; i < 12; i++) c.ep[i] = inPos.has(i) ? si++ : ui++;
  // ui runs 0..7 across the 8 non-slice positions — but values must skip slice edges:
  // rebuild cleanly:
  let sIdx = 0, uIdx = 0; const ud = [0, 1, 2, 3, 4, 5, 6, 7], sl = [8, 9, 10, 11];
  for (let i = 0; i < 12; i++) c.ep[i] = inPos.has(i) ? sl[sIdx++] : ud[uIdx++];
}
// corner permutation rank (Lehmer code), 0..40319
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
export function getCornerPerm(c) {
  let r = 0;
  for (let i = 0; i < 8; i++) { let k = 0; for (let j = i + 1; j < 8; j++) if (c.cp[j] < c.cp[i]) k++; r += k * FACT[7 - i]; }
  return r;
}
export function setCornerPerm(c, r) {
  const vals = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let i = 0; i < 8; i++) { const k = (r / FACT[7 - i]) | 0; r -= k * FACT[7 - i]; c.cp[i] = vals.splice(k, 1)[0]; }
}
// UD edge permutation rank: permutation of ep values 0..7 in positions 0..7
export function getUDEdgePerm(c) {
  let r = 0;
  for (let i = 0; i < 8; i++) { let k = 0; for (let j = i + 1; j < 8; j++) if (c.ep[j] < c.ep[i]) k++; r += k * FACT[7 - i]; }
  return r;
}
export function setUDEdgePerm(c, r) {
  const vals = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let i = 0; i < 8; i++) { const k = (r / FACT[7 - i]) | 0; r -= k * FACT[7 - i]; c.ep[i] = vals.splice(k, 1)[0]; }
  for (let i = 8; i < 12; i++) c.ep[i] = i;
}
// slice permutation rank: order of slice edges (8..11) in positions 8..11, 0..23
export function getSlicePerm(c) {
  let r = 0; const v = [c.ep[8] - 8, c.ep[9] - 8, c.ep[10] - 8, c.ep[11] - 8];
  for (let i = 0; i < 4; i++) { let k = 0; for (let j = i + 1; j < 4; j++) if (v[j] < v[i]) k++; r += k * FACT[3 - i]; }
  return r;
}
export function setSlicePerm(c, r) {
  const vals = [0, 1, 2, 3];
  for (let i = 0; i < 4; i++) { const k = (r / FACT[3 - i]) | 0; r -= k * FACT[3 - i]; c.ep[8 + i] = vals.splice(k, 1)[0] + 8; }
}

// ---------- move tables ----------
function buildMoveTable(size, getCoord, setCoord, base) {
  const tab = new Uint16Array(size * 18);
  const c = new Cubie();
  for (let v = 0; v < size; v++) {
    // start from a fresh identity cubie each time, set only this coordinate
    const fresh = new Cubie();
    if (base) base(fresh);
    setCoord(fresh, v);
    for (let m = 0; m < 18; m++) tab[v * 18 + m] = getCoord(compose(fresh, moveCubies[m]));
  }
  return tab;
}

export const N_TWIST = 2187, N_FLIP = 2048, N_SLICE = 495, N_CPERM = 40320, N_EPERM = 40320, N_SPERM = 24;
export let twistMove, flipMove, sliceMove, cpermMove, epermMove, spermMove;
export function buildMoveTables() {
  twistMove = buildMoveTable(N_TWIST, getTwist, (c, v) => setTwist(c, v));
  flipMove = buildMoveTable(N_FLIP, getFlip, (c, v) => setFlip(c, v));
  sliceMove = buildMoveTable(N_SLICE, getSlice, (c, v) => setSlice(c, v));
  cpermMove = buildMoveTable(N_CPERM, getCornerPerm, (c, v) => setCornerPerm(c, v));
  epermMove = buildMoveTable(N_EPERM, getUDEdgePerm, (c, v) => setUDEdgePerm(c, v));
  spermMove = buildMoveTable(N_SPERM, getSlicePerm, (c, v) => { for (let i = 0; i < 8; i++) c.ep[i] = i; setSlicePerm(c, v); });
}

// ---------- pruning tables (BFS) ----------
export const PHASE2_MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16]; // U U2 U' D D2 D' R2 L2 F2 B2
export let pruneTS, pruneFS, pruneCS, pruneES;
function bfsPrune(sizeA, sizeB, moveA, moveB, moves) {
  const tab = new Uint8Array(sizeA * sizeB).fill(255);
  tab[0] = 0;
  let queue = [0], depth = 0;
  while (queue.length) {
    const next = [];
    depth++;
    for (const idx of queue) {
      const a = (idx / sizeB) | 0, b = idx % sizeB;
      for (const m of moves) {
        const na = moveA[a * 18 + m], nb = moveB[b * 18 + m];
        const nidx = na * sizeB + nb;
        if (tab[nidx] === 255) { tab[nidx] = depth; next.push(nidx); }
      }
    }
    queue = next;
  }
  return tab;
}
const ALL18 = Array.from({ length: 18 }, (_, i) => i);
export function buildPruneTables() {
  pruneTS = bfsPrune(N_TWIST, N_SLICE, twistMove, sliceMove, ALL18);
  pruneFS = bfsPrune(N_FLIP, N_SLICE, flipMove, sliceMove, ALL18);
  pruneCS = bfsPrune(N_CPERM, N_SPERM, cpermMove, spermMove, PHASE2_MOVES);
  pruneES = bfsPrune(N_EPERM, N_SPERM, epermMove, spermMove, PHASE2_MOVES);
}
export function buildAll() { buildMoveTables(); buildPruneTables(); }

// ---------- IDA* ----------
const FACE = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5]; // move -> face U R F D L B

function dfsPhase1(twist, flip, slice, bound, depth, lastFace, path, out, limit) {
  const h = Math.max(pruneTS[twist * N_SLICE + slice], pruneFS[flip * N_SLICE + slice]);
  if (h === 0) { out.push([...path]); return out.length >= limit; }
  if (depth + h > bound) return false;
  for (let m = 0; m < 18; m++) {
    const f = FACE[m];
    if (f === lastFace) continue;
    path.push(m);
    if (dfsPhase1(twistMove[twist * 18 + m], flipMove[flip * 18 + m], sliceMove[slice * 18 + m], bound, depth + 1, f, path, out, limit)) return true;
    path.pop();
    if (out.length >= limit) return true;
  }
  return false;
}
// Find up to `limit` phase-1 solutions of exactly depth <= bound (iterative deepening from h0).
export function phase1Solutions(cubie, maxDepth, limit) {
  const twist = getTwist(cubie), flip = getFlip(cubie), slice = getSlice(cubie);
  const h0 = Math.max(pruneTS[twist * N_SLICE + slice], pruneFS[flip * N_SLICE + slice]);
  const out = [];
  for (let bound = h0; bound <= maxDepth && out.length < limit; bound++) {
    dfsPhase1(twist, flip, slice, bound, 0, -1, [], out, limit);
    // keep only solutions of the current bound length to mimic IDA* layering:
    if (out.length) break;
  }
  return out;
}

function dfsPhase2(cp, ep, sp, bound, depth, lastFace, path) {
  const h = Math.max(pruneCS[cp * N_SPERM + sp], pruneES[ep * N_SPERM + sp]);
  if (h === 0) return path;
  if (depth + h > bound) return null;
  for (const m of PHASE2_MOVES) {
    const f = FACE[m];
    if (f === lastFace) continue;
    path.push(m);
    const r = dfsPhase2(cpermMove[cp * 18 + m], epermMove[ep * 18 + m], spermMove[sp * 18 + m], bound, depth + 1, f, path);
    if (r) return r;
    path.pop();
  }
  return null;
}
export function phase2Solve(cubie, maxDepth) {
  const cp = getCornerPerm(cubie), ep = getUDEdgePerm(cubie), sp = getSlicePerm(cubie);
  const h0 = Math.max(pruneCS[cp * N_SPERM + sp], pruneES[ep * N_SPERM + sp]);
  for (let bound = h0; bound <= maxDepth; bound++) {
    const r = dfsPhase2(cp, ep, sp, bound, 0, -1, []);
    if (r) return [...r];
  }
  return null;
}

// merge adjacent same-face moves in a move-index list (returns new list)
const FACE_OF = (m) => FACE[m];
const AMT = (m) => [1, 2, 3][m % 3]; // quarter turns clockwise: 1,2,3(for ')
const mkMove = (face, amt) => face * 3 + (amt - 1); // amt 1->x, 2->x2, 3->x'
export function mergeMoves(list) {
  const out = [];
  for (const m of list) {
    const f = FACE_OF(m);
    if (out.length && FACE_OF(out[out.length - 1]) === f) {
      const prev = out.pop();
      const a = (AMT(prev) + AMT(m)) % 4;
      if (a !== 0) out.push(mkMove(f, a));
    } else out.push(m);
  }
  return out;
}

// Full solve: search phase-1 depths upward, complete with phase 2, keep shortest total.
export function solve(cubie, { maxTotal = 25, p1Limit = 30 } = {}) {
  let state = cubie;
  if (getTwist(state) === 0 && getFlip(state) === 0 && getSlice(state) === 0 &&
      getCornerPerm(state) === 0 && getUDEdgePerm(state) === 0 && getSlicePerm(state) === 0) return [];
  let best = null;
  const h1 = Math.max(pruneTS[getTwist(state) * N_SLICE + getSlice(state)], pruneFS[getFlip(state) * N_SLICE + getSlice(state)]);
  for (let d1 = h1; d1 <= maxTotal; d1++) {
    if (best && d1 >= best.length) break;
    const sols = phase1Solutions(state, d1, p1Limit);
    for (const s1 of sols) {
      if (s1.length !== d1) continue;
      let mid = state;
      for (const m of s1) mid = applyMoveCubie(mid, m);
      const budget = (best ? best.length : maxTotal + 1) - d1 - 1;
      if (budget < 0) continue;
      const s2 = phase2Solve(mid, Math.min(budget, maxTotal - d1));
      if (s2) {
        const total = mergeMoves([...s1, ...s2]);
        if (!best || total.length < best.length) best = total;
      }
    }
    if (best && best.length <= d1 + 1) break;
  }
  return best;
}
export { MOVES };

// ---------- optimized solve: many phase-1 candidates, ranked by phase-2 heuristic ----------
function dfsPhase1Exact(twist, flip, slice, bound, depth, lastFace, path, out, limit) {
  workNodes++;
  const h = Math.max(pruneTS[twist * N_SLICE + slice], pruneFS[flip * N_SLICE + slice]);
  if (h === 0) { if (depth === bound) out.push([...path]); return out.length >= limit; }
  if (depth + h > bound || depth >= bound) return false;
  for (let m = 0; m < 18; m++) {
    const f = FACE[m];
    if (f === lastFace) continue;
    path.push(m);
    const stop = dfsPhase1Exact(twistMove[twist * 18 + m], flipMove[flip * 18 + m], sliceMove[slice * 18 + m], bound, depth + 1, f, path, out, limit);
    path.pop();
    if (stop) return true;
  }
  return false;
}
export function phase1Exact(cubie, depth, limit) {
  const out = [];
  dfsPhase1Exact(getTwist(cubie), getFlip(cubie), getSlice(cubie), depth, 0, -1, [], out, limit);
  return out;
}
export function phase2Heuristic(cubie) {
  const sp = getSlicePerm(cubie);
  return Math.max(pruneCS[getCornerPerm(cubie) * N_SPERM + sp], pruneES[getUDEdgePerm(cubie) * N_SPERM + sp]);
}

// Node-capped phase-2 IDA* (returns null when the cap trips).
let p2Nodes = 0, p2Cap = Infinity;
let workNodes = 0; // deterministic work counter (never the wall clock)
export function getWorkNodes() { return workNodes; }
function dfsPhase2Capped(cp, ep, sp, bound, depth, lastFace, path) {
  workNodes++;
  if (++p2Nodes > p2Cap) return null;
  const h = Math.max(pruneCS[cp * N_SPERM + sp], pruneES[ep * N_SPERM + sp]);
  if (h === 0) return path;
  if (depth + h > bound) return null;
  for (const m of PHASE2_MOVES) {
    const f = FACE[m];
    if (f === lastFace) continue;
    path.push(m);
    const r = dfsPhase2Capped(cpermMove[cp * 18 + m], epermMove[ep * 18 + m], spermMove[sp * 18 + m], bound, depth + 1, f, path);
    if (r) return r;
    path.pop();
    if (p2Nodes > p2Cap) return null;
  }
  return null;
}
export function phase2SolveCapped(cubie, maxDepth, nodeCap) {
  p2Nodes = 0; p2Cap = nodeCap;
  const cp = getCornerPerm(cubie), ep = getUDEdgePerm(cubie), sp = getSlicePerm(cubie);
  const h0 = Math.max(pruneCS[cp * N_SPERM + sp], pruneES[ep * N_SPERM + sp]);
  for (let bound = h0; bound <= maxDepth; bound++) {
    const r = dfsPhase2Capped(cp, ep, sp, bound, 0, -1, []);
    if (r) return [...r];
    if (p2Nodes > p2Cap) return null;
  }
  return null;
}

// Optimized full solve within a deterministic work budget (node counts only,
// so two runs of the program produce byte-identical output).
export function solve2(cubie, { workBudget = 3000000, maxDepthSlack = 4, candLimit = 400, tryLimit = 60, p2CapNodes = 400000 } = {}) {
  const w0 = workNodes;
  const twist = getTwist(cubie), flip = getFlip(cubie), slice = getSlice(cubie);
  if (twist === 0 && flip === 0 && slice === 0 && getCornerPerm(cubie) === 0 && getUDEdgePerm(cubie) === 0 && getSlicePerm(cubie) === 0) return [];
  const h1 = Math.max(pruneTS[twist * N_SLICE + slice], pruneFS[flip * N_SLICE + slice]);
  let best = null;
  for (let d1 = h1; d1 <= h1 + maxDepthSlack; d1++) {
    if (best && d1 >= best.length) break;
    if (workNodes - w0 > workBudget) break;
    const cands = [];
    const sols = phase1Exact(cubie, d1, candLimit);
    for (const s1 of sols) {
      let mid = cubie;
      for (const m of s1) mid = applyMoveCubie(mid, m);
      cands.push({ s1, mid, h2: phase2Heuristic(mid) });
    }
    cands.sort((a, b) => a.h2 - b.h2);
    let tried = 0;
    for (const { s1, mid, h2 } of cands) {
      if (workNodes - w0 > workBudget) break;
      const cap = best ? best.length - d1 - 1 : 24 - d1;
      if (h2 > cap) continue;
      if (++tried > tryLimit) break;
      const s2 = phase2SolveCapped(mid, cap, p2CapNodes);
      if (s2) {
        const total = mergeMoves([...s1, ...s2]);
        if (!best || total.length < best.length) best = total;
        if (best && best.length <= d1 + 1) break;
      }
    }
    if (best && best.length <= h1 + 1) break;
  }
  return best;
}
