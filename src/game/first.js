import { shown } from '../core/glass.js';
import { EYE } from '../data/eye.js';
import { FIRST, HINTS } from '../data/texts.js';
import { HINT_KEYS } from './meta.js';
import { QUICK } from './things.js';
import { ITEMS } from '../data/items.js';

// In the very first life of all, a triangle shows him where his things are (src/ui/arrow.js), until he has put his hands there.
// The very first steps, with a light hand. Each hint is given once in a lifetime and leaves as soon as the thumb has understood:
// walk, draw, draw back, stop a blow, get away, let the weapon weigh. Later: what is in the corner, what the dead have on them, what they had in their hands, how a wound is taken care of, how what a page has taught is called, what can be done with the black that comes out of the ground, that one can sit down by a fire, that he can run, and that with a dagger he can go behind them.
// And the first time he has something of a kind, or stands near something of a kind: what it is for, and where to touch (KINDS, NEARBY).
// One is given once it has been there long enough to be read, once he has closed it, or once he has done it. Only the first two steps, walking and striking, stay until he has done them. He can ask not to be told, or to be told everything once more (src/ui/help.js).
const CLOSE = 3.3, NOW = 0.15, SLOW = 0.045, WAITS = 4.5;      // metres; seconds before it touches when time begins to wait; what is left of time meanwhile, and how long it waits
const READ = 3, LASTS = 4.5, EACH = 0.055, REST = -12, NEXT = 4.6;               // seconds: there for that long, it has been read; how long one stays, and more for each letter of it; from one to the next; metres: how close something is when he is told of it
const HIGH = { bag: 0.55, chest: 0.85, barrel: 1.25 };                           // metres: how high the triangle stands over it
// What he has: the first of them that is true and has not been told.
const quick = (f, ok) => QUICK.some((p) => { const t = f.ctx.things.get(p); return t && ok(t); }), carries = (f, ok) => f.ctx.things.inBag.some(ok);
const KINDS = {
  level: (f) => f.ctx.growth?.owed > 0,
  heal: (f) => quick(f, (t) => t.kind === 'item' && (ITEMS[t.id].closes || ITEMS[t.id].light >= 0.2)),
  gear: (f) => !!f.ctx.things.get('rest') || carries(f, (t) => t.kind === 'wear' || t.kind === 'relic'),
  power: (f) => f.ctx.growth?.actives?.length > 0,
  spells: (f) => f.ctx.magic.known.length > 0,
  bone: (f) => quick(f, (t) => t.kind === 'bone'),
  camp: (f) => quick(f, (t) => t.kind === 'fire'),
  brew: (f) => carries(f, (t) => t.kind === 'vessel') || f.ctx.things.inBag.filter((t) => t.id === 'herbs').length > 1,
  piece: (f) => carries(f, (t) => t.kind === 'piece'),
  trinket: (f) => carries(f, (t) => t.kind === 'trinket'),
  coins: (f) => f.ctx.things.coins > 0,
};
const NEARBY = { page: ['page', 0.6], leaf: ['leaf', 0.2], chest: ['coffer', 0.4], trader: ['trader', 0.4], meet: ['meet', 0.6] };          // what lies or sits there: its hint, and how high the finger is
const ASKS = new Set(['fire', 'rift', 'search', 'tool', ...Object.values(NEARBY).map(([k]) => k)]);          // when he begins to do something while one of them is there, he has understood
const LATER = ['use', 'search', 'tool', 'wound', 'rift', 'fire', 'run', ...Object.keys(KINDS), ...Object.values(NEARBY).map(([k]) => k)];          // what is only said when nobody is near

export class First {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.off = []; this.now = null; this.seen = 0; if (this.ctx.ui) this.ctx.ui.teaches = (k, at, o) => this.within(k, at, o); }

  has(k) { return !!this.ctx.meta.hints[k]; }
  get wanted() { return this.ctx.meta.settings?.hints !== false; }
  long(k) { return LASTS + EACH * (HINTS[k]?.length || 0); }
  done(k) { if (!this.has(k)) this.run.g.remember(this.ctx.kit.meta.hintDone, k); if (this.now === k) { this.now = null; this.ctx.ui.hint(null); } }
  show(k, s = this.long(k), at = null) { if (this.has(k) || this.now === k || !this.wanted) return; this.now = k; this.left = s; this.seen = 0; this.ctx.ui.hint(k, at, { closes: () => { const { slow } = this; this.done(k); if (slow) this.go(); } }); }
  // Those that have been there long enough to be read do not come back.
  hide() { const k = this.now; if (!k) return; if (k !== 'move' && k !== 'trace' && this.seen >= READ) { this.done(k); return; } this.now = null; this.ctx.ui.hint(null); }
  // A screen that is open has something to show. at: where on the glass.
  within(k, at, o = {}) { if (this.has(k) || !this.wanted) return; const { ui } = this.ctx; this.now = null; ui.hint(k, at, o); this.done(k); const me = ui.hinting; if (me) ui.clock.wait(this.long(k)).then(() => { if (ui.hinting === me) ui.hint(null); }); }

  begin() {
    this.end();
    if (HINT_KEYS.every((k) => this.has(k))) return;
    const { bus, hero } = this.ctx;
    this.walked = 0; this.lx = hero.x; this.lz = hero.z; this.kills = 0; this.wait = 0; this.waits = { parry: 0, swipe: 0, use: 0, search: 0, tool: 0, wound: 0, cast: 0, rift: 0, fire: 0, run: 0, slip: 0 }; this.quiet = 0; this.asked = new WeakSet(); this.said = {}; this.active = true;
    this.off = [
      bus.on('unpacks', () => { this.done('chest'); this.shows(false); }),
      bus.on('phase', ({ who, phase }) => { if (who === hero && phase === 'wind' && !hero.loading) this.blow(hero.act); }),
      bus.on('guard', () => { this.go('parry'); }),
      bus.on('parry', () => { this.done('parry'); }),
      bus.on('dodge', (e) => { if (e.hero === hero && !e.perfect) { this.go('swipe'); this.done('swipe'); } }),
      bus.on('slip', (e) => { if (e.hero === hero) this.done('slip'); }),
      bus.on('hurt', () => this.go()),
      bus.on('kill', (e) => { if (e.attacker === hero) this.kills++; }),
      bus.on('use', () => this.done('use')), bus.on('search', () => this.done('search')), bus.on('pick', () => this.done('tool')), bus.on('healed', () => this.done('wound')), bus.on('cast', (e) => { if (e.hero === hero && e.what === 'begin') this.done('cast'); }),
    ];
    if (!this.has('move')) { this.wait = EYE.on ? 2.9 : 1; if (EYE.on) this.run.lines.say(FIRST, 2.4, 'low', 5); }          // the words are put away with the Eye (data/eye.js); without a wait the hint would show, go and come back
  }

  blow(a) {
    if (a.heavy) { this.done('hold'); return; }
    if (!this.has('trace')) { this.done('trace'); return; }
    if (a.born) this.done('back');
  }

  // Time waits for the thumb, just before the first blows touch. Whoever answers then has already understood when.
  hold(k, e) { this.asked.add(e.blow); this.waits[k]++; this.slow = k; this.serial = e.blow.serial; this.t = WAITS; this.now = null; this.show(k); this.ctx.feel.slow(SLOW, WAITS); }
  go() { if (!this.slow) return; if (this.now === this.slow) this.hide(); this.slow = null; this.ctx.feel.slowLeft = 0; }

  // Where his things are, as long as he is free to go there and nobody is upon him.
  shows(on) { if (on === !!this.shown) return; this.shown = on; const { ui, stage } = this.ctx, c = this.run.marks.first; ui.points?.(on ? () => shown(stage.toScreen({ x: c.x, y: HIGH[c.id] ?? HIGH.chest, z: c.z })) : null); }
  get calls() { const { ctx, run } = this; return this.wanted && (run.firstLife || this.ctx.meta.hints.chest === false) && !this.has('chest') && !!run.marks.first && !run.marks.first.done && run.playing && !ctx.director.engaged && ctx.hero.alive; }

  // real: seconds of the clock, because this must be readable while time is slowed.
  update(real) {
    if (!this.active) return;
    this.shows(this.calls);
    const { hero, enemies } = this.ctx;
    if (this.now && !this.wanted) this.hide(); if (this.now && !(this.ctx.ui.hinting?.quiet > 0.5)) this.seen += real;
    if (this.slow) { this.t -= real; if (this.t <= 0 || !hero.alive) this.go(); return; }
    if (!this.run.playing) { this.lx = hero.x; this.lz = hero.z; this.wait -= real; if (ASKS.has(this.now) && !this.run.g.paused) this.done(this.now); else this.hide(); return; }                    // he is busy, or walks by himself
    this.walked += Math.min(0.3, Math.hypot(hero.x - this.lx, hero.z - this.lz)); this.lx = hero.x; this.lz = hero.z;
    if (hero.rush > 0.5) this.done('run');
    if (this.wait > 0) { this.wait -= real; return; }
    if (this.now && this.now !== 'move' && this.now !== 'trace' && (this.left -= real) <= 0) this.hide();
    let near = 99, foe = null;
    for (const e of enemies) {
      if (!e.alive || e.hidden) continue; const d = Math.hypot(e.x - hero.x, e.z - hero.z); if (d < near) near = d;
      if (e.blow && e.blow.stage !== 'recover' && e.due > 0 && e.due <= NOW && d < e.blow.move.reach + 0.8 && hero.alive && !hero.safe) foe = e;
    }
    if (foe && this.wanted && this.serial !== foe.blow.serial && (hero.phase === 'free' || hero.phase === 'recover' || hero.phase === 'wind') && !hero.winded) {
      const wild = foe.blow.move.wild;
      if (!wild && !this.has('parry') && this.waits.parry < 3) { this.hold('parry', foe); return; }
      if (!this.has('swipe') && (wild || this.has('parry')) && this.waits.swipe < 2) { this.hold('swipe', foe); return; }
    }
    if (!this.has('move')) { if (this.walked > 3) this.done('move'); else this.show('move'); if (near > CLOSE) return; }
    if (!this.has('trace')) { if (near < CLOSE) this.show('trace'); else if (this.now === 'trace') this.hide(); this.calm(real, near); return; }
    if (!this.has('back')) { if (near < CLOSE && !this.now && !this.said.back) { this.said.back = true; this.show('back'); } }
    if (!this.has('hold') && this.has('parry') && this.kills >= 3 && !this.now && !this.said.hold && near < 6) { this.said.hold = true; this.show('hold'); }
    if (!this.has('cast') && !this.now && this.waits.cast < 3 && near > 2 && near < 7 && this.said.cast !== this.run.step && this.answers) { this.said.cast = this.run.step; this.waits.cast++; this.show('cast'); }
    if (!this.has('slip') && this.has('swipe') && !this.now && this.waits.slip < 3 && this.said.slip !== this.run.step && hero.weaponDef?.class === 'dagger' && hero.foe && near < CLOSE) { this.said.slip = this.run.step; this.waits.slip++; this.show('slip'); }
    this.calm(real, near);
  }
  // Something would come if he called.
  get answers() { const { magic } = this.ctx, t = magic.which(null); return !!t && t.kind === 'spell' && magic.ready(t); }
  // Nobody is near: there is time to look into the corner, or into a pocket.
  calm(real, near) {
    const { hero, director, things, stage, wounds } = this.ctx, { marks } = this.run, alone = near > 7 && !director.engaged && hero.phase === 'free' && this.run.playing; this.quiet = alone ? this.quiet + real : 0;
    if (LATER.includes(this.now) && !alone && hero.phase !== 'use') { this.hide(); return; } if (this.now || this.quiet < 1.2) return;
    if (!this.has('use') && this.waits.use < 3 && hero.light < 0.62 && QUICK.some((p) => things.get(p))) { this.waits.use++; this.quiet = -14; this.show('use'); return; }
    if (!this.has('wound') && this.waits.wound < 3 && wounds.list.length && things.inBag.some((t) => wounds.heals(t))) { this.waits.wound++; this.quiet = -14; this.show('wound'); return; }
    if (!this.has('rift') && this.waits.rift < 2 && this.run.rift.worth && Math.hypot(hero.x - this.run.rift.x, hero.z - this.run.rift.z) < 4.5) { const { rift } = this.run; this.waits.rift++; this.quiet = -14; this.show('rift', undefined, () => shown(stage.toScreen({ x: rift.x, y: 0.1, z: rift.z }))); return; }
    if (!this.has('fire') && this.waits.fire < 2) { const f = this.run.fires.calls(hero); if (f) { this.waits.fire++; this.quiet = -14; this.show('fire', undefined, () => shown(stage.toScreen({ x: f.x, y: 0.35, z: f.z }))); return; } }
    if (this.has('search') && !this.has('tool') && this.waits.tool < 2) { const a = marks.arm(1.9), q = a?.at[1]; if (q) { this.waits.tool++; this.quiet = -10; this.show('tool', undefined, () => shown(stage.toScreen({ x: q.x, y: 0.15, z: q.z }))); return; } }
    if (this.kinds()) return;
    if (!this.has('run') && this.waits.run < 3 && this.has('move') && this.quiet > 4 && hero.mayRun && hero.speed > 1.2) { this.waits.run++; this.quiet = -20; this.show('run'); return; }
    if (this.has('search') || this.waits.search > 2) return; const p = marks.under(1.9); if (p) { this.waits.search++; this.quiet = -10; this.show('search', undefined, () => shown(stage.toScreen({ x: p.x, y: 0.2, z: p.z }))); }
  }

  // What is near, then what he has.
  kinds() {
    if (!this.wanted) return false; const { ctx, run } = this, { hero, stage, ui } = ctx; let best = null, bd = NEXT;
    for (const m of run.marks.list) { const n = NEARBY[m.kind]; if (!n || this.has(n[0]) || m.done || m.open || m.waits || m.asked || m === run.marks.first) continue; const d = Math.hypot(m.x - hero.x, m.z - hero.z); if (d < bd) { bd = d; best = m; } }
    if (best) { const [k, y] = NEARBY[best.kind]; this.quiet = REST; this.show(k, undefined, () => shown(stage.toScreen({ x: best.x, y, z: best.z }))); return true; }
    for (const k in KINDS) if (!this.has(k) && KINDS[k](this)) { this.quiet = REST; this.show(k, undefined, k === 'power' ? () => ui.powers.where(ctx.growth.actives[0]) : null); return true; }
    return false;
  }

  end() { for (const f of this.off) f(); this.off.length = 0; this.active = false; this.slow = null; this.hide(); this.shows(false); }
}
