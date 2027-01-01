import SCENES from '../data/scenes.json' with { type: 'json' };
import { grid, image } from './press.js';
import { Vapour } from './vapour.js';

// A painting of somebody one meets, and it lives: the flame that lights it is not still, what hangs swings a little, he breathes, his eyes shut now and then, and one leans from one side to the other while one looks at him. Nobody's mouth ever moves.
// It comes out of the dark from the flame outwards, and goes back the same way. The paintings and what moves in them: tools/ui_scenes.py. Where things are: src/data/scenes.json.
//
//   const s = new Scene(ui, 'pedlar'); await s.load()      false: there is no picture, and the words will do
//   el.append(s.canvas); s.fit({ over, side })
//   s.at(x, y)            where a point of the painting is on the screen: css px. x, y: parts of its width, of its height
//   s.draw(dt)            every picture.  s.come 0..1  s.hush 0..1: how dark it is where things are laid down  s.lids 0..1: where he is asked to look down  s.rush: a hand has moved something: all that hangs hears it
//   s.holds(n, what, o)   something in front of it, 0 or 1: his own hand, what he lets down. what: tones above, shape below. Gives back what can be moved: see HOLD
//   s.nears 0..1          he bends over it
//   s.falls(k)            something touches the black water, if there is any (a breach): k, how hard.  s.under 0..1: how much of its light is gone while something is in it
//   s.turns 0..1          something in it closes: a hand (data: fold)      s.bows 0..1: how low he holds his head
//   s.moves(n, k)         how much that thing still moves, 0..1 (data: swings): it gets there by itself      s.jolts(k)   something has struck what he leans on
//   s.fire 0..1           his candle: at 0 it is out, and a thread of smoke goes up from it (data: dies)      s.flies [x, y, k]   it has been taken from there: how far, in parts of the painting; k 0..1: how much of it
//   s.cover 0..1          the cloak he holds open comes over whoever looks, and then there is nothing to be seen (data: covers)
//   s.wick 0..1           a candle that had gone out burns again: how much of it (data: wick)      s.twig {a, b, k}   what he lights it with: from his fingers to its point, [x, y] in heights of the screen from its middle and its top; k: its flame
//   s.sheet [x, y, open]  a cloth hangs from his fingers, there, and hides what is behind it. open: how far it falls to both sides
//   s.looks(k)            a bird turns its head: 1 the eye that was painted, -1 the other one. By itself it does so now and then (data: swings, looks)
//   s.things              what rolls over the ground (data: throws): { x, y, high, size, kind, q }. x, y: where it lies in the painting. high, size: in heights of it. kind: 1 a small bone, 2 a coin, 3 a black one. q: how it is turned, seen from here
//   s.breathes 0..1       how much of his breath is left      s.strikes(k)   somebody strikes this wall from behind: dust runs down from between its stones (data: dust)
//   s.leads(n, k)         where that thing is right now, without waiting for it (data: pulls)      s.after(n, x, y)   where a point of it is then, in the painting
//   s.glow                how much stronger its light is than it was painted, 1 by default
//   s.yarn                a thread (data: sews): { a, b, slack, broad, k, shivers }. a, b: [x, y], in heights of the screen from its middle and its top. slack: how far it hangs through. broad: how much thicker it is at b
//   s.seam                a cut, and what closes it (data: sews): { a, b, open, done }. open 0..1, done: how many stitches there are, of STITCHES
//   s.behind 0..1         what is held (n = 1) is not in front of the painting, it stands behind those who are near in it
//   s.heart               [x, y]: from where the light comes, and where it goes back to. Its flame, unless somebody says otherwise
//   s.becomes(id)         another painting in the place of this one. It has to be asked for before (brings), and nobody sees it happen in the dark
//   s.goes 0..1           how far the eye has travelled over it (data: travel). raised: it may be carried higher than its own foot, which is lost in the dark
//   s.leaves()
const FACE = 0.36, NEARER = 0.035, SLOW = 46;                                // where one looks, in heights of it; how much nearer one comes, and in how many seconds
const BLINK = [2.6, 6.5], SHUT = 0.2, BREATH = 4.4;                          // seconds between two of them; how long one lasts; from one breath to the next
const BENDS = 0.38, SINKS = 0.13;                                            // how much larger it is when he bends over it, how much lower, in heights of the screen
const WITH = { pane: ['pane_low', 'pane_gives'].flatMap((n) => [`scene_${n}`, `scene_${n}_map`]), slump: ['scene_slump_read', 'scene_slump_read_map'], lac: ['held_hand', 'scene_calm', 'scene_calm_map'], eyering: ['held_hand'], pool: ['held_hand'], mud: ['held_hand', 'held_ring', 'scene_mud_2'], gift: ['scene_gone', 'scene_gone_map'], guard: ['held_hand', 'scene_fallen', 'scene_fallen_map'], flame: ['held_hand'], sewn: ['scene_scream', 'scene_scream_map'], wake: ['held_hand', 'scene_bare', 'scene_bare_map'], bird: ['held_hand', 'held_bird', 'held_feather', 'scene_bird_2'], bones: ['held_hand', 'held_third', 'scene_stare', 'scene_stare_map'], roots: ['held_hand', 'held_palm', 'large/flask', 'scene_freed', 'scene_freed_map'], coach: ['held_palm', 'large/herbs', 'scene_coach_2'], veil: ['held_hand', 'scene_veil_2'], wall: ['held_hand', 'scene_open', 'scene_open_map'], sews: ['held_hand'], graves: ['held_palm', 'large/purse'], cradle: ['held_hand', 'held_stone', 'scene_turned', 'scene_turned_map'], dog: ['held_hand', 'scene_dog_up', 'scene_dog_up_map'] };      // what is held in front of a painting, or comes after it, and has to be there as soon as it is
const EASES = 2.4, COUNTS = 6;                                               // how fast what moves calms down; a finger that counts: so many beats, and the last of them it waits
const STILL = [0, 0, 1];
const GOES = 9;                                                              // seconds in which somebody who walks away gets as small as he will be
const LOOKS = [0.5, 2.1], TURNS = 0.085, MANY = 9, STITCHES = 5;                             // seconds between two looks of a bird; how long its head needs; how many things can roll at once; how many stitches a cut needs
// x, y: its middle, from the middle of the screen and from its top. tall. turn: to the right, radians. All in heights of the screen.  line: how high the water stands, side: what is under it, 1 above the line (a hand that reaches out), -1 below it (what hangs)
// round: how thick it is where it goes in, and how far from its middle that is: the water goes round it.  wet: how much of it has gone black, from the end that went in first.  light.  sway: how far its hem moves
// n, of: which picture of how many, side by side (below zero: seen from the other side).  casts: how dark its shadow is
const HOLD = { x: 0, y: 0.5, tall: 0, turn: 0, line: null, side: 1, round: [0, 0.07], wet: 0, light: 1, sway: 0, n: 0, of: 1, casts: 1, there: 1, shines: 0, gleam: 0 };
// A painting is printed in dots a little larger than those of the words, and in four inks that are far from each other, like the engravings: one has to see that it is a print, and never take it for a photograph.
// BROAD: how large a dot is, css px. TONE, GIVES: the four, and the light each of them gives. WAS: the light of the five of the Lady (vapour.js), a painting stays as light as it would be in those. LESS: a little darker than that, there are dots even in what is lit the most.
const BROAD = 1.6, broad = () => Math.max(grid.k, Math.round(BROAD * grid.dpr));
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t);

const TEXT = /* glsl */`
// Which size of the painting is read, 1024 high: a little sharper than its dots are, the screen hides what that costs.
#define FAR max(0., log2(724. / uFit.z))
uniform sampler2D uScene, uParts; uniform vec3 uFit; uniform float uWide;     // the painting | what moves in it, two cells | where its left top corner is, how tall it is, in dots | its width for a height of one
uniform vec4 uGo, uLamp;                                                     // how much has come out of the dark, how far his lids are down, how dark it is where things lie, 1 when the night begins beside it | the flame: where, how large, how strong it is now
uniform vec4 uS0, uS1, uS2, uE0, uE1, uBreath; uniform vec2 uLean;             // from where it hangs, how far it is turned, how large it is | an eye | his chest: where, how full it is, how far that lifts his head | how far one leans
const vec3 TONE[4] = vec3[4](INK[0], vec3(34., 55., 53.) / 255., vec3(102., 128., 116.) / 255., vec3(236., 230., 208.) / 255.);
const float GIVES[4] = float[4](.0012, .0293, .1981, .7954), WAS[5] = float[5](.0012, .0239, .1647, .584, .9042), LESS = .85;
void prints(vec2 p, float v) {
  float t = clamp(v, 0., 1.) * 4.; int i = int(min(t, 3.)); float l = mix(WAS[i], WAS[i + 1], t - float(i)) * LESS; int n = l < GIVES[1] ? 0 : l < GIVES[2] ? 1 : 2; ivec2 c = ivec2(p) & 3;
  o = vec4(TONE[n + int(step((SCREEN[c.y * 4 + c.x] + .5) / 16., (l - GIVES[n]) / (GIVES[n + 1] - GIVES[n])))], 1.);
}
vec3 part(vec2 w, float n) { return textureLod(uParts, vec2((clamp(w.x, .008, .992) + n) * .5, clamp(w.y, .004, .996)), 0.).rgb; }
vec2 swing(vec2 w, vec4 s, float k) { vec2 r = (w - s.xy) * vec2(uWide, 1.); float a = s.z * k, c = cos(a), d = sin(a); return s.xy + vec2(c * r.x + d * r.y, c * r.y - d * r.x) / vec2(uWide, 1.) / mix(1., s.w, k); }
float seen(vec2 w) { return textureLod(uScene, w, FAR).r; }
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
#ifdef DROPS
// A cloth that is pulled off. Its upper edge comes down, one side before the other, and what was behind it is there. k: how much of this point belongs to it.
float closes(vec2 w, float k) {
  float c = uFold.x, l = FAR; if (c <= 0.) return textureLod(uScene, clamp(w, .002, .998), l).r; float after = textureLod(uAfter, clamp(w, .002, .998), l).r, e = clamp(c * 1.7 - (w.x - .24) * 1.1, 0., 1.); e *= e;
  vec2 p = w; p.x += (mist(vec2(w.y * 2.6 - c * 1.7, 1.3)) - .5) * .16 * e * (1. - e) * 4.; float up = uFold.y - w.y; if (up > 0.) { p.y = uFold.y - up / mix(1., uFold.z, e); k = smoothstep(.35, .6, part(p, 1.).b) * step(0., p.y); }
  return mix(after, textureLod(uScene, clamp(p, .002, .998), l).r * (1. - .30 * e), k * smoothstep(1., .92, c));
}
#else
// k: how much of this point belongs to what closes. The open one shrinks towards that line, the closed one was longer than it is: they meet halfway, and one eats into the other.
float closes(vec2 w, float k) {
  float c = uFold.x, y = uFold.y - w.y, l = FAR, n = mist(w * vec2(2.7, 4.1)) * .34; vec2 p = w, q = w; if (y > 0.) { p.y = uFold.y - y / mix(1., mix(1., uFold.z, c), k); q.y = uFold.y - y / mix(1., mix(uFold.w, 1., c), k); }
  return mix(textureLod(uScene, clamp(p, .002, .998), l).r, textureLod(uAfter, clamp(q, .002, .998), l).r, smoothstep(.20 + n, .46 + n, c));
}
#endif
#endif
#ifdef DUST
uniform vec4 uDust; uniform vec2 uShook;                                     // the wall it runs down on: two corners | seconds since somebody has struck it, how hard
// Threads of it, each from one of the joints, and each a little later than the others.
float runs(vec2 w) {
  vec2 u = (w - uDust.xy) / (uDust.zw - uDust.xy); float v = 0.; if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.04 || uShook.x > 3.4) return 0.;
  for (int j = 0; j < 2; j++) {
    float z = float(j), n = 15. + z * 11., id = floor(u.x * n + z * .5), r = dice(vec2(id, 3. + z)), s = uShook.x - r * .35; if (dice(vec2(id, 7. + z)) > .30 + .55 * uShook.y || s <= 0.) continue;
    float top = floor(dice(vec2(id, 11. + z)) * 8.) / 10., y = u.y - top, fall = s * .22 + s * s * .50, x = fract(u.x * n + z * .5) - .5 + (mist(vec2(u.y * 2.3, id * .37)) - .5) * .9;
    v += smoothstep(.34, .06, abs(x)) * smoothstep(0., .015, y) * smoothstep(fall, fall * .86, y) * smoothstep(fall - .10 - s * .5, fall, y) * (.30 + .70 * dice(floor(vec2(u.x * 210., u.y * 150. - s * 40.))));
  }
  return v * (.35 + .65 * uShook.y) * exp(-uShook.x * .95);
}
#endif
#ifdef LOOKS
uniform float uLook;
#endif
vec2 turned(vec2 r) { r.x *= uWide; return mat2(cos(TILT), -sin(TILT), sin(TILT), cos(TILT)) * r; }                    // from the middle of an eye, in heights, along a face that leans to one side
float shuts(vec2 w, vec4 e, float v) {                                       // the lid comes down over the eye, and what one sees is the skin above it
  vec2 r = turned(w - e.xy) / vec2(e.z * uWide, e.w); float in_ = smoothstep(1.35, 1.05, length(r)) * step(.02, uGo.y); if (in_ <= 0.) return v; float edge = mix(-1.5, .95, uGo.y) - .30 * r.x * r.x, skin = seen(e.xy + vec2(r.x * e.z, e.w * (1.9 + .35 * r.y))) * .72;
  return mix(v, mix(skin, .06, smoothstep(.45, .15, abs(r.y - edge))), in_ * smoothstep(.12, -.12, r.y - edge));
}
#ifdef DIES
uniform vec4 uFire; uniform vec3 uGoes;                                      // how much of it is left | where the wick is | seconds since it went out. How far it has been taken from there, and how much of it
#endif
#ifdef WICK
uniform vec4 uWick, uTwig; uniform vec3 uSheet; uniform float uEmber;         // where it is, how much of it burns, seconds since it went out | a twig, from his fingers to its point, from the left and the top, in heights of the screen; its flame | a cloth: from where it hangs, how far it falls to both sides
#endif
#if defined(DIES) || defined(WICK)
// A thread that goes straight up, and then does not know where to go. The wick stays red for a while. r: from the wick.
float thread(vec2 r, float since) {
  if (since <= 0.) return 0.; r.x *= uWide; float h = -r.y, top = .30 * (1. - exp(-since * .9)), x = r.x + (mist(vec2(h * 2.6 - uT * .16, uT * .05)) - .5) * h * .62, wide = .0016 + .034 * h;
  return smoothstep(.0, .006, h) * smoothstep(top, top * .45, h) * exp(-x * x / (wide * wide)) * (.52 - .9 * h) * smoothstep(9., 2., since) + exp(-dot(r, r) * 90000.) * .9 * smoothstep(5., .5, since);
}
// A small flame, tall in heights of the painting: narrow at its foot, and its point does not know where to go. r: from the wick.
float flame(vec2 r, float tall) {
  if (tall < .004) return 0.; r.x *= uWide; float h = -r.y / tall, x = r.x / tall - (mist(vec2(uT * .62, h * .55)) - .5) * .80 * h * h - sin(uT * 6.3 - h * 3.6) * .035 * h; if (h < -.04 || h > 1.02) return 0.;
  float wide = .44 * pow(clamp(h + .04, 0., 1.), .55) * pow(clamp(1.02 - h, 0., 1.), 1.45), core = smoothstep(.16, .02, length(vec2(x * 1.5, h - .10))); return (1. - smoothstep(wide * .62, wide + .004, abs(x))) * (1. - .50 * core);
}
#endif
#ifdef WICK
// A twig between two of his fingers: thinner towards its point, and black where it has burnt.
void twig(vec2 z, inout float v) {
  vec2 d = uTwig.zw - uTwig.xy, r = z - uTwig.xy; float l = length(d); if (l < .01) return; float u = dot(r, d) / (l * l), off = (r.x * d.y - r.y * d.x) / l + (sin(u * 5. + .6) * .0016 + sin(u * 13.) * .0006), wide = mix(.0050, .0030, u); if (u < 0. || u > 1. || abs(off) > wide * 2.4) return;
  float k = smoothstep(wide + .0008, wide - .0004, abs(off)); v = mix(v * mix(1., .5, smoothstep(wide * 2.4, wide, abs(off))), mix(.20 + .46 * smoothstep(.2, .9, off / wide) + .14 * step(.55, mist(vec2(u * 3.1, .3))), .04, smoothstep(.80, .92, u)), k);
}
// Linen that hangs from his fingers: its folds come together there, and it is broader the lower it hangs.
void sheet(vec2 z, inout float v) {
  if (uSheet.y > 1.2) return; vec2 r = z - uSheet.xy; float far = length(r), a = atan(r.x, max(r.y, .001)), hem = abs(r.x) * uSheet.z + (mist(vec2(r.x * 1.7, uT * .22)) - .5) * .05 * smoothstep(0., .2, far) - r.y; v *= 1. - .7 * smoothstep(.10, 0., hem) * step(0., hem); if (hem > 0.) return;
  float fold = a * 9. + 2.6 * mist(vec2(a * .7 + .3, far * .55 - uT * .05)), ridge = .5 + .5 * sin(fold * 1.9), fine = .5 + .5 * sin(fold * 5.3 + far * 6.);
  v = .13 + .50 * pow(ridge, 1.5) + .12 * fine * ridge + (mist(vec2(fold * .83, far * 1.7)) - .5) * .34 + (mist(vec2(fold * 3.1, far * 2.9 + .3)) - .5) * .20; v = mix(clamp(v, .04, .80), .78, smoothstep(.010, .002, -hem) * .8) * mix(1., .66, smoothstep(.25, 1., far));
}
#endif
#ifdef THROWS
uniform vec4 uThing[MANY], uTurn[MANY], uLies[MANY]; uniform float uBehind;   // where its middle is, how large it is, what it is | how it is turned | its shadow: where, how broad, how dark | 1: what is held in front of it stands behind whatever is near in the painting
vec3 spun(vec4 q, vec3 p) { return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
// A bone out of an ankle, with its four corners and its hollow side. Or a coin, that is not quite round any more.
float body(vec3 p, float kind) {
  if (kind > 1.5 && kind < 2.5) { vec2 d = vec2(length(p.xy) - .92 - .03 * sin(atan(p.y, p.x) * 3.), abs(p.z) - .07); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - .02 + .03 * smoothstep(.62, .56, length(p.xy)); }
  vec3 a = abs(p), c = a - vec3(.56, .27, .05); float ends = length(c * vec3(1., 1., .82)) - .37, waist = length(max(a - vec3(.42, .22, .14), 0.)) - .13, h = clamp(.5 + .5 * (waist - ends) / .22, 0., 1.), d = mix(waist, ends, h) - .22 * h * (1. - h); return max(d, .34 - length(p - vec3(.02, 0., .52)));
}
void things(vec2 q, inout float v) {
  for (int i = 0; i < MANY; i++) { vec4 m = uLies[i]; if (m.w <= 0.) continue; vec2 r = (q - m.xy) / m.z; r.y *= 2.3; v *= 1. - m.w * smoothstep(1.35, .35, length(r)); }
  for (int i = 0; i < MANY; i++) {
    vec4 m = uThing[i]; if (m.w < .5) continue; vec2 r = (q - m.xy) / m.z; r.y = -r.y; if (max(abs(r.x), abs(r.y)) > 1.15) continue; vec4 k = vec4(-uTurn[i].xyz, uTurn[i].w); vec3 p = vec3(r, 1.2), n; float d = 1., gone = 0.;
    for (int j = 0; j < 20; j++) { d = body(spun(k, p), m.w); if (d < .012) break; p.z -= d * .9; gone += d; if (p.z < -1.2) break; } if (d > .03) continue;
    vec2 e = vec2(.03, 0.); n = normalize(vec3(body(spun(k, p + e.xyy), m.w) - body(spun(k, p - e.xyy), m.w), body(spun(k, p + e.yxy), m.w) - body(spun(k, p - e.yxy), m.w), body(spun(k, p + e.yyx), m.w) - body(spun(k, p - e.yyx), m.w)));
    vec2 to = (uLamp.xy * vec2(uWide, 1.) - m.xy) * vec2(1., -1.); vec3 light = normalize(vec3(to / max(length(to), .02), .62)); float lit = max(dot(n, light), 0.), rim = pow(1. - max(n.z, 0.), 2.2) * smoothstep(-.1, .7, dot(n.xy, normalize(to + .0001)));
    float t = m.w > 2.5 ? .03 + .26 * lit * lit + .55 * rim : m.w > 1.5 ? .12 + .52 * lit + .40 * rim + .25 * pow(max(dot(reflect(-light, n), vec3(0., 0., 1.)), 0.), 9.) : .13 + .66 * lit + .42 * rim; if (m.w > 1.5 && m.w < 2.5) { vec3 c = spun(k, p); float far = length(c.xy), worn = .55 * smoothstep(.10, .04, abs(far - .70)) + .75 * smoothstep(.14, .07, abs(c.x)) * step(abs(c.y + .02), .46) + .6 * smoothstep(.12, .06, abs(c.y - .22)) * step(abs(c.x), .26); t *= 1. - min(worn, .85) * step(.05, abs(c.z)) * step(abs(c.z), .2); }
    v = mix(t * (.86 + .14 * uLamp.w), .02, smoothstep(.25, .05, n.z) * .75 * (1. - rim));
  }
}
#endif
#ifdef SEWS
uniform vec4 uYarn, uSlack, uSeam; uniform vec2 uCut;                         // a thread, from where to where, in heights of the screen | how far it hangs through, how much thicker it is at its end, how much of it there is, how far it shivers | a cut, from where to where | how far it is open, how many stitches there are
float across(vec2 z, vec4 s, out float u, out float l) { vec2 d = s.zw - s.xy, r = z - s.xy; l = max(length(d), .001); u = dot(r, d) / (l * l); return (r.x * d.y - r.y * d.x) / l; }
// It hangs lower towards its lower end. Pulled tight, it shivers.
void yarn(vec2 z, inout float v) {
  if (uSlack.z <= 0.) return; float u, l, off = across(z, uYarn, u, l); if (u < -.02 || u > 1.02) return; float k = clamp(u, 0., 1.), sag = 4. * k * (1. - k) * (.62 + .76 * k), down = uYarn.z >= uYarn.x ? 1. : -1.;
  float at = -down * uSlack.x * sag + uSlack.w * sin(uT * 74.) * sin(k * 9.42) + uSlack.x * .10 * sin(k * 11. + uT * 1.3) * sag, slope = uSlack.x * 4. * (1. - 2. * k) / l, far = abs(off - at) / sqrt(1. + slope * slope), wide = max(.62 / uSize.y, .00085 * mix(1., uSlack.y, k * k));
  v *= 1. - .45 * smoothstep(wide * 5., wide, far) * uSlack.z; v = mix(v, .86 + .14 * mist(vec2(k * l * 60., 1.)), smoothstep(wide + .7 / uSize.y, wide, far) * step(0., u) * step(u, uSlack.z));
}
// A cut, and what closes it, one stitch after the other.
void seam(vec2 z, inout float v) {
  float u, l, off = across(z, uSeam, u, l); if (l < .01 || abs(off) > .03 || u < -.05 || u > 1.05) return; off += (mist(vec2(u * .9, 2.7)) - .5) * .012 * smoothstep(0., .3, u) * smoothstep(1., .7, u); float n = STITCHES, done = uCut.y;
  float k = clamp(u, 0., 1.), open = uCut.x * smoothstep(-.10, .08, k - done / n) * sqrt(4. * k * (1. - k)), wide = (.0009 + .0056 * open * (.86 + .28 * mist(vec2(u * 3.3, 5.1)))) * smoothstep(-.01, .04, u) * smoothstep(1.01, .96, u), in_ = smoothstep(wide + .0010, wide - .0004, abs(off)); v = mix(v, max(v, .92), smoothstep(wide + .0034, wide + .0012, abs(off)) * step(off, 0.) * .8 * open);
  v = mix(v, .02 + .20 * open * smoothstep(.2, .9, off / wide), in_); float id = floor(u * n), f = (fract(u * n) - .5) / n * l - off * (.22 + .5 * (dice(vec2(id, 4.)) - .5)); if (id >= done || id < 0. || id >= n) return; float s = smoothstep(.0098, .0086, abs(off)); v = mix(v, .05, smoothstep(.0030, .0018, abs(f - .0009)) * s); v = mix(v, .98, smoothstep(.0014, .0006, abs(f)) * smoothstep(.0090, .0080, abs(off)));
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
#ifdef THROWS
#define HIDES 0.
#else
#define HIDES front
#endif
uniform sampler2D uHeld0, uHeld1; uniform vec4 uHold0, uHold1, uWet0, uWet1; uniform vec2 uSway, uMeet0, uMeet1; uniform vec3 uCell0, uCell1; uniform vec4 uThere;      // tones above, shape below | its middle, its height, how far it is turned | the water, which side of it is under, how black it is, its light | where it goes in: from the left, half as wide as it is | how much of each is there, how much the upper one shines, where the light goes across it
void holds(sampler2D m, vec4 at, vec4 wet, vec2 meet, vec3 cell, float sway, float over_, vec2 shine, inout float v) {
  if (at.z < .002 || over_ > .98) return; float many = abs(cell.y); vec2 size = vec2(textureSize(m, 0)) / vec2(many, 1.), z = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uSize.y, r = z - at.xy; float wide = size.x * 2. / size.y, c = cos(at.w), s = sin(at.w), lod = max(0., log2(size.y * .5 / (at.z * uSize.y)));
  r = vec2(c * r.x + s * r.y, c * r.y - s * r.x) / at.z; r.x += sway * (.3 + r.y) * sin(r.y * 7. - uT * 1.9 + r.x * 3.); if (cell.y < 0.) r.x = -r.x; vec2 u = vec2(r.x / wide + .5, r.y + .5), h = u - vec2(.055 / wide, .035) * min(1., .24 / at.z);
  float off = (z.x - meet.x) / meet.y, bow = sqrt(max(0., 1. - off * off)), line = wet.x + bow * meet.y * .34 + (mist(vec2(z.x * 1.9, uT * .10)) - .5) * .010, over = (z.y - line) * wet.y;      // one sees the near side of it: the water goes round
  if (over > -.02 && abs(h.x - .5) < .6 && abs(h.y - .5) < .52) v *= 1. - .62 * cell.z * (1. - over_) * textureLod(m, vec2((clamp(h.x, .01, .99) + cell.x) / many, (clamp(h.y, .01, .99) + 1.) * .5), lod + 3.2).r;            // its shadow
  if (abs(u.x - .5) > .494 || abs(u.y - .5) > .496 || over < 0.) return; float k = textureLod(m, vec2((u.x + cell.x) / many, (u.y + 1.) * .5), lod).r; if (k < .3) return;
  float t = textureLod(m, vec2((u.x + cell.x) / many, u.y * .5), lod).r, edge = 1. - textureLod(m, vec2((clamp(u.x - .016 / wide / at.z * .24, .01, .99) + cell.x) / many, (clamp(u.y - .012 / at.z * .24, .01, .99) + 1.) * .5), lod).r, far = wet.y > 0. ? u.y : 1. - u.y;
  float black = wet.z > 0. ? smoothstep(.02, -.02, far - wet.z - (mist(u * vec2(1.3 * wide, .5) * at.z * 2.) - .5) * .16) : 0.;                          // it climbs in what it has touched, a little higher here than there
  t = mix(t, t * t * .34 + smoothstep(.74, 1., t) * .20 + smoothstep(.35, .8, edge) * .46, black) * wet.w; if (shine.x > 0.) { float g = (u.x + (1. - u.y) * .5) / 1.5 - shine.y; t = mix(t, min(1., t * 1.3 + .10), shine.x * exp(-g * g * 90.)); t = max(t, shine.x * .80 * smoothstep(.40, .85, edge)); }      // light on its edge, and some that goes across it
  t = mix(t, .06, smoothstep(.016, .002, over) * .7); t = max(t, smoothstep(.0042, .0012, over) * bow * smoothstep(.46, .60, mist(vec2(z.x * 4.3, uT * .13 + 3.))) * .95);      // where it goes in, the water has an edge
  v = mix(v, t * mix(1., .40, uGo.z * smoothstep(.80, .90, z.y)), smoothstep(.35, .62, k) * (1. - over_));                                             // darker where something is written over it
}
#endif
#ifdef SMOULDERS
// What he sits on burns from within: it glows between them, smoke goes up from there behind him and a few embers with it. The wind blows to the right, as in the places (gfx/fx/fx.js). SMOULDERS: where the top of the heap is. near: how close things are.
void smoulders(vec2 p, vec2 q, float near, inout float v) {
  float up = SMOULDERS - q.y, blow = 1. + .25 * sin(uT * .31), x = q.x - max(up, 0.) * max(up, 0.) * .55 * blow - up * .16, him = smoothstep(.52, .60, near) * smoothstep(.79, .74, near);
  x += (mist(vec2(q.y * .9 + uT * .045, .37)) - .5) * .34 * smoothstep(-.05, .45, up);
  float wide = mist(vec2(x * 1.7 + .13, q.y * .30 + uT * .026)), thin = mist(vec2(x * 4.6 - uT * .006, q.y * .85 + uT * .070)), s = smoothstep(.44, .60, wide * .55 + thin * .45 + .05 * smoothstep(.4, 0., up)) * smoothstep(-.07, .05, up) * smoothstep(.74, .10, up);
  v = mix(v, .46 + .34 * smoothstep(.4, .7, thin), s * mix(.66, .13, him));
  float in_ = smoothstep(.77, .80, near) * smoothstep(-.02, -.10, up), beat = .55 + .45 * sin(uT * .9 + mist(q * .6) * 14.); v += in_ * smoothstep(.16, .02, v) * smoothstep(.50, .66, mist(q * vec2(1.7, 2.3) + vec2(0., uT * .006))) * .42 * beat;
  for (int j = 0; j < 2; j++) {
    float z = float(j) * 9., c = 46. + 22. * float(j), t = uT * (.75 + .25 * float(j)); vec2 g = p + vec2(sin(uT * .8 + z + p.y * .02) * 5. - t * 15. * blow, t * 27.), id = floor(g / c), h = g - id * c - (vec2(dice(id + z), dice(id + z + 31.)) * .8 + .1) * c; if (dice(id + z + 57.) > .85) continue;
    if (max(abs(h.x), abs(h.y)) < 1. + .5 * float(j)) v = max(v, .98 * smoothstep(-.24, -.04, up) * smoothstep(.70, .15, up) * smoothstep(-.3, .3, sin(uT * (2. + dice(id) * 3.) + dice(id + 5.) * 40.)) * mix(1., .55, him));
  }
}
#endif
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), q = (p - uFit.xy) / uFit.z, w = vec2(q.x / uWide, q.y); float t = uT;
  vec2 lean = uLean / vec2(uWide, 1.); w -= lean * (part(w - lean * part(w, 1.).g, 1.).g - .5);            // what is near moves more than what is far
#ifdef DREAM
  // Whatever is white in it is not quite still, as if one saw it through water. Where its light comes from, nothing moves.
  { float white = smoothstep(.16, .55, textureLod(uScene, w, 4.).r), far = smoothstep(.05, .20, length((w - uLamp.xy) * vec2(uWide, 1.))); vec2 g = turn(q * .7 + vec2(-t * .021, t * .013)) * .65 + turn(q * 1.9 + vec2(.3 - t * .034, .1)) * .35; w += g * vec2(1. / uWide, 1.) * DREAM * (.18 + .82 * white) * far; }
#endif
  vec3 a = part(w, 0.), b = part(w, 1.); float front = 0.;
#ifdef POOL
  float v = seen(clamp(w, .002, .998)), d = length((q - uLamp.xy * vec2(uWide, 1.)) * vec2(1., .82)); if (a.r > .004) v = mix(v, water(w), a.r);
  v *= (1. + .45 * uLamp.w * exp(-d * d * 22.)) * mix(1., .30, smoothstep(.22, .72, d));                                                           // it has no light of its own: the sky is in it, and on its shore
#else
#ifdef FOLD
  float hand = b.b; w.y += b.r * uBreath.z * .0032; w = swing(w, uS0, a.r); w = swing(w, uS1, a.g);
#ifdef DROPS
  w.x -= (w.x - uBreath.x) * b.r * uBreath.z * .030;                                  // somebody breathes behind it: the cloth swells, and comes back
#endif
#ifdef GRIPS
  front = a.b * smoothstep(.42, .62, uFold.x);
#else
  w = swing(w, uS2, a.b);
#endif
#else
  w.y += (b.b * uBreath.w + b.r * uBreath.z * .0032); w.x -= (w.x - uBreath.x) * b.r * uBreath.z * .014;
  w = swing(w, uS0, a.r); w = swing(w, uS1, a.g);
#ifdef FLAMES
  w += a.b * vec2((mist(vec2(t * .50, w.x * 1.7 + w.y * .9)) - .5) * .046 + sin(t * 6.1 + w.x * 46. - w.y * 60.) * .0034, (mist(vec2(w.x * 1.3 + .4, t * .62)) - .5) * .018);      // each of them has its own wind
#else
  w = swing(w, uS2, a.b);
#endif
#endif
  float flare = 0.;
#ifdef COLD
  // No flame: a sky without a moon, and what little mist there is goes past behind everything.
#ifdef FOLD
  float v = closes(w, hand);
#ifdef LOOKS
  if (a.r > .004 && uLook < .98) v = mix(v, closes(vec2(uS0.x + (w.x - uS0.x) / (abs(uLook) < .14 ? .14 : uLook), w.y), hand), smoothstep(.1, .5, a.r));      // it turns its head: thin for a moment, and then the other eye
#endif
#else
  float v = seen(clamp(w, .002, .998));
#endif
  v = shuts(w, uE0, v); v = shuts(w, uE1, v); float d = length((q - uLamp.xy * vec2(uWide, 1.)) * vec2(1., .82)), lit = uLamp.w;
  v *= (1. + (lit - 1.) * smoothstep(1.05, .05, d)) * mix(1., NIGHT, smoothstep(.14, .74, d)); v += smoothstep(.55, .15, b.g) * smoothstep(.72, .30, q.y) * smoke(q * vec2(.8, 1.2) + .2) * .15;
#else
  vec2 f = (w - uLamp.xy) * vec2(uWide, 1.) / uLamp.z; float at_ = smoothstep(1.5, .5, length(f * vec2(2.2, 1.))), up = smoothstep(.5, -.9, f.y);                                  // the flame leans, and its point more than its foot
  w += vec2((mist(vec2(t * .55, .31)) - .5) * .030 + sin(t * 6.1 + f.y * 2.4) * .0022, (mist(vec2(.7, t * .8)) - .5) * .010) * at_ * up;
  float v = seen(clamp(w, .002, .998)); v = shuts(w, uE0, v); v = shuts(w, uE1, v);
  float d = length((q - uLamp.xy * vec2(uWide, 1.)) * vec2(1., .82)), lit = uLamp.w, fire = 1.;
#ifdef DIES
  fire = uFire.x; float low = 1. - fire * (1. - uGoes.z); f = (w - uFire.yz) * vec2(uWide, 1.) / uLamp.z; at_ = smoothstep(1.25, .7, length((f + vec2(0., .85)) * vec2(1.9, 1.)));            // without it there is hardly anything to be seen: his face, a little
  v = mix(v, seen(clamp(w + vec2(.075, -.01), .002, .998)) * .5, at_ * smoothstep(.55, 1., low)); v *= mix(1., mix(.46, .15, smoothstep(.02, .36, abs(q.y - .22))), 1. - fire); lit = mix(1., lit, fire);
  v *= mix(1., .36 + .44 * exp(-d * d * 30.), uGoes.z); flare = flame(w - uGoes.xy - uFire.yz, .092 * smoothstep(0., .9, uGoes.z)) * fire;          // somebody else has it: it is on his fingers, and what it does not reach any more is dark
#endif
  v *= 1. + (lit - 1.) * smoothstep(1.05, .05, d);
#ifndef FLAMES
  v += (exp(-d * d * 150.) * .20 * (1. - at_ * .6) + exp(-d * d * 14.) * .045) * lit * fire;
#endif
#ifdef DIES
  v += thread(w - uFire.yz, uFire.w);
#endif
#ifdef WICK
  vec2 from = w - uWick.xy; float e = length(from * vec2(uWide, 1.) + vec2(0., .014)); v *= mix(1. - .50 * smoothstep(.40, .04, e), 1. + .16 * exp(-e * e * 30.), uWick.z); v += thread(from, uWick.w); v = min(v, mix(1., mix(.70, .58, smoothstep(.030, .012, e)), uWick.z * exp(-e * e * 26.))); v = max(v, flame(from, .046 * uWick.z));
#endif
#ifdef DUST
  v += runs(w) * .62;
#endif
#ifdef THROWS
  things(q, v); front = uBehind * smoothstep(.20, .42, b.g);
#endif
#endif
#endif
#ifdef SMOULDERS
  smoulders(p, q, b.g, v);
#endif
  v *= mix(1., .50 + .20 * smoothstep(.30, .52, abs(w.x - .5)), uGo.z * smoothstep(LIES, LIES + .095, w.y));       // where things are laid down the cloth is darker, so that one sees them
  v *= smoothstep(1.02, .86, p.y / uSize.y) * .55 + .45; v *= mix(1., smoothstep(0., .11, min(q.x, uWide - q.x) + (mist(q * 2.1) - .5) * .05), uGo.w);
#ifdef RAISED
  v *= smoothstep(1., .80, q.y + (mist(q * 2.1) - .5) * .10);                 // it ends above the foot of the screen, in the dark
#endif
#if !defined(POOL) && !defined(COLD)
  for (int j = 0; j < 2; j++) {                                              // dust, in the light of the flame
    float c = 58. + 20. * float(j), z = float(j) * 9.; vec2 g = p + vec2(sin(t * .19 + z) * 7. - t * 2.2, t * (2.6 + float(j))), id = floor(g / c), h = g - id * c - (vec2(dice(id + z), dice(id + z + 31.)) * .8 + .1) * c;
    if (max(abs(h.x), abs(h.y)) < .5) v += .42 * fire * smoothstep(.75, .1, d) * smoothstep(.2, .95, sin(t * (.3 + dice(id) * .4) + dice(id + 5.) * 40.));
  }
#endif
  float k = uGo.x * 1.75 - d - (curls(q * 1.3 + vec2(0., t * .02)) - .5) * .42; v *= smoothstep(-.02, .26, k); if (q.x < 0. || q.x > uWide || q.y < 0. || q.y > 1.) v = 0.;
#ifdef WICK
  vec2 z = p / uSize.y; sheet(z, v); twig(z, v); if (uEmber > 0.) { vec2 r = (z - uTwig.zw) * vec2(1. / uWide, 1.); flare = flame(r, .034 * uEmber); v += exp(-dot(z - uTwig.zw + vec2(0., .012), z - uTwig.zw + vec2(0., .012)) * 700.) * .22 * uEmber; }
#endif
#ifdef HELD
  holds(uHeld1, uHold1, uWet1, uMeet1, uCell1, uSway.y, 1. - (1. - front) * uThere.y, vec2(0.), v); holds(uHeld0, uHold0, uWet0, uMeet0, uCell0, uSway.x, 1. - (1. - HIDES) * uThere.x, uThere.zw, v);
#endif
#ifdef DIES
  v = max(v, flare * smoothstep(0., .3, uGo.x)); v += exp(-d * d * 420.) * .22 * uGoes.z * fire * smoothstep(0., .3, uGo.x) * lit;
#endif
#ifdef WICK
  v = max(v, flare);
#endif
#ifdef SEWS
  { vec2 z = p / uSize.y; float lit_ = smoothstep(.0, .3, uGo.x); seam(z, v); float w_ = v; yarn(z, w_); v = mix(v, w_, lit_); }
#endif
#ifdef COVERS
  covers(p, v);
#endif
  prints(p, v);
}`;

// Only what there is in a painting is asked of the card.
const text = (d, held) => `${held ? '#define HELD\n' : ''}#define LIES ${(d.lies ?? 0.605).toFixed(3)}\n#define NIGHT ${(d.night ?? 0.4).toFixed(2)}\n#define TILT ${(d.tilt ?? 0).toFixed(3)}\n${d.smoulders ? `#define SMOULDERS ${d.smoulders.toFixed(3)}\n` : ''}${d.dream ? `#define DREAM ${d.dream.toFixed(4)}\n` : ''}${['pool', 'cold', 'fold', 'dies', 'covers', 'grips', 'flames', 'wick', 'throws', 'dust', 'sews', 'raised'].filter((k) => d[k]).map((k) => `#define ${k.toUpperCase()}\n`).join('')}${d.swings?.some((s) => s.looks) ? '#define LOOKS\n' : ''}${d.fold?.drops ? '#define DROPS\n' : ''}#define MANY ${MANY}\n#define STITCHES ${STITCHES}.\n${TEXT}`;

// The large engraving of a thing as something that can be held in front of a painting: what is not joined to its paper is part of it, even where it is dark.
export function engraved(img, w = img.width, h = Math.round(img.width * 1.25)) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h * 2; g.drawImage(img, 0, 0, w, h, 0, 0, w, h); const d = g.getImageData(0, 0, w, h), px = d.data, out_ = new Uint8Array(w * h), go = [], ask = (i) => { if (!out_[i] && px[i * 4] < 20) { out_[i] = 1; go.push(i); } };
  for (let x = 0; x < w; x++) { ask(x); ask((h - 1) * w + x); } for (let y = 0; y < h; y++) { ask(y * w); ask(y * w + w - 1); }
  while (go.length) { const i = go.pop(), x = i % w; if (x) ask(i - 1); if (x < w - 1) ask(i + 1); if (i >= w) ask(i - w); if (i < w * (h - 1)) ask(i + w); }
  for (let i = 0; i < w * h; i++) { const v = out_[i] ? 0 : 255; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; } g.putImageData(d, 0, h); return c;
}

export const SIDE = 0.46;                                                    // on a phone that lies on its side: how much of its width the painting has
export class Scene {
  constructor(ui, id) { this.ui = ui; this.held = []; this.vw = ui.vw; this.vh = Math.max(ui.vh, 1); this.mid = ui.vw / 2; this.left = 0; this.is(id); this.turns = 0; this.bows = 0; this.heart = null; this.nears = 0; this.under = 0; this.fell = 9; this.hard = 0; this.t = Math.random() * 40; this.t0 = 0; this.come = 0; this.hush = 0; this.lids = 0; this.rush = 0; this.wide = 0.5625; this.shut = -1; this.next = 2.4; this.fire = 1; this.out = 0; this.hit = null; this.flies = null; this.cover = 0; this.wick = 0; this.twig = null; this.sheet = null; this.things = []; this.behind = 0; this.look = 1; this.breathes = 1; this.shook = [9, 0]; this.yarn = null; this.seam = null; this.glow = 1; this.goes = 0; }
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
  moves(n, k) { const o = this.a[n]; if (o) o.to = k; }
  leads(n, k) { const o = this.a[n]; if (o) o.on = o.to = k; }
  after(n, x, y) { const o = this.a[n]; if (!o) return [x, y]; const [X, Y] = o.s.by, c = Math.cos(o.a), d = Math.sin(o.a), k = o.k ?? 1, p = (x - X) * this.wide, q = y - Y; return [X + ((c * p - d * q) * k) / this.wide, Y + (d * p + c * q) * k]; }
  jolts(k = 1) { this.hit = { k, t: 0 }; }
  strikes(k = 1) { this.shook = [0, k]; this.jolts(k * 0.45); }
  looks(k, wait = 1) { const o = this.a.find((q) => q.s.looks); if (!o) return; o.side = k; o.next = wait; o.aim = (Math.random() * 2 - 1) * o.s.most * 0.4; }
  // Whoever puts something on it counts from `mid`, css px, and in heights of `vh`, from the top. That is the screen itself, except on a phone that lies on its side: there the painting is on the left (side) and goes on under the lower edge (over: how much taller than the screen it is), and the words have the right for themselves.
  // As tall as the screen. A narrow screen cuts its sides, on a wide one the night begins beside it. fits: what has to stay on the screen, from its middle, in parts of its width.
  fit({ over = this.over || 1, side = this.side || false } = {}) {
    const { ui, air } = this, { flat } = ui; this.over = over; this.side = side; const tall = Math.max(ui.vh * (flat ? over : 1), 1), w = tall * this.wide, W = flat ? Math.min(ui.vw, w * 1.24) : ui.vw;
    this.vw = W; this.vh = tall; this.left = flat ? (side ? ui.safe.l + Math.max(0, (ui.vw * SIDE - ui.safe.l - W) * 0.6) : (ui.vw - W) / 2) : 0; this.mid = this.left + W / 2; air.fit(W, tall, broad()); air.canvas.style.left = `${this.left}px`; air.canvas.style.top = 0;
    this.tall = tall; this.x = this.mid - w / 2; this.y = 0; this.beside = w * Math.min(1, this.d.travel?.[2] ?? 1, this.d.travel?.[5] ?? 1) < W - 2 ? 1 : 0; air.canvas.style.display = ''; air.canvas.style.opacity = 1; return this;
  }
  // A phone that lies on its side sees a part of it, and goes over it while one looks: from its far end to where its light is. k: 0..1, how far; near: 1, all the way. Gives back what puts it there.
  // face: how high on the screen the face of whoever is on it comes to rest (data: face, how far down the painting it is, or where from and where to when the eye travels), because something is written lower down; it comes up from a little under that.
  pans(k, near = 1, face = 0) {
    const room = this.vh - this.ui.vh; if (!(room > 1)) return ''; const up = face && this.d.face, [a, b] = [].concat(up || 0, up || 0), to = clamp(up ? ((a + (b - a) * clamp(this.goes || 0)) * this.vh - this.ui.vh * face) / room : (this.d.lamp[1] * this.vh - this.ui.vh / 2) / room), from = up ? clamp(to - 0.3) : to + ((to < 0.5 ? 1 : 0) - to) * 0.85 * near; return `translateY(${(-room * (from + (to - from) * soft(clamp(k)))).toFixed(1)}px)`;
  }
  // How much nearer one has come, and what that does to a point of it.
  get zoom() { return this.trip[2] * (1 + NEARER * soft(clamp(this.t0 / SLOW))) * (1 + BENDS * this.nears) * (1 + 0.012 * this.shock); }
  // From one place of the painting to another: [x, y, how near], in heights of it.
  get trip() { const a = this.d.travel, k = this.goes; return a ? [0, 1, 2].map((i) => a[i] + (a[i + 3] - a[i]) * k) : STILL; }
  get shock() { const q = this.hit; return q ? q.k * Math.exp(-q.t * 8) * Math.abs(Math.sin(q.t * 34 + 0.35)) : 0; }
  // near: how near that point is, 0 to 1, like in src/data/scenes.json: it moves with it.
  at(x, y, near = 0.5) { const z = this.zoom, l = this.lean || [0, 0], [u, v] = this.trip, X = this.x + (x * this.wide + u) * this.tall, Y = this.y + (y + v) * this.tall, fx = this.mid, fy = this.y + FACE * this.tall; return { x: fx + (X - fx + l[0] * (near - 0.5) * this.tall) * z, y: fy + (Y - fy + l[1] * (near - 0.5) * this.tall) * z + SINKS * this.nears * this.tall }; }
  holds(n, what, o) { this.air.keep('uHeld' + n, what); this.held[n] = { ...HOLD, ...o }; this.text = text(this.d, true); return this.held[n]; }
  draw(dt) {
    const { air, d } = this, { dot } = air, z = this.zoom; this.t += dt; this.t0 += dt; const { t } = this;
    // What hangs has its own beat. Whatever is moved in front of it makes it swing more, for a while.
    this.rush = Math.max(0, this.rush - dt * 0.55); for (const o of this.a) { const most = ((o.s.most * Math.PI) / 180) * (o.on += (o.to - o.on) * Math.min(1, dt * EASES)); if (o.s.shakes) { o.a = most * (Math.sin(t * 39) * 0.45 + Math.sin(t * 57 + 1.3) * 0.35 + Math.sin(t * 21 + 0.7) * 0.5) * (0.6 + 0.4 * Math.sin(t * 0.9)) * (1 + 2 * this.rush); continue; } if (o.s.away) { o.a = most * Math.sin((this.t0 / o.s.beat) * 2 * Math.PI); o.k = 1 - o.s.away * (1 - Math.exp((-2.4 * this.t0) / GOES)); continue; }
      if (o.s.looks) { if ((o.next = (o.next ?? 0.9) - dt) < 0) { o.next = LOOKS[0] + Math.random() * (LOOKS[1] - LOOKS[0]); if (Math.random() < 0.6) o.side = -(o.side || 1); o.aim = (Math.random() * 2 - 1) * o.s.most; } this.look = clamp(this.look + Math.sign((o.side || 1) - this.look) * Math.min(Math.abs((o.side || 1) - this.look), (dt * 2) / TURNS), -1, 1); o.a += (((o.aim || 0) * Math.PI) / 180 - o.a) * Math.min(1, dt * 26); continue; }
      if (o.s.pulls) { o.a = most; o.k = 1 - (o.s.less || 0) * o.on; continue; } if (o.s.taps) { const u = t / o.s.beat, k = u % 1, still = Math.floor(u) % COUNTS === COUNTS - 1; o.a = still ? 0 : most * (k < 0.18 ? soft(k / 0.18) : k < 0.46 ? 1 - soft((k - 0.18) / 0.28) : 0); continue; } if (o.s.rocks) { o.a = most * Math.sin((t / o.s.beat - (o.s.late || 0)) * 2 * Math.PI); continue; }
      const w = (2 * Math.PI) / o.s.beat, aim = Math.sin(t * 0.21 + o.z) * 0.0025; o.v += (-(o.a - aim) * w * w - o.v * 0.28) * dt + (Math.random() - 0.5) * (0.010 + 0.09 * this.rush) * Math.sqrt(dt) * w; o.a = clamp(o.a + o.v * dt, -most, most); }
    if ((this.next -= dt) <= 0) { this.shut = 0; this.next = BLINK[0] + Math.random() * (BLINK[1] - BLINK[0]); } if (this.shut >= 0 && (this.shut += dt) > SHUT) this.shut = -1;
    this.low = (this.low || 0) + (this.lids - (this.low || 0)) * Math.min(1, dt * 9); const lids = Math.max(this.low * 0.55, this.shut >= 0 ? Math.sin((this.shut / SHUT) * Math.PI) ** 0.6 : 0);
    const fl = 1 + 0.05 * Math.sin(t * 2.3) * Math.sin(t * 1.1 + 1) + 0.04 * Math.sin(t * 5.3 + Math.sin(t * 1.7) * 2) + 0.12 * this.rush * Math.sin(t * 9), long = d.breath?.beat || BREATH, breath = d.breath?.still ? 0 : (Math.sin((t / long) * 2 * Math.PI) + 0.25 * Math.sin((t / long) * 4 * Math.PI + 1)) * 0.8 * (d.breath?.most || 1) * this.breathes; this.shook[0] += dt; this.breath = breath;
    this.lean = [0.011 * (Math.sin(t * 0.33) * 0.7 + Math.sin(t * 0.19 + 2) * 0.5), 0.0045 * Math.sin(t * 0.27 + 1)]; if (this.hit && (this.hit.t += dt) > 0.7) this.hit = null; if (this.hit) { const q = this.hit, k = q.k * Math.exp(-q.t * 8); this.lean[0] += 0.016 * k * Math.sin(q.t * 62); this.lean[1] += 0.030 * k * Math.sin(q.t * 34 + 0.35); } this.out = this.fire > 0 ? 0 : this.out + dt; const swing = (i) => { const o = this.a[i]; return o ? [...o.s.by, o.a, o.k ?? 1] : [0, 0, 0, 1]; }, eye = (i) => d.eyes?.[i] || [-9, -9, 1, 1], H = this.tall * z, a = this.at(0, 0), B = d.breath; if (d.travel) { const w = H * this.wide; if (w > this.vw) a.x = clamp(a.x, this.left + this.vw - w, this.left); a.y = d.raised ? Math.min(a.y, 0) : clamp(a.y, this.vh - H, 0); }
    if (d.pool && (this.fell += dt) > (this.quiet ||= 3.5)) { this.falls(0.22 + 0.16 * Math.random()); this.quiet = 4 + Math.random() * 4; }                         // now and then something comes up through it by itself
    air.other(this.text, { uSize: [air.w, air.h], uT: t, uFit: [(a.x - this.left) / dot, a.y / dot, H / dot], uWide: this.wide, uGo: [this.come, lids, this.hush, this.beside], uLamp: [...(this.heart || d.lamp.slice(0, 2)), d.lamp[2], (d.cold ? 1 + (fl - 1) * (d.flickers ?? 0.35) : fl) * this.glow], uS0: swing(0), uS1: swing(1), uS2: swing(2), uE0: eye(0), uE1: eye(1), uBreath: B ? [...B.by, breath, breath * 0.0011 - this.bows * 0.017] : [0.5, 0.5, 0, 0], uLean: this.lean, ...(d.fold && { uFold: [this.turns, d.fold.by, d.fold.first, d.fold.second] }), ...(d.dies && { uFire: [this.fire, ...d.dies, this.out], uGoes: this.flies || [0, 0, 0] }), ...(d.covers && { uCover: this.cover }), ...(d.wick && this.lights(dt)), ...(d.throws && this.rolls()), ...(d.sews && this.sewn()), uLook: this.look, ...(d.dust && { uDust: d.dust, uShook: this.shook }), ...(d.pool && { uPool: [...d.pool.by, d.pool.flat, d.pool.wide], uDrop: [this.fell, this.hard, this.under] }), ...(this.held.length && this.shows()) });
  }
  shows() {
    const o = {}, mid = this.vw / 2 / this.vh, at = (h) => (h ? [mid + h.x, h.y, h.tall, h.turn] : [0, 0, 0, 0]), wet = (h) => (h ? [h.line ?? (h.side > 0 ? -9 : 9), h.side, h.wet, h.light] : [0, 1, 0, 1]); for (const n of [0, 1]) { o['uHold' + n] = at(this.held[n]); o['uWet' + n] = wet(this.held[n]); const h = this.held[n] || HOLD; o['uMeet' + n] = [mid + h.x + h.round[0], h.round[1]]; } for (const n of [0, 1]) { const h = this.held[n] || HOLD; o['uCell' + n] = [h.n, h.of, h.casts]; } const [a, b] = [this.held[0] || HOLD, this.held[1] || HOLD]; o.uThere = [a.there, b.there, a.shines, a.gleam]; o.uSway = [this.held[0]?.sway || 0, this.held[1]?.sway || 0]; return o;
  }
  // It had just gone out when he came.
  lights(dt) {
    this.cold = this.wick > 0 ? 0 : (this.cold ?? 1.2) + dt; const mid = this.vw / 2 / this.vh, t = this.twig, s = this.sheet;
    return { uWick: [...this.d.wick, this.wick, this.cold], uTwig: t ? [mid + t.a[0], t.a[1], mid + t.b[0], t.b[1]] : [0, 0, 0, 0], uEmber: t?.k || 0, uSheet: s ? [mid + s[0], s[1], s[2]] : [0, 9, 0] };
  }
  sewn() {
    const mid = this.vw / 2 / this.vh, y = this.yarn, s = this.seam, line = (o) => (o ? [mid + o.a[0], o.a[1], mid + o.b[0], o.b[1]] : [0, 9, 0, 9]);
    return { uYarn: line(y), uSlack: y ? [y.slack || 0, y.broad ?? 1, y.k ?? 1, y.shivers || 0] : [0, 1, 0, 0], uSeam: line(s), uCut: s ? [s.open, s.done] : [0, 0] };
  }
  rolls() {
    const at = new Float32Array(MANY * 4), turn = new Float32Array(MANY * 4), lies = new Float32Array(MANY * 4), W = this.wide;
    this.things.slice(0, MANY).forEach((m, i) => { if (!m?.q) return; at.set([m.x * W, m.y - (m.high || 0), m.size, m.kind], i * 4); turn.set(m.q, i * 4); const h = (m.high || 0) / m.size; lies.set([m.x * W + (m.x - this.d.lamp[0]) * m.size * (0.5 + h), m.y + m.size * (m.kind === 2 ? 0.16 : 0.42), m.size * (1.1 + h * 0.25), 0.62 / (1 + h * 0.8)], i * 4); });
    return { 'uThing[0]': at, 'uTurn[0]': turn, 'uLies[0]': lies, uBehind: this.behind };
  }
  falls(k = 1) { this.fell = 0; this.hard = k; }
  leaves() { this.air.forget('uScene', 'uParts', 'uAfter', 'uHeld0', 'uHeld1'); this.canvas.remove(); }
}
