// Facelet model: URFDLB face order, standard Singmaster notation.
export const MOVES=['U','U2',"U'",'R','R2',"R'",'F','F2',"F'",'D','D2',"D'",'L','L2',"L'",'B','B2',"B'"];
const coords=[]; const normals=[];
// Each face's row/column mapped to a 3-D position and outward normal.
const faces=[['U',[0,1,0],[0,0,1],[1,0,0]],['R',[1,0,0],[0,-1,0],[0,0,-1]],['F',[0,0,1],[0,-1,0],[1,0,0]],['D',[0,-1,0],[0,0,-1],[1,0,0]],['L',[-1,0,0],[0,-1,0],[0,0,1]],['B',[0,0,-1],[0,-1,0],[-1,0,0]]];
for(const [,n,down,right] of faces) for(let r=0;r<3;r++) for(let c=0;c<3;c++){coords.push([n[0]+(r-1)*down[0]+(c-1)*right[0],n[1]+(r-1)*down[1]+(c-1)*right[1],n[2]+(r-1)*down[2]+(c-1)*right[2]]);normals.push(n)}
const key=(p,n)=>p.join(',')+'|'+n.join(','); const lookup=new Map(coords.map((p,i)=>[key(p,normals[i]),i]));
function rotate(v,axis,sign){const dot=v[0]*axis[0]+v[1]*axis[1]+v[2]*axis[2]; const cross=[axis[1]*v[2]-axis[2]*v[1],axis[2]*v[0]-axis[0]*v[2],axis[0]*v[1]-axis[1]*v[0]];return cross.map((x,i)=>-sign*x+axis[i]*dot)}
const perms={}; for(const f of ['U','R','F','D','L','B']){const axis=faces.find(x=>x[0]===f)[1], sign=-1; let p=Array.from({length:54},(_,i)=>i);for(let i=0;i<54;i++)if(coords[i].reduce((s,x,j)=>s+x*axis[j],0)===1){let q=rotate(coords[i],axis,sign), nn=rotate(normals[i],axis,sign);p[i]=lookup.get(key(q,nn))}perms[f]=p}
export function solved(){return 'U'.repeat(9)+'R'.repeat(9)+'F'.repeat(9)+'D'.repeat(9)+'L'.repeat(9)+'B'.repeat(9)}
export function applyMove(state,move){let f=move[0],n=move.endsWith('2')?2:move.endsWith("'")?3:1,s=state;while(n--)s=perms[f].map(i=>s[i]).join('');return s}
export function applyScramble(state,moves){for(const m of Array.isArray(moves)?moves:moves.trim().split(/\s+/))if(m)state=applyMove(state,m);return state}
export function isSolved(s){return s.length===54&&faces.every(([f],k)=>s.slice(k*9,k*9+9)===f.repeat(9))}
export function validateSolution(scramble,solution){return isSolved(applyScramble(scramble,solution))}
export function randomScramble(rng,n=25){let out=[],last='';for(let i=0;i<n;i++){let f;do{f='URFDLB'[Math.floor(rng()*6)]}while(f===last);last=f;out.push(f+['',"'",'2'][Math.floor(rng()*3)])}return out.join(' ')}
