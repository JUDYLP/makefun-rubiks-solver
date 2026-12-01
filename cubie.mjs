import {solved,applyMove} from './cube.mjs';
export const CP_NAMES=['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
export const EP_NAMES=['UR','UF','UL','UB','DR','DF','DL','DB','FR','FL','BL','BR'];
// URFDLB facelet indices, in Kociemba cubie order.
const C=[[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const E=[[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
export class Cubie { constructor(cp=CP_NAMES.map((_,i)=>i),co=Array(8).fill(0),ep=EP_NAMES.map((_,i)=>i),eo=Array(12).fill(0)){this.cp=cp;this.co=co;this.ep=ep;this.eo=eo} }
export function fromFacelets(s){if(typeof s!=='string'||s.length!==54)throw Error('Expected 54 facelets');const c=new Cubie();for(let i=0;i<8;i++){let ori=0;while(ori<3&&s[C[i][ori]]!=='U'&&s[C[i][ori]]!=='D')ori++;if(ori===3)throw Error('Invalid corner');const a=s[C[i][(ori+1)%3]],b=s[C[i][(ori+2)%3]];const j=CP_NAMES.findIndex(n=>n[1]===a&&n[2]===b);if(j<0)throw Error('Invalid corner');c.cp[i]=j;c.co[i]=ori}for(let i=0;i<12;i++){const a=s[E[i][0]],b=s[E[i][1]];const j=EP_NAMES.findIndex(n=>(n[0]===a&&n[1]===b)||(n[0]===b&&n[1]===a));if(j<0)throw Error('Invalid edge');c.ep[i]=j;c.eo[i]=EP_NAMES[j][0]===a?0:1}return c}
export function toFacelets(c){let out=solved().split('');for(let i=0;i<8;i++)for(let n=0;n<3;n++)out[C[i][(n+c.co[i])%3]]=CP_NAMES[c.cp[i]][n];for(let i=0;i<12;i++)for(let n=0;n<2;n++)out[E[i][n^c.eo[i]]]=EP_NAMES[c.ep[i]][n];return out.join('')}
export function applyMovesFacelets(s,moves){for(const m of moves)s=applyMove(s,m);return s}
