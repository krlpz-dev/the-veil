import { ALL, J, LEGS, NJ, PARENT, POSE } from './skeleton.js';
import { glide, qexp, qimul, qirot, qlog, qmul, qmuli, qnlerp, qnorm, qrot } from './flat.js';
import { clamp, damp, lerp, smooth, wrapPi } from '../core/mathx.js';
import { Shape } from './shape.js';

const A = new Float32Array(POSE), B = new Float32Array(POSE), C = new Float32Array(POSE);
const q0 = new Float32Array(4), q1 = new Float32Array(4), r0 = new Float32Array(3), r1 = new Float32Array(3), TWO = new Float32Array(8);

const STILL = { blend: 0.2 }, HALTS = 0.3, NONE = [0, 0, 0, 1, 0, 0, 0, 1];                  // HALTS: seconds a body may still slide under a pose that has just begun: he kneels where he stops. keeps, in a clip: nothing that pushes him takes him out of it
const FOLLOW = 42; // 1/s: how fast the body follows a finger that is still drawing

// How long the memory of the previous movement lives in each joint: the hips arrive first, the hands last.
const FAR = [J.Hips, J.Spine, J.LeftArm, J.RightArm, J.LeftForeArm, J.RightForeArm, J.RightHand];
const LAG = new Float32Array(NJ).fill(1);
for (const [n, v] of [['Hips', 0.85], ['neck', 1.15], ['Head', 1.25], ['LeftForeArm', 1.1], ['RightForeArm', 1.05], ['LeftHand', 1.25], ['RightHand', 1.1], ['LeftUpLeg', 0.85], ['RightUpLeg', 0.85], ['LeftLeg', 0.85], ['RightLeg', 0.85], ['LeftFoot', 0.8], ['RightFoot', 0.8]]) LAG[J[n]] = v;

// Seconds per radian: how long the change of pose takes at least, whatever is asked. The trunk and the legs carry the weight, the arms are quick.
const SLOW = new Float32Array(NJ).fill(0.19); for (const n of ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'Head', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']) SLOW[J[n]] = 0.075;
// A blow that is drawn leaves from the ground: how much of the wind-up each joint takes to be in place. The hips are there first, the hand last.
const ORDER = new Float32Array(NJ).fill(0.8); for (const [n, v] of [['Hips', 0.66], ['Spine02', 0.72], ['Spine01', 0.78], ['Spine', 0.82], ['RightShoulder', 0.88], ['RightArm', 0.93], ['RightForeArm', 0.97], ['RightHand', 1], ['LeftShoulder', 0.9], ['LeftArm', 0.97], ['LeftForeArm', 1.05], ['LeftHand', 1.1], ['neck', 0.85], ['Head', 0.95]]) ORDER[J[n]] = v;
// Only the arm that strikes has to be there on time. The other one, the head and the legs take the time their weight asks for (s/rad), the trunk too as long as the wind-up lasts.
const FREE = new Float32Array(NJ); for (const [n, v] of [['Hips', 0.11], ['Spine02', 0.11], ['Spine01', 0.11], ['Spine', 0.11], ['LeftShoulder', 0.17], ['LeftArm', 0.17], ['LeftForeArm', 0.17], ['LeftHand', 0.17], ['neck', 0.16], ['Head', 0.16], ['LeftUpLeg', 0.15], ['RightUpLeg', 0.15], ['LeftLeg', 0.15], ['RightLeg', 0.15]]) FREE[J[n]] = v;
// A parry is a reflex: the arm that holds the steel goes first, the rest of the body arrives behind it (s/rad), in a tenth of a second or a little more when he comes out of a cut.
const QUICK = new Float32Array(NJ).fill(0.055); for (const n of ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']) QUICK[J[n]] = 0.028;
const RISE = 0.5;  // seconds per metre of the hips: nobody stands up in one picture
const TRUNK = [J.Hips, J.Spine02, J.Spine01, J.Spine], BEND = 0.12; // seconds per radian of the chest: these four carry it together
// After a parry an arm comes down from in front of his face. It has two ways to go, and the one behind his back can be the shorter: that one is not for him. Seconds during which one looks at it; radians from there on it is worth asking; how far behind him his elbow would be, half way.
const RAISED = 0.6, ROUND = 1.7, BEHIND = -0.15;

// Chooses, times and joins movements. Output: one local pose (`out`), continuous in position and speed whatever is asked.
export class Animator {
  constructor(clips) {
    this.clips = clips;
    this.src = new Float32Array(POSE); this.out = new Float32Array(POSE); this.was = new Float32Array(POSE);
    this.off = new Float32Array(NJ * 3); this.offv = new Float32Array(NJ * 3); this.offy = new Float32Array(NJ);
    this.far = new Float32Array(NJ * 3); this.farw = new Float32Array(NJ); this.fart = new Float32Array(NJ); this.hfar = new Float32Array(4); // the same for a blow that is drawn: it starts without a jerk
    this.hip = new Float32Array(3); this.hipv = new Float32Array(3); this.hipy = 20;
    this.use = { idle: 'idle', walk: 'walk', run: 'run' };
    this.speed = 0; this.want = 0; this.wRun = this.wMove = 0; this.moveYaw = 0; this.phase01 = 0; this.time = 0; this.lastDt = 1 / 120;
    this.moves = new Float32Array(2); this.runs = new Float32Array(2);  // the walk and the run come in with some inertia
    this.stand = new Float32Array([0.1, 0.1, -0.1, -0.1]);  // where his feet are, seen from the body: left x z, right x z
    this.kit = 'sword';          // what he holds: some movements depend on it
    this.weight = 1;             // how much slower than a man this body changes its pose
    this.turn = 0;               // hips turned towards the way we walk, chest stays on the target
    this.back = 1;               // -1: walking backwards
    this.act = null; this.still = null; this.acts = { g: new Float32Array(6), c: new Float32Array(6), m: new Float32Array(6) };
    this.legs = 0;               // weight of the walking legs under a loaded blow
    this.warp = 0; this.warpRate = 1; this.tear = 0; this.rate = 1; this.shake = 0;
    this.drive = 0; this.advance = 0; this.stride = 1; this.fresh = true; this.pend = 0; this.pendBlend = 0.18; this.pendAuto = false;
    this.shape = clips.skel ? new Shape(clips.skel) : null; this.crossing = null; this.amp = new Float32Array([0.5, 0]); // how much of himself he puts in this blow, and when its edge crosses the target
    this.arms = clips.skel ? shoulders(clips.skel) : null; this.raised = 0;         // until when his arms may still be in front of his face
    this.low = null;             // those who cannot stand any more: { out, was }, a pose made elsewhere replaces the clips
  }

  // ---- what others ask for
  // Called every step: ground speed (m/s) and the world direction of the movement.
  loco(speed, moveYaw = null) {
    this.want = speed; if (moveYaw !== null) this.moveYaw = moveYaw;
    if (this.still && speed > 0.08 && !(this.still.clip.speed > 0) && !this.still.clip.def.keeps && this.time - (this.still.since ?? -9) > HALTS) this.pose(null, STILL);
  }

  // How he holds himself between two blows: both hands on what he carries, or nothing in them; legs that answer, or one that drags.
  get bears() { return (this.borne === 'high' && this.laden) || this.borne; }                 // laden: what is on the shoulder it lies on (LAID, borne.js)
  carry(armed, lame) {
    const k = this.kit === 'sword' ? '' : `_${this.kit}`, own = (n) => (this.clips.has(n + k) ? n + k : n), hers = (n) => (this.her && this.clips.has(n + '_her') ? n + '_her' : n);                  // what has no place on the back stays in the hand, at ease
    this.style(armed ? { idle: `idle${k}`, walk: hers(`${lame ? 'limp' : 'walk'}${k}`), run: hers(this.clips.has(`jog_${this.bears}`) ? `jog_${this.bears}` : own('jog')) } : { idle: own('rest'), walk: hers(own(lame ? 'limp_free' : 'stroll')), run: hers(own('jog_free')) });
  }
  // Which clips stand for idle, walk and run (a guard, a limp...).
  style(o) { for (const k in o) if (this.use[k] !== o[k]) { this.use[k] = o[k]; this.join(0.25); } }

  // One movement with a beginning and an end. With wind/hit/end (seconds of the game) it is a blow; otherwise `dur`.
  // hold: stays loaded until release(). onPhase('hit' | 'recover' | 'end').
  // roll: the plane of the cut turned round the axis to the target. amp: 0 a wrist, 0.5 the clip, 1 the whole back. step: metres it carries him.
  // `act.roll`, `act.amp` and `act.step` may change until the wind-up is over: the body follows.
  play(name, o = {}) {
    if (name === 'parry') return this.parry('parry', o);
    const clip = this.clips.get(name, !!o.mirror), a = { name, clip, t: 0, phase: 'wind', onPhase: o.onPhase || null, hold: !!o.hold, held: !!o.hold, top: 0, n: 0, wind: 0, hit: 0, dur: 0, blow: false, stay: !!o.stay, mirror: !!o.mirror, blend: 0, c: 0, back: 0, freeLegs: o.freeLegs === 2 ? 2 : !!o.freeLegs, roll: o.roll || 0, amp: o.amp ?? 0.5, step: o.step, drawn: o.roll !== undefined || o.amp !== undefined };
    const { g, c, m } = this.acts, mk = clip.marks;
    if (o.hit > 0) {
      const k = mk || { wind: clip.dur * 0.38, hit0: clip.dur * 0.46, hit1: clip.dur * 0.64, end: clip.dur }, W = Math.max(o.wind || 0.05, 0.03), H = o.hit, E = Math.max(o.end || 0.3, 0.05), end = Math.max(k.end || clip.dur, k.hit1 + 0.05);
      const arc = Math.max((k.hit1 - k.hit0) / H, 0.05), gap = Math.max(k.hit0 - k.wind, 0), tail = (end - k.hit1) / E;
      const ta = clamp(gap / Math.max(1, arc * 0.6), W * 0.12, W * 0.5), top = W - ta, burst = gap / ta;                              // violent start of the arc
      const from = Math.max(0, k.wind - top * (a.drawn ? 0.7 : 2.6)), load = (k.wind - from) / top, slow = load < 0.8;                                    // too long a wind-up for the time given: skip its beginning
      const tp = slow ? Math.max(top * 0.55, (k.wind - from) / 0.85) : top * 0.72, creep = slow ? Math.min((k.wind - from) * 0.06, 0.03) : 0; // too short a one: it hangs at the top
      g[0] = 0; c[0] = from; g[1] = tp; c[1] = slow ? k.wind - creep : from + (k.wind - from) * 0.72; g[2] = top; c[2] = k.wind; g[3] = W; c[3] = k.hit0; g[4] = W + H; c[4] = k.hit1; g[5] = W + H + E; c[5] = end;
      m[0] = slow ? 1 : load; m[1] = slow ? 0.12 : load; m[2] = slow ? Math.min(burst * 0.3, 0.3) : join2(load, burst); m[3] = join2(burst, arc); m[4] = join2(arc, tail); m[5] = clamp(tail, 0.2, 1);
      a.n = 6; a.wind = W; a.hit = H; a.top = top; a.dur = g[5]; a.blow = true;
      a.blend = o.blend ?? clamp(W * 0.62, 0.07, 0.2);
      if (a.drawn) a.gone = Math.max(0, clip.travelled(from)); // it goes straight from where the body is to the loaded pose, without the flourish of the clip: what the clip had walked by then is not owed
      this.amp[0] = a.amp; this.amp[1] = 0; this.shape?.begin(clip, this.crossing ? this.crossing(clip) : (k.hit0 + k.hit1) / 2);
    } else {
      // Not a blow: `dur` is how long it keeps the body busy. What moves the body over the ground is never stretched.
      const from = o.from || 0, whole = clip.loop ? clip.dur : (clip.n - 1) / clip.fps, core = o.to || clip.def.marks?.end || whole;
      const rate = o.rate || (!o.dur ? 1 : clip.travel && core - from <= o.dur ? 1 : clamp((core - from) / o.dur, 0.7, 3.5));
      a.dur = o.dur || (core - from) / rate; const to = clip.loop ? from + a.dur * rate : Math.min(whole, from + a.dur * rate);
      a.hold = a.held = false; a.blend = o.blend ?? Math.min(0.16, a.dur * 0.35);
      g[0] = 0; c[0] = from; g[1] = Math.max((to - from) / rate, 1e-3); c[1] = to; m[0] = m[1] = rate; a.n = 2; a.phase = 'act'; a.top = 1e9;
    }
    this.act = a; this.still = null; this.warp = this.tear = 0; this.rate = 1; this.advance = this.drive = 0; this.stride = 1; if (a.freeLegs === 2) this.legs = 1;
    this.join(a.blend);
    return a;
  }

  // The blade across the body, at once: up in 0.07 s, held for `dur`, then a tired return unless something else is asked. recoil() while it holds: the arms throw the blow away.
  parry(what, o) {
    const kind = `${what}_${this.kit}`, name = this.clips.has(kind) ? kind : what, clip = this.clips.get(name), core = clip.def.marks?.end || clip.dur, dur = o.dur || core, { g, c, m } = this.acts;
    const a = (this.act = { name: what, clip, t: 0, phase: 'act', onPhase: o.onPhase || null, hold: false, held: false, top: 1e9, n: 2, wind: 0, hit: 0, dur, blow: false, stay: !!o.stay, mirror: false, blend: what === 'parry' ? Math.min(o.blend ?? 1, 0.04) : o.blend ?? 0.045, c: 0, back: 0, freeLegs: false, tail: true, fast: true });
    g[0] = c[0] = 0; g[1] = dur; c[1] = core; m[0] = m[1] = core / dur; this.still = null; this.warp = this.tear = 0; this.rate = 1; this.advance = this.drive = 0; this.stride = 1; this.raised = dur + RAISED; this.join(a.blend); return a;
  }

  release() { if (this.act) this.act.held = false; }
  get held() { return !!(this.act && this.act.held && this.act.t >= this.act.top - 1e-6); }
  get phase() { return this.act ? this.act.phase : null; }

  // A posture that lasts: scratching, kneeling, crawling. Moving ends it, unless it is itself a way of moving. next: the posture it leads to. ends: it leads back to his own.
  pose(name, o = {}) {
    if (!name) { if (this.still) { this.still = null; this.join(o.blend ?? 0.25); } return; }
    if (this.still && this.still.name === name && !this.act) { this.still.rate = o.rate ?? this.still.rate; return; }
    const clip = this.clips.get(name, !!o.mirror);
    this.still = { name, clip, t: o.from ?? (clip.loop && !clip.def.marks?.at ? (this.time * 0.77) % clip.dur : 0), loop: o.loop ?? clip.loop, rate: o.rate ?? 1, next: o.next || null, ends: !!o.ends, since: this.time }; this.act = null; this.join(o.blend ?? 0.28);
  }

  stop(blend = 0.22) { if (this.act) { this.act = null; this.join(blend, ALL, true); } }

  // The blade meets flesh: time almost stops for this body, then it tears free.
  bite(seconds, depth = 0.85) { if (!this.act) return; this.warp = Math.max(this.warp, seconds); this.warpRate = clamp(1 - depth, 0.04, 1); this.tear = 0; }

  // Steel on steel: the arc is thrown back, the rest of the blow is lost.
  recoil(power = 1) {
    const a = this.act; if (a && a.name === 'parry') { this.shake = Math.max(this.shake, power); this.parry('answer', { onPhase: a.onPhase, stay: a.stay }); return; }
    if (!a || !a.blow || a.phase === 'recover') return;
    a.phase = 'recover'; a.back = 0.07 + 0.05 * power; a.t = Math.min(a.t, a.wind + a.hit * 0.98); a.bounce = true; this.shake = Math.max(this.shake, power); this.warp = 0;
    a.onPhase?.('recover');
  }

  // The next picture may come from anywhere: keep the difference and let it die.
  join(blend, mask = ALL, auto = false) { this.pend |= mask; this.pendBlend = Math.max(blend, 0.03); this.pendAuto = auto; }

  // Something else was moving this body (a fall): go on from its pose now and one step ago.
  adopt(pose, last, dt) { this.out.set(pose); this.src.set(pose); this.was.set(last); this.lastDt = dt; this.fresh = false; for (const a of [this.off, this.offv, this.hip, this.hipv, this.far, this.hfar]) a.fill(0); }

  // ---- one step
  update(dt, bodyYaw = 0) {
    if (dt <= 0) return;
    this.time += dt; this.drive = 0; if (this.raised > 0) this.raised -= dt;
    let k = dt; // time of the clip, slowed by what the blade is cutting
    if (this.warp > 0) { this.warp -= dt; k = dt * this.warpRate; this.rate = this.warpRate; if (this.warp <= 0) this.tear = 0.09; }
    else if (this.tear > 0) { this.tear -= dt; this.rate = damp(this.rate, 1.35, 45, dt); k = dt * this.rate; } else this.rate = 1;
    const a = this.act;
    if (a) { if (a.phase === 'wind') a.wide = clamp(a.amp); if (a.blow && this.amp[0] !== a.wide) glide(this.amp, a.wide, FOLLOW, dt); this.stepAct(a, k, dt); }
    const st = this.still; if (st) { st.t += dt * st.rate * (st.clip.speed > 0 ? clamp(this.want / st.clip.speed, 0, 2.2) : 1); if (st.tail && st.t >= st.tail) { this.still = null; this.join(0.22, ALL, true); } else if (st.next && st.t >= st.clip.dur) this.pose(st.next, { from: 0, blend: 0.1 }); else if (st.ends && st.t >= st.clip.dur) { this.still = null; this.join(0.2, ALL, true); } }
    this.stepLoco(dt, bodyYaw);
    // Legs keep walking under a loaded arm.
    const act = this.act, walk = act && act.freeLegs === 2 ? 1 : act && (act.freeLegs || act.phase === 'wind') && (act.held || act.freeLegs) && this.want > 0.15 ? 1 : 0;
    if (walk !== (this.legsOn ? 1 : 0)) { this.legsOn = !!walk; }
    this.legs = damp(this.legs, walk, walk ? 14 : 22, dt); if (this.legs < 0.004) this.legs = 0;

    this.source(this.src, 0);
    if (this.fresh) { this.out.set(this.src); this.was.set(this.src); this.off.fill(0); this.offv.fill(0); this.hip.fill(0); this.hipv.fill(0); this.far.fill(0); this.hfar.fill(0); this.pend = 0; this.fresh = false; this.lastDt = dt; return; }
    if (this.pend) this.capture(dt);
    this.was.set(this.out);
    this.decay(dt);
    this.lastDt = dt;
  }

  stepAct(a, k, dt) {
    if (a.back > 0) { a.back -= dt; a.t = Math.max(a.top, a.t - dt * 0.55); }        // blade bouncing back
    else { a.t += k; if (a.held && a.t > a.top) a.t = a.top; }
    if (a.bounce && a.back <= 0) { a.bounce = false; this.act = null; this.join(0.28, ALL, true); a.phase = 'recover'; this.after = { left: 0.22, cb: a.onPhase }; return; }
    if (a.blow && !a.bounce) {
      if (a.phase === 'wind' && a.t >= a.wind) { a.phase = 'hit'; a.onPhase?.('hit'); if (this.act !== a) return; }
      if (a.phase === 'hit' && a.t >= a.wind + a.hit) { a.phase = 'recover'; a.onPhase?.('recover'); if (this.act !== a) return; }
      const f = this.driven(a, a.t); this.drive = Math.max(0, f - this.advance) * this.stride; this.advance = Math.max(this.advance, f);
    } else if (!a.blow) { const f = clamp(a.t / a.dur); this.drive = Math.max(0, f - this.advance); this.advance = f; }
    if (a.t >= a.dur) {
      a.t = a.dur;
      if (a.done) return; a.done = true; a.onPhase?.('end'); if (this.act !== a || a.stay) return;
      this.act = null; const t = this.clock(a, a.dur), whole = (a.clip.n - 1) / a.clip.fps;
      // the clip comes back to guard by itself: let it, unless something else is asked
      if ((a.blow || a.tail) && a.clip.marks && whole - t > 0.12 && this.want < 0.08) this.still = { name: '', clip: a.clip, t, loop: false, rate: 1, from: t, tail: whole }; else this.join(a.blow ? 0.24 : 0.2, ALL, true);
    }
  }

  // Share of the step already made: follows the feet of the clip, or a plausible lunge.
  driven(a, t) {
    const c = this.clock(a, t), f = a.clip.travelled(c);
    if (f >= 0) return clamp(a.gone ? (f - a.gone) / (1 - a.gone) : f);
    const s = a.top - (a.wind - a.top) * 0.6, e = a.wind + a.hit * 0.9;
    return smooth((t - s) / Math.max(e - s, 0.01));
  }

  // 1 as long as the blow is what it was meant to be, then back to nothing with the guard.
  rest(a, t) { const e = a.wind + a.hit; return t <= e ? 1 : 1 - smooth((t - e) / Math.max((a.dur - e) * 0.92, 0.05)); }

  // Game time of the blow to clip time: cubic pieces with chosen speeds at the joints.
  clock(a, t) {
    const { g, c, m } = this.acts; let i = 0;
    while (i < a.n - 2 && t > g[i + 1]) i++;
    const h = g[i + 1] - g[i], u = clamp((t - g[i]) / h), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * c[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * c[i + 1] + (u3 - u2) * h * m[i + 1];
  }

  stepLoco(dt, bodyYaw) {
    if (this.after) { this.after.left -= dt; if (this.after.left <= 0) { const cb = this.after.cb; this.after = null; cb?.('end'); } }
    const from = this.speed; this.speed = damp(from, this.want, this.want > from ? 13 : 17, dt); if (this.speed < 0.02 && this.want === 0) this.speed = 0;
    const moving = this.speed > 0.05, rel = moving ? wrapPi(this.moveYaw - bodyYaw) : 0;
    const wantBack = moving && Math.abs(rel) > (this.back < 0 ? 1.45 : 1.85) ? -1 : 1;
    const other = wantBack !== this.back; if (other) { this.back = wantBack; this.join(0.2, ALL); }
    const t = this.back < 0 ? wrapPi(rel + Math.PI) : rel;
    this.turn = damp(this.turn, clamp(t, -1.25, 1.25), 11, dt);
    if (moving && (other || from <= 0.05)) this.phase01 = this.first(clamp(t, -1.25, 1.25));
    // Phase: 0 left foot lands, 0.5 right foot lands. One cycle covers `stride` metres.
    const w = this.clips.get(this.use.walk), r = this.clips.get(this.use.run), vw = w.speed || 1.4, vr = Math.max(r.speed || 4.4, vw + 0.5), s = this.speed;
    const go = clamp(s / (vw * 0.55)); this.wMove = clamp(glide(this.moves, go * (2 - go), 26, dt)); this.wRun = clamp(glide(this.runs, smooth((s - vw * 1.12) / (vr * 0.86 - vw * 1.12)), 26, dt));
    const stride = lerp(vw * w.dur * lerp(0.45, 1, clamp(s / vw)), vr * r.dur * lerp(0.8, 1, clamp(s / vr)), this.wRun);
    const step = (Math.max(s, this.want) / Math.max(stride, 0.2)) * dt * this.back, p = this.phase01, n = p + step;       // the feet go with the ground, also while he gathers speed
    this.phase01 = n - Math.floor(n);
  }

  // A walk begins on the feet as they are: the one already in front carries, from the place where it stands, and the other one leaves.
  first(turn) {
    const c = this.clips.get(this.use.walk), F = this.stand, s = Math.sin(turn), k = Math.cos(turn), l = F[0] * s + F[1] * k, r = F[2] * s + F[3] * k, side = this.back < 0 === l < r ? 0 : 1;
    return c.ahead ? (c.carrying(side, side ? r : l) / c.dur + side * 0.5) % 1 : side * 0.5 + 0.02;
  }

  gait(clip, back, out) {
    const d = clip.dur, l = clip.strike[0], r = clip.strike[1], half = (((r - l) % d) + d) % d || d / 2, p = (((this.phase01 - back) % 1) + 1) % 1;
    return clip.sample(p < 0.5 ? l + p * 2 * half : r + (p - 0.5) * 2 * (d - half), out);
  }

  // Which feet the movement wants on the ground now. Returns true when they alternate (walk, run).
  grounded(out) {
    const a = this.act, st = this.still;
    if (a && this.legs < 0.5) { out[0] = a.clip.down(0, a.c); out[1] = a.clip.down(1, a.c); return false; }
    if (st && !a) { out[0] = st.clip.down(0, st.t); out[1] = st.clip.down(1, st.t); return st.clip.speed > 0; }
    if (this.speed < 0.12) { out[0] = out[1] = 1; return false; }
    const k = this.clips.get(this.wRun > 0.5 ? this.use.run : this.use.walk), d = k.dur, l = k.strike[0], r = k.strike[1], half = (((r - l) % d) + d) % d || d / 2, p = this.phase01, t = p < 0.5 ? l + p * 2 * half : r + (p - 0.5) * 2 * (d - half);
    out[0] = k.down(0, t); out[1] = k.down(1, t); return true;
  }

  walkPose(out, back) {
    const s = this.speed, idle = this.clips.get(this.use.idle);
    if (this.wMove < 0.002) { idle.sample(this.time - back, out); return out; }
    const w = this.clips.get(this.use.walk), r = this.clips.get(this.use.run), pb = (back * s) / Math.max((r.speed || 4.4) * r.dur * this.wRun + (w.speed || 1.4) * w.dur * (1 - this.wRun), 0.2) * this.back;
    if (this.wRun < 0.999) this.gait(w, pb, out);
    if (this.wRun > 0.001) { this.gait(r, pb, this.wRun < 0.999 ? B : out); if (this.wRun < 0.999) mix(out, out, B, this.wRun); }
    if (this.wMove < 0.999) { idle.sample(this.time - back, B); mix(out, B, out, this.wMove); }
    return out;
  }

  // The pose asked for right now, `back` seconds ago: movement without memory.
  source(out, back) {
    const a = this.act;
    if (this.low) { if (a) a.c = this.clock(a, a.t); out.set(back > 0 ? this.low.was : this.low.out); } else if (a) {
      const t = Math.max(0, a.t - back * this.rate);
      a.c = this.clock(a, t); a.clip.sample(a.c, out);
      if (a.blow && this.amp[0] !== 0.5) this.shape?.apply(out, 0.5 + (this.amp[0] - 0.5) * this.rest(a, t));
      if (this.legs > 0) under(out, this.walkPose(A, back), this.legs);
    } else if (this.still) {
      const s = this.still, t = s.loop || s.t < s.clip.dur ? s.t - back * s.rate : s.clip.dur; s.clip.sample(t, out);
      if (s.tail) { const u = smooth((t - s.from) / (s.tail - s.from)); if (u > 0) mix(out, out, this.walkPose(A, back), u); }      // the clip comes back to the guard it was made on, he comes back to his own
    }
    else this.walkPose(out, back);
    return out;
  }

  // Remember how far (and how fast) the body is from the new movement.
  capture(dt) {
    const m = this.pend, h = dt; let blend = this.pendBlend; this.pend = 0;
    this.source(C, h);
    if (this.pendAuto) { // the further the arms have to travel, the longer they take: weight has no shortcuts
      let far = 0; for (const j of FAR) { qmuli(q0, 0, this.out, 3 + j * 4, C, 3 + j * 4); qlog(r0, 0, q0, 0); far = Math.max(far, Math.hypot(r0[0], r0[1], r0[2])); }
      blend = clamp(blend + far * 0.2, blend, 0.75); this.pendAuto = false;
    }
    const fast = !!this.act?.fast, room = fast ? 0.15 : Math.max(blend, this.act?.blow ? this.act.wind : 0.32); // a blow has its body in place when it becomes dangerous
    const drawn = this.act?.blow && this.act.drawn ? this.act.wind : 0;
    let chest = 0; if (m & 1) { TWO.set(NONE); for (const j of TRUNK) { qmul(TWO, 0, TWO, 0, this.out, 3 + j * 4); qmul(TWO, 4, TWO, 4, C, 3 + j * 4); } qmuli(q0, 0, TWO, 0, TWO, 4); qnorm(q0, 0); qlog(r0, 0, q0, 0); chest = Math.hypot(r0[0], r0[1], r0[2]) * BEND; }
    for (let i = 0; i < NJ; i++) {
      if (!(m & (1 << i))) continue;
      const k = 3 + i * 4, j = i * 3;
      qmuli(q0, 0, this.out, k, C, k); qlog(r0, 0, q0, 0); if (this.raised > 0 && this.arms?.[i]) this.front(i, r0);
      qmuli(q0, 0, this.out, k, this.was, k); qlog(r1, 0, q0, 0);
      const ax = r1[0] / this.lastDt, ay = r1[1] / this.lastDt, az = r1[2] / this.lastDt;
      qmuli(q0, 0, this.src, k, C, k); qlog(r1, 0, q0, 0);
      let vx = ax - r1[0] / h, vy = ay - r1[1] / h, vz = az - r1[2] / h;
      const v = Math.hypot(vx, vy, vz), most = drawn ? 45 : 14; if (v > most) { const s = most / v; vx *= s; vy *= s; vz *= s; }
      this.off[j] = r0[0]; this.off[j + 1] = r0[1]; this.off[j + 2] = r0[2]; this.offv[j] = vx; this.offv[j + 1] = vy; this.offv[j + 2] = vz;
      const long = Math.hypot(r0[0], r0[1], r0[2]) * SLOW[i]; this.offy[i] = 4.74 / (fast ? clamp(Math.hypot(r0[0], r0[1], r0[2]) * QUICK[i], blend, room) : LAG[i] * clamp((TRUNK.includes(i) ? Math.max(long, chest) : long) * this.weight, blend, room));
      if (drawn) { this.offy[i] = Math.min(this.offy[i], 4.74 / Math.max(drawn * ORDER[i], 0.05)); for (let c = 0; c < 3; c++) { this.far[j + c] = this.off[j + c]; this.off[j + c] = 0; } this.farw[i] = 6.3 / Math.max(drawn * ORDER[i], Math.min(Math.hypot(r0[0], r0[1], r0[2]) * FREE[i], FREE[i] > 0.12 ? 0.5 : drawn * 1.06), 0.05); this.fart[i] = 0; } else if (fast && QUICK[i] > 0.05) { for (let c = 0; c < 3; c++) { this.far[j + c] = this.off[j + c]; this.off[j + c] = 0; } this.farw[i] = 6.3 / clamp(Math.hypot(r0[0], r0[1], r0[2]) * 0.085, 0.06, room); this.fart[i] = 0; } else this.far[j] = this.far[j + 1] = this.far[j + 2] = 0;
    }
    if (m & 1) {
      for (let c = 0; c < 3; c++) { this.hip[c] = this.out[c] - C[c]; this.hipv[c] = clamp((this.out[c] - this.was[c]) / this.lastDt - (this.src[c] - C[c]) / h, -2.5, 2.5); }
      this.hipy = 4.98 / clamp(Math.hypot(this.hip[0], this.hip[1], this.hip[2]) * RISE * this.weight, blend, room);
      if (drawn) { for (let c = 0; c < 3; c++) { this.hfar[c] = this.hip[c]; this.hip[c] = 0; } this.hfar[3] = 0; this.hfarw = 6.3 / Math.max(drawn * ORDER[0], 0.05); } else this.hfar.fill(0);
    }
  }

  // r: the turn that takes this arm from the new movement (C) back to where it is. If it goes through behind him, the other way round.
  front(i, r) {
    const a = Math.hypot(r[0], r[1], r[2]); if (a < ROUND) return; const { bone, ahead } = this.arms[i], half = (k) => {
      qexp(q1, 0, r[0] * k, r[1] * k, r[2] * k); qmul(q1, 0, q1, 0, C, 3 + i * 4); qrot(r1, 0, q1, 0, bone[0], bone[1], bone[2]); qrot(r1, 0, this.out, 3 + PARENT[i] * 4, r1[0], r1[1], r1[2]); return r1[0] * ahead[0] + r1[1] * ahead[1] + r1[2] * ahead[2];
    }, other = 1 - (2 * Math.PI) / a, z = half(0.5); if (z < BEHIND && half(other * 0.5) > z) for (let c = 0; c < 3; c++) r[c] *= other;
  }

  decay(dt) {
    const { src, out, off, offv, offy, far, fart } = this;
    for (let i = 0; i < NJ; i++) {
      const j = i * 3, k = 3 + i * 4, x = off[j], y = off[j + 1], z = off[j + 2];
      let g = 0; if (far[j] || far[j + 1] || far[j + 2]) { fart[i] += dt; const u = fart[i] * this.farw[i]; g = (1 + u + (u * u) / 2) * Math.exp(-u); if (g < 1e-4) { far[j] = far[j + 1] = far[j + 2] = 0; g = 0; } }
      if (!g && x * x + y * y + z * z < 1e-9 && offv[j] ** 2 + offv[j + 1] ** 2 + offv[j + 2] ** 2 < 1e-6) { out[k] = src[k]; out[k + 1] = src[k + 1]; out[k + 2] = src[k + 2]; out[k + 3] = src[k + 3]; continue; }
      const w = offy[i], e = Math.exp(-w * dt);
      const jx = offv[j] + x * w, jy = offv[j + 1] + y * w, jz = offv[j + 2] + z * w;
      off[j] = e * (x + jx * dt); off[j + 1] = e * (y + jy * dt); off[j + 2] = e * (z + jz * dt);
      offv[j] = e * (offv[j] - jx * w * dt); offv[j + 1] = e * (offv[j + 1] - jy * w * dt); offv[j + 2] = e * (offv[j + 2] - jz * w * dt);
      if (g) qexp(q1, 0, off[j] + far[j] * g, off[j + 1] + far[j + 1] * g, off[j + 2] + far[j + 2] * g); else qexp(q1, 0, off[j], off[j + 1], off[j + 2]); qmul(out, k, q1, 0, src, k); qnorm(out, k);
    }
    const h = this.hfar; let hg = 0; if (h[0] || h[1] || h[2]) { h[3] += dt; const u = h[3] * this.hfarw; hg = (1 + u + (u * u) / 2) * Math.exp(-u); if (hg < 1e-4) h.fill(0); }
    const w = this.hipy, e = Math.exp(-w * dt);
    for (let c = 0; c < 3; c++) { const jv = this.hipv[c] + this.hip[c] * w; this.hip[c] = e * (this.hip[c] + jv * dt); this.hipv[c] = e * (this.hipv[c] - jv * w * dt); out[c] = src[c] + this.hip[c] + h[c] * hg; }
  }
}

// Each upper arm: which way its bone goes, seen from itself, and what is in front of him, seen from his chest.
function shoulders(skel) {
  const o = {}, z = new Float32Array(3); qirot(z, 0, skel.bindQuat, J.Spine * 4, 0, 0, 1); for (const [i, e] of [[J.LeftArm, J.LeftForeArm], [J.RightArm, J.RightForeArm]]) { const p = skel.pos.slice(e * 3, e * 3 + 3), l = Math.hypot(...p) || 1; o[i] = { bone: p.map((v) => v / l), ahead: z }; } return o;
}

// Speed at the joint of two pieces: the harmonic mean never overshoots, and equal speeds stay exactly equal.
const join2 = (a, b) => (a > 0 && b > 0 ? (2 * a * b) / (a + b) : 0);

function mix(o, a, b, t) {
  for (let c = 0; c < 3; c++) o[c] = a[c] + (b[c] - a[c]) * t;
  for (let k = 3; k < POSE; k += 4) qnlerp(o, k, a, k, b, k, t);
}

// Puts the legs (and the height of the hips) of `low` under the upper body of `o`, whose chest does not move.
function under(o, low, w) {
  for (let c = 0; c < 3; c++) o[c] += (low[c] - o[c]) * w;
  qmul(q0, 0, o, 3, o, 7);                 // chest base as the blow wants it
  qnlerp(o, 3, o, 3, low, 3, w);
  qimul(o, 7, o, 3, q0, 0); qnorm(o, 7);
  for (let i = 1; i < NJ; i++) if (LEGS & (1 << i)) qnlerp(o, 3 + i * 4, o, 3 + i * 4, low, 3 + i * 4, w);
}
