// What each line does, for 8 facings: the blow, how far its plane is turned, and how far the steel is from the line on the glass.
//   node sandbox/lines.mjs [epee|dague|lance|hache|or] [loaded]
import { readLine, glassOf } from '../src/actors/player.js';
import { WEAPONS } from '../src/data/weapons.js';
const w = WEAPONS[process.argv[2] || 'epee'], loaded = process.argv[3] === 'loaded', D = Math.PI / 180;
const faces = [['haut', 180], ['haut-droite', 135], ['droite', 90], ['bas-droite', 45], ['bas', 0], ['bas-gauche', -45], ['gauche', -90], ['haut-gauche', -135]];
const short = { light1: 'G', light2: 'D', light3: 'E', thrust: 'E', stab1: 'E', chop: 'T', heavy: 'T', rise: 'M' };
console.log('G sweep to his left, D sweep to his right, E thrust, T falls, M rises; roll in degrees; (gap between line and steel on the glass)');
console.log('line'.padEnd(12) + [...Array(12)].map((_, i) => `${i * 30}`.padStart(11)).join(''));
let worst = 0, sum = 0, n = 0;
for (const [name, deg] of faces) { let s = name.padEnd(12); for (let i = 0; i < 12; i++) { const a = i * 30 * D, r = readLine(w, deg * D, Math.cos(a), Math.sin(a), 0, 1, loaded, true); s += `${short[r.clip]}${r.side || r.roll ? (r.roll / D).toFixed(0) : ''}(${(r.off / D).toFixed(0)})`.padStart(11); worst = Math.max(worst, r.off / D); sum += r.off / D; n++; } console.log(s); }
console.log(`mean gap ${(sum / n).toFixed(1)}, worst ${worst.toFixed(0)}`);
// one side then the other, any facing, any line: always two different sweeps
let bad = 0; for (let f = 0; f < 360; f += 5) for (let a = 0; a < 360; a += 5) { let prev = 0, lx = 0, ly = 0, last = ''; for (let k = 0; k < 6; k++) { const b = a * D + (k & 1 ? Math.PI : 0), x = Math.cos(b), y = Math.sin(b), r = readLine(w, f * D, x, y, prev, prev ? x * lx + y * ly : 1, false, true); if (k && r.clip === last) bad++; last = r.clip; prev = r.side; lx = x; ly = y; } } console.log('zigzags that repeat a blow:', bad);
