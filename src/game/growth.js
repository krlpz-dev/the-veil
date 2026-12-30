import { shown } from '../core/glass.js';
import { LIT, pale } from '../data/spells.js';
import { ACTIVES, CARDS, LUCK, SETS, STEPS } from '../data/cards.js';
import { DEEDS, RANK, SKILLS, bar, need } from '../data/skills.js';
import { FIRST, SURVIVORS } from '../data/survivors.js';
import { GREAT } from '../data/crowd.js';
import { heft } from '../data/weapons.js';
import { wrapPi, yawOf } from '../core/mathx.js';
import { inherit } from './keep.js';
import { slow, use } from './actives.js';
import { dealt, tier as marked } from './stigmata.js';

// He becomes what he does. Each deed teaches one skill a little, and each rank of it changes him a little.
// Everything he learns fills the same bar. When it is full a level is owed to him: three cards, and he takes one. Its cards are what he is made of (src/data/cards.js).
const SEEN = 14;                                                        // metres: a spell with nobody that close teaches nothing, he can call it for ever
const ANSWER = 1.3, BURST = 3;                                          // seconds he has to answer after a parry or a step at the last moment; how much a rank adds to the bar, in deeds: 1 / BURST of what it asked
const ONE = { dmg: 1, skill: 1, force: 1, window: 1, aside: 1, lungs: 1, back: 1, empty: 1, load: 1, bite: 1, seen: 1, light: 1, heal: 1, hands: 1, cool: 1, power: 1, wait: 1, wind: 1, answer: 1, sly: 1, mind: 1, sent: 1, price: 1, coins: 1, bones: 1, far: 1, glow: 1, finds: 1, wears: 1 }, NONE = { room: 0, life: 0, luck: 0 };
const MILD = 1 / 3;                                                       // how much of what his marks add is left in the last place (src/data/stigmata.js)
const RISES = 0.35;                                                     // how much of his light a level gives back to him
const CLOSE = 4, ALONE = 9, TICK = 0.5, BEHIND = 2;                      // metres: those who stand round him, and how far there has to be nobody else; seconds between two bites of the poison; radians: whoever turns his back on him
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Growth {
  constructor(ctx) {
    this.ctx = ctx; const on = (n, f) => ctx.bus.on(n, f.bind(this)), his = (f) => (e) => { if (!e?.hero || e.hero === ctx.hero) f(e); };
    this.off = [
      on('hit', this.hit), on('kill', this.kill), on('sever', this.sever), on('hurt', this.hurt), on('parry', his((e) => { this.answer('parry'); this.timely(true); this.learn('dexterity', DEEDS.parry); ctx.hero.inhale(this.stigma('rempart')?.breath ?? 0); this.steadies(this.stigma('haute_garde')); this.returns(e.attacker); })), on('perfect', his((e) => { this.answer('step'); this.timely(false); this.learn('dexterity', DEEDS.aside); this.fools(e.attacker); })),
      on('use', his((e) => { if (e.what === 'done') { this.learn('endurance', DEEDS.mended); ctx.hero.inhale(this.stigma('tisane')?.breath ?? 0); this.steadies(this.stigma('cataplasme')); } })), on('cast', his((e) => { if (e.what === 'sent' && e.id !== LIT) { this.after(); this.chants(); if (ctx.enemies.some((q) => q.alive && far(q, ctx.hero) < SEEN)) { if (!pale(e.id)) this.learn('void', DEEDS.cast); this.give(this.tier('thirst')?.life); } } })),
    ];
    this.reset();
  }
  dispose() { for (const f of this.off) f(); }

  reset(from = inherit()) {
    const zero = () => Object.fromEntries(SKILLS.map((p) => [p, 0]));
    this.n = { ...zero(), ...from.skills }; this.part = zero(); this.trend = zero(); this.cards = new Map(Object.entries(from.cards || {}));
    this.stig = {}; this.lay = false; this.dead = 0; this.dark = this.braced = 0; this.stiff = 1; this.clean = true; this.prayed = this.easy = false; this.struck = new WeakSet(); this.who = null; this.level = from.level || 0; this.xp = 0; this.owed = 0; this.dry = 0; this.choices = null;
    this.free = 0; this.low = false; this.hard = 0; this.sure = 0; this.gone = 0; this.next = 0; this.dolls = 1; this.row = 0; this.rowT = 0; this.told = { how: '', t: 0 }; this.waits = {}; this.grudges = new WeakSet();
    this.cuts = 0; this.rage = 0; this.hot = 0; this.runs = 0; this.shut = 0; this.away = 0; this.was = this.on = null; this.row_on = 0; this.poison = []; this.rammed = new Set(); this.rolls = Math.random;
    this.count();
  }

  // ---- what he holds ------------------------------------------------------------------------------------------------
  // The version he has of a card, or null.
  // In the last place, what a card owes to his marks is gone: only what he has learnt on the way is left. Those under his thumb stay.
  version(id) { const n = this.cards.get(id) || 0; return n && this.less < 1 && !CARDS[id].cool ? Math.max(0, n - (this.stig['card.' + id] || 0)) : n; }
  tier(id) { const n = this.version(id); return n ? CARDS[id].tiers[n - 1] : null; }
  has(id) { return this.version(id) > 0; }
  // How many cards of one skill, each version counted.
  held(of) { let n = 0; for (const id of this.cards.keys()) if (CARDS[id].of === of) n += this.version(id); return n; }
  set(of, n = this.held(of)) { let k = 0; while (k < STEPS.length && n >= STEPS[k]) k++; return k; }
  // Those he uses with his thumb, in the order he took them.
  get actives() { return [...this.cards.keys()].filter((id) => CARDS[id].cool); }

  // Who he was (src/data/survivors.js): what it gives him, what it costs him. who: null for whoever has nothing of his own.
  get self() { return SURVIVORS[this.who] || SURVIVORS.vagabond; }

  // The marks he bears (src/data/stigmata.js): { id: how many times it has been raised }. What the one of that name does, or null.
  bears(had = {}) { this.stig = had; for (const [id, n] of dealt(had)) this.cards.set(id, Math.max(n, this.cards.get(id) || 0)); if (this.stigma('memoire')) { this.level++; this.owed++; } this.count(); }
  get less() { return this.ctx.run?.node?.end ? MILD : 1; }
  stigma(id) { return marked(this.who || FIRST, id, this.stig[id]); }

  // Everything that multiplies or adds, once and for all until the next card.
  count() {
    const m = (this.m = { ...ONE, ...NONE }), put = (t) => { for (const k in t) if (k in ONE) m[k] *= t[k]; else if (k in NONE) m[k] += t[k]; };
    for (const id of this.cards.keys()) put(this.tier(id)); for (const of of SKILLS) { const k = this.set(of); if (k) put(SETS[of][k - 1]); }
    const { less } = this; for (const id in this.stig) if (!id.startsWith('card.')) { const t = this.stigma(id); for (const k in t) if (k in ONE) m[k] *= 1 + (t[k] - 1) * less; else if (k in NONE) m[k] += t[k] * less; }
    put(this.self.gives); for (const t of this.ctx.relics.gifts || []) put(t);                                                                                                       // and what he has on him
    const g = this.tier('ghost'), n = this.held('stealth'); if (g) { m.seen *= g.each ** n; m.aside *= g.each ** n; } this.ctx.relics.apply();
  }

  // ---- what it changes ----------------------------------------------------------------------------------------------
  // The three numbers of the hero that the things he wears change as well: relics.js multiplies them.
  factor(path) {
    const { m, n } = this, lid = (this.low ? this.tier('lid').haste : 1) * (this.hot > 0 ? this.tier('fever')?.haste ?? 1 : 1);
    return path === 'breath' ? m.lungs / (1 + RANK.lungs * n.breath) : path === 'strength' ? (1 + RANK.force * n.strength) * m.force * lid : (1 + RANK.skill * n.dexterity) * m.skill * lid;
  }
  get bite() { return ((this.braced > 0 ? 1 + (this.stiff - 1) * this.less : 1) * (this.clean ? 1 + ((this.stigma('rang')?.takes ?? 1) - 1) * this.less : 1) * (this.easy ? 1 + ((this.stigma('second_sang')?.calm ?? 1) - 1) * this.less : 1) * this.m.bite * (this.hard > 0 ? this.tier('stone')?.takes ?? 1 : 1) * (this.shut <= 0 ? this.tier('shell')?.takes ?? 1 : 1)) / (1 + RANK.bite * this.n.endurance); }      // what a wound takes from him
  get seen() { return this.m.seen / (1 + RANK.seen * this.n.stealth); }                                                               // how far they see him
  get window() { return (1 + RANK.window * this.n.dexterity) * this.m.window; }                                                       // how long the blade stays up
  get aside() { return this.m.aside / (1 + RANK.aside * this.n.dexterity); }                                                          // what a step aside costs
  get back() { return (1 + RANK.back * this.n.breath) * this.m.back; }                                                                // how fast his breath comes back
  get empty() { return this.m.empty; }                                                                                                // how long he stays without any
  get load() { return this.m.load; }                                                                                                  // how long the weapon takes to go up
  get firm() { return this.has('shoulder') || this.hard > 0 || !!this.ctx.relics.on?.('noye'); }                                                                        // a wound does not stop his blow
  get pace() { return this.runs > 0 ? this.tier('dash')?.pace ?? 1 : 1; }                                                             // how fast he walks
  get price() { return this.tier('pact')?.price ?? 0; }                                                                               // out of breath, what a gesture takes from his life instead
  get light() { return this.m.light; }                                                                                                // what the dead give back
  get far() { return this.m.far; }                                                                                                    // how much more of what is round him he sees
  get heal() { return this.m.heal; }                                                                                                  // what a remedy gives
  get hands() { return this.m.hands; }                                                                                                // how fast he uses one
  get room() { return Math.floor(this.n.strength / 2) + this.m.room; }                                                                // what he carries without feeling it
  get magic() { const w = this.tier('watched'); return { power: this.m.power * (1 + RANK.power * this.n.void) * (w ? 1 + w.each * this.held('void') : 1), wait: this.m.wait, wind: this.m.wind, bones: this.m.bones }; }

  // A blow begins. What it will be worth is known now: whatever made it better is spent. True: it cuts through, whatever it touches.
  opens(act) {
    const { hero } = this.ctx, { m } = this, rip = this.tier('riposte'), water = this.tier('still'), dregs = this.tier('dregs'), wait = this.tier('patience'), then = this.tier('aftermath'), t = this.told; let k = 1, sure = !!act.first && this.has('hip');
    act.told_by = t.t > 0; if (t.t > 0) { k *= m.answer; if (t.how === 'parry' && rip) { k *= rip.after; if (rip.true) sure = true; } if (t.how === 'step' && water) k *= water.after; t.t = 0; }
    if (dregs && hero.breath < dregs.under) k *= dregs.last; if (wait && this.calm >= wait.wait_for) k *= wait.after; if (this.next > 0 && then) { k *= then.after; this.next = 0; } if (this.sure > 0) { sure = true; this.sure = 0; }
    const full = this.tier('full'), dice = this.tier('dice'); if (full && hero.breath + (act.paid || 0) * hero.lungs > 0.95) k *= full.full; if (dice && this.rolls() * dice.one_in < 1) { k *= dice.luck; this.shows('dice'); }
    if (this.rage > 0) k *= this.tier('offering')?.more ?? 1; act.shook = act.fed = act.gasped = false; this.calm = 0; act.bonus = k; act.sly = false; return sure;
  }
  answer(how) { this.told.how = how; this.told.t = ANSWER; }
  after() { const t = this.tier('aftermath'); if (t) this.next = t.lasts; }

  // How hard this blow falls, on this one.
  dmg(target, act) {
    const { m, n } = this; let k = (1 + RANK.dmg * n.strength) * m.dmg * (act.bonus ?? 1), t; if (!target.alive) return k;
    if (target.awake === false) { act.sly = true; k *= m.sly * (this.tier('lip')?.unseen ?? 1); }
    if (act.charged && (t = this.tier('ribs')?.heavy)) k *= t;
    if ((t = this.tier('woodcutter')) && target.wounds?.total > 0) k *= t.again;
    if ((t = this.tier('headsman')) && target.hp < target.maxHp * t.under) k *= t.dmg_low;
    if ((t = this.tier('grudge')) && this.grudges.has(target)) k *= t.back_at;
    if ((t = this.tier('ashes')) && this.ctx.relics.burning(target)) k *= t.burns;
    if ((t = this.tier('harvest')) && this.rowT > 0) k *= 1 + t.each * this.row;
    if ((t = this.tier('trade'))) k *= 1 + t.each * this.held('strength'); if ((t = this.tier('watched'))) k *= 1 + t.each * this.held('void');
    return k * this.stands(target) * this.marked(target, act);
  }

  // What his marks add to it. In the last place, a third of that.
  marked(target, act = {}) {
    let k = 1, t; const { def } = target, more = (v) => { k *= 1 + (v - 1) * this.less; };
    if ((t = this.stigma('fortune')) && this.ctx.hero.weaponDef?.poor) more(t.poor); if ((t = this.stigma('proie')) && def?.beast) more(t.beast); if ((t = this.stigma('premier')) && !this.struck.has(target)) more(t.first);
    if ((t = this.stigma('execution')) && act.sly && !GREAT.has(target.type)) more(t.cold); if ((t = this.stigma('voeu')) && this.clean) more(t.whole); if ((t = this.stigma('veteran')) && GREAT.has(target.type)) more(t.great);
    if (act.heavy) { if (act.told_by && (t = this.stigma('contre'))) more(t.heavy); if (act.sly && (t = this.stigma('ombre_lourde'))) more(t.unseen); } if (this.dark > 0 && (t = this.stigma('fer_noir'))) more(t.iron); if ((t = this.stigma('os_muscle')) && this.ctx.hero.light > 0.85 * this.ctx.relics.maxLight) more(t.sound); return k;
  }

  // Where he stands, whom he strikes, and what he has on him.
  stands(target) {
    const { hero, enemies, things, wounds } = this.ctx; let k = 1, t; const round = (r) => enemies.reduce((n, e) => n + (e.alive && e.awake !== false && !e.hidden && !e.def?.friend && far(e, hero) - (e.radius || 0) < r ? 1 : 0), 0);
    if ((t = this.tier('wall'))) k *= 1 + t.each * Math.min(t.most, Math.max(0, round(CLOSE) - 1)); if ((t = this.tier('duel')) && round(ALONE) === 1) k *= t.alone;
    if ((t = this.tier('grooves'))) k *= 1 + t.each * Math.min(t.most, this.cuts); if ((t = this.tier('seam')) && this.was && this.was !== target) k *= t.other; if ((t = this.tier('hammer')) && this.on === target) k *= 1 + t.each * Math.min(t.most, this.row_on);
    if ((t = this.tier('burden'))) k *= 1 + Math.min(t.most, t.each * (things.dressed || 0)); if ((t = this.tier('scars'))) k *= 1 + t.each * wounds.list.length; if ((t = this.tier('greed'))) k *= 1 + Math.min(t.most, Math.floor(things.coins / t.per) / 100);
    if ((t = this.tier('behind')) && target.awake !== false && target.yaw !== undefined && Math.abs(wrapPi(yawOf(hero.x - target.x, hero.z - target.z) - target.yaw)) > BEHIND) k *= t.back_on;
    return k;
  }
  // It has happened, and it is seen (juice.js).
  shows(id, target) { this.ctx.bus.emit('power', { hero: this.ctx.hero, id, target }); }
  // The blade that was stopped, or the one that went past, costs whoever held it something.
  returns(e) { const t = this.tier('mirror'); if (!t || !e?.alive) return; this.shows('mirror', e); this.ctx.scorch(e, t.gives, 'mirror'); }
  fools(e) { const t = this.tier('trick'); if (!t || !e?.alive) return; this.shows('trick', e); e.stun?.(t.stun * slow(e), 'stagger'); }

  // ---- deeds --------------------------------------------------------------------------------------------------------
  mine(who) { const h = this.ctx.hero; return who === h || who?.echoOf === h; }
  // An axe asks for strength, a dagger for the hand.
  arm(v) { const f = heft(this.ctx.hero.weaponDef); this.learn('strength', v * f); this.learn('dexterity', v * (1 - f)); }

  hit({ attacker, target, result: r }) {
    const { act } = this.ctx.hero; if (!this.mine(attacker) || target === this.ctx.hero || !r || r.corpse || r.kind === 'none' || r.kind === 'dodge') return;
    if (r.spell) return; this.touches(target, act, attacker); this.arm((DEEDS.blow * (act.heavy ? 2 : 1) + (r.truth ? DEEDS.truth : 0)) * (attacker.echoOf ? 0.5 : 1)); if (act.sly && !attacker.echoOf) { this.learn('stealth', DEEDS.unseen); act.sly = 'seen'; }
  }
  // What a blow does besides, to him, to the one it has touched and to those beside.
  touches(target, act, attacker) {
    let t; const { hero, enemies, relics } = this.ctx; this.struck.add(target); if ((t = this.stigma('ferrouge')) && target.alive && attacker === hero && this.rolls() * t.one < 1) relics.ignite(target); if (act.heavy && !act.gasped && attacker === hero && (t = this.stigma('fer_souffle'))) { act.gasped = true; hero.inhale(t.breath); } if (this.on === target) this.row_on++; else { this.on = target; this.row_on = 1; } this.was = target; if (attacker !== hero) return;
    if (act.heavy && (t = this.tier('fang')) && !act.fed) { act.fed = true; this.give(t.life); }
    if (act.heavy && (t = this.tier('quake')) && !act.shook) { act.shook = true; let n = 0; for (const e of enemies) if (e !== target && e.alive && far(e, target) < t.reach + e.radius) { e.stun?.(t.stun * slow(e), 'stagger'); n++; } if (n) this.shows('quake', target); }
    if ((t = this.tier('venom')) && target.alive) { const p = this.poison.find((q) => q.e === target); if (p) p.t = t.lasts; else this.poison.push({ e: target, t: t.lasts, tick: TICK }); }
  }
  kill({ attacker, target, result }) {
    if (!this.mine(attacker) && !result?.burn) return;
    const { hero, enemies } = this.ctx, v = DEEDS.kill * Math.sqrt(target.def?.budget || 1) * (target.weak ? DEEDS.crowd : 1); let t; if (result?.spell || (result?.burn && result.kind !== 'mirror' && result.kind !== 'venom')) this.learn('void', v); else this.arm(v);
    this.buries(target, result); if (!target.weak) this.cuts++; if ((t = this.tier('dash'))) this.runs = t.lasts; if ((t = this.tier('vanish')) && hero.act.sly && !result?.burn && !result?.spell) this.fades(t.lasts);
    if ((t = this.tier('bundle')) && this.ctx.relics.burning(target)) { let n = 0; for (const e of enemies) if (e !== target && e.alive && far(e, target) < t.reach + e.radius) { this.ctx.relics.ignite(e); n++; } if (n) this.shows('bundle', target); }
    if (this.has('belly')) hero.inhale(1);
    if ((t = this.tier('knees'))) for (const e of enemies) if (e !== target && e.alive && far(e, target) < t.reach + e.radius) e.stun?.(t.stun, 'stagger');
    if ((t = this.tier('harvest'))) { this.row = this.rowT > 0 ? Math.min(t.most, this.row + 1) : 1; this.rowT = t.lasts; }
    if ((t = this.tier('throat')) && hero.act.sly && !result?.burn && !result?.spell) this.give(t.life);
    if ((t = this.tier('swirl'))) for (const id in this.waits) this.waits[id] = Math.max(0, this.waits[id] - t.back_by);
  }
  // A parry, or a step at the last moment. And a spell that has left his hand.
  timely(parry) {
    const { hero, magic } = this.ctx; let t; if ((t = this.stigma('cadence'))) hero.inhale(t.air); if ((t = this.stigma('souplesse'))) this.give(t.blood); if (!parry && (t = this.stigma('lame_basse'))) this.fades(t.lost);
    if ((t = this.stigma('doigts_encre'))) this.sooner(t.sooner); if (parry && (t = this.stigma('doigts_agiles')) && this.rolls() * t.one < 1) this.drops(2, hero);
  }
  sooner(s) { for (const q of this.ctx.magic.known) if (q.wait > 0) q.wait = Math.max(0, q.wait - s); }
  chants() { const { hero } = this.ctx; let t; this.steadies(this.stigma('ecran')); const breath = (this.stigma('haleine')?.breath ?? 0) + (this.stigma('poumon_noir')?.puff ?? 0); if (breath) hero.inhale(breath); if ((t = this.stigma('chair_noire'))) this.give(t.gives_back); if (this.stigma('fer_noir')) this.dark = 5; }
  drops(n, { x, z }) { const { things, ui, stage } = this.ctx, all = Math.max(1, Math.round(n * this.m.coins)); things.earn(all); ui.coins?.(all, shown(stage.toScreen({ x, y: 0.3, z }))); }
  // For a few seconds, wounds take less from him: t is the mark that says so, { takes, lasts }.
  steadies(t) { if (!t) return; this.braced = t.lasts; this.stiff = t.takes; this.ctx.relics.apply(); }
  // What a dead one leaves to whoever bears the mark for it.
  buries(target, result = null) {
    const { hero, relics } = this.ctx; let t; this.dead++; if ((t = this.stigma('depecer')) && target.def?.beast) this.give(t.flesh); if ((t = this.stigma('compte')) && this.dead % t.every === 0) { this.give(t.life); hero.inhale(1); } if (this.stigma('repos')) relics.apply(); this.steadies(this.stigma('sans_visage'));
    if ((t = this.stigma('absolution')) && target.def?.voice === 'flayed') this.ctx.mind.clears(t.calms); if ((t = this.stigma('ecorche')) && target.def?.voice === 'flayed') this.give(t.flayed); if ((t = this.stigma('foyer')) && (result?.burn || relics.burning(target))) this.sooner(t.sooner);
    if ((t = this.stigma('dents')) && !target.def?.beast && !target.weak && this.rolls() * t.one < 1) this.drops(t.teeth, target);
    const { act } = hero, by = !result?.burn && !result?.spell; if (by && act?.heavy && (t = this.stigma('butin'))) this.drops(t.loot, target); if (by && act?.sly) { if ((t = this.stigma('sang_froid'))) this.give(t.quiet); if ((t = this.stigma('disparue'))) this.fades(t.lost); if ((t = this.stigma('detrousseur'))) this.drops(t.purse, target); }
  }
  // How much life his marks give him besides: relics.js.
  get life() { const t = this.stigma('repos'); return this.m.life + (t ? Math.min(t.most, t.each * this.dead) * this.less : 0); }
  sever({ target, result }) { const t = this.tier('palm'); if (!t || result?.corpse || target === this.ctx.hero || !(this.mine(target.lastBy) || target.lastBy == null)) return; this.ctx.hero.inhale(t.breath); this.give(t.life); }
  hurt({ hero, bite, attacker }) {
    if (hero !== this.ctx.hero || !(bite > 0)) return; if (attacker && this.has('grudge')) this.grudges.add(attacker);
    this.on = null; this.row_on = 0; const whole = this.clean; this.clean = false; if (whole && this.stigma('rang')) this.ctx.relics.apply(); const c = this.tier('shell'); if (c) { this.shut = c.every; this.ctx.relics.apply(); }
    if (!(hero.light > 0)) return; this.learn('endurance', DEEDS.wound); const t = this.tier('heart'); if (t) this.free = Math.max(this.free, t.free);
  }
  // Nobody sees him any more, until he strikes. The number is his own: a spell that hides him as well is not cut short by it.
  fades(s) { const { hero, enemies } = this.ctx; if (hero.unseen > 0 && !this.away) return; this.away = s; hero.unseen = this.mark = s + 0.0137; for (const e of enemies) e.lose?.(s); this.shows('vanish'); }
  found() { const { hero, enemies } = this.ctx, was = this.away > 0.2; this.away = 0; if (hero.unseen === this.mark) hero.unseen = 0; if (was) for (const e of enemies) if (e.astray > 0) e.astray = Math.min(e.astray, 0.4); }
  // The hero says so himself: v in parts of a full chest.
  // Against nobody it teaches nothing: a level would fall on somebody who only waves his weapon about.
  get faced() { const { hero, enemies } = this.ctx; return enemies.some((e) => e.alive && e.awake !== false && !e.hidden && !e.def?.friend && far(e, hero) < SEEN); }
  spent(v) { if (this.faced) this.learn('breath', DEEDS.spent * v); }
  emptied() { if (this.faced) this.learn('breath', DEEDS.empty); }
  give(v) { const { hero, relics } = this.ctx; if (v > 0 && hero.alive) hero.light = Math.max(hero.light, Math.min(relics.maxLight, hero.light + v)); }

  learn(path, v) {
    const { hero, relics, bus } = this.ctx; if (!(v > 0) || !hero.alive) return;
    this.part[path] += v; this.trend[path] += v; let gain = v;
    while (this.part[path] >= need(this.n[path])) { const all = need(this.n[path]); this.part[path] -= all; this.n[path]++; gain += all / BURST; relics.apply(); bus.emit('notch', { path, n: this.n[path] }); }
    this.xp += gain;
    while (this.xp >= bar(this.level)) { this.xp -= bar(this.level); this.level++; this.give(relics.maxLight * RISES); hero.inhale?.(1); if (this.pool().length) { this.owed++; bus.emit('level', { level: this.level }); } }
    bus.emit('learn', { path, v });
  }
  // How far along a skill he is, and how full the bar is, 0..1.
  along(path) { return this.part[path] / need(this.n[path]); }
  get full() { return this.xp / bar(this.level); }

  // ---- cards --------------------------------------------------------------------------------------------------------
  // Those that could be in his hand now: the next version of what he has, or something new. pick: the ones already drawn.
  pool() {
    const thumb = this.actives.length >= ACTIVES, knows = this.n.void + this.part.void > 0 || !!this.ctx.magic?.known.length;
    return Object.keys(CARDS).filter((id) => { const c = CARDS[id], n = this.cards.get(id) || 0; return n < c.tiers.length && (n || !((c.cool && thumb) || (c.magic && !knows))); });
  }
  // The three he may choose from. What he has done since the last level weighs more, what answers his other cards a little more too. They stay the same until he has chosen.
  offer(rng) {
    if (!this.owed) return []; if (this.choices) return this.choices;
    let pool = this.pool(); const out = [], all = SKILLS.reduce((s, p) => s + this.trend[p], 0) || 1, chance = LUCK.rare + LUCK.more * this.dry + LUCK.each * Math.min(LUCK.most, this.ctx.run?.boons?.luck || 0), used = {};
    while (out.length < 3 && pool.length) {
      const luck = rng.next(), want = luck < chance ? 2 : luck < chance + LUCK.fine ? 1 : 0, of = (r) => pool.filter((id) => CARDS[id].rare === r), list = [want, 1, 0, 2].map(of).find((l) => l.length);
      const w = list.map((id) => { const c = CARDS[id]; return (0.12 + this.trend[c.of] / all + 0.03 * this.held(c.of)) * (this.cards.has(id) ? 2 : 1) * 0.3 ** (used[c.of] || 0); });
      let r = rng.next() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++;
      const id = list[i], c = CARDS[id]; used[c.of] = (used[c.of] || 0) + 1; out.push({ id, tier: (this.cards.get(id) || 0) + 1 }); pool = pool.filter((q) => q !== id && !(c.cool && CARDS[q].cool));      // one at most that asks for his thumb
    }
    return (this.choices = out);
  }
  take(id) {
    const c = this.choices?.find((q) => q.id === id); if (!this.owed || !c) return false;
    this.dry = this.choices.some((q) => CARDS[q.id].rare === 2) ? 0 : this.dry + 1; this.owed--; this.choices = null; for (const p of SKILLS) this.trend[p] *= 0.25; this.gain(id); return true;
  }
  // It is his, whoever gave it.
  gain(id) { const n = Math.min(CARDS[id].tiers.length, (this.cards.get(id) || 0) + 1); this.cards.set(id, n); this.count(); this.ctx.bus.emit('card', { id, tier: n }); }

  // ---- those he uses with his thumb -----------------------------------------------------------------------------------
  cool(id) { return CARDS[id].cool[this.cards.get(id) - 1] * this.m.cool; }
  // How long before it answers again, 0..1.
  left(id) { return this.waits[id] > 0 ? Math.min(1, this.waits[id] / this.cool(id)) : 0; }
  use(id) {
    const { hero, bus } = this.ctx, c = CARDS[id]; if (!c?.cool || !this.has(id) || this.waits[id] > 0 || !hero.alive || hero.phase === 'stagger' || hero.phase === 'down' || !use[id](this.ctx, this, this.tier(id))) return false;
    const again = this.tier('twice'); this.waits[id] = this.cool(id); if (again && this.rolls() * again.one_in < 1) { this.waits[id] = 0; this.shows('twice'); } if (id !== 'verdict') this.after(); bus.emit('power', { hero, id }); return true;
  }
  // The rag doll dies in his place, once in each place.
  survive() { return this.saved() || this.lies(); }
  // Once in his life he falls and is taken for dead. Not in the last place.
  lies() { const t = this.stigma('gisant'), { hero, relics, bus, run } = this.ctx; if (!t || this.lay || run?.node?.end) return false; this.lay = true; hero.light = Math.min(relics.maxLight, t.left); hero.safe = 1.4; relics.around(4, 1.2); this.fades(t.lost); bus.emit('power', { hero, id: 'doll' }); return true; }
  saved() { const t = this.tier('doll'), { hero, relics, bus } = this.ctx; if (!t || this.dolls < 1) return false; this.dolls--; hero.light = Math.min(relics.maxLight, t.left); hero.safe = 1.4; relics.around(4, 1.2); bus.emit('power', { hero, id: 'doll' }); return true; }
  onZone(again = false) { this.clean = true; this.prayed = false; if (Object.keys(this.stig).length) this.count(); this.dolls = 1; this.poison.length = 0; this.was = this.on = null; if (this.away > 0) this.found(); const t = !again && this.tier('watch'); if (t) this.give(t.life); }

  // He goes through them when he steps aside, and what is in them goes on without him.
  rams() {
    const { hero, enemies } = this.ctx, t = this.tier('ram'); if (hero.phase !== 'dodge') { if (this.rammed.size) this.rammed.clear(); return; } if (!t) return;
    for (const e of enemies) if (e.alive && !e.hidden && !this.rammed.has(e) && far(e, hero) < e.radius + hero.radius + 0.35) { this.rammed.add(e); e.stun?.(t.stun * slow(e), 'stagger'); e.shove?.(e.x - hero.x, e.z - hero.z, t.push); this.shows('ram', e); }
  }
  poisons(dt) {
    const t = this.tier('venom'); for (let i = this.poison.length - 1; i >= 0; i--) { const p = this.poison[i]; p.t -= dt; p.tick -= dt; if (p.t <= 0 || !p.e.alive || !t) { this.poison.splice(i, 1); continue; } if (p.tick <= 0) { p.tick += TICK; this.ctx.scorch(p.e, t.dps * TICK, 'venom'); } }
  }

  // ---- every step ---------------------------------------------------------------------------------------------------
  step(dt) {
    const { hero, enemies, director, relics, bus } = this.ctx; let t;
    if (this.dark > 0) this.dark -= dt; if ((t = this.stigma('second_sang')) && (hero.breath > 0.9) !== this.easy) { this.easy = hero.breath > 0.9; relics.apply(); } if (this.free > 0) this.free -= dt; if (this.sure > 0) this.sure -= dt; if (this.next > 0) this.next -= dt; if (this.told.t > 0) this.told.t -= dt; if (this.rowT > 0) this.rowT -= dt;
    if (this.braced > 0 && (this.braced -= dt) <= 0) relics.apply(); if (this.hard > 0 && (this.hard -= dt) <= 0) relics.apply(); if (this.hot > 0 && (this.hot -= dt) <= 0) relics.apply(); if (this.shut > 0 && (this.shut -= dt) <= 0) relics.apply();
    if (this.rage > 0) this.rage -= dt; if (this.runs > 0) this.runs -= dt; if (this.away > 0 && ((this.away -= dt) <= 0 || hero.phase === 'hit')) this.found(); this.rams(); this.poisons(dt);
    for (const id in this.waits) if (this.waits[id] > 0) this.waits[id] = Math.max(0, this.waits[id] - dt);
    const low = this.has('lid') && hero.light < this.tier('lid').life; if (low !== this.low) { this.low = low; relics.apply(); }
    if ((t = this.stigma('priere')) && !this.prayed && !this.ctx.run?.node?.end && hero.alive && hero.light < t.under) { this.prayed = true; this.give(t.life); bus.emit('power', { hero, id: 'doll' }); }
    if (!hero.alive) return; this.calm = hero.still > 0 ? hero.still : hero.phase === 'free' ? 0 : this.calm || 0;
    if ((t = this.tier('embers')) && hero.light < t.upto && !(director?.engaged > 0)) hero.light = Math.min(t.upto, hero.light + t.rate * dt);
    if (hero.speed > 0.3 && enemies.some((e) => e.alive && e.awake === false && !e.hidden && far(e, hero) < 7)) this.learn('stealth', DEEDS.near * dt);
  }
}
