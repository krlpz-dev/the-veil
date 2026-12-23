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
//   s.turns 0..1          something in it closes: a hand (data: fold)      s.bows 0..1: how low he holds his head      s.says(dur)   he speaks: his mouth moves
//   s.moves(n, k)         how much that thing still moves, 0..1 (data: swings): it gets there by itself      s.jolts(k)   something has struck what he leans on
//   s.fire 0..1           his candle: at 0 it is out, and a thread of smoke goes up from it (data: dies)      s.flies [x, y, k]   it has been taken from there: how far, in parts of the painting; k 0..1: how much of it
//   s.cover 0..1          the cloak he holds open comes over whoever looks, and then there is nothing to be seen (data: covers)
//   s.heart               [x, y]: from where the light comes, and where it goes back to. Its flame, unless somebody says otherwise
//   s.becomes(id)         another painting in the place of this one. It has to be asked for before (brings), and nobody sees it happen in the dark
//   s.leaves()
const FACE = 0.36, NEARER = 0.035, SLOW = 46;                                // where one looks, in heights of it; how much nearer one comes, and in how many seconds
const BLINK = [2.6, 6.5], SHUT = 0.2, BREATH = 4.4;                          // seconds between two of them; how long one lasts; from one breath to the next
const BENDS = 0.38, SINKS = 0.13;                                            // how much larger it is when he bends over it, how much lower, in heights of the screen
const WITH = { pool: ['held_hand'], mud: ['held_hand', 'held_ring', 'scene_mud_2'], gift: ['scene_gone', 'scene_gone_map'], guard: ['held_hand', 'scene_fallen', 'scene_fallen_map'], flame: ['held_hand'], sewn: ['scene_scream', 'scene_scream_map'] };      // what is held in front of a painting, or comes after it, and has to be there as soon as it is
const EASES = 2.4, COUNTS = 6;                                               // how fast what moves calms down; a finger that counts: so many beats, and the last of them it waits
const GOES = 9, CHEWS = 0.19;                                                // seconds in which somebody who walks away gets as small as he will be; from one syllable to the next
// x, y: its middle, from the middle of the screen and from its top. tall. turn: to the right, radians. All in heights of the screen.  line: how high the water stands, side: what is under it, 1 above the line (a hand that reaches out), -1 below it (what hangs)
// round: how thick it is where it goes in, and how far from its middle that is: the water goes round it.  wet: how much of it has gone black, from the end that went in first.  light.  sway: how far its hem moves
const HOLD = { x: 0, y: 0.5, tall: 0, turn: 0, line: null, side: 1, round: [0, 0.07], wet: 0, light: 1, sway: 0 };
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t);

const TEXT = /* glsl */`
uniform sampler2D uScene, uParts; uniform vec3 uFit; uniform float uWide;     // the painting | what moves in it, two cells | where its left top corner is, how tall it is, in dots | its width for a height of one
uniform vec4 uGo, uLamp;                                                     // how much has come out of the dark, how far his lids are down, how dark it is where things lie, 1 when the night begins beside it | the flame: where, how large, how strong it is now
uniform vec4 uS0, uS1, uS2, uE0, uE1, uBreath; uniform vec2 uLean;             // from where it hangs, how far it is turned, how large it is | an eye | his chest: where, how full it is, how far that lifts his head | how far one leans
vec3 part(vec2 w, float n) { return textureLod(uParts, vec2((clamp(w.x, .008, .992) + n) * .5, clamp(w.y, .004, .996)), 0.).rgb; }
vec2 swing(vec2 w, vec4 s, float k) { vec2 r = (w - s.xy) * vec2(uWide, 1.); float a = s.z * k, c = cos(a), d = sin(a); return s.xy + vec2(c * r.x + d * r.y, c * r.y - d * r.x) / vec2(uWide, 1.) / mix(1., s.w, k); }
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
#ifdef FOLD
uniform sampler2D uAfter; uniform vec4 uFold;                                // the same place, closed | how far it is closed, the line it closes along, how much shorter it is then, how much longer the closed one is before
// k: how much of this point belongs to what closes. The open one shrinks towards that line, the closed one was longer than it is: they meet halfway, and one eats into the other.
float closes(vec2 w, float k) {
  float c = uFold.x, y = uFold.y - w.y, l = max(0., log2(1024. / uFit.z)), n = mist(w * vec2(2.7, 4.1)) * .34; vec2 p = w, q = w; if (y > 0.) { p.y = uFold.y - y / mix(1., mix(1., uFold.z, c), k); q.y = uFold.y - y / mix(1., mix(uFold.w, 1., c), k); }
  return mix(textureLod(uScene, clamp(p, .002, .998), l).r, textureLod(uAfter, clamp(q, .002, .998), l).r, smoothstep(.20 + n, .46 + n, c));
}
#endif
vec2 turned(vec2 r) { r.x *= uWide; return mat2(cos(TILT), -sin(TILT), sin(TILT), cos(TILT)) * r; }                    // from the middle of an eye or a mouth, in heights, along a face that leans to one side
#ifdef MOUTH
uniform vec4 uMouth;                                                         // where the line between his lips is, half as wide as it is, how far it is open
vec2 speaks(vec2 w, out float gap) {
  vec2 r = turned(w - uMouth.xy) / uMouth.z; float open = uMouth.w, jaw = smoothstep(2.1, .9, length((r - vec2(0., .75)) * vec2(.80, .85))); float arch = sqrt(max(0., 1. - r.x * r.x)), low = open * .62 * arch; gap = smoothstep(-.02, .07, r.y) * smoothstep(low + .03, low - .07, r.y) * step(.02, open) * step(abs(r.x), 1.);      // round below, and its corners stay where they are
  w -= vec2(-sin(TILT) / uWide, cos(TILT)) * open * .55 * uMouth.z * jaw * smoothstep(.0, .22, r.y) * mix(arch, 1., smoothstep(.15, 1.3, r.y)); return w;
}
#endif
float shuts(vec2 w, vec4 e, float v) {                                       // the lid comes down over the eye, and what one sees is the skin above it
  vec2 r = turned(w - e.xy) / vec2(e.z * uWide, e.w); float in_ = smoothstep(1.35, 1.05, length(r)) * step(.02, uGo.y); if (in_ <= 0.) return v; float edge = mix(-1.5, .95, uGo.y) - .30 * r.x * r.x, skin = seen(e.xy + vec2(r.x * e.z, e.w * (1.9 + .35 * r.y))) * .72;
  return mix(v, mix(skin, .06, smoothstep(.45, .15, abs(r.y - edge))), in_ * smoothstep(.12, -.12, r.y - edge));
}
#ifdef DIES
uniform vec4 uFire; uniform vec3 uGoes;                                      // how much of it is left | where the wick is | seconds since it went out. How far it has been taken from there, and how much of it
// A thread that goes straight up, and then does not know where to go. The wick stays red for a while.
float thread(vec2 w) {
  if (uFire.w <= 0.) return 0.; vec2 r = (w - uFire.yz) * vec2(uWide, 1.); float h = -r.y, top = .30 * (1. - exp(-uFire.w * .9)), x = r.x + (mist(vec2(h * 2.6 - uT * .16, uT * .05)) - .5) * h * .62, wide = .0016 + .034 * h;
  return smoothstep(.0, .006, h) * smoothstep(top, top * .45, h) * exp(-x * x / (wide * wide)) * (.52 - .9 * h) * smoothstep(9., 2., uFire.w) + exp(-dot(r, r) * 90000.) * .9 * smoothstep(5., .5, uFire.w);
}
// A small flame, tall in heights of the painting: narrow at its foot, and its point does not know where to go. r: from the wick.
float flame(vec2 r, float tall) {
  if (tall < .004) return 0.; r.x *= uWide; float h = -r.y / tall, x = r.x / tall - (mist(vec2(uT * .62, h * .55)) - .5) * .80 * h * h - sin(uT * 6.3 - h * 3.6) * .035 * h; if (h < -.04 || h > 1.02) return 0.;
  float wide = .44 * pow(clamp(h + .04, 0., 1.), .55) * pow(clamp(1.02 - h, 0., 1.), 1.45), core = smoothstep(.16, .02, length(vec2(x * 1.5, h - .10))); return (1. - smoothstep(wide * .62, wide + .004, abs(x))) * (1. - .50 * core);
}
#endif
#ifdef COVERS
uniform float uCover;                                                        // how far his cloak has come over whoever looks
// It hangs from his hand, and the hand goes across: the hem first, folds that open downwards, and then the wool shuts out what light there is.
void covers(vec2 p, inout float v) {
  if (uCover <= 0.) return; float y = p.y / uSize.y, side = .5 * uSize.x / uSize.y, x = (p.x - .5 * uSize.x) / uSize.y, wave = (mist(vec2(y * .9 - uT * .10, 1.7)) - .5) * .13 * y + sin(y * 8. - uT * 3.1) * .012 * y;
  float hem = mix(-side - .06, side + .40, uCover) - .26 * y + wave, in_ = hem - x; v *= 1. - .82 * smoothstep(.15, .0, -in_) * step(in_, 0.); if (in_ <= 0.) return;
  float u = in_ / (.42 + .58 * y), fold = u * 30. + 3.4 * mist(vec2(u * 1.1, y * .28 + .4)), ridge = pow(.5 + .5 * sin(fold), 4.) * (.55 + .45 * mist(vec2(fold * .2, y * 1.6))), far = smoothstep(.95, .55, uCover);
  v = (ridge * .52 * exp(-u * 1.7) + smoothstep(.0050, .0018, abs(in_ - .0035)) * (.10 + .62 * mist(vec2(y * 7., 3.3)))) * far + .03;
}
#endif
#ifdef HELD
uniform sampler2D uHeld0, uHeld1; uniform vec4 uHold0, uHold1, uWet0, uWet1; uniform vec2 uSway, uMeet0, uMeet1;      // tones above, shape below | its middle, its height, how far it is turned | the water, which side of it is under, how black it is, its light | where it goes in: from the left, half as wide as it is
void holds(sampler2D m, vec4 at, vec4 wet, vec2 meet, float sway, float over_, inout float v) {
  if (at.z < .002 || over_ > .98) return; vec2 size = vec2(textureSize(m, 0)), z = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uSize.y, r = z - at.xy; float wide = size.x * 2. / size.y, c = cos(at.w), s = sin(at.w), lod = max(0., log2(size.y * .5 / (at.z * uSize.y)));
  r = vec2(c * r.x + s * r.y, c * r.y - s * r.x) / at.z; r.x += sway * (.3 + r.y) * sin(r.y * 7. - uT * 1.9 + r.x * 3.); vec2 u = vec2(r.x / wide + .5, r.y + .5), h = u - vec2(.055 / wide, .035) * min(1., .24 / at.z);
  float off = (z.x - meet.x) / meet.y, bow = sqrt(max(0., 1. - off * off)), line = wet.x + bow * meet.y * .34 + (mist(vec2(z.x * 1.9, uT * .10)) - .5) * .010, over = (z.y - line) * wet.y;      // one sees the near side of it: the water goes round
  if (over > -.02 && abs(h.x - .5) < .6 && abs(h.y - .5) < .52) v *= 1. - .62 * (1. - over_) * textureLod(m, vec2(clamp(h.x, .01, .99), (clamp(h.y, .01, .99) + 1.) * .5), lod + 3.2).r;            // its shadow
  if (abs(u.x - .5) > .494 || abs(u.y - .5) > .496 || over < 0.) return; float k = textureLod(m, vec2(u.x, (u.y + 1.) * .5), lod).r; if (k < .3) return;
  float t = textureLod(m, vec2(u.x, u.y * .5), lod).r, edge = 1. - textureLod(m, vec2(clamp(u.x - .016 / wide / at.z * .24, .01, .99), (clamp(u.y - .012 / at.z * .24, .01, .99) + 1.) * .5), lod).r, far = wet.y > 0. ? u.y : 1. - u.y;
  float black = wet.z > 0. ? smoothstep(.02, -.02, far - wet.z - (mist(u * vec2(1.3 * wide, .5) * at.z * 2.) - .5) * .16) : 0.;                          // it climbs in what it has touched, a little higher here than there
  t = mix(t, t * t * .34 + smoothstep(.74, 1., t) * .20 + smoothstep(.35, .8, edge) * .46, black) * wet.w; t = mix(t, .06, smoothstep(.016, .002, over) * .7); t = max(t, smoothstep(.0042, .0012, over) * bow * smoothstep(.46, .60, mist(vec2(z.x * 4.3, uT * .13 + 3.))) * .95);      // where it goes in, the water has an edge
  v = mix(v, t * mix(1., .40, uGo.z * smoothstep(.80, .90, z.y)), smoothstep(.35, .62, k) * (1. - over_));                                             // darker where something is written over it
}
#endif
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), q = (p - uFit.xy) / uFit.z, w = vec2(q.x / uWide, q.y); float t = uT;
  vec2 lean = uLean / vec2(uWide, 1.); w -= lean * (part(w - lean * part(w, 1.).g, 1.).g - .5);            // what is near moves more than what is far
  vec3 a = part(w, 0.), b = part(w, 1.); float front = 0.;
#ifdef POOL
  float v = seen(clamp(w, .002, .998)), d = length((q - uLamp.xy * vec2(uWide, 1.)) * vec2(1., .82)); if (a.r > .004) v = mix(v, water(w), a.r);
  v *= (1. + .45 * uLamp.w * exp(-d * d * 22.)) * mix(1., .30, smoothstep(.22, .72, d));                                                           // it has no light of its own: the sky is in it, and on its shore
#else
#ifdef FOLD
  float hand = b.b; front = a.b * smoothstep(.42, .62, uFold.x); w = swing(w, uS0, a.r); w = swing(w, uS1, a.g);
#else
  w.y += (b.b * uBreath.w + b.r * uBreath.z * .0032); w.x -= (w.x - uBreath.x) * b.r * uBreath.z * .014;
  w = swing(w, uS0, a.r); w = swing(w, uS1, a.g); w = swing(w, uS2, a.b);
#endif
  float gap = 0., flare = 0.;
#ifdef MOUTH
  w = speaks(w, gap);
#endif
#ifdef COLD
  // No flame: a sky without a moon, and what little mist there is goes past behind everything.
#ifdef FOLD
  float v = closes(w, hand);
#else
  float v = seen(clamp(w, .002, .998));
#endif
  v = shuts(w, uE0, v); v = shuts(w, uE1, v); v = mix(v, .05, gap); float d = length((q - uLamp.xy * vec2(uWide, 1.)) * vec2(1., .82)), lit = uLamp.w;
  v *= (1. + (lit - 1.) * smoothstep(1.05, .05, d)) * mix(1., NIGHT, smoothstep(.14, .74, d)); v += smoothstep(.55, .15, b.g) * smoothstep(.72, .30, q.y) * smoke(q * vec2(.8, 1.2) + .2) * .15;
#else
  vec2 f = (w - uLamp.xy) * vec2(uWide, 1.) / uLamp.z; float at_ = smoothstep(1.5, .5, length(f * vec2(2.2, 1.))), up = smoothstep(.5, -.9, f.y);                                  // the flame leans, and its point more than its foot
  w += vec2((mist(vec2(t * .55, .31)) - .5) * .030 + sin(t * 6.1 + f.y * 2.4) * .0022, (mist(vec2(.7, t * .8)) - .5) * .010) * at_ * up;
  float v = seen(clamp(w, .002, .998)); v = shuts(w, uE0, v); v = shuts(w, uE1, v); v = mix(v, .05, gap);
  float d = length((q - uLamp.xy * vec2(uWide, 1.)) * vec2(1., .82)), lit = uLamp.w, fire = 1.;
#ifdef DIES
  fire = uFire.x; float low = 1. - fire * (1. - uGoes.z); f = (w - uFire.yz) * vec2(uWide, 1.) / uLamp.z; at_ = smoothstep(1.25, .7, length((f + vec2(0., .85)) * vec2(1.9, 1.)));            // without it there is hardly anything to be seen: his face, a little
  v = mix(v, seen(clamp(w + vec2(.075, -.01), .002, .998)) * .5, at_ * smoothstep(.55, 1., low)); v *= mix(1., mix(.46, .15, smoothstep(.02, .36, abs(q.y - .22))), 1. - fire); lit = mix(1., lit, fire);
  v *= mix(1., .36 + .44 * exp(-d * d * 30.), uGoes.z); flare = flame(w - uGoes.xy - uFire.yz, .092 * smoothstep(0., .9, uGoes.z)) * fire;          // somebody else has it: it is on his fingers, and what it does not reach any more is dark
#endif
  v *= 1. + (lit - 1.) * smoothstep(1.05, .05, d); v += (exp(-d * d * 150.) * .20 * (1. - at_ * .6) + exp(-d * d * 14.) * .045) * lit * fire;
#ifdef DIES
  v += thread(w);
#endif
#endif
#endif
  v *= mix(1., .50 + .20 * smoothstep(.30, .52, abs(w.x - .5)), uGo.z * smoothstep(LIES, LIES + .095, w.y));       // where things are laid down the cloth is darker, so that one sees them
  v *= smoothstep(1.02, .86, p.y / uSize.y) * .55 + .45; v *= mix(1., smoothstep(0., .11, min(q.x, uWide - q.x) + (mist(q * 2.1) - .5) * .05), uGo.w);
#if !defined(POOL) && !defined(COLD)
  for (int j = 0; j < 2; j++) {                                              // dust, in the light of the flame
    float c = 58. + 20. * float(j), z = float(j) * 9.; vec2 g = p + vec2(sin(t * .19 + z) * 7. - t * 2.2, t * (2.6 + float(j))), id = floor(g / c), h = g - id * c - (vec2(dice(id + z), dice(id + z + 31.)) * .8 + .1) * c;
    if (max(abs(h.x), abs(h.y)) < .5) v += .42 * fire * smoothstep(.75, .1, d) * smoothstep(.2, .95, sin(t * (.3 + dice(id) * .4) + dice(id + 5.) * 40.));
  }
#endif
  float k = uGo.x * 1.75 - d - (curls(q * 1.3 + vec2(0., t * .02)) - .5) * .42; v *= smoothstep(-.02, .26, k); if (q.x < 0. || q.x > uWide || q.y < 0. || q.y > 1.) v = 0.;
#ifdef HELD
  holds(uHeld1, uHold1, uWet1, uMeet1, uSway.y, front, v); holds(uHeld0, uHold0, uWet0, uMeet0, uSway.x, front, v);
#endif
#ifdef DIES
  v = max(v, flare * smoothstep(0., .3, uGo.x)); v += exp(-d * d * 420.) * .22 * uGoes.z * fire * smoothstep(0., .3, uGo.x) * lit;
#endif
#ifdef COVERS
  covers(p, v);
#endif
  ink(p, v);
}`;

// Only what there is in a painting is asked of the card.
const text = (d, held) => `${held ? '#define HELD\n' : ''}#define LIES ${(d.lies ?? 0.605).toFixed(3)}\n#define NIGHT ${(d.night ?? 0.4).toFixed(2)}\n#define TILT ${(d.tilt ?? 0).toFixed(3)}\n${['pool', 'cold', 'fold', 'mouth', 'dies', 'covers'].filter((k) => d[k]).map((k) => `#define ${k.toUpperCase()}\n`).join('')}${TEXT}`;

export class Scene {
  constructor(ui, id) { this.ui = ui; this.held = []; this.is(id); this.turns = 0; this.bows = 0; this.heart = null; this.word = 0; this.open = 0; this.nears = 0; this.under = 0; this.fell = 9; this.hard = 0; this.t = Math.random() * 40; this.t0 = 0; this.come = 0; this.hush = 0; this.lids = 0; this.rush = 0; this.wide = 0.5625; this.shut = -1; this.next = 2.4; this.fire = 1; this.out = 0; this.hit = null; this.flies = null; this.cover = 0; }
  is(id) { this.id = id; this.d = SCENES[id]; this.text = text(this.d, this.held.length); this.a = (this.d.swings || []).map((s, i) => ({ s, a: 0, v: 0, z: i * 2.3, on: s.pulls ? 0 : 1, to: s.pulls ? 0 : 1 })); this.t0 = 0; }
  get air() { return (this.ui.vapour ||= new Vapour()); }
  get canvas() { return this.air.canvas; }
  // Asked for as soon as somebody may be met: it is there when he is.
  static brings(ui, id) { return Promise.all([`scene_${id}`, `scene_${id}_map`, ...(WITH[id] || [])].map((n) => image(`${ui.base}ui/${n}.webp`))); }
  async load() {
    const [a, b] = await Scene.brings(this.ui, this.id), { air } = this, c = this.d.fold && (await image(`${this.ui.base}ui/scene_${this.id}_2.webp`)); if (!a || !b || (this.d.fold && !c) || !air.on) { this.canvas.style.visibility = 'hidden'; return false; }
    this.wide = a.width / a.height; air.keep('uScene', a); air.keep('uParts', b, { as: air.gl.RGB8, of: air.gl.RGB }); if (c) air.keep('uAfter', c); return true;
  }
  async becomes(id) { this.is(id); this.turns = this.bows = 0; return this.load(); }
  says(dur) { this.word = Math.max(this.word, dur); }
  moves(n, k) { const o = this.a[n]; if (o) o.to = k; }
  jolts(k = 1) { this.hit = { k, t: 0 }; }
  // As tall as the screen. A narrow screen cuts its sides, on a wide one the night begins beside it. fits: what has to stay on the screen, from its middle, in parts of its width.
  fit() {
    const { ui, air } = this; air.fit(ui.vw, ui.vh); const tall = Math.max(ui.vh, 1), w = tall * this.wide; this.tall = tall; this.x = (ui.vw - w) / 2; this.y = 0; this.beside = w < ui.vw - 2 ? 1 : 0; air.canvas.style.display = ''; air.canvas.style.opacity = 1; return this;
  }
  // How much nearer one has come, and what that does to a point of it.
  get zoom() { return (1 + NEARER * soft(clamp(this.t0 / SLOW))) * (1 + BENDS * this.nears) * (1 + 0.012 * this.shock); }
  get shock() { const q = this.hit; return q ? q.k * Math.exp(-q.t * 8) * Math.abs(Math.sin(q.t * 34 + 0.35)) : 0; }
  // near: how near that point is, 0 to 1, like in src/data/scenes.json: it moves with it.
  at(x, y, near = 0.5) { const z = this.zoom, l = this.lean || [0, 0], X = this.x + x * this.wide * this.tall, Y = this.y + y * this.tall, fx = this.ui.vw / 2, fy = this.y + FACE * this.tall; return { x: fx + (X - fx + l[0] * (near - 0.5) * this.tall) * z, y: fy + (Y - fy + l[1] * (near - 0.5) * this.tall) * z + SINKS * this.nears * this.tall }; }
  holds(n, what, o) { this.air.keep('uHeld' + n, what); this.held[n] = { ...HOLD, ...o }; this.text = text(this.d, true); return this.held[n]; }
  draw(dt) {
    const { ui, air, d } = this, dot = grid.k / grid.dpr, z = this.zoom; this.t += dt; this.t0 += dt; const { t } = this;
    // What hangs has its own beat. Whatever is moved in front of it makes it swing more, for a while.
    this.rush = Math.max(0, this.rush - dt * 0.55); for (const o of this.a) { const most = ((o.s.most * Math.PI) / 180) * (o.on += (o.to - o.on) * Math.min(1, dt * EASES)); if (o.s.shakes) { o.a = most * (Math.sin(t * 39) * 0.45 + Math.sin(t * 57 + 1.3) * 0.35 + Math.sin(t * 21 + 0.7) * 0.5) * (0.6 + 0.4 * Math.sin(t * 0.9)) * (1 + 2 * this.rush); continue; } if (o.s.away) { o.a = most * Math.sin((this.t0 / o.s.beat) * 2 * Math.PI); o.k = 1 - o.s.away * (1 - Math.exp((-2.4 * this.t0) / GOES)); continue; }
      if (o.s.pulls) { o.a = most; continue; } if (o.s.taps) { const u = t / o.s.beat, k = u % 1, still = Math.floor(u) % COUNTS === COUNTS - 1; o.a = still ? 0 : most * (k < 0.18 ? soft(k / 0.18) : k < 0.46 ? 1 - soft((k - 0.18) / 0.28) : 0); continue; } if (o.s.rocks) { o.a = most * Math.sin((t / o.s.beat) * 2 * Math.PI); continue; }
      const w = (2 * Math.PI) / o.s.beat, aim = Math.sin(t * 0.21 + o.z) * 0.0025; o.v += (-(o.a - aim) * w * w - o.v * 0.28) * dt + (Math.random() - 0.5) * (0.010 + 0.09 * this.rush) * Math.sqrt(dt) * w; o.a = clamp(o.a + o.v * dt, -most, most); }
    if ((this.next -= dt) <= 0) { this.shut = 0; this.next = BLINK[0] + Math.random() * (BLINK[1] - BLINK[0]); } if (this.shut >= 0 && (this.shut += dt) > SHUT) this.shut = -1;
    this.low = (this.low || 0) + (this.lids - (this.low || 0)) * Math.min(1, dt * 9); const lids = Math.max(this.low * 0.55, this.shut >= 0 ? Math.sin((this.shut / SHUT) * Math.PI) ** 0.6 : 0);
    const fl = 1 + 0.05 * Math.sin(t * 2.3) * Math.sin(t * 1.1 + 1) + 0.04 * Math.sin(t * 5.3 + Math.sin(t * 1.7) * 2) + 0.12 * this.rush * Math.sin(t * 9), breath = d.breath?.still ? 0 : (Math.sin((t / BREATH) * 2 * Math.PI) + 0.25 * Math.sin((t / BREATH) * 4 * Math.PI + 1)) * 0.8;
    this.lean = [0.011 * (Math.sin(t * 0.33) * 0.7 + Math.sin(t * 0.19 + 2) * 0.5), 0.0045 * Math.sin(t * 0.27 + 1)]; if (this.hit && (this.hit.t += dt) > 0.7) this.hit = null; if (this.hit) { const q = this.hit, k = q.k * Math.exp(-q.t * 8); this.lean[0] += 0.016 * k * Math.sin(q.t * 62); this.lean[1] += 0.030 * k * Math.sin(q.t * 34 + 0.35); } this.out = this.fire > 0 ? 0 : this.out + dt; const swing = (i) => { const o = this.a[i]; return o ? [...o.s.by, o.a, o.k ?? 1] : [0, 0, 0, 1]; }, eye = (i) => d.eyes?.[i] || [-9, -9, 1, 1], H = this.tall * z, a = this.at(0, 0), B = d.breath;
    this.word = Math.max(0, this.word - dt); const syllable = this.word > 0 ? Math.max(0, Math.sin((t / CHEWS) * Math.PI) * 0.7 + Math.sin((t / CHEWS) * 1.63 * Math.PI + 1) * 0.5) * Math.min(1, this.word * 5) : 0; this.open += (Math.min(1, syllable) - this.open) * Math.min(1, dt * 16);
    if (d.pool && (this.fell += dt) > (this.quiet ||= 3.5)) { this.falls(0.22 + 0.16 * Math.random()); this.quiet = 4 + Math.random() * 4; }                         // now and then something comes up through it by itself
    air.other(this.text, { uSize: [air.w, air.h], uT: t, uFit: [a.x / dot, a.y / dot, H / dot], uWide: this.wide, uGo: [this.come, lids, this.hush, this.beside], uLamp: [...(this.heart || d.lamp.slice(0, 2)), d.lamp[2], d.cold ? 1 + (fl - 1) * (d.flickers ?? 0.35) : fl], uS0: swing(0), uS1: swing(1), uS2: swing(2), uE0: eye(0), uE1: eye(1), uBreath: B ? [...B.by, breath, breath * 0.0011 - this.bows * 0.017] : [0.5, 0.5, 0, 0], uLean: this.lean, ...(d.fold && { uFold: [this.turns, d.fold.by, d.fold.first, d.fold.second] }), ...(d.mouth && { uMouth: [...d.mouth.slice(0, 3), this.open * (d.mouth[3] ?? 1)] }), ...(d.dies && { uFire: [this.fire, ...d.dies, this.out], uGoes: this.flies || [0, 0, 0] }), ...(d.covers && { uCover: this.cover }), ...(d.pool && { uPool: [...d.pool.by, d.pool.flat, d.pool.wide], uDrop: [this.fell, this.hard, this.under] }), ...(this.held.length && this.shows()) });
  }
  shows() {
    const { ui } = this, o = {}, mid = ui.vw / 2 / Math.max(ui.vh, 1), at = (h) => (h ? [mid + h.x, h.y, h.tall, h.turn] : [0, 0, 0, 0]), wet = (h) => (h ? [h.line ?? (h.side > 0 ? -9 : 9), h.side, h.wet, h.light] : [0, 1, 0, 1]); for (const n of [0, 1]) { o['uHold' + n] = at(this.held[n]); o['uWet' + n] = wet(this.held[n]); const h = this.held[n] || HOLD; o['uMeet' + n] = [mid + h.x + h.round[0], h.round[1]]; } o.uSway = [this.held[0]?.sway || 0, this.held[1]?.sway || 0]; return o;
  }
  falls(k = 1) { this.fell = 0; this.hard = k; }
  leaves() { this.air.forget('uScene', 'uParts', 'uAfter', 'uHeld0', 'uHeld1'); this.canvas.remove(); }
}
