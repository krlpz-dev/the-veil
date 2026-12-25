import { yawOf } from '../../core/mathx.js';
import { Lanceur } from './lanceur.js';

// The one at the top of the tower of the abbey (src/game/belfry.js). He has more than one of them, and calls them one after the other: the ground goes black where one stands, or in a line that comes from him, or all around one. Three blows that have reached him and he is not there any more, he is on the other side of the room.
// Like the others, whoever strikes him while he raises his hands has nothing to be afraid of.
const FAN = 1.75, ROUND = 2.1, TIRED = 3, CROSS = 3.2;                             // metres: from one of a line to the next, from the middle of a ring; how many blows; how far from the middle he comes back
export class Doyen extends Lanceur {
  constructor(e) { super(e); this.turn = 0; this.had = e.hp; this.blows = 0; }
  // Where it falls, for each of the things he knows.
  spread(t, x, z) {
    const { e } = this, a = yawOf(x - e.x, z - e.z), kind = this.turn++ % 3; if (kind === 0) return [[x, z]];
    if (kind === 1) { const n = Math.max(2, Math.min(5, Math.round(Math.hypot(x - e.x, z - e.z) / FAN) + 1)); return Array.from({ length: n }, (_, i) => [e.x + Math.sin(a) * FAN * (i + 0.8), e.z + Math.cos(a) * FAN * (i + 0.8)]); }
    return Array.from({ length: 5 }, (_, i) => [x + Math.sin(a + (i * Math.PI * 2) / 5) * ROUND, z + Math.cos(a + (i * Math.PI * 2) / 5) * ROUND]);
  }
  step(dt) { const { e } = this; if (e.hp < this.had - 0.01) { this.had = e.hp; if (++this.blows >= TIRED && e.alive) { this.blows = 0; this.owes = true; } } return super.step(dt); }
  aims(dt) { if (this.owes && this.crosses()) return; super.aims(dt); }
  // He is not there any more.
  crosses() {
    this.owes = false; const { e } = this, { build, stage, audio, hero, kit, world } = this.ctx, c = build.marks?.belfry ? { x: 0, z: (build.entry.z + build.marks.belfry.chest.z) / 2 } : { x: e.x, z: e.z }, a = yawOf(c.x - hero.x, c.z - hero.z), to = kit.moveCircle(c.x, c.z, e.radius, Math.sin(a) * CROSS, Math.cos(a) * CROSS, world);
    for (const p of [{ x: e.x, z: e.z }, to]) stage.fx?.blood?.({ x: p.x, y: 1, z: p.z }, { x: 0, y: 1.4, z: 0 }, 0.8, 'black'); audio.play?.('void_open', { gain: 0.7, rate: 1.3, x: to.x - hero.x }); e.x = to.x; e.z = to.z; this.pause = Math.max(this.pause, 0.7); return true;
  }
}
