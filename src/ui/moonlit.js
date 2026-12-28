import { image } from './press.js';
import { flight as flying, FLOCK } from '../data/flight.js';

// Others in the place of the Lady (title.js), for whoever has come far. They stand in the light of the moon and keep still: a light runs along a blade now and then, there is a pale air round it, and a slow smoke at the foot of the screen.
//   guard   a young man, dead, in what is left of his armour. The Void keeps him on his feet: his face is very pale, there is a light in his white eyes, and the long sword he holds up burns with a black fire. The moon falls on him from above, on the left
//   scholar the scholar of the Void, whoever has seen everything. Nobody is as tall or as broad; his eyes are lost in the shadow of his hood, and behind him pages without number fly in the wind and turn into crows
//   noble   the noble assassin comes down the steps at night. The moon is behind a window at her back, it is dark at the top of the steps, and one hardly guesses somebody there, who is not quite made like us
// They are printed by the same press as the Lady (vapour.js). The paintings are lit again for the night by tools/ui_moonlit.py: title_<name>.webp what one sees, title_<name>_map.webp red the shape of who stands there, green the blade, blue how freely the cloth moves.
//   load(air, base)   a promise: false when there is no painting     draw(air, s)   the same s as air.lady     leave(air)     shade   how dark it is under the words: the smoke is there, and one has to see it
const vec = (a) => `vec2(${a.map((v) => v.toFixed(4)).join(', ')})`;
// moon, hilt, tip: in the painting. falls: which way the light goes. bars: 1 when it comes through a window. low: where the smoke on the ground begins. haze: how pale the air is behind who stands there. fire: 1 when the blade burns with a black fire. open: how far that fire goes to the left of the blade, and to the right: not over his face. bare: how much more of the steel one sees through it. pale: how far the white air round his face goes. eyes: those that give light. flight: 1 when pages fly behind who stands there, and turn into crows. bank: 1 when black smoke lies under the words
const text = ({ moon, hilt, tip, falls, bars, low, haze, fire = 0, open = [0.012, 0.058], bare = 0, pale = 1, flight = 0, bank = 0, eyes = [[0, -9], [0, -9]] }) => /* glsl */`
uniform sampler2D uPlate, uParts, uPages;${flight ? ` uniform vec4 uFly[${FLOCK}], uWay[${FLOCK}];` : ''} uniform vec3 uFit, uTouch; uniform vec4 uHer; uniform float uWhite, uDim, uWide;   // where the top of the painting is and how tall it is, in dots | the rest as for the Lady
const vec2 MOON = ${vec(moon)}, HILT = ${vec(hilt)}, TIP = ${vec(tip)}, FALLS = ${vec(falls)}; const float STEEL = ${hilt[0] < 0 ? '0.' : '1.'}, FLIGHT = ${flight.toFixed(2)}, BANK = ${bank.toFixed(2)}, BARS = ${bars.toFixed(2)}, LOW = ${low.toFixed(3)}, HAZE = ${haze.toFixed(3)}, FIRE = ${fire.toFixed(2)}; const vec2 OPEN = ${vec(open)}; const float BARE = ${bare.toFixed(3)}, PALE = ${pale.toFixed(2)}; const vec2 EYE = ${vec(eyes[0])}, EYE2 = ${vec(eyes[1])};
const float GLINT = 5.2, RUNS = 1.5;                                          // from one light on her blade to the next, how long it runs
float mass(vec2 q) { return mist(q) * .68 + mist(q * 2.1 + .37) * .32; }       // large and soft: no small curls
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), q = (p - uFit.xy) / uFit.z, u = vec2(.5 + q.x / uWide, q.y); float t = uT, gone = uHer.x, light = uHer.y;      // q: in heights of the painting, from the middle of its top
  float free = texture(uParts, u).b; vec2 k = q - uTouch.xy; float near = exp(-dot(k, k) * 60.) * uTouch.z;
  vec2 d = vec2(sin(q.y * 17. - t * 1.05 + q.x * 6.) * .0042 + sin(q.y * 31. - t * 1.7) * .0014, sin(q.x * 15. - t * .9) * .0022) * free * (.8 + .4 * sin(t * .31));
  vec2 w = u + d; float fine = max(0., log2(1600. / uFit.z)), v = textureLod(uPlate, w, fine * .8).r; vec3 part = textureLod(uParts, w, fine * .8).rgb; v = clamp(v + (v - textureLod(uPlate, w, fine + 1.3).r) * .55, 0., 1.);
  // where the painting ends, the night goes on
  float edge = smoothstep(.0, .30, u.x) * smoothstep(1., .72, u.x), wide = step(uFit.z * uWide, uSize.x); part *= mix(1., edge, wide); v *= mix(1., edge, wide) * step(0., u.y) * step(u.y, 1.) * smoothstep(1., .90, u.y);
  // the light of the moon comes on it, and it never stays quite the same: something passes in front of her
  float cloud = .86 + .14 * sin(t * .27) * sin(t * .11 + 1.), lit = uHer.z * cloud; vec2 m = u - MOON; m.x *= uWide; float R = length(m);
  v = v * mix(.10, 1., mix(lit, uHer.z, part.r)) * (1. + (light - .26) * .5 * (1. - part.r * step(gone, .35))) + near * .10 * v * 4.;
  // it falls through the window, down and to the right, and one sees it in the air
  vec2 r = vec2(dot(m, vec2(FALLS.y, -FALLS.x)), dot(m, FALLS)); float bars = 1. - .45 * BARS + .45 * BARS * smoothstep(.25, .75, .5 + .5 * sin(r.x / (.030 + max(r.y, 0.) * .20) * 3.1)), beam = smoothstep(.0, .10, r.y) * smoothstep(.80, .10, r.y) * smoothstep(.070 + r.y * .24, .010 + r.y * .10, abs(r.x));
  v += beam * bars * lit * (.10 + .14 * mass(q * .9 + vec2(-t * .010, t * .006))) * (1. - .70 * part.r) + exp(-R * 15.) * .10 * lit;
  if (HAZE > 0.) v += HAZE * (1. - part.r) * lit * smoothstep(.20, .75, mass(q * vec2(.8, 1.1) + vec2(-t * .007, t * .005))) * (.35 + 1.1 * exp(-R * 1.6)) * smoothstep(0., .12, p.y / uSize.y);
  // A great black fire behind him, in two rows, and the pale air it stands against. Higher on both sides of him than over his head
  if (FIRE > 0.) {
    float back = 1. - part.r, x = q.x - .015, tall = .43 + .32 * (1. - PALE) * smoothstep(.03, .15, abs(x)) + .16 * smoothstep(.05, .22, abs(x)) - .10 * smoothstep(.24, .60, abs(x)), up = (.66 - q.y) / tall;
    v += back * lit * (.01 + .21 * smoothstep(1.55, .7, up)) * (.45 + .80 * mist(q * vec2(.9, .7) + vec2(.3, t * .02)));
    for (int i = 0; i < 2; i++) {
      float I = float(i); vec2 g = vec2(q.x * (2.1 + .9 * I) + .37 * I, q.y * .60 + t * (.075 + .045 * I)); g += turn(vec2(q.x * 1.5 + .4 * I, q.y * 1.0 + t * .07)) * .060;
      float n = mist(g) * .62 + mist(g * 2.3 + .2) * .38, f = (n - mix(.16, .74, up * (1.05 + .25 * I))) * 2.2, body = smoothstep(0., .10, f);
      v = mix(v, .13 - .12 * I, body * back * (.80 + .20 * I)); v += exp(-abs(f) * 16.) * back * lit * (.16 + .24 * I) * smoothstep(1.35, .8, up);
    }
  }
  // Pages without number, torn out of black books, and the crows they turn into, the far ones first. Where each one is, and which of its pictures one sees: src/data/flight.js
${!flight ? '' : /* glsl */`  if (FLIGHT > 0.) {
    float back = 1. - part.r; v += back * lit * (.36 * smoothstep(.80, .20, q.y) + .48 * exp(-length((q - vec2(.02, .34)) * vec2(1., .8)) * 3.4)) * (.35 + .95 * mass(q * vec2(.6, .8) + vec2(-t * .008, t * .005)));
    for (int i = 0; i < ${FLOCK}; i++) {
      vec4 f = uFly[i], y = uWay[i]; vec2 r = (q - f.xy) / f.z; if (max(abs(r.x), abs(r.y)) > .70) continue; r = vec2(y.x * r.x + y.y * r.y, y.x * r.y - y.y * r.x); r.x *= y.w; if (max(abs(r.x), abs(r.y)) > .49) continue;
      vec3 l = textureLod(uPages, (vec2(mod(f.w, 8.), floor(f.w / 8.)) + r + .5) / 8., max(0., log2(128. / (f.z * uFit.z)))).rgb; float near = float(i) / ${FLOCK}., ink = step(mist(r * 1.4 + float(i) * .31) * .8 + .1, y.z), page = step(31.5, f.w);
      v = mix(v, mix(mix(l.b * .95, .12 * (1. - near) + l.g * .20 * lit, ink), (l.g - .45) * 1.5 + .40 + .20 * near, page), smoothstep(.35, .60, l.r) * back * smoothstep(.95, .70, q.y));
    }
  }
`}  // her blade: a light runs along it, from her hand to its point, and stays there for an instant
  vec2 b = TIP - HILT, h = u - HILT; b.x *= uWide; h.x *= uWide; float along = dot(h, b) / dot(b, b), run = mod(t + 2.2, GLINT) / RUNS, at = along - (run * 1.25 - .12); float spark = exp(-at * at * 150.) * step(run, 1.1);
  v += part.g * lit * (.10 + .8 * spark);
  // and a pale air all round the steel. It breathes, and the light that runs takes it along
  vec2 near2 = h - b * clamp(along, .02, 1.); float off = length(near2), aura = (exp(-off * 95.) * .46 + exp(-off * 26.) * .30) * (.82 + .18 * sin(t * 1.3)) * (.80 + .40 * mist(q * 2.2 + vec2(-t * .02, t * .03))) * (1. + .9 * spark) * lit * smoothstep(-.10, .12, along) * STEEL;
  v += aura * (1. - part.g) * (1. - .45 * part.r);
  // The black fire: it gives no light, one sees it because the air behind it is pale and its edge is torn. It keeps away from his face, and it is high above his head
  if (FIRE > 0.) {
    float x = h.x - b.x * along, a = abs(x), high = smoothstep(.50, .76, along), foot = smoothstep(-.06, .05, along), end = smoothstep(1.13, .90, along), right = smoothstep(-.012, .012, x); vec2 g = vec2(x * 3.0, q.y * .72 + t * .11 + a * 1.5); g += turn(vec2(x * 1.9 + .2, q.y * 1.2 + t * .09)) * .050;
    float n = mist(g) * .62 + mist(g * 2.3 + .31) * .38, wide = mix(mix(OPEN.x, OPEN.y, right), .088, high) * foot * end, f = (n - .30) * 1.9 - (a - .012) / max(wide, .001) * .62, body = smoothstep(.0, .10, f), torn = exp(-abs(f) * 15.) * foot * smoothstep(1.2, 1., along);
    float l = mist(vec2(x * 4.5 + .6, q.y * 1.5 + t * .12)) * .6 + mist(vec2(x * 9. + .1, q.y * 3.1 + t * .19)) * .4 + a * 7. - .10 - BARE, lick = smoothstep(.50, .54, l) * foot, lip = exp(-abs(l - .50) * 60.) * foot;      // it goes over the steel in tongues, and the steel stays white between them
    v += lit * exp(-a * 13.) * .34 * max(high, (mix(OPEN.x, OPEN.y, right) - .012) * 16.3) * (1. - body) * (.6 + .8 * mist(q * 1.3 + vec2(0., t * .03))); v = mix(v, .015, mix(body * (1. - .55 * part.r), lick * .94, part.g)); v += torn * lit * mix(.30, .60, max(high, (mix(OPEN.x, OPEN.y, right) - .012) * 17.4)) * (1. - part.g) + lip * part.g * .5 * lit;
  }
  // The light in his eyes comes out of them, and his face gives back so much of the moon that the air round it is white
  if (EYE.y > 0.) {
    vec2 e = (u - EYE) * vec2(uWide, 1.), e2 = (u - EYE2) * vec2(uWide, 1.), m2 = (e + e2) * .5 - vec2(-.004, .022); float slow = .88 + .12 * sin(t * .9), l = length(e * vec2(.62, 1.)), l2 = length(e2 * vec2(.62, 1.)), round = length(m2 * vec2(1.22, .92));
    v += (exp(-l * 95.) + exp(-l2 * 95.)) * .16 * slow * uHer.z + (exp(-l * 30.) + exp(-l2 * 30.)) * .09 * slow * uHer.z;
    v += (exp(-max(round - .125, 0.) * 15. / PALE) * .52 + exp(-max(round - .125, 0.) * 5.) * .14) * PALE * (1. - part.r * .94) * (1. - part.g) * (.80 + .35 * mist(q * 1.5 + vec2(t * .015, -t * .03))) * uHer.z;
  }
  float star = smoothstep(.80, .94, run) * smoothstep(1.36, 1.0, run) * lit; vec2 c = (q - vec2((TIP.x - .5) * uWide, TIP.y) - vec2(.0035, -.010)) * uFit.z; v += star * (exp(-abs(c.x) * .9 - abs(c.y) * .16) + exp(-abs(c.y) * .9 - abs(c.x) * .22) + .5 * exp(-dot(c, c) * .03));
  // the smoke on the ground, in front of her: it comes from both sides, in large masses, and the moon is on their backs
  float low = q.y - (LOW + .05 * sin(q.x * 5. + t * .12)); float a = mass(q * vec2(.62, 1.25) + vec2(-t * .013, t * .004)), a2 = mass(q * vec2(.95, 1.9) + vec2(t * .017, .3 + t * .003));
  float back = smoothstep(.0, .22, low + .20 + (a2 - .5) * .42), front = smoothstep(.0, .15, low + (a - .5) * .50), moonlit = exp(-pow((q.x - .05) / .30, 2.)) * lit;
  float top = clamp((a - mass(q * vec2(.62, 1.25) + vec2(-t * .013, t * .004 - .035))) * 2.2 + .5, 0., 1.);
  v = mix(v, .05 + .95 * a2 * a2 * (.35 + moonlit), back * .60 * (1. - .90 * part.g)); v = mix(v, .06 + min(.46, (.10 + 1.25 * a * top) * (.42 + .80 * moonlit)), front * .90 * (1. - .75 * part.g)); v += aura * .55 * front;
  float down = p.y / uSize.y; v *= (1. - .45 * smoothstep(.88, 1., down)) * mix(1., .34, smoothstep(.035, .06, down) * smoothstep(.158, .125, down) * step(uSize.x, uSize.y) * (1. - BANK) * (1. - .45 * part.g));
  // where a lot goes on behind it, the name has a shadow round it that deepens little by little
  if (BANK > 0.) { bool side = uSize.x > uSize.y; vec2 n = (vec2(p.x / uSize.x, down) - vec2(.5, side ? .145 : .098)) / (side ? vec2(.27, .20) : vec2(.60, .135)); float dark = length(n); v *= 1. - .58 * smoothstep(1.35, .20, dark); v = mix(v, min(v, .24 + .15 * v), smoothstep(1.05, .55, dark)); }
  if (uSize.x > uSize.y) v *= 1. - .55 * smoothstep(.52, .72, down);
  // and nearer than all the rest, at the foot of the screen, a slow smoke that turns on itself and rises. It has one light, from up there on the left
  vec2 z = q * vec2(.50, .86); z += turn(z * .50 + vec2(t * .005, -t * .008)) * .30 + turn(z * 1.15 + vec2(-t * .010, .4 - t * .013)) * .11; z += vec2(-t * .006, t * .015);
  float n = mass(z), relief = clamp((n - mass(z + vec2(-.030, -.045))) * 2.6 + .42, 0., 1.), thick = smoothstep(.34, .70, n + (down - .90) * 1.5) * smoothstep(.62, .84, down);
  v = mix(v, .03 + .80 * relief * relief * (.50 + .60 * n) * lit, thick * .88 * (1. - .6 * part.g)); v += aura * .35 * thick;
  v *= 1. - .28 * smoothstep(.62, .70, down) * smoothstep(.46, .20, abs(p.x / uSize.x - .5)) * step(uSize.x, uSize.y) * (1. - part.g);      // and so have the words, but the steel keeps its light
  // The smoke of a black fire is black: a bank of it lies in front of him, and that is where the words are. The moon is on its back only
  if (BANK > 0. && uSize.x < uSize.y) {
    float n2 = mass(q * vec2(.75, 1.3) + vec2(t * .012, t * .010)), d2 = down - .640 + (n2 - .5) * .16, in2 = smoothstep(.0, .075, d2) * smoothstep(1.02, .90, down + (n2 - .5) * .10) * mix(.72, 1., smoothstep(.50, .30, abs(p.x / uSize.x - .5)));
    v = mix(v, .035 + .10 * n2 * n2, in2 * .93); v += exp(-pow((d2 - .012) / .016, 2.)) * .20 * lit * smoothstep(.35, .7, n2);
  }
  // dust in the air: most of it where the moon goes through, some of it everywhere, and a few large flakes close to whoever looks
  for (int j = 0; j < 5; j++) {
    float J = float(j), s = j < 2 ? 26. + 12. * J : j < 4 ? 22. + 13. * J : 96., y = J * 7.; vec2 e = p + vec2(sin(t * .2 + y) * 6. - t * (1.5 + J), t * (1.4 + 1.1 * J)), id = floor(e / s), f = e - id * s - (vec2(dice(id + y), dice(id + y + 31.)) * .8 + .1) * s;
    float size = j == 4 ? 1. : .5, there = j < 2 ? beam * 1.1 : .26 + .5 * exp(-R * 3.) + aura * 1.2; if (max(abs(f.x), abs(f.y)) < size) v += there * lit * .9 * smoothstep(.1, .9, sin(t * (.25 + dice(id) * .4) + dice(id + 5.) * 40.)) * (1. - .7 * part.r * step(float(j), 3.5));
  }
  if (FIRE > 0.) for (int j = 0; j < 3; j++) {
    float J = float(j), s = 34. + 15. * J, y = 50. + J * 9.; vec2 e = p + vec2(sin(t * .7 + p.y * .03 + y) * 5., t * (9. + 6. * J)), id = floor(e / s), f = e - id * s - (vec2(dice(id + y), dice(id + y + 31.)) * .8 + .1) * s;
    if (max(abs(f.x), abs(f.y)) < (j == 2 ? 1. : .5)) v += lit * step(.45, dice(id + 3.)) * smoothstep(.0, .8, sin(t * (1. + dice(id)) + dice(id + 5.) * 40.)) * smoothstep(.72, .55, q.y) * (1. - .85 * part.r);
  }
  // he goes: the smoke rises over her, then the moon takes everything
  float up = smoothstep(0., 1., gone); if (up > 0.) v = mix(v, .16 + .5 * light * a, smoothstep(0., .30, q.y - 1.05 + up * 1.35 + (a - .5) * .5) * up);
  if (uWhite > 0.) v = mix(v, 1.05, smoothstep(-.36, .18, uWhite * 2.5 - .60 - R * 1.1 - (curls(q * 1.25 + vec2(0., t * .05)) - .5) * .62));
  ink(p, v * uDim);
}`;

// tall: how tall the painting is, in heights of the screen; flat: the same when the screen is on its side. head: where the face comes, in heights of the screen, and over: on its side. face: where it is in the painting. mid: what stands in the middle of the screen. room: how much of its width has to be seen. out: it goes on past the top of the screen, whatever the screen is. also: one more picture it needs
const home = (name, { shot, tall, flat, head, over, face, mid, room, out = false, also = null }) => {
  const TEXT = text(shot), set = shot.flight ? flying(0) : null; let wide = 0.5625;
  return {
    shade: 0.12,
    async load(air, base) {
      const [a, b, c] = await Promise.all([`title_${name}`, `title_${name}_map`, ...(also ? [also] : [])].map((n) => image(`${base}ui/${n}.webp`))); if (!a || !b || (also && !c) || !air.gl) return false;
      wide = a.width / a.height; air.keep('uPlate', a); air.keep('uParts', b, { as: air.gl.RGB8, of: air.gl.RGB }); if (c) air.keep('uPages', c, { as: air.gl.RGB8, of: air.gl.RGB }); return air.on;
    },
    // They do not come nearer by themselves as the Lady does: dot by dot, the iron would seem to crawl.
    draw(air, { t, gone = 0, light = 0.3, rise = 1, breath = 0, white = 0, dim = 1, touch = null }) {
      const side = air.w > air.h, H = side ? air.h * flat : Math.min(air.h * tall, air.w / (room * wide)), x0 = air.w / 2 + (side ? 0 : (0.5 - mid) * wide * H), high = air.h * (side ? over : head) - H * face, y0 = out ? Math.min(high, 0) : high;
      if (set) flying(t + 20, side ? 2.6 : 1, set.fly, set.way);
      air.other(TEXT, { ...(set && { 'uFly[0]': set.fly, 'uWay[0]': set.way }), uSize: [air.w, air.h], uT: t, uFit: [x0, y0, H], uTouch: touch ? [(touch[0] / air.dot - x0) / H, (touch[1] / air.dot - y0) / H, touch[2]] : [0, 0, 0], uHer: [gone, light, rise, breath], uWhite: white, uDim: dim, uWide: wide });
    },
    leave: (air) => air.forget('uPlate', 'uParts', 'uPages'),
  };
};
// room: from the point of her sword to the dark at the top of the steps
export const noble = home('noble', { shot: { moon: [0.388, 0.204], hilt: [0.289, 0.573], tip: [0.122, 0.766], falls: [0.37, 0.93], bars: 1, low: 0.7, haze: 0 }, tall: 1.1, flat: 1.9, head: 0.25, over: 0.4, face: 0.262, mid: 0.469, room: 0.745 });
// His sword is longer than the screen is high.
export const guard = home('guard', { shot: { moon: [0.02, -0.08], hilt: [0.616, 0.625], tip: [0.767, -0.03], falls: [0.45, 0.893], bars: 0, low: 0.8, haze: 0.2, fire: 1, bank: 1, eyes: [[0.463, 0.3595], [0.594, 0.3585]] }, tall: 1.02, flat: 1.75, head: 0.37, over: 0.5, face: 0.365, mid: 0.52, room: 0.8, out: true });
// The same young man, his head thrown back, his eyes turned up to where the light comes from. The blade is on his other side.
export const martyr = home('martyr', { shot: { moon: [0.02, -0.08], hilt: [0.142, 0.493], tip: [0.25, -0.03], falls: [0.45, 0.893], bars: 0, low: 0.8, haze: 0.2, fire: 1, open: [0.05, 0.034], bare: 0.075, pale: 0.6, bank: 1, eyes: [[0.476, 0.319], [0.541, 0.3265]] }, tall: 1.02, flat: 1.75, head: 0.35, over: 0.5, face: 0.345, mid: 0.415, room: 0.8, out: true });
// Higher than the screen is wide, and broader than anybody. His blade is not one: there is none.
export const scholar = home('scholar', { shot: { moon: [0.02, -0.08], hilt: [-2, 0.5], tip: [-2, 0.4], falls: [0.45, 0.893], bars: 0, low: 0.8, haze: 0, flight: 1, bank: 1 }, tall: 1.12, flat: 1.8, head: 0.335, over: 0.5, face: 0.27, mid: 0.503, room: 0.72, also: 'title_flight' });
