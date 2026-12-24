import { BONES, LIT, SPELLS } from '../data/spells.js';
import { QUICK, SPELL } from './things.js';
import { clamp, wrapPi, yawOf } from '../core/mathx.js';
import { WORKS } from './works.js';

// Black magic. What the pages have taught him lies in three places of his (things.js, spell0 .. spell2), each with what is left of it: `uses` times before he has to sit by a fire,
// `wait` seconds before it answers again. A black bone holds one of them too, and gives it once to whoever breaks it.
// What has left somebody's hand goes on by itself in here, step after step, whoever he was.
const NOVICE = { power: 1, wait: 1, wind: 1, uses: 0 };
const FINGER = 90, FRONT = 1.1, AWAY = 1.2, AHEAD = 2.8; // css px round the finger; radians in front of him; metres: a finger that points closer than this points at nothing, and then it is for the place that lies this far ahead

export class Magic {
  constructor(ctx) { this.ctx = ctx; this.running = []; this.last = null; }
  reset() { this.clear(); this.last = null; }
  clear() { for (const r of this.running) r.end?.(); this.running.length = 0; }

  // ---- what he knows ------------------------------------------------------------------------------------------------
  get known() { return SPELL.map((p) => this.ctx.things.at[p]).filter(Boolean); }
  knows(id) { return this.known.some((t) => t.id === id); }
  ready(t) { return t.kind === 'bone' || (t.uses > 0 && !(t.wait > 0)); }
  // What he has become changes it (growth.js): power, wait and wind multiply, uses adds.
  get skill() { return { ...NOVICE, ...this.ctx.growth?.magic }; }
  most(id) { return SPELLS[id].uses + (id === LIT ? 0 : this.skill.uses); }
  // How long before it answers, 0..1 of the whole wait. A fire is the only cure for one that is empty.
  left(t) { return t.kind === 'bone' ? 0 : t.uses > 0 ? clamp((t.wait || 0) / (SPELLS[t.id].wait * this.skill.wait)) : 1; }
  // It is in him now, there, or where there is room. What was there is forgotten. Null: he knows three already, and he has to choose.
  learn(id, place = null) {
    const { things, bus } = this.ctx, t = { kind: 'spell', id, uses: this.most(id), wait: 0 }; let had = place && things.get(place); if (this.knows(id)) return null;
    const lit = this.known.find((q) => q.id === LIT); if (lit) { things.lose(lit); bus.emit('quenched', { hero: this.ctx.hero }); if (place) had = things.get(place); }      // both cannot be in one hand
    if (had) things.lose(had); const p = things.accept(t); if (p) { this.last = id; if (id === LIT) bus.emit('given', { hero: this.ctx.hero, thing: t }); else bus.emit('learnt', { hero: this.ctx.hero, id, place: p, lost: had?.id || null }); } return p;
  }
  // This one has killed, and it is his again (relics.js).
  returns(id) { const t = this.known.find((q) => q.id === id); if (t) { t.uses = Math.min(this.most(id), t.uses + 1); t.wait = 0; } }
  // A fire gives them all their strength again, a new place gives a little of it, but not to a flame.
  mend(n = Infinity) { for (const t of this.known) { if (t.id === LIT && n < Infinity) continue; t.uses = Math.min(this.most(t.id), t.uses + n); if (n === Infinity) t.wait = 0; } }

  // ---- when he calls ------------------------------------------------------------------------------------------------
  // Which one: the one he has touched, else the last one he called, else the first that can answer. A bone is not broken unless he touches it, or knows nothing else.
  which(place) {
    const { things } = this.ctx; if (place) { const t = things.get(place); return t && (t.kind === 'spell' || t.kind === 'bone') ? t : null; }
    const l = this.known; return l.find((t) => t.id === this.last && this.ready(t)) || l.find((t) => this.ready(t)) || l.find((t) => t.id === this.last) || l[0] || QUICK.map((p) => things.get(p)).find((t) => t?.kind === 'bone') || null;
  }
  // Everything the hand has to know before it moves, or null when nothing answers.
  answer(who, place, px = 0, py = 0) {
    const t = this.which(place); if (!t) return null;
    if (!this.ready(t)) { this.ctx.bus.emit('cast', { hero: who, thing: t, id: t.id, what: 'deaf', empty: !(t.uses > 0) }); return null; }
    const bone = t.kind === 'bone', id = bone ? BONES[t.id].spell : t.id, def = SPELLS[id], { power, wind } = this.skill, target = def.self ? null : this.aim(who, def.reach, px, py);
    if ((def.needs && !target) || (def.wide && def.needs && !this.ctx.enemies.some((e) => e !== target && e.alive && !e.hidden && Math.hypot(e.x - target.x, e.z - target.z) < def.wide))) { this.ctx.bus.emit('cast', { hero: who, thing: t, id, what: 'deaf', nobody: true }); return null; }
    return { thing: t, id, def, bone, target, at: def.goes || (def.how === 'down' && !def.self) ? this.spot(who, def.reach, target, px, py, def.goes ? def.reach : AHEAD) : null, yaw: target ? yawOf(target.x - who.x, target.z - who.z) : this.point(who, px, py), t: 0, power, wind: def.wind * wind, rest: def.rest, sent: false };
  }
  // Whom it is for: whoever is under the finger, else the one his eyes are on, else the nearest who wants him, else whoever is in front of him and has not seen him.
  aim(who, reach, px, py) {
    const { enemies, stage } = this.ctx, far = (e) => Math.hypot(e.x - who.x, e.z - who.z) - e.radius, near = enemies.filter((e) => e.alive && !e.hidden && far(e) < reach); let best = null, bs = FINGER;
    if (px > 0 && stage.toScreen) for (const e of near) { SPOT.x = e.x; SPOT.y = e.low ? 0.3 : 1; SPOT.z = e.z; const g = stage.toScreen(SPOT), d = Math.hypot(g.x - px, g.y - py); if (d < bs) { bs = d; best = e; } }
    if (best) return best; if (who.foe && near.includes(who.foe)) return who.foe;
    const seen = who.threatNear(reach); if (seen) return seen; bs = 1e9;
    for (const e of near) { const d = far(e); if (d < bs && Math.abs(wrapPi(yawOf(e.x - who.x, e.z - who.z) - who.yaw)) < FRONT) { bs = d; best = e; } }
    return best;
  }
  // Nobody: where the finger is, or straight ahead.
  point(who, px, py) { const g = px > 0 ? this.ctx.stage.toGround?.(px, py) : null, x = g ? g.x - who.x : 0, z = g ? g.z - who.z : 0; return Math.hypot(x, z) > AWAY ? yawOf(x, z) : who.yaw; }

  // The place on the ground where it is to open: under whoever it is for, else under the finger, else a few steps ahead.
  spot(who, reach, target, px = 0, py = 0, ahead = AHEAD) {
    const g = !target && px > 0 ? this.ctx.stage.toGround?.(px, py) : null; let x = (target || g || who).x - who.x, z = (target || g || who).z - who.z; const l = Math.hypot(x, z);
    if (!target && l < AWAY) return { x: who.x + Math.sin(who.yaw) * ahead, z: who.z + Math.cos(who.yaw) * ahead }; const k = l > reach ? reach / l : 1; return { x: who.x + x * k, z: who.z + z * k };
  }

  // It leaves him, and it is spent. Whoever it was for has gone on moving in the meantime, or somebody else has put him down.
  send(who, c) {
    const { things, bus } = this.ctx, { thing: t, id, def, bone } = c; if (c.target && !c.target.alive) c.target = this.aim(who, def.reach, 0, 0); if (c.at && c.target) c.at = this.spot(who, def.reach + 0.8, c.target); if (bone) things.lose(t); else { t.uses--; t.wait = def.wait * this.skill.wait; this.last = id; }
    const w = WORKS[id](this.ctx, who, def, c); bus.emit('cast', { hero: who, thing: t, id, bone, what: 'sent', call: c, work: w || null }); if (w?.step) this.running.push(w);
  }

  // ---- every step ---------------------------------------------------------------------------------------------------
  onZone() { this.clear(); this.mend(1); }
  step(dt) {
    for (const t of this.known) if (t.wait > 0) t.wait = Math.max(0, t.wait - dt);
    for (let i = this.running.length - 1; i >= 0; i--) { const w = this.running[i]; if (w.step(dt)) continue; w.end?.(); const k = this.running.indexOf(w); if (k >= 0) this.running.splice(k, 1); }
  }
}
const SPOT = { x: 0, y: 1, z: 0 };
