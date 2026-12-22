import { FIRST } from '../data/texts.fr.js';

// The very first steps, with a light hand. Each hint is given once in a lifetime and leaves as soon as the thumb has understood.
export class First {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.off = []; this.now = null; }

  has(k) { return !!this.ctx.meta.hints[k]; }
  done(k) { if (!this.has(k)) this.run.g.remember(this.ctx.kit.meta.hintDone, k); if (this.now === k) { this.now = null; this.ctx.ui.hint(null); } }
  show(k) { if (this.has(k) || this.now === k) return; this.now = k; this.ctx.ui.hint(k); }
  hide() { if (this.now) { this.now = null; this.ctx.ui.hint(null); } }

  begin() {
    this.end();
    if (this.has('move') && this.has('strike') && this.has('dodge') && this.has('heavy')) return;
    const { bus, hero } = this.ctx;
    this.walked = 0; this.lx = hero.x; this.lz = hero.z; this.kills = 0; this.t = 0; this.wait = 0; this.slowed = 0; this.active = true;
    this.off = [
      bus.on('phase', (e) => this.phase(e)),
      bus.on('dodge', (e) => { if (e.hero === hero && !e.perfect) { if (this.slow) { this.slow = false; this.ctx.feel.slow(1, 0.01); } this.done('dodge'); } }),
      bus.on('hit', (e) => { if (e.attacker === hero) { this.done('strike'); if (hero.act.heavy) this.done('heavy'); } }),
      bus.on('kill', (e) => { if (e.attacker === hero) this.kills++; }),
    ];
    if (!this.has('move')) { this.run.lines.say(FIRST, 2.4, 'low', 5); this.wait = 2.9; }
  }

  phase({ who, phase }) {
    const { hero, feel } = this.ctx;
    if (who === hero) { if (phase === 'wind' && this.now === 'strike') this.done('strike'); return; }
    // Time waits for the thumb at the first blow, and once more if it has not understood. After that the night is the night.
    if (phase !== 'wind' || this.has('dodge') || this.slow || this.slowed >= 2 || !hero.alive) return;
    if (Math.hypot(who.x - hero.x, who.z - hero.z) > 3.6) return;
    this.slow = true; this.slowed++; this.left = 2.5; this.now = null; this.show('dodge');
    feel.slow(0.12, 2.5);
  }

  // real: seconds of the clock, because this must be readable while time is slowed.
  update(real) {
    if (!this.active) return;
    const { hero, enemies } = this.ctx;
    this.t += real;
    if (this.slow) { this.left -= real; if (this.left <= 0) { this.slow = false; if (this.now === 'dodge') this.hide(); } return; }
    this.walked += Math.min(0.3, Math.hypot(hero.x - this.lx, hero.z - this.lz)); this.lx = hero.x; this.lz = hero.z;
    if (this.wait > 0) { this.wait -= real; return; }
    if (!this.has('move')) { if (this.walked > 3) this.done('move'); else this.show('move'); return; }
    if (!this.has('strike')) {
      let near = false; for (const e of enemies) if (e.alive && Math.hypot(e.x - hero.x, e.z - hero.z) < 2.6) near = true;
      if (near) this.show('strike'); else if (this.now === 'strike') this.hide();
      return;
    }
    if (!this.has('heavy') && this.has('dodge') && this.kills >= 2 && !this.now) {
      let near = false; for (const e of enemies) if (e.alive && Math.hypot(e.x - hero.x, e.z - hero.z) < 6) near = true;
      if (near && !this.saidHeavy) { this.saidHeavy = true; this.show('heavy'); this.heavyT = 5; }
    }
    if (this.now === 'heavy') { this.heavyT -= real; if (this.heavyT <= 0) this.hide(); }
  }

  end() { for (const f of this.off) f(); this.off.length = 0; this.active = false; this.slow = false; this.hide(); }
}
