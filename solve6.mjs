// solve6.mjs — 6-orientation two-phase solve.
// For each choice of which face is U/D, relabel the rotated cube's letters with
// sigma (so rotated centres read standard), solve that state, map the moves
// back with the empirical move map, verify on the ORIGINAL facelets, keep the
// shortest verified solution. Every returned solution is physically checked;
// a failed check is never returned.
import { Cubie, fromFacelets, toFacelets } from './cubie.mjs';
import { solved, applyMove, applyScramble, isSolved, MOVES } from './cube.mjs';
import { buildAll, solve2 } from './solver2.mjs';

const FACES = [['U', [0, 1, 0], [0, 0, 1], [1, 0, 0]], ['R', [1, 0, 0], [0, -1, 0], [0, 0, -1]], ['F', [0, 0, 1], [0, -1, 0], [1, 0, 0]], ['D', [0, -1, 0], [0, 0, -1], [1, 0, 0]], ['L', [-1, 0, 0], [0, -1, 0], [0, 0, 1]], ['B', [0, 0, -1], [0, -1, 0], [-1, 0, 0]]];
const coords = [], normals = [];
for (const [, n, down, right] of FACES) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { coords.push([n[0] + (r - 1) * down[0] + (c - 1) * right[0], n[1] + (r - 1) * down[1] + (c - 1) * right[1], n[2] + (r - 1) * down[2] + (c - 1) * right[2]]); normals.push(n); }
const key = (p, n) => p.join(',') + '|' + n.join(',');
const lookup = new Map(coords.map((p, i) => [key(p, normals[i]), i]));
function rotateVec(v, axis, sign) { const dot = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2]; const cross = [axis[1] * v[2] - axis[2] * v[1], axis[2] * v[0] - axis[0] * v[2], axis[0] * v[1] - axis[1] * v[0]]; return cross.map((x, i) => -sign * x + axis[i] * dot); }
function matFromAxis(axis, sign) { return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => rotateVec(e, axis, sign)); }
function applyMat(M, v) { return [0, 1, 2].map((i) => M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]); }
function matMul(A, B) { return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => applyMat(A, applyMat(B, e))); }
const ID = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const rots = [ID]; const seen = new Set([JSON.stringify(ID)]);
for (let i = 0; i < rots.length; i++) for (const ax of AXES) for (const s of [-1, 1]) { const M = matMul(matFromAxis(ax, s), rots[i]); if (!seen.has(JSON.stringify(M))) { seen.add(JSON.stringify(M)); rots.push(M); } }
const FACE_NORM = Object.fromEntries(FACES.map(([f, n]) => [f, n]));
const FACE_LETTER = ['U', 'R', 'F', 'D', 'L', 'B'];

function buildOrientations() {
  const orientations = [];
  for (const M of rots) {
    const uFace = FACE_LETTER.find((f) => JSON.stringify(applyMat(M, FACE_NORM[f])) === JSON.stringify([0, 1, 0]));
    if (uFace && !orientations.some((o) => o.uFace === uFace)) orientations.push({ M, uFace });
  }
  for (const o of orientations) {
    const dest = new Array(54);
    for (let i = 0; i < 54; i++) dest[i] = lookup.get(key(applyMat(o.M, coords[i]), applyMat(o.M, normals[i])));
    o.rotPerm = new Array(54);
    for (let i = 0; i < 54; i++) o.rotPerm[dest[i]] = i;
    const MT = [[o.M[0][0], o.M[1][0], o.M[2][0]], [o.M[0][1], o.M[1][1], o.M[2][1]], [o.M[0][2], o.M[1][2], o.M[2][2]]];
    o.moveMap = {};
    for (let m = 0; m < 18; m++) {
      const face = FACE_LETTER[(m / 3) | 0], amt = m % 3;
      const nY = applyMat(MT, FACE_NORM[face]);
      const origFace = FACE_LETTER.find((f) => JSON.stringify(FACE_NORM[f]) === JSON.stringify(nY));
      o.moveMap[m] = FACE_LETTER.indexOf(origFace) * 3 + amt;
    }
    const rotSolved = o.rotPerm.map((idx) => solved()[idx]).join('');
    const sigma = {};
    for (let f = 0; f < 6; f++) sigma[rotSolved[9 * f + 4]] = FACE_LETTER[f];
    o.relabel = (st) => [...st].map((ch) => sigma[ch]).join('');
  }
  return orientations;
}

export const ORIENTATIONS = buildOrientations();

// Solve one cube (facelet string) across all 6 orientations.
// Returns { moves: [indices], orient, ms } or null. The returned moves are
// verified by replay on the ORIGINAL facelets before being returned.
export function solve6Facelets(facelets, { workPerOrient = 3000000, maxDepthSlack = 4, candLimit = 400, tryLimit = 60, p2CapNodes = 400000 } = {}) {
  const face = facelets;
  let best = null, bestOrient = null;
  for (const o of ORIENTATIONS) {
    const rotFace = o.rotPerm.map((idx) => face[idx]).join('');
    const rotCub = fromFacelets(o.relabel(rotFace));
    const sol = solve2(rotCub, { workBudget: workPerOrient, maxDepthSlack, candLimit, tryLimit, p2CapNodes });
    if (!sol) continue;
    const mapped = sol.map((m) => o.moveMap[m]);
    if (!isSolved(applyScramble(face, mapped.map((m) => MOVES[m]).join(' ')))) continue; // never trust unverified
    if (!best || mapped.length < best.length) { best = mapped; bestOrient = o.uFace; }
  }
  return best ? { moves: best, orient: bestOrient } : null;
}
export { buildAll, MOVES };
