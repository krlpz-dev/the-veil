import { Enemy } from '../actors/enemy.js';
import { NOTHING } from '../combat/resolve.js';
import { clamp, damp, yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { LIT } from '../data/spells.js';
import { MIND } from '../data/texts.js';
import { TAINT } from '../data/taint.js';
import { VEILED, villager } from '../data/wear.js';
import { Brain } from './ai/brain.js';

// What black magic takes from him. Every page he has read keeps a part of him for good, and every call a little more of it. The rest comes back where it is warm: by a fire, beside somebody, when she has looked at him.
// No gauge, no number. What is lost for good is seen on his left arm, which goes black from the fingers up. What is lost for now is in the picture, and in his ears:
//   1  the country is further away, the mist is closer, and the picture is engraved, from its edges to him (gfx/fx/post.js)
//   2  what is said of the things he holds is not true any more. Their names are, and what they do is: he can always count on that
//   3  somebody speaks to whoever holds the phone, and there are people who do not exist. They cast no shadow, nobody hears them walk, there is no light in their eyes. They cannot hurt, and nothing can hurt them
//   4  his left hand does not wait for him
export const STEPS = [0.76, 0.51, 0.26, 0.04];
const LEAST = 0.1, PAGE = 0.25, LOOK = 0.05, CALL = 0.035, WORN = 0.005, BONE = 0.02, GHOST = 0.02;      // what is always left for the fires to give back; what a page keeps; a page that has not answered; a call, for now and for good; a bone; somebody who was not there
const WARM = 7, HEALS = 1 / 60;                                                  // metres round one of the others, and how much comes back beside him, every second
const LIES = [0, 0, 0.5, 0.5, 0.8], CALM = new Set(['feu', 'boss', 'depart']);
const COMES = 1.2, GOES = 0.5, THROUGH = 0.75, LEAVES = 3.1, STAYS = [9, 22];    // seconds until one sees all of it, until one sees nothing; metres: he has walked into it, he has come too close to whoever only stood there; seconds before they are gone by themselves
const VEIL = 'voile_dame', KEPT = 0.35;                                          // the veil of a widow (game/ring.js): what is left of what the Void takes, as long as he has it on him
const TOOLS = ['serpe', 'gourdin', 'fourche', 'beche'];

// It stands there, and it looks at him.
class Watcher extends Brain { dormant() { const { e } = this; e.stop(); e.watch(); e.turnTo(e.yawTo, 0.35); } }

export class Mind {
  constructor(ctx) {
    this.ctx = ctx; this.figures = []; this.reset();
    const on = (n, f) => ctx.bus.on(n, f.bind(this)); this.off = [on('learnt', this.read), on('cast', this.called)];
  }
  dispose() { for (const f of this.off) f(); this.clear(); }
  // A new life. seed: of the run.
  reset(seed = 1) {
    const rng = (this.rng = makeRng(hash(seed, 97))); this.clear(); this.top = this.value = 1; this.shown = this.black = 0; this.put = -1; this.body = null; this.was = this.told = 0;
    this.wait = 0; this.talk = rng.range(25, 45); this.next = rng.range(12, 24); this.itch = rng.range(6, 12); this.behind = false; this.asked = 0;
    const { post } = this.ctx.stage || {}; if (post) post.lost = 0;
  }
  clear() { for (const e of this.figures) e.dispose(); this.figures.length = 0; this.asked = (this.asked || 0) + 1; this.coming = false; }

  // ---- what is left ---------------------------------------------------------------------------------------------------
  get lost() { return 1 - this.value; }
  // How far he is gone: 0 to 4.
  get deep() { let n = 0; for (const s of STEPS) if (this.value <= s) n++; return n; }
  // The corrupted circlet: nothing takes anything from him any more.
  get kept() { return !!this.ctx.relics?.has('bandeau'); }
  takes(v) { if (this.kept) return; this.value = Math.max(0, Math.min(this.value - v * (this.ctx.growth?.m?.mind ?? 1), this.top)); }
  keeps(v) { if (this.kept) return; this.top = Math.max(LEAST, this.top - v); }
  read({ hero }) { if (hero !== this.ctx.hero) return; this.keeps(PAGE); this.takes(LOOK); }
  // A page he has looked into for nothing.
  looked() { this.takes(LOOK); }
  called({ hero, id, what, bone }) { if (hero !== this.ctx.hero || what !== 'sent' || id === LIT) return; if (bone) this.takes(BONE); else if (!this.ctx.relics?.has('oeil')) { this.keeps(WORN); this.takes(CALL); } }
  // Somebody gives back a part of what was lost for good, and all the rest.
  mends(v) { this.top = Math.min(1, this.top + v); this.rests(); }
  // A little of what comes back by itself where it is warm.
  clears(v) { this.value = Math.min(this.top, this.value + v); }
  // It is warm here.
  rests() { this.value = this.top; }

  // ---- what he reads --------------------------------------------------------------------------------------------------
  // The line under a thing (ui/stuff.js). It is another one in every place, and once he has seen it nothing says which of them was right.
  twists(list) { const k = LIES[this.deep]; for (const t of list) if (t && t.kind !== 'spell') { if (this.rng.chance(k)) t.lie = this.rng.pick(MIND.lines); else delete t.lie; } }

  // ---- those who are not there ----------------------------------------------------------------------------------------
  // A real corpse in a world where nobody hears it, nobody counts it and nobody makes way for it. Only his eyes and his blade believe in it (foes, in actors/player.js).
  world() {
    const { ctx } = this, { director } = ctx, no = () => {}, own = (o) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]));
    const kit = { ...director.kit, applyHit: (e, t) => { if (t === ctx.hero) this.fades(e, true); return NOTHING; } };
    const alone = Object.create(director, own({ kit, wide: null, may: () => ctx.hero.alive && !director.frozen, targetsOf: () => (ctx.hero.alive ? [ctx.hero] : []), sleepers: () => 0, pressure: () => 0, release: no, onNotice: no, rouse: no, scream: no, snare: no, voice: no, tell: no, quake: no, impact: no, toil: no, play: no }));
    return Object.create(ctx, own({ director: alone, enemies: [], net: null, rng: this.rng, bus: { on: () => no, emit: no } }));
  }
  // Somewhere on the picture, on the ground, in front of him or in his back. Never beside a way out, and never on top of somebody.
  where(behind, near, far) {
    const { hero, world, director, build, enemies, stage } = this.ctx, { kit } = director, { rng } = this, mid = stage?.cam?.target?.x ?? hero.x;
    for (let i = 0; i < 40; i++) {
      const a = (behind ? 0 : Math.PI) + rng.range(-0.75, 0.75), r = rng.range(near, far), q = { x: hero.x + Math.sin(a) * r, z: hero.z + Math.cos(a) * r }, m = kit.moveCircle(q.x, q.z, 0.4, 0, 0, world, {});
      if (Math.abs(q.x - mid) > 3.3 || kit.floorAt(q.x, q.z, world) !== 0 || Math.hypot(m.x - q.x, m.z - q.z) > 0.02 || !director.visible(q, -0.8) || director.masked(q.x, q.z) || kit.lineOfSight(q.x, q.z, hero.x, hero.z, world) === false) continue;
      if (build.exits.some((x) => Math.hypot(x.x - q.x, x.z - q.z) < 3.6) || enemies.some((e) => e.alive && Math.hypot(e.x - q.x, e.z - q.z) < 1.6)) continue; return q;
    }
    return null;
  }
  // One in three has his clothes on.
  who() {
    const { rng } = this, { hero } = this.ctx, him = rng.chance(0.33), type = him ? 'gueux' : rng.pick(['frais', 'frais_f', 'gueux']);
    return { type, stands: him || rng.chance(0.5), look: him ? { ...hero.look } : type === 'gueux' ? villager(rng) : null, ...(him ? { weapon: hero.weapon || '' } : type === 'gueux' && { weapon: rng.pick(TOOLS) }) };
  }
  // Their clothes may have to be fetched first.
  calls(s = this.who(), behind = this.behind) {
    if (this.coming) return; this.behind = false; const n = this.asked, wait = this.ctx.kit.bodies?.([s]), make = () => { this.coming = false; if (n === this.asked) this.appears(s, behind); };
    if (wait?.then) { this.coming = true; wait.then(make, () => { this.coming = false; }); } else make();
  }
  appears(s, behind = false, at = s.stands ? this.where(behind, 4.9, 7.2) : this.where(behind, 6.6, behind ? 8.5 : 10)) {
    const { hero, stage } = this.ctx; if (!at || !hero.alive) { this.next = Math.min(this.next, 4); return null; }
    const e = new Enemy(s.type, { ...s, x: at.x, z: at.z, yaw: yawOf(hero.x - at.x, hero.z - at.z) }, this.world()); e.unreal = true; e.stands = !!s.stands; e.seen = 0; e.stays = this.rng.range(...STAYS); e.leaving = false;
    stage.removeCaster?.(e.body.group); e.body.onStep = null; e.body.fade?.(1);
    if (e.stands) e.brain = new Watcher(e); else { e.aware = true; e.noticedAt = e.now; e.brain.go(e.brain.home || 'hunt'); }
    this.figures.push(e); return e;
  }
  // touched: his blade, its arm, or his own steps have gone through it.
  fades(e, touched = false) {
    if (e.leaving) return; e.leaving = true; if (!touched) return; const { audio, stage } = this.ctx, t = stage?.cam?.target || this.ctx.hero;
    this.takes(GHOST); audio?.play?.('whisper', { x: e.x - t.x, z: e.z - t.z, gain: 0.34, rate: 1.2 });
  }
  lives(e, dt) {
    const near = Math.hypot(e.x - this.ctx.hero.x, e.z - this.ctx.hero.z); e.stays -= dt; if (near < THROUGH) this.fades(e, true); else if (e.stays <= 0 || !this.ctx.hero.alive || (e.stands && near < LEAVES)) this.fades(e);
    e.seen = clamp(e.seen + (e.leaving ? -dt / GOES : dt / COMES)); e.body.fade?.(1 - e.seen); e.step(dt); return !e.leaving || e.seen > 0;
  }

  // ---- time -----------------------------------------------------------------------------------------------------------
  onZone() { this.clear(); this.next = Math.max(this.next, 8); this.twists(Object.values(this.ctx.things.at)); }
  step(dt) {
    const { hero, net } = this.ctx; if (this.value < this.top && net?.busy && net.there.some((a) => a.alive && Math.hypot(a.x - hero.x, a.z - hero.z) < WARM)) this.value = Math.min(this.top, this.value + HEALS * dt);
    for (let i = this.figures.length - 1; i >= 0; i--) { const e = this.figures[i]; if (!this.lives(e, dt)) { e.dispose(); this.figures.splice(i, 1); } }
  }
  // Every simulated second in which the thumb leads him (game/run.js).
  haunts(dt) {
    if (this.ctx.things.black) { this.takes(VEILED.mind * dt); this.keeps(VEILED.forever * dt); }                          // what he has on his shoulders
    const k = this.ctx.things.taint * (this.ctx.things.has(VEIL) ? KEPT : 1); if (k > 0) { this.takes(TAINT.mind * k * dt); this.keeps(TAINT.forever * k * dt); }                                 // what comes out of the Void, in his hands or on him
    const { ctx, deep, rng } = this, { run, build, director } = ctx, calm = director.engaged === 0; if (deep !== this.was) { if (deep > this.was) this.wait = 2.6; this.was = deep; this.twists(Object.values(ctx.things.at)); }
    if (this.wait > 0) this.wait -= dt; else if (deep > this.told && calm && run.lines.say(MIND.steps[this.told], 3.2, 'low', 3)) { this.told++; this.wait = 7; }
    if (deep < 3 || CALM.has(build.kind)) return;
    if (calm && (this.talk -= dt) <= 0) { const said = run.lines.busy <= 0 && run.lines.say(run.lines.pick('mind', MIND.calls), 3.2, 'low', 2); this.talk = said ? rng.range(45, 80) : 3; if (said && rng.chance(0.5)) { this.behind = true; this.next = Math.min(this.next, 1.6); } }
    if ((this.next -= dt) <= 0 && this.figures.length < deep - 2) { this.next = rng.range(24, 46); if (director.engaged < 2) this.calls(); }
    if (deep > 3) this.hand(dt);
  }
  // It has somebody in front of it, and it knows what to do.
  hand(dt) {
    if ((this.itch -= dt) > 0) return; const { hero, magic, things } = this.ctx, f = hero.threatNear(6.5), l = magic.known.filter((t) => magic.ready(t)); if (!f || f.unreal || !l.length || hero.phase !== 'free') { this.itch = 0.8; return; }
    this.itch = this.rng.range(11, 19); hero.command({ type: 'cast', place: things.where(this.rng.pick(l)) });
  }
  // Every picture.
  update(real) {
    const { hero, stage } = this.ctx, to = 1 - this.top, b = hero.body; this.shown = damp(this.shown, this.lost, 0.9, real); if (stage?.post) stage.post.lost = this.shown;
    this.black = Math.abs(to - this.black) < 0.003 ? to : damp(this.black, to, 0.8, real); if (b?.blacken && (b !== this.body || this.black !== this.put)) { this.body = b; this.put = this.black; b.blacken(this.black); }
  }
}
