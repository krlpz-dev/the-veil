import { crack } from '../world/cracks.js';
import { clamp, damp, lerp, smooth, yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { RIFT } from '../data/texts.js';
import { VEILED, taken, villager } from '../data/wear.js';
import { bone } from './pockets.js';
import { kneels, rises, shows } from './reach.js';
import { DIPPED } from './regard.js';

// A breach. Somewhere near him the ground gives way, and something black comes up through it and stays there. It makes nobody: it takes whoever is lying around it, and gives him back.
// The harder he is looked at (regard.js), the more often it happens and the closer to him.
//   wait    it is going to happen here, in `left` seconds, when nothing else is going on
//   sign    the country knows it before he does: whatever has wings leaves, the sound goes away, three times something pushes from below and the ground cracks a little further
//   open    it has given way. The black comes up, slowly, and never quite stops
//   none    not here
// What fills it behaves like water and wets nothing. It weighs on whoever walks in it, and it takes from him: his light, and his mind (mind.js).
//   the dead   it covers them, and they get up. The ones without a head stay down
//   the living who stay in it for a moment belong to what hunts him, from then on
//   he         can kneel at its shore, once, and put something in it (ui/dip.js). His left hand: there is a black bone at the bottom, and he pays with his mind.
//              Or the cape he has on: it comes out black. What hunts him does not see him well under it, and he pays with his mind for as long as he wears it (VEILED, data/wear.js)
const FIRST = 0.03, MORE = 0.03, LACKS = 0.02, MOST = 0.45;                    // how likely it is in a place: when it hardly looks at him, for each level of the regard, for each place without one
const PLACES = new Set(['solitude', 'meute', 'embuscade', 'page', 'feu']), CALM = new Set(['solitude', 'page']);
const SIGN = 4.6, PUSH = [0.5, 1.9, 3.3], RUNS = [0.5, 0.85, 1.25], OPENS = [0.022, 0.030, 0.038];      // seconds; when it pushes; how far the cracks have run then (radii) and half their width (metres)
const RISES = 3.8, FULL = 0.7, CREEPS = 0.1, SLOWLY = 26, WIDE = 0.06;                  // seconds until it is there; how far it comes (the cracks go further); what it still gains afterwards, and in how long; half the width of an open crack
const SHALLOW = 0.05, GRACE = 0.35, MIRE = 0.5, COLD = 0.055, LEAST = 0.12, DAZE = 0.05, FOREVER = 0.006;      // metres; seconds one may only cross it; what is left of his steps; what it takes from him every second: light (and what it always leaves), mind, for now and for good
const HOLDS = 0.62, TAINTS = 1.2, STAIN = 0.13, FED = 0.5;                   // the living: what is left of their time in it; seconds until it has them; how black they are then, and how much of their strength it gives back
const COVERS = 0.12, DROWNS = 1.1, GONE = 0.9, BETWEEN = [1.3, 2.6];          // the dead: how deep they have to lie, for how long; seconds until there is nothing left of the old one; between one and the next
const HAND = 0.1, REACH = 0.32, WALKS = 3.4;                                  // what his hand pays, for good and for now; metres from his foot to the shore when he kneels; from how far he goes there by himself
const FELT = 5.5;                                                            // metres from its shore: where the country begins to sound the same again
const TURNS = 3, OFTEN = 0.14, INTO = { frais: ['longues', 'gueule', 'masse', 'multiple'], frais_f: ['longues'], gueux: ['gueule', 'geant'], ancien: [] };        // from this level of the regard on, how much more often for each one: whoever has been in there for that long does not come back as he was
const KIN = { frais: 'frais', frais_f: 'frais_f', gueux: 'gueux', ancien: 'ancien' };      // who can come back. The great ones have already been taken once
const LAID = { foret: ['frais', 'frais_f', 'gueux'], village: ['gueux', 'frais', 'frais_f'], falaises: ['frais', 'gueux', 'frais_f'], crypte: ['frais', 'ancien', 'frais_f'], cavernes: ['frais', 'gueux', 'frais_f'], greve: ['frais_f', 'frais', 'gueux'], camp: ['ancien', 'frais'], domaine: ['frais_f', 'ancien'], ville: ['gueux', 'frais', 'frais_f'], forges: ['gueux', 'frais'], abbaye: ['frais', 'ancien', 'frais_f'], ruines: ['frais', 'ancien'], cour: ['ancien', 'frais'] }, PAINTED = /^corpse_(lying|seated)/;

export class Rift {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.sure = false; this.heard = new Set(); this.reset(1); }                    // sure: for whoever wants to see one (?rift=1)
  // A new life. seed: of the run.
  reset(seed) { this.seed = seed; this.lack = 0; this.said = new Set(); this.clear(); }
  clear() { this.state = 'none'; this.map = null; this.t = 0; this.level = -1; this.walk = this.wide = this.lift = 0; this.felt = 0; this.wet = 0; this.under = false; this.given = false; this.rest = 0; this.up = []; this.told = []; this.line = null; this.stood = new WeakMap(); this.gone = new WeakSet(); this.hold = null; this.ctx.stage?.fx?.rift?.close?.(); }
  get fx() { return this.ctx.stage?.fx?.rift; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  get open() { return this.state === 'open'; }

  // ---- a place --------------------------------------------------------------------------------------------------------
  // Every phone makes the same one here. Which of them opens, and when, is decided by the first of them who is there.
  enter(build) {
    this.clear(); const { run } = this, rng = (this.rng = makeRng(hash(this.seed, 101, build.seed ?? 1, run.step | 0))), level = run.regard.level, sure = this.sure; if (!PLACES.has(build.kind) || run.node?.rare) return;
    const p = clamp(FIRST + MORE * (level - 1) + LACKS * this.lack, 0, MOST) * (build.kind === 'feu' ? 0.5 : 1), will = rng.chance(sure ? 1 : run.step < 2 ? 0 : p), form = [rng.int(1, 1e9), rng.range(2.25, 2.75) + 0.03 * Math.min(run.step, 9)]; if (will || this.ctx.net?.busy) this.shape(...form);
    if (!will) { this.lack++; return; } this.lack = 0; this.state = 'wait'; this.tries = 0; this.hums();
    this.left = sure ? 3 : build.kind === 'feu' ? rng.range(40, 70) : CALM.has(build.kind) ? rng.range(8, 20) : rng.range(28, 55);
  }
  // What it will sound like, made while nobody is looking, and what he will see when he kneels there.
  hums() { const { audio, ui } = this.ctx; audio?.keep?.('split', 0.55, 2); audio?.keep?.('breach', 1.5, 1); ui?.brings?.('pool'); }
  shape(seed, r) { this.form = { seed, r }; this.map = crack(seed, r); }
  // They are all down: that is when it likes to come.
  cleared() { if (this.state === 'wait') this.left = Math.min(this.left, this.rng.range(2.5, 7)); }

  // Is there ground to break?
  soil(x, z) { const { world, director } = this.ctx; return director.kit.floorAt(x, z, world) === 0; }

  // ---- those it can take ----------------------------------------------------------------------------------------------
  // Whoever lies there and still has his head, and those who were lying there before he came.
  *dead() {
    const { enemies } = this.ctx; for (const e of enemies) if (!e.alive && !e.voided && !this.gone.has(e) && KIN[e.kin] && e.hasHead && e.body?.group?.visible !== false) yield e;
    for (const p of this.run.marks.laid) if (!this.gone.has(p) && PAINTED.test(p.id)) yield p;
  }
  lies(o) { return o.body || o; }

  // ---- where ----------------------------------------------------------------------------------------------------------
  // On the picture, beside him, where the dead are. The harder it looks, the closer. Never over a way out, never over something he has not found yet.
  spot() {
    const { hero, world, build, director, stage } = this.ctx, { kit } = director, { rng, map: { r } } = this, w = this.run.regard.weight, mid = stage?.cam?.target?.x || hero.x, least = lerp(r + 0.9, 1.6, w), want = lerp(4.8, 2.6, w), dead = [...this.dead()].map((o) => this.lies(o)), list = this.run.marks.list, sits = this.run.trader?.at || this.run.dealer?.at;
    const tries = [...dead.flatMap((p) => [0, 1, 2].map(() => ({ x: p.x + rng.range(-0.8, 0.8), z: p.z + rng.range(-0.8, 0.8) }))), ...Array.from({ length: 30 }, () => { const a = rng.range(0, Math.PI * 2), d = rng.range(least, 7); return { x: hero.x + Math.sin(a) * d, z: hero.z + Math.cos(a) * d }; })];
    let best = null, top = 0; for (const q of tries) {
      const far = (p) => Math.hypot(p.x - q.x, p.z - q.z), d = far(hero); if (d < least || d > 8 || Math.abs(q.x - mid) > 3.3 || !director.visible(q, -1.2)) continue;
      if (build.exits.some((x) => far(x) < x.r + r + 0.9) || far(build.entry) < r + 1 || list.some((m) => !m.done && m.kind !== 'body' && far(m) < r + 0.7) || (sits && (far(sits) < r + 1 || far(sits.pack) < r + 0.8))) continue;
      let ground = 0; for (let i = 0; i < 25; i++) { const a = i * 2.4, k = Math.sqrt(i / 25) * r, x = q.x + Math.sin(a) * k, z = q.z + Math.cos(a) * k; if (kit.onFloor(x, z, world)) ground++; } if (ground < 17) continue;
      const v = 1 + Math.min(3, dead.filter((p) => far(p) < r * 0.75).length) * 1.6 + ground * 0.08 - Math.abs(d - want) * 0.3 - (director.masked(q.x, q.z) ? 2 : 0) + rng.range(0, 0.5); if (v > top) { top = v; best = q; }
    }
    return best;
  }

  // ---- it happens -----------------------------------------------------------------------------------------------------
  // t: how long ago, for whoever comes in later.
  begins(x, z, t = 0) {
    const { ctx, run } = this; this.map.lay(x, z, (a, b) => this.soil(a, b)); this.x = x; this.z = z; this.t = t; this.state = 'sign'; this.pushed = PUSH.filter((s) => s < t).length; this.fx?.open?.(this.map); this.ranks();
    ctx.bus.emit('rift', { what: 'sign', x, z }); if (t > 1) return; this.hums(); run.omens.leave(x, z); this.says('signs'); this.tell({ w: 'sign', x, z, ...this.form, t: 0 });
  }
  tell(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('rift', m, seat); }
  at(x, z) { const { stage, hero } = this.ctx, t = stage?.cam?.target || hero; return { x: x - t.x, z: z - t.z }; }

  // The first of each kind is the one that says it best.
  says(k) { const first = !this.heard.has(k); this.heard.add(k); this.line = { text: first ? RIFT[k][0] : this.run.lines.pick('rift ' + k, RIFT[k]), for: 5 }; }

  // Every simulated step, whatever he is doing.
  step(dt) {
    const { run, ctx } = this; if (this.state === 'none' || run.state !== 'place') return;
    if (this.state === 'wait') { if (!run.playing || !ctx.hero.alive || !this.leads || (this.left -= dt) > 0) return; if (run.eyeOpen || ctx.director.engaged > 1 || run.hunt.state === 'sign' || run.hunt.state === 'come') return; const q = this.spot(); if (q) this.begins(q.x, q.z); else { this.left = 2.5; if (++this.tries > 9) this.state = 'none'; } return; }
    this.t += dt; if (this.state === 'sign') this.pushes(dt); else this.stands(dt);
    this.fx?.now?.(this.walk, this.wide, this.level, this.lift);
    if (this.line && ((this.line.for -= dt) < 0 || run.lines.say(this.line.text, 2.8, 'low', 3))) this.line = null;
  }
  // Three times, each one stronger. Between them, nothing at all.
  pushes(dt) {
    const { ctx, map } = this, { stage, audio, ui } = ctx, n = this.pushed; if (n < PUSH.length && this.t >= PUSH[n]) {
      this.pushed++; const k = (n + 1) / PUSH.length, at = this.at(map.x, map.z); audio.stuff?.('split', { dur: 0.35 + 0.15 * n, gain: 0.34 + 0.2 * n, rate: 1.1 - 0.12 * n, ...at }); ui?.buzz?.([10 + 8 * n]); stage?.cam?.shake?.(0.03 + 0.025 * n, 0.25); if (this.fx) this.crumbs(3 + 2 * n, RUNS[n] * map.r, 0.4 * k);
    }
    const m = this.pushed - 1; if (m >= 0) { const q = 1 - Math.exp(-13 * dt); this.walk += (RUNS[m] * map.r - this.walk) * q; this.wide += (OPENS[m] - this.wide) * q; this.lift += ((m + 1) / 4 - this.lift) * q; }
    if (this.t >= SIGN) this.gives();
  }
  // Small stones along the cracks, as far as they have run.
  crumbs(n, far, up) {
    const { stage } = this.ctx, { fx } = stage, { map } = this, L = map.lines.filter((l) => l.t < far && l.w0 > 0.3); if (!L.length) return;
    for (let i = 0; i < n; i++) { const l = L[(Math.random() * L.length) | 0], p = { x: map.x + l.bx, y: 0.05, z: map.z + l.bz }; if (map.at(map.wide, p.x, p.z) > 1) continue; fx.dust(p, 0.12 + 0.2 * up, 2); fx.chips?.(p, { x: 0, y: 0.5 + up, z: 0 }, 1 + Math.round(up * 3), 'earth'); }
  }
  // quiet: it happened before he came in.
  gives(quiet) {
    const { ctx, map, run } = this, { stage, audio, ui, enemies, bus } = ctx, at = this.at(map.x, map.z); this.state = 'open'; this.t = 0; this.level = 0; this.rest = 1.2; bus.emit('rift', { what: 'open', x: map.x, z: map.z }); if (quiet) return;
    audio.stuff?.('breach', { dur: 1.5, gain: 1.25, ...at }); ui?.buzz?.([36, 40, 80]); stage?.cam?.shake?.(0.17, 0.7); stage?.post?.heaves?.(map.x, map.z); if (this.fx) this.crumbs(16, 9, 1); run.omens.birds?.scare(map.x, map.z, 40, 0.6);
    for (const e of enemies) if (e.alive && !e.strings && Math.hypot(e.x - map.x, e.z - map.z) < map.r) e.stun?.(0.5, 'stagger');
    this.says('opens'); run.hunt.left = Math.max(run.hunt.left, 16);
  }
  // One that was there before him, and that others keep where it is (circle.js): how high it stands is theirs to say, it takes nobody by itself, and as long as it is shut there is nothing in it for him.
  holds(x, z, seed, r, level) {
    this.clear(); this.rng = makeRng(seed); this.shape(seed, r); this.map.lay(x, z, (a, b) => this.soil(a, b)); Object.assign(this, { x, z, state: 'open', t: 60, walk: 12, wide: WIDE, lift: 1, level, hold: { to: level, shut: true } }); this.fx?.open?.(this.map); this.fx?.now?.(this.walk, this.wide, this.level, this.lift); this.hums();
  }
  // How deep it is there, in metres from its shore. 0: dry.
  depth(p) { return this.state === 'open' && this.level > 0 ? Math.max(0, this.map.depth(p.x, p.z, this.level)) : 0; }

  stands(dt) {
    const { hero, enemies, mind, director, things } = this.ctx, q = 1 - Math.exp(-9 * dt), u = clamp((this.t - 0.25) / RISES); this.walk += (12 - this.walk) * q; this.wide += (WIDE - this.wide) * q; this.lift += (1 - this.lift) * q; this.level = FULL * (1 - (1 - u) ** 2.1) * (1 + CREEPS * (1 - Math.exp(-this.t / SLOWLY))); if (this.hold) this.level = this.hold.at = damp(this.hold.at ?? this.hold.to, this.hold.to, 0.9, dt);
    // he. What he has on has already been in there: it does not hold him, and it wants nothing from him
    if (things.black) { this.wet = 0; if (hero.alive && this.depth(hero) > SHALLOW) hero.mire = Math.min(hero.mire, VEILED.mire); }
    else if (hero.alive && !hero.iframe && this.depth(hero) > SHALLOW) {
      this.wet += dt; hero.mire = Math.min(hero.mire, MIRE); this.once('wet');
      if (this.wet > GRACE) { hero.light = Math.max(Math.min(hero.light, LEAST), hero.light - COLD * dt); mind.takes(DAZE * dt); mind.keeps(FOREVER * dt); }
    } else this.wet = Math.max(0, this.wet - dt * 2);
    // those who still walk: whoever comes from there is at home in it
    if (!this.hold) for (const e of enemies) {
      if (!e.alive || e.strings || e.y < -0.3 || e.hunter || this.depth(e) < SHALLOW) continue; e.mud = Math.min(e.mud, HOLDS); const t = (this.stood.get(e) || 0) + dt; this.stood.set(e, t);
      if (t > TAINTS && KIN[e.kin]) { this.taints(e); this.tell({ w: 'black', n: e.nid }); }
    }
    // those who do not
    if (this.leads && !this.hold && !this.run.leaving && director.alive < 10 && this.up.length < this.many) { if ((this.rest -= dt) <= 0) for (const o of this.dead()) { const p = this.lies(o); if (this.map.depth(p.x, p.z, this.level) < COVERS) continue; const t = (this.stood.get(o) || 0) + dt; this.stood.set(o, t); if (t > DROWNS) { this.rest = this.rng.range(...BETWEEN); this.takes(o); break; } } }
    for (const c of this.up) this.comes(c, dt); this.lines(dt);
  }
  // Whoever is in it has a line around him: there is nothing behind him to see him against.
  lines(dt) { const { hero, enemies } = this.ctx; for (const b of [hero, ...enemies]) { const to = b.alive && this.depth(b) > SHALLOW ? 1 : 0, k = b.body?.edge || 0; if (Math.abs(to - k) > 0.004) b.body?.outline?.(Math.abs(to - k) < 0.03 ? to : damp(k, to, to ? 5 : 3, dt)); } }
  // How many of them it can give back.
  get many() { const l = this.run.regard.level; return l > 6 ? 3 : l > 3 ? 2 : 1; }
  once(k) { if (this.said.has(k)) return; this.said.add(k); this.says(k); }
  // It was in there for too long. It knows him now.
  taints(e) { e.hunter = true; e.stain = STAIN; e.dark = 0.6; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * FED); this.ctx.director.voice?.(e, 'alert'); }

  // ---- the dead get up --------------------------------------------------------------------------------------------------
  // The bodies of those who are lying around it, before they are needed.
  ranks() { const { ctx } = this, l = LAID[ctx.build?.biome] || LAID.foret; for (const p of this.run.marks.laid) p.kin ??= this.kin(this.rng.pick(l)); const w = [...this.dead()].map((o) => this.was(o)); if (w.length) ctx.kit?.bodies?.(w)?.catch?.(() => {}); }
  kin(type) { return { type, ...(type === 'gueux' && { look: villager(this.rng), weapon: '' }) }; }
  // Who he was: one who has been killed here is known by the name of his kind, one who was lying there already by what ranks() has made of him.
  was(o) { return o.body ? { type: KIN[o.kin], look: o.spawn.look, missing: o.missing, weapon: '' } : { ...(o.kin || this.kin('frais')) }; }
  takes(o) {
    const p = this.lies(o), was = this.was(o), over = this.run.regard.level - TURNS, x = p.x, z = p.z, m = { w: 'takes', n: o.nid || 0, i: o.body ? -1 : this.run.marks.laid.indexOf(o) }; this.covers(o); this.told.push(m); this.tell(m);
    if (over > 0 && !was.missing && INTO[was.type]?.length && this.rng.chance(OFTEN * over)) { was.type = this.rng.pick(INTO[was.type]); was.look = /masse|multiple/.test(was.type) ? null : taken(this.rng, was.type, was.look || null); was.weapon = null; }
    const c = { t: 0, spec: { ...was, x, z, yaw: yawOf(this.ctx.hero.x - x, this.ctx.hero.z - z), trigger: 'wake', pose: 'lie', group: 'rift', hunter: true, risen: true }, wait: null, e: null }, w = this.ctx.kit?.bodies?.([c.spec]); if (w?.then) { c.wait = w; w.then(() => { c.wait = null; }, () => { c.wait = null; c.over = true; }); } this.up.push(c);
  }
  // There is nothing left of him down there.
  covers(o) { const { stage } = this.ctx; this.gone.add(o); if (o.husk) o.leaves(); if (o.body) this.run.g.juice.swallow?.(o); else stage?.sprites?.fade?.(o, 0, GONE); this.ctx.bus.emit('rift', { what: 'takes', x: this.lies(o).x, z: this.lies(o).z }); }
  comes(c, dt) {
    if (c.over) return; c.t += dt; const { director, audio } = this.ctx;
    if (!c.e) { if (c.t < GONE || c.wait) return; c.e = director.add(c.spec); c.e.stain = STAIN; director.cleared = false; c.t = 0; return; }
    if (c.t < 0.55) return; c.over = true; if (!c.e.alive) return; c.e.getUp(); this.once('rises'); const at = this.at(c.e.x, c.e.z); audio.play?.('flayed_alert', { ...at, gain: 0.8, rate: 0.7 }); this.ctx.bus.emit('rift', { what: 'rises', x: c.e.x, z: c.e.z, who: c.e });
  }

  // ---- what he puts in it ----------------------------------------------------------------------------------------------
  // Its shore, on the way from him to the middle.
  shore() { const { hero, director, world } = this.ctx, { map } = this, a0 = yawOf(hero.x - map.x, hero.z - map.z), on = (a) => { const d = map.shore(a, this.level) + REACH; return { x: map.x + Math.sin(a) * d, z: map.z + Math.cos(a) * d }; }; for (const k of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) { const p = on(a0 + k); if (director.kit.onFloor(p.x, p.z, world)) return p; } return on(a0); }
  get offers() { return this.open && this.t > RISES * 0.8 && !this.given && !this.hold?.shut && !this.run.marks.held.has('rift'); }
  // The cape he has on, as long as it has a colour.
  get cape() { const t = this.ctx.things.at.cape; return t && !t.black ? t : null; }
  // Is there something in it for him? There is always a bone.
  get worth() { return this.offers; }
  // A finger on it.
  touch(e) {
    if (!this.worth) return false; const { hero, stage } = this.ctx, g = stage.toGround?.(e.px, e.py); if (!g || this.map.depth(g.x, g.z, this.level) < -0.12) return false; const p = this.shore(), d = Math.hypot(p.x - hero.x, p.z - hero.z); if (d > WALKS && !this.depth(hero)) return false;
    const go = () => { if (this.run.playing && this.worth && hero.phase === 'free' && this.ctx.director.engaged === 0) this.run.script(this.dips()); }; if (d < 0.25) go(); else hero.auto = { x: p.x, z: p.z, speed: hero.pace, done: go }; return true;
  }
  page() { const { cape } = this, { dip } = RIFT; return { asks: dip.asks, hand: { name: dip.hand, line: dip.bone, does: dip.does }, cape: cape && { t: cape, line: dip.cape, does: dip.does } }; }
  *dips() {
    const { ctx, run, map } = this, { hero, audio, magic, mind, ui, bus } = ctx, still = () => hero.alive && hero.phase === 'free'; let t = 0; const lasts = (s) => { t = 0; return (dt) => (t += dt) > s || !still(); };
    if (!run.marks.reaches('rift')) return; this.given = true; run.hold(); run.first.done('rift'); hero.gaze = yawOf(map.x - hero.x, map.z - hero.z); kneels(hero); run.look(lerp(hero.x, map.x, 0.4), lerp(hero.z, map.z, 0.4) - 1.2, 1, 1.5); yield lasts(0.75);
    const asked = still() ? yield* shows(run, 'dip', this.page(), still) : null, what = run.marks.has('rift') ? asked : null; if (what) run.marks.empties('rift'); else run.marks.lets('rift'); this.given = !!what || run.marks.out.has('rift'); if (what) { this.under = true; bus.emit('rift', { what, x: map.x, z: map.z }); audio.play?.('void_open', { gain: 0.4, rate: 0.8 }); }
    if (what === 'cape') { this.dyes(this.cape); yield lasts(1.1); }
    if (what === 'hand') {
      const b = bone(magic, run.rng); mind.keeps(HAND); mind.takes(HAND); run.regard.add(DIPPED);
      run.lines.say(run.lines.pick('rift hand', RIFT.bone), 3, 'low', 4); yield lasts(0.7); if (still()) yield* run.marks.offers([b], { x: hero.x + Math.sin(hero.yaw) * 0.6, z: hero.z + Math.cos(hero.yaw) * 0.6 }); else run.marks.left([b]);
    }
    this.under = false; if (hero.phase === 'free') rises(hero); hero.gaze = null; run.look(null); yield 0.2; run.release();
  }
  // It has no colour left, and it will not get it back.
  dyes(t) { if (!t) return; const { things } = this.ctx, { lines } = this.run; t.black = true; things.fresh.add(t); things.act(); lines.say(lines.pick('rift cape', RIFT.cape), 3, 'low', 4); }

  // ---- several of them --------------------------------------------------------------------------------------------------
  // What the first of them says about it.
  echo(m) {
    const { ctx, run } = this; if (m.w === 'sign') { if (this.state === 'sign' || this.state === 'open') return; this.rng ||= makeRng(1); if (!this.map || this.form.seed !== m.seed || this.form.r !== m.r) this.shape(m.seed, m.r); this.begins(m.x, m.z, m.t > 1 ? Math.min(m.t, SIGN) : 0); if (m.t > SIGN) { this.gives(true); this.t = m.t - SIGN; } return; }
    if (m.w === 'takes') { this.up.push({ over: true }); this.told.push(m); const o = m.i >= 0 ? run.marks.laid[m.i] : ctx.enemies.find((e) => e.nid === m.n); if (o && !this.gone.has(o)) this.covers(o); }
    else if (m.w === 'black') { const e = ctx.enemies.find((q) => q.nid === m.n); if (e?.alive && !e.hunter) this.taints(e); }
  }
  // Somebody has just come in.
  welcomes(seat) { if (!this.leads || (this.state !== 'sign' && this.state !== 'open')) return; this.tell({ w: 'sign', x: this.x, z: this.z, ...this.form, t: this.state === 'open' ? SIGN + this.t : this.t }, seat); for (const m of this.told) this.tell(m, seat); }

  // Every picture: how much of the country it has silenced around him.
  update(real) {
    const { hero } = this.ctx; let to = 0; if (this.state === 'sign') to = 0.35 + 0.5 * smooth(this.t / SIGN); else if (this.state === 'open') { const d = Math.max(0, -this.map.depth(hero.x, hero.z, Math.max(this.level, 0.2))); to = this.t < 2.2 ? 1 : this.under ? 1 : 0.62 * (1 - clamp(d / FELT)); }
    this.felt = damp(this.felt, hero.alive ? to : 0, to > this.felt ? 3 : 0.7, real); if (this.felt < 0.004) this.felt = 0;
  }
}
