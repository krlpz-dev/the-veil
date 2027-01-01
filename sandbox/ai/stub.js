// Light bodies for thousands of fights in node: no mesh, no pose, only where the blades and the ribs are.
import { WEAPONS } from '../../src/data/weapons.js';
import { clamp, wrapPi, yawOf } from '../../src/core/mathx.js';
import { bus } from '../../src/core/bus.js';

const nop = () => {};
// arc: half angle swept, r0, r1: guard and tip, metres from the axis of the body
const HERO = { light1: [1.25, 0.72, 1.66], light2: [1.25, 0.72, 1.66], light3: [0.22, 0.85, 1.85], heavy: [0.75, 0.72, 1.72], thrust: [0.16, 1.2, 2.3], chop: [0.3, 0.75, 1.5], stab1: [0.4, 0.55, 1.02], stab2: [0.4, 0.55, 1.02], rise: [0.5, 0.72, 1.6] };
const LEN = { sword: 0, dagger: -0.42, spear: 0.62, axe: -0.1 };
const DEAD = {
  claw1: [0.95, 0.3, 1.12], claw2: [0.95, 0.3, 1.08], claw: [0.9, 0.3, 1.1], ankle: [0.6, 0.2, 1.0], ram: [0.6, 0, 0.6], lunge: [0.5, 0, 0.95],
  slash: [1.2, 0.7, 1.72], chop: [0.35, 0.6, 1.6], thrust: [0.17, 0.9, 1.95], slam: [0.4, 0.6, 2.2], sweep: [1.5, 0.5, 2.6], charge: [1.2, 0, 1.15],
  slash1: [1.25, 0.7, 2.05], slash2: [1.25, 0.7, 2.05], judgment: [0.5, 0.7, 2.3],
  hack: [1.15, 0.35, 1.45], hack2: [1.15, 0.35, 1.45], smash: [0.25, 0.5, 1.75], fell: [0.25, 0.6, 1.8], stab: [0.15, 0.9, 2.3], mow: [1.55, 0.9, 2.05], push: [0.6, 0.1, 0.8], jab: [0.15, 0.9, 2.1], flat: [0.3, 0.5, 1.75],
  back: [1.25, 0.7, 2.05], bash: [0.5, 0.1, 0.95], slit: [0.95, 0.3, 1.45], slit2: [0.95, 0.3, 1.4], hack3: [1.15, 0.35, 1.4],
  rake: [0.95, 0.6, 2.5], rake2: [0.95, 0.6, 2.45], run: [0.2, 1.2, 4], palm: [0.6, 0.3, 2.2], crush: [0.6, 0.3, 2.4], reach: [0.5, 0, 2], bite: [0.6, 0, 1.05], pounce: [0.6, 0, 1.1], gore: [0.6, 0, 1.3], nip: [0.6, 0, 1.0],
  pinch: [0.4, 0.4, 1.3], heave: [0.3, 0.4, 2], hurl: [0.3, 0.4, 2.2], trail: [1.1, 0.4, 2], abat: [0.3, 0.5, 1.75], fauche: [1.2, 0.5, 1.8], elan: [0.5, 0.4, 2], renverse: [0.35, 0.4, 2.7], rafle: [1, 0.4, 1.7], pleut_d: [0.6, 0.4, 1.8], pleut_g: [0.6, 0.4, 1.6], croule: [0.4, 0.4, 1.8],
};
const SEGS = [[1, 0.44], [5, 0.56], [3, 0.66], [2, 0.77], [6, 0.86], [4, 0.93], [0, 0.96], [7, 0.98], [9, 1]];
const ON = { helm: 2, knight_skull: 2, knight_helm: 2, knight_cheek: 2, knight_plate: 1, pauldron: 5, bracer: 6, wrap: 6, greave: 10, hoop: 2, hat: 2, collar: 2 };                  // which limb wears what
const pickSeg = (u) => { for (const s of SEGS) if (u <= s[1]) return s[0]; return 1; };

export class StubBody {
  constructor(id, weapon, rng) {
    this.id = id; this.weapon = weapon; this.rng = rng;
    this.x = this.y = this.z = this.yaw = 0; this.missing = 0; this.dead = false; this.group = {}; this.capsules = []; this.gore = []; this.stuck = [];
    const body = this;
    this.anim = {
      a: null, held: false, speed: 0, clip: 'idle', drive: 0,
      loco(v) { this.speed = v; }, pose(c) { this.clip = c; }, style: nop, shove: nop, stop() { this.a = null; this.drive = 0; }, release() { this.held = false; },
      recoil() { const a = this.a; if (!a || !(a.o.hit > 0) || a.phase === 'recover') return; a.phase = 'recover'; a.t = a.o.wind + a.o.hit + a.o.end - 0.3; a.o.onPhase?.('recover'); },
      bite(s) { if (this.a) this.a.slow = s; },
      play(clip, o = {}) { this.a = { clip, t: 0, phase: 'wind', o, slow: 0 }; this.held = !!o.hold; },
      step(dt) {
        const a = this.a; this.drive = 0; if (!a) return;
        if (!(a.o.hit > 0)) { a.t += dt; if (a.t >= (a.o.dur || 0.5)) { this.a = null; a.o.onPhase?.('end'); } return; }
        if (a.slow > 0) { a.slow -= dt; dt *= 0.18; }
        const { wind = 0.2, hit = 0.1, end = 0.3 } = a.o;
        a.t += dt; if (this.held && a.t > wind) a.t = wind;
        const f = clamp((a.t - wind + 0.1) / (0.1 + hit * 0.9)), g = f * f * (3 - 2 * f); this.drive = Math.max(0, g - (a.go || 0)); a.go = Math.max(a.go || 0, g);
        const ph = a.t < wind || this.held ? 'wind' : a.t < wind + hit ? 'hit' : a.t < wind + hit + end ? 'recover' : 'end';
        if (ph !== a.phase) { a.phase = ph; a.o.onPhase?.(ph); }
        if (ph === 'end' && this.a === a) this.a = null;
      },
    };
    void body;
  }
  equip(w) { this.weapon = w; } snap() { return !!this.weapon; } drop() { this.weapon = null; }
  fasten(name) { this.stuck.push({ name, seg: ON[name] ?? 1, p: [this.x, 1.2, this.z] }); } has(name) { return this.stuck.some((o) => o.name === name); } graft() { this.grown = true; }
  unfasten(name) { const n = this.stuck.length; this.stuck = this.stuck.filter((o) => o.name !== name); return this.stuck.length < n; }
  update(dt) { if (!this.dead) this.anim.step(dt); }
  sever(seg) { this.missing |= 1 << seg; }
  lose(mask) { this.missing |= mask; }
  die() { this.dead = true; } look() {} dispose() { this.gone = true; }
  head(o) { return o.set(this.x, 1.6, this.z); }
  hand(o) { return o.set(this.x + Math.sin(this.yaw) * 0.4, 1.1, this.z + Math.cos(this.yaw) * 0.4); }
}

export class StubStrike {
  constructor(body, move, weapon) {
    this.body = body; this.move = move; this.t = 0; this.done = new Set(); this.out = [];
    const id = move.clip || move.name, hero = weapon && WEAPONS[weapon.mesh] && WEAPONS[weapon.mesh] === weapon;
    const a = hero || !DEAD[move.name || id] ? HERO[id] : DEAD[move.name || id];
    const extra = hero ? (id === 'thrust' && weapon.class !== 'spear' ? -0.75 : id === 'thrust' ? 0 : LEN[weapon.class] || 0) : weapon?.class === 'spear' && id === 'thrust' ? 0.45 : weapon?.class === 'axe' ? -0.2 : 0;
    this.arc = a[0]; this.r0 = a[1]; this.r1 = a[2] + extra; this.dir = move.mirror || id === 'light2' || id === 'slash2' ? -1 : 1;
    this.last = -this.arc * this.dir;
  }
  blast(targets, x, z, R) {
    const out = this.out; out.length = 0;
    for (const t of targets) if (t.alive && t.body !== this.body && !this.done.has(t) && Math.hypot(t.x - x, t.z - z) < R + (t.radius || 0.3)) { this.done.add(t); out.push({ target: t, seg: 0, t: 0.5, point: { x: t.x, y: 0.5, z: t.z }, vel: { x: 0, y: 3, z: 0 }, order: out.length, edge: 'ground', falloff: Math.hypot(t.x - x, t.z - z) < R * 0.45 ? 1 : 0.65 }); }
    return out;
  }
  // The body says how far the blow is.
  step(targets) {
    const out = this.out; out.length = 0;
    const a = this.body.anim.a, b = this.body; if (!a) return out;
    const u = clamp((a.t - a.o.wind) / a.o.hit), ang = this.dir * this.arc * (2 * u - 1);
    const lo = Math.min(ang, this.last) - 0.02, hi = Math.max(ang, this.last) + 0.02; this.last = ang;
    for (const t of targets) {
      if (this.done.has(t) || !t.alive) continue;
      const dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz), R = t.def?.radius > 0.6 ? 0.42 : 0.19;
      let hit = false;
      if (d - R <= this.r1) { const off = wrapPi(Math.atan2(dx, dz) - b.yaw - (this.move.back ? Math.PI : 0)), w = Math.asin(clamp((R + 0.05) / Math.max(d, R + 0.06), 0, 1)); hit = off + w >= lo && off - w <= hi && Math.abs(off) <= this.arc + w; }
      if (!hit) continue;
      this.done.add(t);
      const seg = pickSeg(b.rng.next()), iron = t.board > 0 && seg < 7 && Math.abs(wrapPi(yawOf(b.x - t.x, b.z - t.z) - t.yaw)) < 0.8;
      out.push({ target: t, seg, ...(iron && { board: 'shield' }), t: clamp((d - R * 0.7 - this.r0) / (this.r1 - this.r0)), point: { x: t.x, y: 1.25, z: t.z }, vel: { x: Math.cos(b.yaw) * 8, y: 0, z: -Math.sin(b.yaw) * 8 }, order: out.length });
    }
    out.sort((p, q) => p.t - q.t);
    return out;
  }
}

// The rules of src/combat/apply.js in thirty lines.
export function stubApplyHit(attacker, target, c, move, weapon, mods = null) {
  mods ||= {};
  const none = { dmg: 0, crit: false, truth: null, sever: -1, kill: false, stop: 0, bite: 0, kind: 'none' };
  if (target.iframe) { const p = target.team === 'hero'; if (p && target.onPerfect) target.onPerfect(attacker); if (p) bus.emit('dodge', { hero: target, perfect: true, attacker }); return { ...none, kind: 'dodge' }; }
  if (target.safe > 0) return { ...none, kind: 'dodge' };
  if (target.parries?.(attacker, c, move, weapon)) { attacker.body.anim.recoil?.(1); bus.emit('clash', { a: attacker, b: target, point: c.point }); attacker.onClash?.(target); return { ...none, stop: 0.06, kind: 'clash' }; }
  if (target.team === 'hero') {
    const bite = (move.bite ?? 0.3) * (mods.bite ?? 1) * (c.falloff ?? 1), r = { ...none, stop: 0.09, bite, kind: 'flesh' };
    target.light = Math.max(0, target.light - bite); target.wounds.total++;
    bus.emit('hit', { attacker, target, contact: c, result: r }); bus.emit('hurt', { hero: target, bite, attacker });
    target.onHit(r, c, attacker);
    return r;
  }
  let dmg, truth = null;
  if (attacker.team === 'dead') dmg = move.dmg || 0;
  else {
    const T = weapon.truth, back = Math.abs(wrapPi(yawOf(attacker.x - target.x, attacker.z - target.z) - target.yaw));
    const close = -((target.vx - attacker.vx * 0) * Math.sin(attacker.yaw) + target.vz * Math.cos(attacker.yaw));
    if (mods.forceTrue || (T.type === 'tip' && c.t >= T.from) || (T.type === 'back' && back >= T.from) || (T.type === 'come' && close >= T.from) || (T.type === 'again' && (target.wounds.by?.[weapon.mesh] || 0) >= T.from) || (T.type === 'reply' && (attacker.reply > 0 || target.phase === 'recover'))) truth = T.type;
    dmg = weapon.dmg * (move.dmg || 1) * (truth ? weapon.crit : 1) * (mods.dmg || 1) * (c.seg === 2 ? 2 : 1);
  }
  const limb = c.seg >= 2 && c.seg <= 10, n = target.wounds.seg[c.seg] || 0;
  let sever = limb && dmg > 0 && (truth || move.hold || n >= 1) && !(target.missing & (1 << c.seg)) && target.type !== 'abomination' && target.type !== 'noble' ? c.seg : -1;
  target.hp = Math.max(target.least || 0, target.hp - dmg); target.wounds.total++; target.wounds.seg[c.seg] = n + 1; (target.wounds.by ||= {})[weapon?.mesh] = (target.wounds.by[weapon?.mesh] || 0) + 1;
  if (sever >= 0 && target.hp > 0 && target.holds?.({ sever })) sever = -1;
  if (sever >= 0) { target.body.sever(sever); bus.emit('sever', { target, seg: sever, point: c.point, dir: c.vel }); }
  const r = { ...none, dmg, crit: !!truth, truth, sever, kill: target.hp <= 0 || sever === 2, stop: move.stop ?? 0.06, kind: 'flesh' };
  if (r.kill && target.clings?.(r, c, attacker)) r.kill = false;
  if (r.kill) { target.alive = false; target.body.die(c.vel, 1, c.point); }
  bus.emit('hit', { attacker, target, contact: c, result: r });
  if (r.kill) bus.emit('kill', { target, attacker, result: r });
  target.onHit?.(r, c, attacker);
  return r;
}
