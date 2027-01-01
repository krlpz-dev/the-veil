import { Group, Mesh, Sphere, Vector3 } from 'three';
import { J, NJ, NSEG, PARENT, SEG, SEG_PARENT, SUBTREE, fk } from '../anim/skeleton.js';
import { glide, qarc, qexp, qimul, qirot, qlog, qmul, qmuli, qnlerp, qnorm, qrot, rigidMul } from '../anim/flat.js';
import { FlatSkeleton, pieceGeometry, plainBlade, skinned, twin } from '../anim/flesh.js';
import { broken } from '../anim/broken.js';
import { Animator } from '../anim/animator.js';
import { FLAT, LAID, SLACK, VEILS, eased } from '../anim/borne.js';
import { Reactions } from '../anim/react.js';
import { Feet } from '../anim/feet.js';
import { reach } from '../anim/limb.js';
import { SecondHand } from '../anim/hold.js';
import { Sheath, beside, likeOf } from '../anim/sheath.js';
import { Aim } from '../anim/aim.js';
import { Crawl } from '../anim/crawl.js';
import { Prowl } from '../anim/prowl.js';
import { gaze, layers } from '../anim/layers.js';
import { hangCape } from '../anim/wool.js';
import { BLADES } from '../anim/assets.js';
import { segmentsAt } from '../gfx/materials.js';
import { MASS, cut, shudder, stump } from '../combat/cut.js';
import { clamp, damp, smooth, wrapPi } from '../core/mathx.js';
import { bus } from '../core/bus.js';
import { Strung } from '../gfx/strung.js';
import { LOOSE } from '../anim/draw.js';
import { fallDye } from '../data/wear.js';
import { WEAPONS, borneOf } from '../data/weapons.js';
import GEAR from '../data/gear.json' with { type: 'json' };
import FINE from '../data/harness.json' with { type: 'json' };
import { strapped } from '../anim/board.js';
import { iron } from '../anim/arms.js';
import { MAWS } from '../anim/maw.js';
import { VISAGE } from '../anim/visage.js';
import { COLLARS } from '../data/collar.js';
import { GIRDLES } from '../data/girdle.js';
import { feel } from '../combat/feel.js';
import { phys } from '../physics/phys.js';
import { WOODEN, splitShape, weaponShape } from '../physics/piece.js';

const GLASS = [0.2, 0.21, 0.25], SOOT = [0.05, 0.055, 0.07], COAL = [0.15, 0.15, 0.175], DRY = [1.06, 0.96, 0.85];                                                 // what is left of the light on iron that comes out of the Void; the colour of an old bone

// A body: what is seen, what moves and what can be cut. Alive it follows its animator, falling or dead it follows the physics.
// Everything is flat arrays in world space; three.js only receives the result.
const PIECES = { ...GEAR.pieces, ...FINE, ...MAWS, ...VISAGE, ...GIRDLES, ...COLLARS };
const Q = new Float32Array(16), V = new Float32Array(12), A = new Float32Array(3 + NJ * 4), B = new Float32Array(3 + NJ * 4), C = new Float32Array(3 + NJ * 4), FP = new Float32Array(NJ * 3), FQ = new Float32Array(NJ * 4), HIP = { x: 0, y: 0, z: 0 };
const FIST = new Float32Array(8), W = new Float32Array(6);
const UNIT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const HEFT = { epee_rouillee: 1.05, hachette: 0.9, fourche: 1.1, serpe: 0.5, gourdin: 1.35, faux: 1.25, troncon: 0.7, beche: 1.3, planche: 1.35, porte: 1.45, banc: 1.5, doree: 0.5, pince: 0.55, burin: 0.4 }, bit = (s) => 1 << s;
const PLAIN = [1, 1, 1], RISES = { clip: 'rise', from: 0 }, LIES = 0.72;        // how a body gets up when nobody says better; seconds it stays down at least
const FINGERS = 0.72;                                                          // of his forearm: from the wrist to the end of the fingers
const LAME = bit(SEG.armR) | bit(SEG.foreR);
const LEGLESS = bit(SEG.pelvis) | bit(SEG.thighL) | bit(SEG.shinL) | bit(SEG.thighR) | bit(SEG.shinR);
// a: where it begins, b: where it ends, p and q: the same one step ago, r: radius
const edge = () => ({ ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, px: 0, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, r: 0.02, on: false });

export class Body {
  // material: a material of its own, or a function that makes one. weapons: result of loadWeapons (or null in tests).
  constructor(asset, material = null, weapons = null) {
    this.asset = asset; this.skel = asset.skel; this.weapons = weapons; this.owner = null; this.scale = asset.height / 1.8;
    this.x = 0; this.y = 0; this.z = 0; this.yaw = 0;                       // set by the owner before each update
    this.root = { x: 0, y: 0, z: 0, yaw: 0, turn: 0, vx: 0, vz: 0 };        // where the body is really shown
    this.dt = 1 / 120; this.ready = false; this.dead = false; this.erased = false; this.missing = 0; this.gore = new Float32Array(NSEG);
    const n = asset.skel.pos.length / 3; this.pos = new Float32Array(n * 3); this.quat = new Float32Array(n * 4); this.prevPos = new Float32Array(n * 3); this.prevQuat = new Float32Array(n * 4); this.lay = new Float32Array(n * 3);          // an animal has more joints than a man
    this.limbs(asset, (asset.kg || MASS[asset.id] || 70) / 70); this.aimAt = null; this.held = this.slack = this.slackAt = this.ease = 0; this.points = new Float32Array(3); this.slackOf = null;                          // the body our blows are for: `aimAt` if set, otherwise owner.target.body
    this.down = [1, 1]; this.onStep = (side, speed) => this.step(side, speed);
    this.crawl = null; this.tumble = null; this.fallT = 0; this.seat = null; this.slip = { x: 0, z: 0, yaw: 0 }; this.agony = 0;
    this.rag = null; this.strings = null; this.still = 0; this.loose = []; this.stuck = []; this.dusk = 0;      // loose: what it left on the ground, stuck: what somebody left in it

    this.capsules = asset.capsules.map((c) => ({ ...edge(), seg: c.seg, joint: c.joint, la: c.a, lb: c.b, r: c.r, on: true }));
    this.skull = this.capsules.find((c) => c.seg === SEG.head) || this.capsules[0]; this.blade = edge(); this.haft = edge(); this.fists = { R: edge(), L: edge() }; this.weapon = null; this.def = null; this.edge = null; this.heft = 1; this.reach = 0.75;

    this.vx = 0; this.vz = 0; this.ax = 0; this.az = 0; this.leanX = 0; this.leanZ = 0; this.lastX = NaN; this.lastZ = 0; this.lastYaw = 0; this.spin = 0;
    this.target = new Float32Array(3); this.looking = this.auto = false; this.lookYaw = 0; this.lookPitch = 0; this.lookW = 0; this.headFwd = new Float32Array(3); qirot(this.headFwd, 0, asset.skel.bindQuat, J.Head * 4, 0, 0, 1);
    this.breath = this.anim.time = 0; this.walk = 1; this.stroll = new Float32Array([1, 0]); this.tired = 0; this.spent = 0; this.heel = 0; this.flashAt = -9; this.fire = 0; this.burnt = 0;

    this.group = new Group(); this.group.matrixAutoUpdate = false; this.sphere = new Sphere(new Vector3(), asset.height * 0.95);
    this.lies = false; this.laid = 0;                 // lies: what he holds should be on the ground beside him. laid: 0 it is in his hand, 1 it is there
    this.warm = false; this.warmth = 0;            // he sits by a fire: low as he is, he is not in the dark of the ground
    this.make = typeof material === 'function' ? material : null; this.material = this.make ? material(asset) : material; if (asset.rot) this.blacken(asset.rot[1]); this.mesh = null; this.wmesh = null; this.small = null; this.cape = null; this.wind = null;
    if (asset.geometry && this.material) this.dress();
    this.applyMask();
  }

  // What a man moves with. kg: his weight, 1 for 70. An animal has its own (src/actors/beast.js).
  limbs(asset, kg) {
    this.anim = new Animator(asset.clips); this.anim.her = asset.shape === 'femme'; this.react = new Reactions(); this.react.give = clamp(1 / Math.sqrt(kg), 0.4, 1.2); this.anim.weight = Math.max(1, Math.sqrt(this.scale) * kg ** 0.25);
    this.feet = new Feet(asset.skel); this.left = new SecondHand(asset.skel); this.sheath = new Sheath(this); this.other = new Sheath(this); this.second = null; // other: the weapon he does not use, asleep on him
    this.aim = new Aim(); this.anim.crossing = (clip) => this.aim.crossing(this, clip);
  }

  dress() {
    this.bones = new FlatSkeleton(this.asset, this.pos, this.quat);
    this.mesh = skinned(this.asset.geometry, this.material, this.bones, this.sphere, this.asset.id); this.group.add(this.mesh);
    this.mesh.onBeforeRender = () => { const f = this.u?.uFlash; if (f) f.value = feel.now - this.flashAt < 0.03 ? 1 : 0; }; // two pictures of real time, however long the world stands still
    this.hang();
  }
  // The wool that hangs from his shoulders, if he wears any.
  hang() {
    if (this.cape) { this.group.remove(this.capeMesh); this.cape.dispose(); this.capeMesh.material.dispose(); this.cape = this.capeMesh = this.bones.also = null; }
    const m = this.weapons?.material, c = m ? hangCape(this, typeof m === 'function' ? m('cape') : m) : null; if (!c) return;
    this.cape = c.cape; this.group.add(c.mesh); this.capeMesh = c.mesh; this.sheer(); this.bones.also = () => c.cape.refresh(); this.ready = false; this.tint();
  }
  // It has the colour of what it is sewn to.
  tint() { const u = this.capeMesh?.material.uniforms, d = fallDye(this.asset.look); if (u?.uTint) u.uTint.value.set(...(d || PLAIN)); this.rewash(); }
  // Other clothes on the same man (src/gfx/wardrobe.js). What was cut off keeps the sleeve it had.
  wear(asset) {
    const was = this.asset; this.asset = asset; if (!this.mesh) return;
    const dress = (mesh, g) => { mesh.geometry = g; const u = mesh.material.uniforms; if (u?.uLayer) { u.uLayer.value = asset.layers; u.uDye.value = asset.dyes; u.uSegAt.value = segmentsAt(asset.geometry); } };
    dress(this.mesh, asset.geometry); for (const l of this.loose) if (l.mask && l.mesh) dress(l.mesh, pieceGeometry(asset, l.mask));          // and on what has been cut off him
    if (was.hang !== asset.hang) this.hang(); else this.tint();
  }

  get u() { return this.material?.uniforms || null; }

  applyMask() {
    const on = this.u?.uSegOn?.value; if (on) for (let s = 0; s < NSEG; s++) on[s] = this.missing & bit(s) ? 0 : 1;
    for (const c of this.capsules) c.on = !(this.missing & bit(c.seg));
  }

  // ---- weapon
  equip(id) {
    if (this.wmesh) { this.group.remove(this.wmesh); this.steel?.dispose(); this.wmesh = null; } this.sheath.strip();
    const own = id ? this.weapons?.defs?.[id] || BLADES[id] || BLADES.epee : null, both = this.asset.stow && WEAPONS[id]?.both, d = this.def = both ? { ...own, second: both } : own; this.weapon = id || null;      // who was taught holds a sword with both hands
    this.anim.kit = WEAPONS[id]?.class || 'sword'; this.anim.borne = borneOf(WEAPONS[id]);
    this.heft = WEAPONS[id]?.weight ?? HEFT[id] ?? 1; this.blade.on = this.haft.on = !!d; this.reach = 0.75 * this.scale; this.left.w = 0; if (!d) return;
    const g = this.asset.grip.R; this.gj = J.RightHand; this.gp = Float32Array.from(g.pos); this.gq = Float32Array.from(g.quat); qnorm(this.gq, 0); this.held = 0; this.grown = false;
    this.edge = d.line || [d.x || 0, d.blade[0], d.x || 0, d.blade[1]];                                      // where the iron begins and where it ends: most follow the handle, a scythe leaves it
    this.blade.r = d.radius || 0.022; this.haft.r = 0.02; this.haft.on = d.blade[0] > 0.25; this.reach = 0.62 * this.scale + d.blade[1];
    if (this.material) {
      const mesh = this.weapons?.meshes?.[id], m = this.weapons?.material, model = mesh ? (typeof m === 'function' ? m(id) : m) : this.weapons?.plain;
      this.steel = model ? twin(model) : null; if (this.steel?.uniforms?.uShine) { this.steel.uniforms.uShine = { value: 1 }; if (WEAPONS[id]?.void >= 1) this.steel.uniforms.uTint = { value: new Vector3(...GLASS) }; } this.wmesh = new Mesh(mesh || plainBlade(d), this.steel || this.material);   // its own copy: each blade carries its own blood
      this.wmesh.matrixAutoUpdate = false; this.wmesh.frustumCulled = false; this.wmesh.name = id; this.group.add(this.wmesh);
    }
    this.laid = this.lies ? 1 : 0; this.sheath.fit(id); this.ready = false; this.rewash();
  }
  // What he holds has gone into his arm: there is no hand any more, it follows the bone, and it only falls with it.
  graft() {
    if (!this.weapon) return; const h = J.RightHand, [x, y, z] = this.skel.pos.subarray(h * 3, h * 3 + 3), l = Math.hypot(x, y, z), k = 1 - 0.03 / l; this.grown = true; this.gj = J.RightForeArm;
    this.gp.set([x * k, y * k, z * k]); qarc(this.gq, 0, 0, 1, 0, x / l, y / l, z / l); if (this.bones) this.bones.gone = h; this.ready = false;
  }
  // The one he does not use. It sleeps where the other one leaves it room.
  bear(id) {
    const o = this.other, d = id ? this.weapons?.defs?.[id] || BLADES[id] : null; if (this.smesh) { this.group.remove(this.smesh); this.smesh.material.dispose(); this.smesh = null; }
    this.second = d ? id : null; o.fit(this.second, d, d ? beside(this.asset, this.weapon, id) : null); if (!o.at) return; o.sleep(); this.ready = false;
    const m = this.weapons?.material, model = this.material && m ? (typeof m === 'function' ? m(id) : m) : null; if (!model) return;
    const iron = twin(model), u = iron.uniforms; if (u?.uDim) { u.uDim = { value: u.uDim.value * 0.62 }; u.uShine = { value: 0.4 }; }                          // only what he holds shines
    this.smesh = new Mesh(this.weapons.meshes?.[id] || plainBlade(d), iron); this.smesh.matrixAutoUpdate = false; this.smesh.frustumCulled = false; this.smesh.name = 'second'; this.group.add(this.smesh); this.rewash();
  }
  // The weapon goes back where it sleeps: a gesture of the arms, the legs go on. False when it has no such place.
  stow() { return this.gesture('stow', 'in', this.sheath.state === 'hand'); }
  // And comes out of it, before anything has to be struck. A blow does not wait for this: see sheath.snap().
  bare() { return this.gesture('bare', 'out', this.sheath.state === 'home'); }
  gesture(what, state, can) {
    const name = `${what}_${likeOf(this.weapon)}`; if (!can || !this.sheath.at || !this.anim.clips.has(name) || this.anim.act) return false;
    this.anim.play(name, { freeLegs: 2, blend: what === 'stow' ? 0.22 : 0.12 }); this.sheath.begin(state, name); return true;
  }

  // Something small in his left hand, while he uses it: src/gfx/small.js. null: the hand is empty again.
  // both: he holds it between his two hands, along the line that goes from one to the other.
  bring(id, both = false) {
    this.both = both; if (this.small) { this.group.remove(this.small); this.small = null; } this.bowed?.dispose(); this.bowed = null; const s = this.weapons?.small; if (!id || !s || !this.material || !this.asset.grip.L) return;
    const m = (this.small = new Mesh(s.shape(id), s.material)); if (m.geometry.userData.arrow) { this.bowed = new Strung(m.geometry); m.geometry = this.bowed.geometry; } m.matrixAutoUpdate = false; m.frustumCulled = false; m.name = 'small'; this.grasps(V, Q); this.carry(m, V, Q); this.group.add(m);
  }
  grasps(p, q) {
    if (!this.both) { this.palm(p, q); return; } const g = this.asset.grip.R.pos, h = J.RightHand; this.palm(p, q); qrot(p, 3, this.quat, h * 4, g[0], g[1], g[2]); let l = 0; for (let i = 0; i < 3; i++) { const r = p[i + 3] + this.pos[h * 3 + i]; p[i + 3] = p[i] - r; p[i] = (p[i] + r) / 2; l += p[i + 3] ** 2; }
    l = Math.sqrt(l) || 1; qarc(q, 0, 0, 1, 0, p[3] / l, p[4] / l, p[5] / l);
  }
  palm(p, q) { const g = this.asset.grip.L, h = J.LeftHand; qrot(p, 0, this.quat, h * 4, g.pos[0], g.pos[1], g.pos[2]); for (let i = 0; i < 3; i++) p[i] += this.pos[h * 3 + i]; q.set(g.quat, 12); qnorm(q, 12); qmul(q, 0, this.quat, h * 4, q, 12); }

  // A bow: its string goes with his other hand, from when that hand is there until it opens. p, q: the palm that has the wood.
  bends(p, q) {
    const g = this.asset.grip.R.pos, h = J.RightHand, a = this.anim.act, on = a?.name === 'bow_draws'; qrot(V, 3, this.quat, h * 4, g[0], g[1], g[2]); for (let i = 0; i < 3; i++) V[i + 3] += this.pos[h * 3 + i] - p[i];
    qirot(V, 6, q, 0, V[3], V[4], V[5]); this.bowed.follows(V.subarray(6, 9), { draws: on, shot: on && a.c >= LOOSE, able: !(this.missing & (bit(SEG.foreR) | bit(SEG.foreL))) && this.owner?.alive !== false });
  }

  // The hand opens: the weapon belongs to the ground now. own: how much of the movement of the arm goes with it.
  drop(vx = 0, vy = 0.6, vz = 0, own = 1) {
    if (!this.weapon || (this.grown && !(this.missing & bit(SEG.foreR))) || this.sheath.away) return null;                // what sleeps in its leather stays there, and so does what has no hand to open
    const id = this.weapon, b = this.blade, dt = Math.max(this.dt, 1e-4), k = (0.5 * own) / dt, w = (0.45 * own) / dt, h = J.RightHand * 4, cap = (v, m) => clamp(v, -m, m);
    this.weaponAt(V, 0, Q, 0); qmuli(Q, 4, this.quat, h, this.prevQuat, h); qlog(V, 6, Q, 4);
    const vel = [cap((b.ax - b.px) * k, 4) + vx, cap((b.ay - b.py) * k, 3) + vy, cap((b.az - b.pz) * k, 4) + vz], ang = [cap(V[6] * w, 9) + vz * 0.8, cap(V[7] * w, 9), cap(V[8] * w, 9) - vx * 0.8];
    const piece = phys.addPiece({ ...weaponShape(id, this.def), pos: [V[0], V[1], V[2]], quat: [Q[0], Q[1], Q[2], Q[3]], vel, ang, ref: this.owner || this });
    this.loose.push({ piece, mesh: this.wmesh, bones: null, seg: -1, weapon: id, rest: false });
    this.wmesh = null; this.weapon = null; this.def = null; this.blade.on = this.haft.on = false; this.reach = 0.75 * this.scale;
    return piece;
  }

  // It gives way, y metres from the fist: what he still holds is a stick. The rest stays in the one it had entered (`into`, at the segment `seg`), or flies off. dir: which way the blow was going, unit.
  snap(y, { into = null, seg = 1, dir = null, deep = 0.07 } = {}) {
    if (!this.weapon || !this.def || this.grown || this.sheath.away) return false;
    const id = this.weapon, d = this.def, b = this.blade, k = 0.6 / Math.max(this.dt, 1e-4), cap = (v) => clamp(v, -5, 5), shape = splitShape(id, d, y), two = this.wmesh ? broken(id, this.wmesh.geometry, y, this.weapons?.sheet?.[id], y > d.blade[0] && !WOODEN.has(id)) : null; let mesh = null;
    if (two) { mesh = new Mesh(two.iron, this.steel ? twin(this.steel) : this.material); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.name = id + '_iron'; this.wmesh.geometry = two.haft; }
    this.weaponAt(V, 0, Q, 0); const p = [V[0] + (dir?.x || 0) * deep, V[1] + (dir?.y || 0) * deep, V[2] + (dir?.z || 0) * deep], q = [Q[0], Q[1], Q[2], Q[3]];
    if (into) into.lodge(mesh, seg, p, q, shape);
    else this.shed({ mesh, shape, p, q }, [cap((b.bx - b.qx) * k), cap((b.by - b.qy) * k) + 1.6, cap((b.bz - b.qz) * k)], [cap(b.bz - b.qz) * 60, 5, cap(b.qx - b.bx) * 60]);
    const low = Math.min(0.05, y * 0.4); this.def = { ...d, blade: [low, y], length: d.length - d.blade[1] + y, line: undefined }; this.edge = [0, low, 0, y]; this.haft.on = false; this.reach = 0.62 * this.scale + y; return true;
  }
  // Iron that stays in it, and goes where the bone goes.
  lodge(mesh, seg, p, q, shape) {
    const c = this.capsules.find((k) => k.seg === seg) || this.capsules[0], j = c.joint, o = { mesh, seg: c.seg, j, shape, p, q, lp: new Float32Array(3), lq: new Float32Array(4) };
    qirot(o.lp, 0, this.quat, j * 4, p[0] - this.pos[j * 3], p[1] - this.pos[j * 3 + 1], p[2] - this.pos[j * 3 + 2]); qimul(o.lq, 0, this.quat, j * 4, Float32Array.from(q), 0); qnorm(o.lq, 0);
    if (mesh) { this.group.add(mesh); this.carry(mesh, Float32Array.from(p), Float32Array.from(q)); } this.stuck.push(o);
  }
  // ---- what he has on that is not cloth: iron, a clean bandage, gold (src/data/gear.json). Each thing goes where its bone goes, and with the limb when that is cut.
  // What he holds up in front of him has rods of its own, and a blade meets those before it meets him (`board` on the contact).
  has(name) { return this.stuck.some((o) => o.name === name); }
  get worn() { const l = this.stuck.filter((o) => o.name).map((o) => o.name); return l.length ? l : null; }
  fasten(name) {
    const d = PIECES[name], G = this.weapons?.[d?.fine ? 'fine' : 'gear'], k = (d?.on && !d.her && this.asset.girth?.[J[d.on]]) || 1, long = d?.on && this.asset.arms ? iron(this.skel, J[d.on]) : null, balls = !long ? d?.balls : d.balls.map(([x, y, z, r]) => [...long([x, y, z]), r]), at = d?.on ? resting(this.skel, J[d.on], (long ? long(d.at) : d.at).map((v) => v * k)) : d && strapped(this.asset); if (!at || this.has(name)) return;
    const o = { ...at, hinge: d.hinge, name, seg: d.seg ?? SEG.foreL, p: new Float32Array(3), q: new Float32Array([0, 0, 0, 1]), mesh: null, shape: { mass: d.kg, mat: name === 'wrap' ? 'flesh' : d.soft ? 'cloth' : 'metal', what: 'worn', spheres: k === 1 ? balls : balls.map((b) => b.map((v) => v * k)) } };
    if (G && this.material) { const own = d.own && this.weapons.small, w = own ? 'horn' : d.coal ? 'coal' : d.fine ? 'plate' : d.black ? 'soot' : d.bare ? 'bony' : 'iron'; if (!this[w]) { this[w] = twin(own ? own.material : G.material); if (d.coal) Object.assign(this.coal.uniforms, { uTint: { value: new Vector3(...COAL) }, uRim: { value: 2.4 }, uShine: { value: 0.3 } }); if (d.black) this.soot.uniforms.uTint = { value: new Vector3(...SOOT) }; if (d.bare) Object.assign(this.bony.uniforms, { uTint: { value: new Vector3(...DRY) }, uShine: { value: 0.15 }, uRim: { value: 0.3 } }); } const m = (o.mesh = new Mesh(cast(long ? long.mesh(d.small ? own.shape(d.small) : G.meshes[d.mesh || name]) : d.small ? own.shape(d.small) : G.meshes[d.mesh || name], k), this[w])); m.matrixAutoUpdate = false; m.frustumCulled = false; m.name = name; this.group.add(m); this.rewash(); }
    for (const [x, y0, y1, z, r] of d.stops || []) { const la = [0, 0, 0], lb = [0, 0, 0]; qrot(la, 0, o.lq, 0, x, y0, z); qrot(lb, 0, o.lq, 0, x, y1, z); for (let i = 0; i < 3; i++) { la[i] += o.lp[i]; lb[i] += o.lp[i]; } this.capsules.push({ ...edge(), seg: o.seg, joint: o.j, la, lb, r, on: true, board: name }); }
    this.stuck.push(o); this.ready = false;
  }
  // The colour of the iron he has on, when it is not that of everybody's. Black iron is told from the night by its edges: rim, how much of the sky they catch.
  plates(c, rim = 1) { for (const m of [this.iron, this.plate]) if (m) Object.assign(m.uniforms, { uTint: { value: new Vector3(...c) }, uRim: { value: rim }, uShine: { value: rim > 1 ? 0.35 : 1 } }); }
  // Exactly these over his clothes, and nothing falls: he has put them on, or taken them off, himself.
  straps(names) {
    for (const o of this.stuck) if (o.own && !names.includes(o.name)) { o.out = true; if (o.mesh) this.group.remove(o.mesh); } this.stuck = this.stuck.filter((o) => !o.out);
    for (const n of names) if (!this.has(n)) { this.fasten(n); const o = this.stuck.at(-1); if (o?.name === n) o.own = true; }
  }
  // A strap gives way, a blow takes it. vel, ang: how it leaves.
  unfasten(name, vel, ang) { const o = this.stuck.find((k) => k.name === name); if (!o) return false; this.stuck.splice(this.stuck.indexOf(o), 1); this.capsules = this.capsules.filter((c) => c.board !== name); this.shed(o, vel, ang); return true; }
  // He has taken it off: nothing falls.
  unties(name) { const o = this.stuck.find((k) => k.name === name); if (!o) return; if (o.mesh) this.group.remove(o.mesh); this.stuck.splice(this.stuck.indexOf(o), 1); }
  // Only what covers a limb leaves with it. What was held by it falls by itself.
  goes(l) {
    const legs = !!l.piece.rag, { pos, quat } = l.frame; l.with = [];
    if (this.grown && l.mask & bit(SEG.foreR)) { this.weaponAt(V, 0, Q, 0); this.stuck.push({ name: 'blade', seg: SEG.foreR, j: this.gj, mesh: this.wmesh, p: [V[0], V[1], V[2]], q: Q.slice(0, 4), lp: this.gp, lq: this.gq }); this.wmesh = this.weapon = this.def = null; this.blade.on = this.haft.on = this.grown = false; this.reach = 0.75 * this.scale; }
    for (const o of this.stuck) {
      if (!o.name || !(l.mask & bit(o.seg)) || PIECES[o.name]?.stops) continue; const w = { mesh: o.mesh, j: legs ? o.j : 0, lp: o.lp, lq: o.lq }; o.out = true; l.with.push(w); if (legs) continue;
      w.lp = new Float32Array(3); w.lq = new Float32Array(4); qirot(w.lp, 0, quat, 0, o.p[0] - pos[0], o.p[1] - pos[1], o.p[2] - pos[2]); qimul(w.lq, 0, quat, 0, Float32Array.from(o.q), 0); qnorm(w.lq, 0);
    }
    this.stuck = this.stuck.filter((o) => !o.out);
  }
  // A jaw: how far it is open, 0..1 (`gape`, set by whoever it belongs to). It turns about its corners.
  hangs(o) { const a = (o.hinge[0] + (o.hinge[1] - o.hinge[0]) * clamp(this.gape || 0)) / 2; Q[4] = Math.sin(a); Q[5] = Q[6] = 0; Q[7] = Math.cos(a); qmul(Q, 0, Q.slice(0, 4), 0, Q, 4); }
  // It falls when nothing holds it any more.
  keep() {
    for (const o of this.stuck) {
      if (this.erased || this.missing & bit(o.seg)) { this.shed(o); o.out = true; continue; }
      const j = o.j; qrot(V, 0, this.quat, j * 4, o.lp[0], o.lp[1], o.lp[2]); for (let i = 0; i < 3; i++) o.p[i] = V[i] += this.pos[j * 3 + i]; qmul(Q, 0, this.quat, j * 4, o.lq, 0); if (o.hinge) this.hangs(o); for (let i = 0; i < 4; i++) o.q[i] = Q[i]; if (o.mesh) this.carry(o.mesh, V, Q);
    }
    if (this.stuck.some((o) => o.out)) this.stuck = this.stuck.filter((o) => !o.out);
  }
  shed({ mesh, shape, p, q, name = null }, vel = [0, 0.4, 0], ang = [0, 0, 0]) {
    if (mesh && mesh.parent !== this.group) this.group.add(mesh); this.loose.push({ piece: phys.addPiece({ ...shape, pos: p, quat: q, vel, ang, ref: this.owner || this }), mesh, bones: null, seg: -1, weapon: null, own: mesh && !name && mesh.material !== this.material, rest: false });
  }
  // What he left on the ground of another place.
  // Something he carried goes down at his side, whole: it can be picked up again. left: what it can still do.
  putDown(id, left) {
    const d = this.weapons?.defs?.[id] || BLADES[id]; if (!d) return null; const m = this.weapons?.material, model = this.material && m ? (typeof m === 'function' ? m(id) : m) : null, mesh = model ? new Mesh(this.weapons.meshes?.[id] || plainBlade(d), twin(model)) : null;
    if (mesh) { mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.name = id; }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), p = [this.x + s * 0.3 - c * 0.42, 0.5, this.z + c * 0.3 + s * 0.42]; qarc(Q, 0, 0, 1, 0, s * 0.92 + c * 0.3, -0.25, c * 0.92 - s * 0.3);
    this.shed({ mesh, shape: weaponShape(id, d), p, q: [Q[0], Q[1], Q[2], Q[3]] }, [-c * 0.5, -0.4, s * 0.5], [0, 0.8, 0]); const l = this.loose.at(-1); l.weapon = id; l.left = left; return l;
  }
  tidy() { this.loose = this.loose.filter((l) => { if (!l.piece.gone || l.bones) return true; if (l.mesh) { this.group.remove(l.mesh); if (l.own) l.mesh.material.dispose(); } return false; }); }

  // The hand slides up the haft: the iron comes closer by so many metres.
  choke(c) { if (c === this.held || this.grown) return; this.held = c; const g = this.asset.grip.R.pos; qrot(V, 0, this.gq, 0, 0, -c, 0); for (let k = 0; k < 3; k++) this.gp[k] = g[k] + V[k]; }

  // How much what he holds lies on his shoulder, 0..1. A blow takes it up from there: it is firm in his fist again before the arc begins, and turns no faster than the arm rises.
  lays(anim) {
    anim.laden = VEILS.test(this.asset.hang) ? 'low' : null; if (!anim.laden) for (const o of this.stuck) if (LAID[o.name] && anim.laden !== 'dome') anim.laden = LAID[o.name];
    const a = anim.act, on = !a && anim.borne === 'high' && anim.bears !== 'low' && /^jog_/.test(anim.use.run);
    if (a?.blow) { if (this.slackOf !== a) { this.slackOf = a; this.slackAt = this.slack; } this.slack = this.slackAt * (1 - smooth(clamp(a.t / (a.top * 0.9)))); return; }
    this.slackOf = null; this.slack = on ? damp(this.slack, anim.wRun * anim.wMove, 14, this.dt) : this.slack < 0.004 ? 0 : damp(this.slack, 0, 30, this.dt);
  }
  // His wrist does not break: the hand turns round the handle it holds, and the arm behind it follows, with the elbow on the side where it was. The steel stays exactly where the blow has put it.
  wrist() {
    this.ease = 0; if (!this.asset.arms || this.grown || this.missing & LAME) return; const { pos, quat } = this, u = J.RightArm, f = J.RightForeArm, h = J.RightHand, u3 = u * 3, f3 = f * 3, h3 = h * 3, g = this.gp;
    const S = pos.subarray(u3, u3 + 3), l1 = Math.hypot(pos[f3] - S[0], pos[f3 + 1] - S[1], pos[f3 + 2] - S[2]), l2 = Math.hypot(pos[h3] - pos[f3], pos[h3 + 1] - pos[f3 + 1], pos[h3 + 2] - pos[f3 + 2]); qrot(W, 0, quat, h * 4, g[0], g[1], g[2]); const px = pos[h3] + W[0], py = pos[h3 + 1] + W[1], pz = pos[h3 + 2] + W[2];
    // where his elbow points, as his chest sees it. An arm that is nearly straight points nowhere: it goes on as it was
    const c4 = J.Spine * 4, P = this.points; qirot(W, 3, quat, c4, pos[f3] - (S[0] + pos[h3]) / 2, pos[f3 + 1] - (S[1] + pos[h3 + 1]) / 2, pos[f3 + 2] - (S[2] + pos[h3 + 2]) / 2); const keep = this.ready ? 0.05 : 0; for (let c = 0; c < 3; c++) P[c] = W[3 + c] + P[c] * keep;
    const lp = Math.hypot(P[0], P[1], P[2]) || 1; for (let c = 0; c < 3; c++) P[c] /= lp; qrot(W, 3, quat, c4, P[0], P[1], P[2]); const ex = W[3], ey = W[4], ez = W[5]; let turn = 0;
    for (let i = 0; i < 3; i++) {
      qirot(W, 3, quat, h * 4, pos[h3] - pos[f3], pos[h3 + 1] - pos[f3 + 1], pos[h3 + 2] - pos[f3 + 2]); const a = Math.atan2(W[5], W[4]) + turn, k = eased(a) - turn; if (Math.abs(k) < 1e-3) break; turn += k;
      qexp(FIST, 0, k, 0, 0); qmul(quat, h * 4, quat, h * 4, FIST, 0); qnorm(quat, h * 4); qrot(W, 0, quat, h * 4, g[0], g[1], g[2]);
      const r = reach(S[0], S[1], S[2], px - W[0], py - W[1], pz - W[2], l1, l2, ex, ey, ez);          // each bone goes the shortest way: neither the shoulder nor the forearm rolls
      qarc(FIST, 0, (pos[f3] - S[0]) / l1, (pos[f3 + 1] - S[1]) / l1, (pos[f3 + 2] - S[2]) / l1, r.ux, r.uy, r.uz); qmul(quat, u * 4, FIST, 0, quat, u * 4); qnorm(quat, u * 4); const x = (pos[h3] - pos[f3]) / l2, y = (pos[h3 + 1] - pos[f3 + 1]) / l2, z = (pos[h3 + 2] - pos[f3 + 2]) / l2;
      qarc(FIST, 0, x, y, z, r.vx, r.vy, r.vz); qmul(quat, f * 4, FIST, 0, quat, f * 4); qnorm(quat, f * 4); pos[f3] = r.ex; pos[f3 + 1] = r.ey; pos[f3 + 2] = r.ez; pos[h3] = px - W[0]; pos[h3 + 1] = py - W[1]; pos[h3 + 2] = pz - W[2];
    }
    this.ease = turn;
  }
  weaponAt(p, pi, q, qi) {
    const h = this.gj; qrot(p, pi, this.quat, h * 4, this.gp[0], this.gp[1], this.gp[2]);
    p[pi] += this.pos[h * 3]; p[pi + 1] += this.pos[h * 3 + 1]; p[pi + 2] += this.pos[h * 3 + 2]; if ((!this.slack && !this.ease) || this.grown) { qmul(q, qi, this.quat, h * 4, this.gq, 0); return; }
    qexp(FIST, 0, this.slack * SLACK - this.ease, 0, 0); qmul(FIST, 4, FIST, 0, this.gq, 0); qmul(q, qi, this.quat, h * 4, FIST, 4); if (this.anim.kit === 'sword') { qexp(FIST, 0, 0, this.slack * FLAT, 0); qmul(FIST, 4, q, qi, FIST, 0); q.set(FIST.subarray(4), qi); }
  }
  // Blood stays on the steel.
  stain(k) { const u = this.steel?.uniforms?.uBlood; if (u && this.wmesh) u.value = Math.min(0.85, u.value + k); }

  // ---- being struck
  // o: {x, y, z} where it lands, {dy} vertical part of the direction.
  shove(dx, dz, power = 1, seg = 1, o = null) {
    const dy = o?.dy || 0, l = Math.hypot(dx, dy, dz) || 1, c = o && o.x !== undefined ? null : this.capsules.find((k) => k.seg === seg) || this.capsules[0];
    const px = c ? (c.ax + c.bx) / 2 : o.x, py = c ? (c.ay + c.by) / 2 : o.y, pz = c ? (c.az + c.bz) / 2 : o.z, r = this.rag || this.tumble;
    if (r) r.impulse(px, py, pz, dx / l, dy / l, dz / l, power); else this.react.shove(this.pos, dx / l, dy / l, dz / l, power, seg, px, py, pz);
  }
  // Settles his shoulders under something new.
  shrug(k = 1) { if (this.rag) return; const s = Math.sin(this.root.yaw) * k, c = Math.cos(this.root.yaw) * k; for (const [j, x, y] of [['Spine01', 1.6, 0.9], ['Spine', 1.1, -1.4], ['LeftShoulder', -1.3, 0.8], ['RightShoulder', -1.3, -0.8], ['LeftArm', 0.7, 0], ['RightArm', 0.7, 0], ['neck', -1, 0.6]]) this.react.kick(J[j], x * c, y * k, -x * s); }
  burn(on) { this.fire = on; }
  flash() { this.flashAt = feel.now; }

  // ---- where things are
  look(x, y, z) { this.auto = false; if (x === null || x === undefined) this.looking = false; else { this.looking = true; this.target[0] = x; this.target[1] = y; this.target[2] = z; } }
  // Whoever we fight holds our eyes, unless somebody has decided otherwise.
  watch() {
    if (this.looking && !this.auto) return; const t = this.owner?.target, o = t?.body;
    if (o && o !== this && t.alive !== false && (o.x - this.x) ** 2 + (o.z - this.z) ** 2 < 20) { const c = o.skull; this.look((c.ax + c.bx) / 2, (c.ay + c.by) / 2, (c.az + c.bz) / 2); this.auto = true; } else if (this.auto) this.look(null);
  }
  at(o, j) { return o.set(this.pos[j * 3], this.pos[j * 3 + 1], this.pos[j * 3 + 2]); }
  head(o) { const c = this.skull; return o.set((c.ax + c.bx) / 2, (c.ay + c.by) / 2, (c.az + c.bz) / 2); }                    // wherever they wear it
  hand(o, side = 'R') { return this.at(o, side === 'L' ? J.LeftHand : J.RightHand); }
  tip(o) { const b = this.blade; return b.on ? o.set(b.bx, b.by, b.bz) : this.hand(o, 'R'); }
  hips() { HIP.x = this.pos[0]; HIP.y = this.pos[1]; HIP.z = this.pos[2]; return HIP; }
  get hooded() { return this.asset.look?.cape === 'hood'; }
  // World position of an eye. side: 'l' | 'r'. null when there is none any more. Under a hood it is the hole one sees.
  eye(o, side) {
    const e = this.asset.eyes; if (!e || this.missing & bit(SEG.head) || this.erased) return null;
    const j = J[e.bone], h = this.hooded ? 1 : 0; qrot(V, 0, this.quat, j * 4, e[side][0], e[side][1] - 0.045 * h, e[side][2] + 0.03 * h); return o.set(V[0] + this.pos[j * 3], V[1] + this.pos[j * 3 + 1], V[2] + this.pos[j * 3 + 2]);
  }
  step(side, speed) { const j = side ? J.RightToeBase : J.LeftToeBase; bus.emit('foot', { who: this.owner || this, x: this.pos[j * 3], z: this.pos[j * 3 + 2], side: side ? 'R' : 'L', speed, yaw: this.root.yaw }); }

  // ---- one step of the simulation
  update(dt) {
    if (dt <= 0) return; this.dt = dt; if (this.erased && this.stuck.length) this.keep(); if (this.loose.length) this.scatter();
    if (this.erased || (this.rag && this.asleep())) return;                       // a corpse at rest costs one draw call
    const pp = this.prevPos, pq = this.prevQuat; pp.set(this.pos); pq.set(this.quat);
    if (this.rag) { this.rag.read(this.pos, this.quat); this.x = this.pos[0]; this.z = this.pos[2]; }
    else if (this.strings) { this.motion(dt); this.strings.pull(this); if (this.weapon) this.sheath.step(dt); }          // his weapon comes to his hand here too
    else if (this.tumble) { this.tumble.read(this.pos, this.quat); this.falling(dt); }
    else { this.motion(dt); this.watch(); if (this.crawl) this.drag(dt); else if (this.slip.x || this.slip.z) this.aside(dt); this.anim.update(dt, this.yaw); layers(this, dt); this.pose(); }
    if (!this.ready) this.sheath.swung = this.other.swung = false; this.sheath.follow(dt); this.other.follow(dt); this.volumes();
    if (!this.ready) { this.ready = true; pp.set(this.pos); pq.set(this.quat); this.volumes(); this.volumes(); } if (this.stuck.length) this.keep();
    this.sphere.center.set(this.pos[0], this.pos[1], this.pos[2]);
    if (this.cape) { const [a, b] = this.cape.straps; a.ends = this.sheath.strap(); b.ends = this.other.strap(); this.cape.step(dt, this.pos, this.quat, null, this.wind); }
    this.show(dt);
  }

  // Speed and acceleration measured on the ground: whoever moves us, the body feels it.
  motion(dt) {
    if (this.agony > 0) this.agonize(dt);
    if (Number.isNaN(this.lastX)) this.breath = this.anim.time = Math.abs(this.x * 12.99 + this.z * 78.23) % 24; // nobody breathes in step with the others
    if (Number.isNaN(this.lastX) || Math.hypot(this.x - this.lastX, this.z - this.lastZ) > 1.5) { this.lastX = this.x; this.lastZ = this.z; this.lastYaw = this.yaw; if (!this.crawl) this.ready = false; }
    const vx = (this.x - this.lastX) / dt, vz = (this.z - this.lastZ) / dt, w = 30, ox = this.vx, oz = this.vz, r = this.root;
    this.vx = damp(this.vx, vx, w, dt); this.vz = damp(this.vz, vz, w, dt);
    this.ax = damp(this.ax, (this.vx - ox) / dt, 18, dt); this.az = damp(this.az, (this.vz - oz) / dt, 18, dt);
    this.spin = damp(this.spin, wrapPi(this.yaw - this.lastYaw) / dt, 14, dt); this.lastX = this.x; this.lastZ = this.z; this.lastYaw = this.yaw;
    r.x = this.x; r.y = this.y; r.z = this.z; r.yaw = this.yaw; r.vx = this.vx; r.vz = this.vz;
  }

  // Local pose + layers -> world transforms.
  pose() {
    const { pos, quat, skel, anim, crawl, root: r } = this, p = anim.out, h = this.react.h, off = skel.pos;
    qexp(Q, 0, this.leanX, 0, this.leanZ); qexp(Q, 4, 0, r.yaw, 0); qmul(Q, 8, Q, 0, Q, 4); // root: tilt * yaw
    qrot(pos, 0, Q, 8, p[0], p[1], p[2]); pos[0] += r.x + h[0]; pos[1] += r.y + (crawl ? Math.max(h[1], -0.03) : h[1] - this.aim.dip - this.aim.sink[0]); pos[2] += r.z + h[2];
    qmul(quat, 0, Q, 8, p, 3); this.tilt(0);
    for (let i = 1; i < NJ; i++) {
      const q = PARENT[i], i3 = i * 3, i4 = i * 4, q3 = q * 3, q4 = q * 4;
      qrot(pos, i3, quat, q4, off[i3], off[i3 + 1], off[i3 + 2]); pos[i3] += pos[q3]; pos[i3 + 1] += pos[q3 + 1]; pos[i3 + 2] += pos[q3 + 2];
      qmul(quat, i4, quat, q4, p, 3 + i4);
      if (i === J.neck) gaze(this); // needs the chest, which is final here
      this.tilt(i); qnorm(quat, i4);
    }
    if (crawl) { crawl.lock(pos, quat); return; }
    const gait = anim.grounded(this.down); r.turn = anim.turn * this.walk;
    if (!this.ready) this.feet.reset(); const ft = this.feet, dr = anim.act?.drawn ? 1 : 0, wait = dr && anim.held && anim.legs < 0.3 ? 1 : 0; if (wait || ft.plant[0] || ft.plant[1]) { glide(ft.plant, wait, wait ? 20 : 22, this.dt); if (!wait && Math.abs(ft.plant[0]) + Math.abs(ft.plant[1]) < 1e-3) ft.plant.fill(0); } ft.soft = Math.abs(ft.soft - dr) < 0.01 ? dr : damp(ft.soft, dr, 30, this.dt); ft.leap = !!anim.act?.clip.def.leap;
    this.feet.update(p, pos, quat, r, this.down, gait, this.missing, this.dt, this.ready ? this.onStep : null);
    { const c = Math.cos(r.yaw), s = Math.sin(r.yaw), F = anim.stand; for (let i = 0; i < 2; i++) { const k = (i ? J.RightFoot : J.LeftFoot) * 3, x = pos[k] - r.x, z = pos[k + 2] - r.z; F[i * 2] = x * c - z * s; F[i * 2 + 1] = x * s + z * c; } }
    if (this.weapon) { this.lays(anim); this.sheath.step(this.dt); if (this.sheath.away || this.laid > 0.4) this.left.w = 0; else { this.wrist(); if (!this.grown) this.ground(); this.weaponAt(V, 0, Q, 0); this.left.update(this, V, Q, this.dt); } }
  }
  // Steel does not go into the ground: the wrist gives, the point scrapes along.
  ground() {
    const h = J.RightHand, h3 = h * 3, p = this.pos, low = this.y + 0.015; this.weaponAt(V, 0, Q, 0); qrot(V, 3, Q, 0, this.edge[2], this.edge[3], 0); const y = V[1] + V[4]; if (y >= low) { this.scraping = false; return; }
    const dx = V[0] + V[3] - p[h3], dy = y - p[h3 + 1], dz = V[2] + V[5] - p[h3 + 2], l = Math.hypot(dx, dy, dz), f = Math.hypot(dx, dz) || 1e-3, a = Math.min(Math.asin(clamp((low - p[h3 + 1]) / l, -1, 1)) - Math.asin(clamp(dy / l, -1, 1)), 1.4);
    qexp(Q, 12, (-dz / f) * a, 0, (dx / f) * a); qmul(this.quat, h * 4, Q, 12, this.quat, h * 4); qnorm(this.quat, h * 4);
    if (!this.scraping) { this.scraping = true; const v = this.blade, s = Math.hypot(v.bx - v.qx, v.by - v.qy, v.bz - v.qz) / this.dt; if (s > 4 && this.ready) bus.emit('scrape', { who: this.owner || this, x: V[0] + V[3], z: V[2] + V[5], speed: s }); }
  }
  tilt(i) { const l = this.lay, i3 = i * 3; if (l[i3] || l[i3 + 1] || l[i3 + 2]) { qexp(Q, 12, l[i3], l[i3 + 1], l[i3 + 2]); qmul(this.quat, i * 4, Q, 12, this.quat, i * 4); } }

  // Hit volumes, blade and fists in world space; what they were becomes the previous step.
  volumes() {
    const { pos, quat } = this;
    for (const c of this.capsules) { const j = c.joint, k = j * 4, x = pos[j * 3], y = pos[j * 3 + 1], z = pos[j * 3 + 2]; qrot(V, 0, quat, k, c.la[0], c.la[1], c.la[2]); qrot(V, 3, quat, k, c.lb[0], c.lb[1], c.lb[2]); move(c, V[0] + x, V[1] + y, V[2] + z, V[3] + x, V[4] + y, V[5] + z); }
    if (this.weapon) {
      const d = this.def, x = d.x || 0, e = this.edge; this.weaponAt(V, 0, Q, 0); this.sheath.place(V, 0, Q, 0); if (this.lies || this.laid > 0) this.beside(V, Q); this.along(this.blade, e[0], e[1], e[2], e[3]); if (this.haft.on) this.along(this.haft, 0, 0.1, 0, x ? d.blade[1] : d.blade[0]);
      if (this.wmesh) this.carry(this.wmesh, V, Q); if (this.sheath.mesh) this.carry(this.sheath.mesh, this.sheath.p, this.sheath.q);
    }
    { const o = this.other; if (o.mesh) this.carry(o.mesh, o.p, o.q); if (this.smesh) this.carry(this.smesh, o.p, o.q); } if (this.small) { this.grasps(V, Q); this.carry(this.small, V, Q); if (this.bowed) this.bends(V, Q); }
    this.fist(this.fists.R, J.RightForeArm, J.RightHand, SEG.foreR, this.asset.fists.R); this.fist(this.fists.L, J.LeftForeArm, J.LeftHand, SEG.foreL, this.asset.fists.L);
  }
  // A long weapon has no place on him. While he sits, or needs both his hands, it is on the grass at his right side, the iron behind him.
  beside(p, q) {
    this.laid = clamp(this.laid + (this.lies ? 5 : -7) * this.dt); const k = smooth(this.laid), s = Math.sin(this.yaw), c = Math.cos(this.yaw), h = (this.yaw - 2.84) / 2, x = this.x - 0.52 * c - 0.26 * s, z = this.z + 0.52 * s - 0.26 * c, o = Math.SQRT1_2;
    p[0] += (x - p[0]) * k; p[1] += (this.y + 0.035 - p[1]) * k; p[2] += (z - p[2]) * k; q[12] = Math.cos(h) * o; q[13] = Math.sin(h) * o; q[14] = -Math.sin(h) * o; q[15] = Math.cos(h) * o; qnlerp(q, 0, q, 0, q, 12, k);
  }
  along(s, x0, y0, x1, y1) { qrot(V, 3, Q, 0, x0, y0, 0); qrot(V, 6, Q, 0, x1, y1, 0); move(s, V[0] + V[3], V[1] + V[4], V[2] + V[5], V[0] + V[6], V[1] + V[7], V[2] + V[8]); }
  // From the middle of the forearm to the knuckles. An arm made longer (arms.js) with nothing in its hand passes behind whoever stands breast against breast: there it strikes with all the forearm.
  fist(s, e, h, seg, f) { const k = this.asset.arms && !this.weapon ? 0.1 : 0.5, i = 1 - k, p = this.pos, a = e * 3, b = h * 3; s.on = !(this.missing & bit(seg)); s.r = f.r; qrot(V, 9, this.quat, h * 4, f.x, f.y, f.z); move(s, p[a] * i + p[b] * k, p[a + 1] * i + p[b + 1] * k, p[a + 2] * i + p[b + 2] * k, p[b] + V[9], p[b + 1] + V[10], p[b + 2] + V[11]); }

  show(dt) {
    if (this.bones) this.bones.dirty = true;
    { const to = this.warm ? 1 : 0, u = this.material?.uniforms?.uDim; if (u && this.warmth !== to) { const was = this.warmth; this.warmth = Math.abs(to - was) < 0.01 ? to : damp(was, to, 2.6, dt); u.value *= (1 + 0.9 * this.warmth) / (1 + 0.9 * was); } }
    { const u = this.steel?.uniforms, away = this.sheath.away || this.laid > 0.5; if (u?.uShine) { u.uShine.value = damp(u.uShine.value, away ? 0.14 : 1, 8, dt); u.uDim.value = damp(u.uDim.value, away ? 0.3 : 1, 8, dt); } }          // asleep at his side it shines no more: a guard seen between two folds would blink
    if (this.fire > 0) this.burnt = Math.min(0.72, this.burnt + dt * 0.3); else if (this.burnt > 0 && this.burnt < 1) this.burnt = Math.min(1, this.burnt + dt * 0.12); // what has burned stays black
    const u = this.u; if (!u) return;
    if (u.uBurn && this.burnt > 0) u.uBurn.value = this.burnt;
    const g = u.uGore?.value; if (g) for (let s = 0; s < NSEG; s++) g[s] = this.gore[s];
  }

  // ---- in somebody else's hands (src/net/strings.js)
  tie(strings) { this.tumble?.remove(); this.tumble = this.crawl = this.seat = null; this.anim.low = null; this.anim.stop?.(); this.strings = strings; }
  // Its own muscles again, from the pose in which it was held. True when it was on the ground and has to begin with that.
  untie() {
    if (!this.strings) return false; const held = this.strings.now.t >= 0; this.strings = null; this.anim.pose(null); if (this.four && !this.dead) { this.prowls(); return false; } if (!held || !this.ready || this.dead) return false; const s = { x: this.x, z: this.z, yaw: this.yaw };
    this.local(this.pos, this.quat, s, A); this.local(this.prevPos, this.prevQuat, s, B); this.anim.adopt(A, B, this.dt); this.anim.join(0.25); this.react.calm(); this.feet.reset(); this.slip.x = this.slip.z = 0; this.lastX = this.x; this.lastZ = this.z; this.lastYaw = this.yaw;
    return !!(this.missing & LEGLESS) || this.pos[1] < 0.45 * this.scale;
  }

  // ---- being taken apart
  // What it had already lost when it was last seen does not grow back.
  lose(mask) { this.missing |= mask; for (let s = 0; s < NSEG; s++) if (mask & bit(s)) this.gore[s] = 1; this.applyMask(); }
  // How much of it the black has kept: a little and it gives back less light, a lot and there are holes in it, 1 and there is nobody.
  veil(k) { this.dusk = k; this.wash('uVoid', k); }
  // What black magic makes of the way he is seen (game/works.js): k of him struck out; k of what he wears open on another night; or left out of what is done to the whole picture.
  hatch(k) { this.crossed = k; this.wash('uHatch', k); }
  stars(k) { this.starry = k; this.wash('uStars', k); }
  apart(k) { this.alone = k; this.wash('uApart', k); }
  // The line around it, for whoever stands in what has no light (game/rift.js).
  outline(k) { this.edge = k; this.wash('uEdge', k); }
  // His left arm goes black, k of it, from the end of the fingers to the shoulder (game/mind.js). The one that has grown, on those the Void has pulled on (`rot`, anim/grow.js).
  blacken(k) {
    this.black = k; const u = this.u, b = this.skel.bindPos, [side, , wide] = this.asset.rot || ['Left', 0, 0]; if (!u?.uArm || !b) return; const at = (j, i) => b[j * 3 + i], a = J[side + 'Arm'], e = J[side + 'ForeArm'], h = J[side + 'Hand']; if (wide) u.uArmR.value = wide;
    u.uArm.value.set(at(a, 0), at(a, 1), at(a, 2), k); u.uArmTo.value.set(...[0, 1, 2].map((i) => at(h, i) + (at(h, i) - at(e, i)) * FINGERS));
  }
  // How little of him is there: 0 all of him, 1 nobody. It is not the black that takes him, he is only not there.
  fade(k) { this.faint = k; this.wash('uAlpha', 1 - k); }
  wash(name, k) { for (const u of [this.u, this.steel?.uniforms, this.capeMesh?.material.uniforms, this.smesh?.material.uniforms, this.iron?.uniforms, this.horn?.uniforms, this.soot?.uniforms, this.bony?.uniforms, this.coal?.uniforms, this.plate?.uniforms]) if (u?.[name]) u[name].value = k; if (name === 'uAlpha') this.sheer(k); }
  // A cloth one can see through (CUT, anim/wool.js).
  sheer(k = 1) { const u = this.capeMesh?.material.uniforms, s = this.cape?.sheer; if (s && u?.uAlpha) u.uAlpha.value = k * s; }
  // Something new on him has to look like the rest.
  rewash() { if (this.dusk) this.veil(this.dusk); if (this.crossed) this.hatch(this.crossed); if (this.starry) this.stars(this.starry); if (this.alone) this.apart(this.alone); if (this.edge) this.outline(this.edge); if (this.faint) this.fade(this.faint); if (this.black) this.blacken(this.black); }

  // The segment and all that hangs from it leave the body. seg 1 is the waist: the upper half stays, the legs are the piece.
  // point, dir: where and which way the blade goes (unit). Returns what was cut off { piece, mesh, seg }, or null.
  sever(seg, point = null, dir = null, power = 1, result = null) {
    const erased = !!result?.void, l = cut(this, seg, dir, power, erased); if (!l) return null;
    if (this.rag || this.tumble) { (this.rag || this.tumble).setMissing(this.missing); return l; }
    shudder(this, seg, dir);
    if (this.missing & LEGLESS && !this.crawl && !(erased && result.kill)) this.topple();
    return l;
  }
  stump(seg, p, d) { return stump(this, seg, p, d); }
  // Nothing is left of it that could fall. False when there was nothing there any more.
  burst(seg) { const m = SUBTREE[seg] & ~this.missing; if (!m) return false; this.missing |= m; this.applyMask(); const up = SEG_PARENT[seg]; if (up >= 0) this.gore[up] = 1; if (this.rag || this.tumble) (this.rag || this.tumble).setMissing(this.missing); return true; }
  // The loose piece that holds this segment, if it is still in this world.
  part(seg) { return this.loose.find((l) => l.seg === seg && !l.piece.gone) || null; }

  // ---- falling without dying
  limp(missing = this.missing) {
    if (!this.pos[1]) { const m = this.missing; this.missing = missing = 0; this.update(this.dt); this.missing = missing = m; } // struck before its first breath
    const a = this.asset; a.rest ||= { names: a.names, parents: PARENT, pos: a.skel.bindPos, quat: a.skel.bindQuat };
    return phys.addRagdoll({ rest: a.rest, pos: this.pos, quat: this.quat, prevPos: this.prevPos, prevQuat: this.prevQuat, dt: this.dt, missing, mass: a.kg || MASS[a.id] || 70, ref: this.owner || this, capsules: a.capsules, mat: a.flesh === 'black' ? 'bone' : 'flesh' });
  }
  // A leg is gone: the whole weight goes down on that side. A moment later it starts again, from the ground.
  topple() { if (!this.rag && !this.tumble && !this.strings) { this.tumble = this.limp(); this.fallT = 0; } }
  // Swept off its feet, whole. It lies where it falls, and gets up from there.
  flatten(dir, power, point) {
    if (this.rag || this.tumble || this.crawl || this.erased) return false; this.topple(); this.anim.stop?.();
    if (dir) this.tumble.impulse(point.x, point.y, point.z, dir.x, dir.y || 0, dir.z, power); return true;
  }
  // On his feet at once: he is somewhere else now, and nobody has seen him get up.
  upright() { this.tumble?.remove(); this.tumble = null; this.slip.x = this.slip.z = this.slip.yaw = 0; this.anim.stop?.(); this.anim.pose(null, { blend: 0 }); this.react.calm(); this.feet.reset(); }
  // Does it lie on its back? What was in front of it looks at the sky.
  get supine() { let up = 0; for (const j of [J.Hips, J.Spine]) { qmuli(Q, 0, this.quat, j * 4, this.asset.skel.bindQuat, j * 4); qrot(V, 0, Q, 0, 0, 0, 1); up += V[1]; } return up > 0; }
  // The pose in which it lies becomes the first one of getting up: on its back, on its belly or on its knees, whatever this body begins with.
  gather(dt) {
    const P = this.pos, n = J.neck * 3, o = this.owner, { clip: name, from = 0 } = o?.rises || RISES, clip = this.anim.clips.get(name), s = {}; clip.sample(from, C); fk(this.skel, C, FP, FQ);
    const x = FP[n] - FP[0], z = FP[n + 2] - FP[2], own = Math.hypot(x, z) > 0.16 * this.scale ? Math.atan2(x, z) : 0, lies = Math.hypot(P[n] - P[0], P[n + 2] - P[2]) > 0.1 ? Math.atan2(P[n] - P[0], P[n + 2] - P[2]) : this.yaw;
    s.yaw = wrapPi(lies - own); const c = Math.cos(s.yaw), k = Math.sin(s.yaw); s.x = P[0] - C[0] * c - C[2] * k; s.z = P[2] + C[0] * k - C[2] * c;
    this.tumble.remove(); this.tumble = null; this.local(P, this.quat, s, A); this.local(this.prevPos, this.prevQuat, s, B); this.anim.adopt(A, B, dt); this.react.calm(); this.feet.reset();
    o?.onRise?.(s.x, s.z, s.yaw); this.slip.x = s.x - (o?.x ?? s.x); this.slip.z = s.z - (o?.z ?? s.z); this.slip.yaw = 0;                         // something was in the way of where it would have stood: it comes there while it gets up
    this.x = this.lastX = o?.x ?? s.x; this.z = this.lastZ = o?.z ?? s.z; this.yaw = this.lastYaw = s.yaw; this.vx = this.vz = this.ax = this.az = this.spin = 0;
  }
  falling(dt) {
    const P = this.pos, n = J.neck * 3; this.fallT += dt; const settled = P[1] < this.y + 0.4 * this.scale && this.prevPos[1] - P[1] < 0.8 * dt;
    if (this.fallT < 0.5 || (!settled && this.fallT < 1.15)) return;
    if (!(this.missing & LEGLESS)) { if (this.fallT > LIES && !this.owner?.stays && !(this.owner?.rests > 0)) this.gather(dt); return; }
    // it goes on towards where its head has fallen
    const yaw = Math.hypot(P[n] - P[0], P[n + 2] - P[2]) > 0.12 ? Math.atan2(P[n] - P[0], P[n + 2] - P[2]) : this.yaw;
    this.tumble.remove(); this.tumble = null;
    const c = this.crawler(), s = (this.seat = { x: P[0] + Math.sin(yaw) * c.ahead, z: P[2] + Math.cos(yaw) * c.ahead, yaw });
    c.begin(P, s.x, s.z, yaw); this.local(P, this.quat, s, A); this.local(this.prevPos, this.prevQuat, s, B); this.anim.adopt(A, B, dt); this.anim.low = c; this.anim.join(0.62); this.react.calm();
    this.owner?.onFall?.(s.x, s.z, yaw);                      // whoever moves us may take us from here
  }
  crawler() {
    const pelvis = this.capsules.find((c) => c.seg === 0), c = (this.crawl = new Crawl(this.skel, this.asset.height, (pelvis?.r || 0.15 * this.scale) * 0.84));
    c.onHold = (i, x, z, v) => bus.emit('foot', { who: this.owner || this, x, z, side: i ? 'R' : 'L', speed: 0.5 + 0.5 * v, yaw: this.root.yaw, hand: true }); return c;
  }
  // On all fours, for good: src/anim/prowl.js.
  prowls() {
    const pelvis = this.capsules.find((c) => c.seg === 0), c = (this.crawl = new Prowl(this.skel, pelvis?.r || 0.15 * this.scale)); this.anim.low = c; this.four = true;
    c.onHold = (i, x, z, v) => bus.emit('foot', { who: this.owner || this, x, z, side: i % 2 ? 'R' : 'L', speed: 1.2 + 0.8 * v, yaw: this.root.yaw, hand: i !== 1, heavy: true });
  }
  // Down there from the first instant: his legs have been gone for a long time, and nothing has thrown him. One hand is a little further than the other.
  creeps() {
    if (this.crawl || this.tumble || this.rag) return; const c = this.crawler(), H = new Float32Array(NJ * 3), k = this.scale, s = Math.sin(this.yaw), o = Math.cos(this.yaw), put = (j, f, out, y) => { H[j * 3] = this.x + s * f * k + o * out * k; H[j * 3 + 1] = y * k; H[j * 3 + 2] = this.z + o * f * k - s * out * k; };
    put(J.LeftHand, 0.44, 0.24, 0.045); put(J.RightHand, 0.2, -0.3, 0.045); put(J.LeftFoot, -1.1, 0.12, 0.06); put(J.RightFoot, -1.1, -0.12, 0.06); c.begin(H, this.x, this.z, this.yaw); c.w = 1; this.anim.low = c;
  }
  // It stands up a little beside where it was lying.
  aside(dt) { const s = this.slip, e = Math.exp(-3.2 * dt); s.x *= e; s.z *= e; if (Math.abs(s.x) + Math.abs(s.z) < 1e-4) s.x = s.z = 0; this.root.x += s.x; this.root.z += s.z; }
  // The body crawls to where its owner believes it is.
  drag(dt) {
    const r = this.root, s = this.slip, c = this.crawl;
    if (this.seat) { s.x = this.seat.x - this.x; s.z = this.seat.z - this.z; s.yaw = wrapPi(this.seat.yaw - this.yaw); this.seat = null; this.vx = this.vz = this.ax = this.az = 0; }
    const e = Math.exp(-1.7 * dt), f = Math.exp(-2.4 * dt); s.x *= e; s.z *= e; s.yaw *= f; r.x += s.x; r.z += s.z; r.yaw += s.yaw;
    c.step(dt, r.x, r.y, r.z, r.yaw, this.missing, this.anim.act, !!this.weapon && !this.grown, this.gq, this.owner?.blow?.name);          // what has no hand is planted in the ground like a pick
  }
  local(pos, quat, at, o) {
    qexp(Q, 0, 0, -at.yaw, 0); qrot(o, 0, Q, 0, pos[0] - at.x, pos[1] - this.y, pos[2] - at.z); qmul(o, 3, Q, 0, quat, 0);
    for (let i = 1; i < NJ; i++) { qimul(o, 3 + i * 4, quat, PARENT[i] * 4, quat, i * 4); qnorm(o, 3 + i * 4); }
  }

  // ---- the end
  // Muscles let go: the pose of this very instant and its speed become a corpse.
  die(dir = null, power = 1, point = null, result = null) {
    if (this.dead) { if (this.rag && point) this.rag.impulse(point.x, point.y, point.z, dir.x, dir.y || 0, dir.z, power); return; }
    this.dead = true; this.looking = false; if (result?.void) { this.erased = true; return; }                    // the void leaves nothing to fall
    if (this.weapon) this.drop((dir?.x || 0) * 0.7, 0.4, (dir?.z || 0) * 0.7);
    for (const o of [...this.stuck]) if (GEAR.pieces[o.name]?.stops) this.unfasten(o.name, [(dir?.x || 0) * 0.9, 0.5, (dir?.z || 0) * 0.9], [(dir?.z || 0) * 1.5, 0.6, -(dir?.x || 0) * 1.5]);
    const arms = !(this.missing & bit(SEG.foreL)) || !(this.missing & bit(SEG.foreR));
    if (this.missing & 1 && arms && !(this.missing & bit(SEG.head)) && !this.crawl) { this.topple(); this.agony = 3.6; if (dir && point) this.tumble.impulse(point.x, point.y, point.z, dir.x, dir.y || 0, dir.z, power * 0.6); return; } // cut in two, it has not understood yet
    this.collapse(dir, power, point);
  }
  collapse(dir, power, point) {
    this.rag = this.tumble || this.limp(); this.tumble = null; this.still = 0; this.agony = 0;
    if (dir && point) this.rag.impulse(point.x, point.y, point.z, dir.x, dir.y || 0, dir.z, power);
  }
  // The upper half pulls itself a little further, more and more slowly.
  agonize(dt) {
    if (!this.crawl) return; if (this.seat) { this.x = this.seat.x; this.z = this.seat.z; this.yaw = this.seat.yaw; }
    this.agony -= dt; if (this.agony <= 0) { this.collapse(null, 0, null); return; }
    const v = 1.1 * Math.max(0, Math.sin(this.agony * 5)) * clamp(this.agony / 2.4); this.x += Math.sin(this.yaw) * v * dt; this.z += Math.cos(this.yaw) * v * dt;
  }
  asleep() { if (!this.rag.asleep) { this.still = 0; return false; } if (this.rag.gone) this.group.visible = false; return ++this.still > 3; }

  scatter() {
    for (const l of this.loose) {
      const p = l.piece; if (p.gone) { if (l.mesh) l.mesh.visible = false; if (l.with) for (const w of l.with) if (w.mesh) w.mesh.visible = false; continue; } if (p.asleep && l.rest) continue; l.rest = p.asleep; if (p.read) p.read(); if (!l.mesh) continue;
      if (l.bones) { if (!p.read) { l.frame.pos.set(p.pos); l.frame.quat.set(p.quat); } l.bones.dirty = true; l.mesh.boundingSphere.center.set(p.pos[0], p.pos[1], p.pos[2]); if (l.with?.length) this.after(l); } else this.carry(l.mesh, p.pos, p.quat);
    }
  }
  after(l) {
    const P = l.piece.read ? l.piece.pos : l.frame.pos, R = l.piece.read ? l.piece.quat : l.frame.quat;
    for (const { mesh, j, lp, lq } of l.with) { if (!mesh) continue; qrot(V, 0, R, j * 4, lp[0], lp[1], lp[2]); for (let i = 0; i < 3; i++) V[i] += P[j * 3 + i]; qmul(Q, 0, R, j * 4, lq, 0); this.carry(mesh, V, Q); }
  }
  carry(mesh, p, q) { rigidMul(mesh.matrix.elements, 0, p, 0, q, 0, UNIT, 0); mesh.matrixWorld.copy(mesh.matrix); }

  dispose() {
    for (const l of this.loose) { l.piece.remove(); l.bones?.dispose(); if (l.bones || l.own) l.mesh?.material.dispose(); } this.loose.length = 0; for (const o of this.stuck) if (o.mesh && !o.name && o.mesh.material !== this.material) o.mesh.material.dispose(); this.stuck.length = 0;
    this.rag?.remove(); this.tumble?.remove(); this.rag = this.tumble = null; this.group.parent?.remove(this.group); this.bowed?.dispose(); this.bones?.dispose(); this.steel?.dispose(); this.iron?.dispose(); this.horn?.dispose(); this.plate?.dispose(); this.soot?.dispose(); this.bony?.dispose(); this.coal?.dispose(); this.sheath.strip(); this.bear(null); this.bring(null); if (this.cape) { this.cape.dispose(); this.capeMesh.material.dispose(); }
    this.gone = true;
  }
}

// Where something is in the space of a bone, when one knows where it is on the body at rest: metres from that bone.
// The same piece for somebody larger. Kept with the one it is made from.
function cast(g, k) { if (k === 1) return g; const l = (g.userData.cast ||= new Map()); if (!l.has(k)) l.set(k, g.clone().scale(k, k, k)); return l.get(k); }
function resting(skel, j, at) { const b = skel.bindQuat, k = j * 4, lp = new Float32Array(3); qirot(lp, 0, b, k, ...at); return { j, lp, lq: new Float32Array([-b[k], -b[k + 1], -b[k + 2], b[k + 3]]) }; }
function move(s, ax, ay, az, bx, by, bz) { s.px = s.ax; s.py = s.ay; s.pz = s.az; s.qx = s.bx; s.qy = s.by; s.qz = s.bz; s.ax = ax; s.ay = ay; s.az = az; s.bx = bx; s.by = by; s.bz = bz; }
