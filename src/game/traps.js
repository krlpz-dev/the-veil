import { SEG } from '../anim/skeleton.js';

// The irons that somebody has laid under the leaves beside the way (scene `piege`, src/world/scenes.foret.js). They close on whoever puts his foot in the middle of one, and it is all the same to them who that is.
// The hero: they take some of his light and hold him, and stepping aside does not open them. One of the dead: its feet do not come any more, its arms do, and then it goes on without that foot.
// Each of them closes once, and it is heard. Several of them: the phone that moves whoever is caught says so to the others.
const PAN = 0.26, HOLDS = 1.3, TEARS = 1.9, HEARD = 7;                       // metres, from the middle of it; seconds that he is held, and until one of the dead leaves its foot in there; metres
const JAWS = { name: 'jaws', clip: 'charge', bite: 0.2, dmg: 0.45, stop: 0.1, grips: true, hold: true, wild: true }, LEGS = { L: [SEG.shinL, 1 << SEG.shinL | 1 << SEG.thighL], R: [SEG.shinR, 1 << SEG.shinR | 1 << SEG.thighR] };

export class Traps {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.list = []; this.off = run.ctx.bus?.on('foot', (f) => { if (this.list.length) this.foot(f); }); }
  dispose() { this.off?.(); this.clear(); }
  clear() { for (const t of this.list) t.sprite?.remove?.(); this.list = []; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('traps', m, seat); }

  // iron, alive, hold, x, z: what holds him is asked these (director.js: hold)
  enter(build) {
    this.clear(); const { stage } = this.ctx;
    this.list = (build.marks?.traps || []).map((p, i) => ({ i, x: p.x, z: p.z, flip: p.flip, set: true, iron: true, alive: true, hold: 0, yaw: 0, who: null, left: 0, side: 'R', sprite: stage.sprite?.('trap_set', p.x, p.z, { flip: p.flip }) || null }));
  }
  foot({ who, x, z, side = 'R', hand, paw }) {
    if (hand || paw || this.run.state !== 'place' || !who?.alive || who.strings) return; const { hero } = this.ctx, his = who === hero; if (!his && (who.team !== 'dead' || who.low || who.crawling || who.legs < 2 || who.nailed > 0)) return;
    if (his && (hero.iframe || hero.phase === 'down')) return; const t = this.list.find((q) => q.set && Math.hypot(q.x - x, q.z - z) < PAN); if (!t) return;
    this.shuts(t); this.say({ i: t.i }); if (his) this.holds(t, side); else this.takes(t, who, side);
  }
  contact(t, who, side) { return { target: who, seg: LEGS[side][0], t: 0.5, along: 0.75, u: 1, order: 0, edge: 'ground', weapon: false, waist: false, level: 0, strike: null, speed: 4, point: { x: t.x, y: 0.16, z: t.z }, vel: { x: 0, y: 4, z: 0 } }; }
  shuts(t, dumb = false) {
    if (!t.set) return; t.set = false; if (t.sprite) { t.sprite.remove(); t.sprite = this.ctx.stage.sprite?.('trap_shut', t.x, t.z + 0.03, { flip: t.flip }) || null; } if (dumb) return;
    const { hero, audio, stage } = this.ctx, o = { x: t.x - hero.x, z: t.z - hero.z }, near = Math.hypot(o.x, o.z); audio.stuff?.('strike', { dur: 0.3, gain: 1, rate: 0.5, ...o }); audio.stuff?.('knock', { dur: 0.3, gain: 0.9, rate: 0.55, ...o }); audio.stuff?.('links', { dur: 0.7, gain: 0.5, rate: 0.9, delay: 0.07, ...o });
    stage.fx?.dust?.({ x: t.x, y: 0.05, z: t.z }, 0.45, 5); stage.fx?.chips?.({ x: t.x, y: 0.12, z: t.z }, { x: 0, y: 1, z: 0 }, 6, 'earth'); if (near < HEARD) stage.cam?.shake?.(0.05 * (1 - near / HEARD), 0.25);
  }
  holds(t, side) {
    const { hero, kit, director, ui } = this.ctx; director.heard(HEARD); ui.buzz?.([50, 30, 70]); kit.applyHit(t, hero, this.contact(t, hero, side), JAWS, null, hero.mods || {}); if (hero.alive) director.snare(t, HOLDS, true);
  }
  takes(t, e, side) {
    const { kit } = this.ctx; kit.applyHit(t, e, this.contact(t, e, side), JAWS); if (e.aware) this.ctx.bus.emit('deed', { of: 'trap' }); if (!e.alive) return; e.stun(TEARS, 'nail'); t.who = e; t.side = side; t.left = TEARS;
  }
  // It has pulled long enough. The heavy ones pull the iron out of the ground instead, and keep both their feet.
  tears(t) {
    const e = t.who, [seg, leg] = LEGS[t.side]; t.who = null; if (!e?.alive || e.strings || e.legs < 2 || e.crawling || e.mass > 1.5 || e.missing & leg) return; const { hero, audio, bus } = this.ctx, point = { x: t.x, y: 0.2, z: t.z }, dir = { x: Math.sin(e.yaw) * 0.5, y: 0.4, z: Math.cos(e.yaw) * 0.5 }, result = { dmg: 0, crit: false, sever: seg, power: 0.5, bite: 0, kind: 'flesh' };
    e.body.sever(seg, point, dir, 0.5, result); e.maim(); bus.emit('sever', { target: e, seg, point, dir, result }); audio.stuff?.('tear', { dur: 0.4, gain: 0.7, rate: 0.7, x: t.x - hero.x, z: t.z - hero.z });
  }
  // Every step.
  update(dt) { for (const t of this.list) if (t.who && (t.left -= dt) <= 0) this.tears(t); }

  told({ i, all }) { for (const t of this.list) if (all ? all.includes(t.i) : t.i === i) this.shuts(t, !!all); }
  welcomes(seat) { const all = this.list.filter((t) => !t.set).map((t) => t.i); if (all.length) this.say({ all }, seat); }
}
