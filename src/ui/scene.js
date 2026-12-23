import SCENES from '../data/scenes.json' with { type: 'json' };
import { grid, image } from './press.js';
import { Vapour } from './vapour.js';

// A painting of somebody one meets, and it lives: the flame that lights it is not still, what hangs swings a little, he breathes, his eyes shut now and then, and one leans from one side to the other while one looks at him.
// It comes out of the dark from the flame outwards, and goes back the same way. The paintings and what moves in them: tools/ui_scenes.py. Where things are: src/data/scenes.json.
//
//   const s = new Scene(ui, 'pedlar'); await s.load()      false: there is no picture, and the words will do
//   el.append(s.canvas); s.fit()
//   s.at(x, y)            where a point of the painting is on the screen: css px. x, y: parts of its width, of its height
//   s.draw(dt)            every picture.  s.come 0..1  s.hush 0..1: how dark it is where things are laid down  s.lids 0..1: where he is asked to look down  s.rush: a hand has moved something: all that hangs hears it
//   s.holds(n, what, o)   something in front of it, 0 or 1: his own hand, what he lets down. what: tones above, shape below. Gives back what can be moved: see HOLD
//   s.nears 0..1          he bends over it
//   s.falls(k)            something touches the black water, if there is any (a breach): k, how hard.  s.under 0..1: how much of its light is gone while something is in it
//   s.leaves()
const FACE = 0.36, NEARER = 0.035, SLOW = 46;                                // where one looks, in heights of it; how much nearer one comes, and in how many seconds
const BLINK = [2.6, 6.5], SHUT = 0.2, BREATH = 4.4;                          // seconds between two of them; how long one lasts; from one breath to the next
const BENDS = 0.38, SINKS = 0.13;                                            // how much larger it is when he bends over it, how much lower, in heights of the screen
const WITH = { pool: ['held_hand'] };                                       // what is held in front of a painting, and has to be there as soon as it is
// x, y: its middle, from the middle of the screen and from its top. tall. turn: to the right, radians. All in heights of the screen.  line: how high the water stands, side: what is under it, 1 above the line (a hand that reaches out), -1 below it (what hangs)
// round: how thick it is where it goes in, and how far from its middle that is: the water goes round it.  wet: how much of it has gone black, from the end that went in first.  light.  sway: how far its hem moves
const HOLD = { x: 0, y: 0.5, tall: 0, turn: 0, line: null, side: 1, round: [0, 0.07], wet: 0, light: 1, sway: 0 };
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t);

const TEXT = /* glsl */`
uniform sampler2D uScene, uParts; uniform vec3 uFit; uniform float uWide;     // the painting | what moves in it, two cells | where its left top corner is, how tall it is, in dots | its width for a height of one
uniform vec4 uGo, uLamp;                                                     // how much has come out of the dark, how far his lids are down, how dark it is where things lie, 1 when the night begins beside it | the flame: where, how large, how strong it is now
uniform vec3 uS0, uS1, uS2; uniform vec4 uE0, uE1, uBreath; uniform vec2 uLean;      // from where it hangs, how far it is turned | an eye | his chest: where, how full it is, how far that lifts his head | how far one leans
vec3 part(vec2 w, float n) { return textureLod(uParts, vec2((clamp(w.x, .008, .992) + n) * .5, clamp(w.y, .004, .996)), 0.).rgb; }
vec2 swing(vec2 w, vec3 s, float k) { vec2 r = (w - s.xy) * vec2(uWide, 1.); float a = s.z * k, c = cos(a), d = sin(a); return s.xy + vec2(c * r.x + d * r.y, c * r.y - d * r.x) / vec2(uWide, 1.); }
float seen(vec2 w) { return textureLod(uScene, w, max(0., log2(1024. / uFit.z))).r; }
#ifdef POOL
uniform vec4 uPool; uniform vec3 uDrop;                                      // black water: its middle, how flat one sees it, half its width | what has touched it: since when, how hard; how much of its light is gone
// The rings that were painted on it go outwards without an end: two pictures of them take over from each other. Whatever touches it sends its own after them.
float water(vec2 w) {
  vec2 r = (w - uPool.xy) * vec2(uWide, 1. / uPool.z); float far = length(r), k = fract(uT * .10); vec2 way = r / max(far, .003) * vec2(1. / uWide, uPool.z);
  float back = uDrop.x * .085 - far, slope = sin(back * 230.) * uDrop.y * smoothstep(-.004, .010, back) * exp(-max(back, 0.) * 13. - uDrop.x * .55);
  w += (vec2(mist(w * vec2(1.3, 2.9) + vec2(uT * .011, 0.)), mist(w * vec2(1.6, 2.4) + vec2(.4, uT * .014))) - .5) * vec2(.012, .006) + way * slope * .012;
  float v = mix(seen(w - way * .026 * (fract(k + .5) - .5)), seen(w - way * .026 * (k - .5)), 1. - abs(k * 2. - 1.));
  return (v + max(slope, 0.) * (.16 + .80 * exp(-pow((w.x - uPool.x) / .05, 2.)))) * (1. - uDrop.z);
}
#endif
float shuts(vec2 w, vec4 e, float v) {                                       // the lid comes down over the eye, and what one sees is the skin above it
  vec2 r = (w - e.xy) / e.zw; float in_ = smoothstep(1.35, 1.05, length(r)) * step(.02, uGo.y); if (in_ <= 0.) return v; float edge = mix(-1.5, .95, uGo.y) - .30 * r.x * r.x, skin = seen(e.xy + vec2(r.x * e.z, e.w * (1.9 + .35 * r.y))) * .72;
  return mix(v, mix(skin, .06, smoothstep(.45, .15, abs(r.y - edge))), in_ * smoothstep(.12, -.12, r.y - edge));
}
#ifdef HELD
uniform sampler2D uHeld0, uHeld1; uniform vec4 uHold0, uHold1, uWet0, uWet1; uniform vec2 uSway, uMeet0, uMeet1;      // tones above, shape below | its middle, its height, how far it is turned | the water, which side of it is under, how black it is, its light | where it goes in: from the left, half as wide as it is
void holds(sampler2D m, vec4 at, vec4 wet, vec2 meet, float sway, inout float v) {
  if (at.z < .002) return; vec2 size = vec2(textureSize(m, 0)), z = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uSize.y, r = z - at.xy; float wide = size.x * 2. / size.y, c = cos(at.w), s = sin(at.w), lod = max(0., log2(size.y * .5 / (at.z * uSize.y)));
  r = vec2(c * r.x + s * r.y, c * r.y - s * r.x) / at.z; r.x += sway * (.3 + r.y) * sin(r.y * 7. - uT * 1.9 + r.x * 3.); vec2 u = vec2(r.x / wide + .5, r.y + .5), h = u - vec2(.055 / wide, .035) * min(1., .24 / at.z);
  float off = (z.x - meet.x) / meet.y, bow = sqrt(max(0., 1. - off * off)), line = wet.x + bow * meet.y * .34 + (mist(vec2(z.x * 1.9, uT * .10)) - .5) * .010, over = (z.y - line) * wet.y;      // one sees the near side of it: the water goes round
  if (over > -.02 && abs(h.x - .5) < .6 && abs(h.y - .5) < .52) v *= 1. - .62 * textureLod(m, vec2(clamp(h.x, .01, .99), (clamp(h.y, .01, .99) + 1.) * .5), lod + 3.2).r;            // its shadow
  if (abs(u.x - .5) > .494 || abs(u.y - .5) > .496 || over < 0.) return; float k = textureLod(m, vec2(u.x, (u.y + 1.) * .5), lod).r; if (k < .3) return;
  float t = textureLod(m, vec2(u.x, u.y * .5), lod).r, edge = 1. - textureLod(m, vec2(clamp(u.x - .016 / wide / at.z * .24, .01, .99), (clamp(u.y - .012 / at.z * .24, .01, .99) + 1.) * .5), lod).r, far = wet.y > 0. ? u.y : 1. - u.y;
  float black = wet.z > 0. ? smoothstep(.02, -.02, far - wet.z - (mist(u * vec2(1.3 * wide, .5) * at.z * 2.) - .5) * .16) : 0.;                          // it climbs in what it has touched, a little higher here than there
  t = mix(t, t * t * .34 + smoothstep(.74, 1., t) * .20 + smoothstep(.35, .8, edge) * .46, black) * wet.w; t = mix(t, .06, smoothstep(.016, .002, over) * .7); t = max(t, smoothstep(.0042, .0012, over) * bow * smoothstep(.46, .60, mist(vec2(z.x * 4.3, uT * .13 + 3.))) * .95);      // where it goes in, the water has an edge
  v = mix(v, t, smoothstep(.35, .62, k));
}
#endif
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), q = (p - uFit.xy) / uFit.z, w = vec2(q.x / uWide, q.y); float t = uT;
  vec2 lean = uLean / vec2(uWide, 1.); w -= lean * (part(w - lean * part(w, 1.).g, 1.).g - .5);            // what is near moves more than what is far
  vec3 a = part(w, 0.), b = part(w, 1.);
#ifdef POOL
  float v = seen(clamp(w, .002, .998)), d = length((q - uLamp.xy * vec2(uWide, 1.)) * vec2(1., .82)); if (a.r > .004) v = mix(v, water(w), a.r);
  v *= (1. + .45 * uLamp.w * exp(-d * d * 22.)) * mix(1., .30, smoothstep(.22, .72, d));                                                           // it has no light of its own: the sky is in it, and on its shore
#else
  w.y += (b.b * uBreath.w + b.r * uBreath.z * .0032); w.x -= (w.x - uBreath.x) * b.r * uBreath.z * .014;
  w = swing(w, uS0, a.r); w = swing(w, uS1, a.g); w = swing(w, uS2, a.b);
  vec2 f = (w - uLamp.xy) * vec2(uWide, 1.) / uLamp.z; float at_ = smoothstep(1.5, .5, length(f * vec2(2.2, 1.))), up = smoothstep(.5, -.9, f.y);                                  // the flame leans, and its point more than its foot
  w += vec2((mist(vec2(t * .55, .31)) - .5) * .030 + sin(t * 6.1 + f.y * 2.4) * .0022, (mist(vec2(.7, t * .8)) - .5) * .010) * at_ * up;
  float v = seen(clamp(w, .002, .998)); v = shuts(w, uE0, v); v = shuts(w, uE1, v);
  float d = length((q - uLamp.xy * vec2(uWide, 1.)) * vec2(1., .82)), lit = uLamp.w;
  v *= 1. + (lit - 1.) * smoothstep(1.05, .05, d); v += exp(-d * d * 150.) * .20 * lit * (1. - at_ * .6) + exp(-d * d * 14.) * .045 * lit;
#endif
  v *= mix(1., .50 + .20 * smoothstep(.30, .52, abs(w.x - .5)), uGo.z * smoothstep(LIES, LIES + .095, w.y));       // where things are laid down the cloth is darker, so that one sees them
  v *= smoothstep(1.02, .86, p.y / uSize.y) * .55 + .45; v *= mix(1., smoothstep(0., .11, min(q.x, uWide - q.x) + (mist(q * 2.1) - .5) * .05), uGo.w);
#ifndef POOL
  for (int j = 0; j < 2; j++) {                                              // dust, in the light of the flame
    float c = 58. + 20. * float(j), z = float(j) * 9.; vec2 g = p + vec2(sin(t * .19 + z) * 7. - t * 2.2, t * (2.6 + float(j))), id = floor(g / c), h = g - id * c - (vec2(dice(id + z), dice(id + z + 31.)) * .8 + .1) * c;
    if (max(abs(h.x), abs(h.y)) < .5) v += .42 * smoothstep(.75, .1, d) * smoothstep(.2, .95, sin(t * (.3 + dice(id) * .4) + dice(id + 5.) * 40.));
  }
#endif
  float k = uGo.x * 1.75 - d - (curls(q * 1.3 + vec2(0., t * .02)) - .5) * .42; v *= smoothstep(-.02, .26, k); if (q.x < 0. || q.x > uWide || q.y < 0. || q.y > 1.) v = 0.;
#ifdef HELD
  holds(uHeld1, uHold1, uWet1, uMeet1, uSway.y, v); holds(uHeld0, uHold0, uWet0, uMeet0, uSway.x, v);
#endif
  ink(p, v);
}`;

export class Scene {
  constructor(ui, id) { this.ui = ui; this.id = id; this.d = SCENES[id]; this.text = `#define LIES ${(this.d.lies ?? 0.605).toFixed(3)}\n${this.d.pool ? '#define POOL\n' : ''}${TEXT}`; this.held = []; this.nears = 0; this.under = 0; this.fell = 9; this.hard = 0; this.t = Math.random() * 40; this.t0 = 0; this.come = 0; this.hush = 0; this.lids = 0; this.rush = 0; this.wide = 0.5625; this.shut = -1; this.next = 2.4; this.a = (this.d.swings || []).map((s, i) => ({ s, a: 0, v: 0, z: i * 2.3 })); }
  get air() { return (this.ui.vapour ||= new Vapour()); }
  get canvas() { return this.air.canvas; }
  // Asked for as soon as somebody may be met: it is there when he is.
  static brings(ui, id) { return Promise.all([`scene_${id}`, `scene_${id}_map`, ...(WITH[id] || [])].map((n) => image(`${ui.base}ui/${n}.webp`))); }
  async load() {
    const [a, b] = await Scene.brings(this.ui, this.id), { air } = this; if (!a || !b || !air.on) { this.canvas.style.visibility = 'hidden'; return false; } this.wide = a.width / a.height; air.keep('uScene', a); air.keep('uParts', b, { as: air.gl.RGB8, of: air.gl.RGB }); return true;
  }
  // As tall as the screen. A narrow screen cuts its sides, on a wide one the night begins beside it. fits: what has to stay on the screen, from its middle, in parts of its width.
  fit() {
    const { ui, air } = this; air.fit(ui.vw, ui.vh); const tall = Math.max(ui.vh, 1), w = tall * this.wide; this.tall = tall; this.x = (ui.vw - w) / 2; this.y = 0; this.beside = w < ui.vw - 2 ? 1 : 0; air.canvas.style.display = ''; air.canvas.style.opacity = 1; return this;
  }
  // How much nearer one has come, and what that does to a point of it.
  get zoom() { return (1 + NEARER * soft(clamp(this.t0 / SLOW))) * (1 + BENDS * this.nears); }
  // near: how near that point is, 0 to 1, like in src/data/scenes.json: it moves with it.
  at(x, y, near = 0.5) { const z = this.zoom, l = this.lean || [0, 0], X = this.x + x * this.wide * this.tall, Y = this.y + y * this.tall, fx = this.ui.vw / 2, fy = this.y + FACE * this.tall; return { x: fx + (X - fx + l[0] * (near - 0.5) * this.tall) * z, y: fy + (Y - fy + l[1] * (near - 0.5) * this.tall) * z + SINKS * this.nears * this.tall }; }
  holds(n, what, o) { if (!this.held.length) this.text = '#define HELD\n' + this.text; this.air.keep('uHeld' + n, what); return (this.held[n] = { ...HOLD, ...o }); }
  draw(dt) {
    const { ui, air, d } = this, dot = grid.k / grid.dpr, z = this.zoom; this.t += dt; this.t0 += dt; const { t } = this;
    // What hangs has its own beat. Whatever is moved in front of it makes it swing more, for a while.
    this.rush = Math.max(0, this.rush - dt * 0.55); for (const o of this.a) { const w = (2 * Math.PI) / o.s.beat, aim = Math.sin(t * 0.21 + o.z) * 0.0025; o.v += (-(o.a - aim) * w * w - o.v * 0.28) * dt + (Math.random() - 0.5) * (0.010 + 0.09 * this.rush) * Math.sqrt(dt) * w; o.a = clamp(o.a + o.v * dt, -(o.s.most * Math.PI) / 180, (o.s.most * Math.PI) / 180); }
    if ((this.next -= dt) <= 0) { this.shut = 0; this.next = BLINK[0] + Math.random() * (BLINK[1] - BLINK[0]); } if (this.shut >= 0 && (this.shut += dt) > SHUT) this.shut = -1;
    this.low = (this.low || 0) + (this.lids - (this.low || 0)) * Math.min(1, dt * 9); const lids = Math.max(this.low * 0.55, this.shut >= 0 ? Math.sin((this.shut / SHUT) * Math.PI) ** 0.6 : 0);
    const fl = 1 + 0.05 * Math.sin(t * 2.3) * Math.sin(t * 1.1 + 1) + 0.04 * Math.sin(t * 5.3 + Math.sin(t * 1.7) * 2) + 0.12 * this.rush * Math.sin(t * 9), breath = (Math.sin((t / BREATH) * 2 * Math.PI) + 0.25 * Math.sin((t / BREATH) * 4 * Math.PI + 1)) * 0.8;
    this.lean = [0.011 * (Math.sin(t * 0.33) * 0.7 + Math.sin(t * 0.19 + 2) * 0.5), 0.0045 * Math.sin(t * 0.27 + 1)]; const swing = (i) => { const o = this.a[i]; return o ? [...o.s.by, o.a] : [0, 0, 0]; }, eye = (i) => d.eyes?.[i] || [-9, -9, 1, 1], H = this.tall * z, a = this.at(0, 0), B = d.breath;
    if (d.pool && (this.fell += dt) > (this.quiet ||= 3.5)) { this.falls(0.22 + 0.16 * Math.random()); this.quiet = 4 + Math.random() * 4; }                         // now and then something comes up through it by itself
    air.other(this.text, { uSize: [air.w, air.h], uT: t, uFit: [a.x / dot, a.y / dot, H / dot], uWide: this.wide, uGo: [this.come, lids, this.hush, this.beside], uLamp: [...d.lamp, fl], uS0: swing(0), uS1: swing(1), uS2: swing(2), uE0: eye(0), uE1: eye(1), uBreath: B ? [...B.by, breath, breath * 0.0011] : [0.5, 0.5, 0, 0], uLean: this.lean, ...(d.pool && { uPool: [...d.pool.by, d.pool.flat, d.pool.wide], uDrop: [this.fell, this.hard, this.under] }), ...(this.held.length && this.shows()) });
  }
  shows() {
    const { ui } = this, o = {}, mid = ui.vw / 2 / Math.max(ui.vh, 1), at = (h) => (h ? [mid + h.x, h.y, h.tall, h.turn] : [0, 0, 0, 0]), wet = (h) => (h ? [h.line ?? (h.side > 0 ? -9 : 9), h.side, h.wet, h.light] : [0, 1, 0, 1]); for (const n of [0, 1]) { o['uHold' + n] = at(this.held[n]); o['uWet' + n] = wet(this.held[n]); const h = this.held[n] || HOLD; o['uMeet' + n] = [mid + h.x + h.round[0], h.round[1]]; } o.uSway = [this.held[0]?.sway || 0, this.held[1]?.sway || 0]; return o;
  }
  falls(k = 1) { this.fell = 0; this.hard = k; }
  leaves() { this.air.forget('uScene', 'uParts', 'uHeld0', 'uHeld1'); this.canvas.remove(); }
}
