import { image } from './press.js';

// Another Lady in the place of the first one (title.js), for whoever has come far: the noble assassin comes down the steps at night. The moon is behind a window at her back and hardly lights her, it is all dark at the top of the steps and something hides there, a light runs along her blade now and then, and the smoke lies on the ground in front of her.
// It is printed by the same press as the Lady (vapour.js). The painting is lit again for the night by tools/ui_moonlit.py: title_noble.webp what one sees, title_noble_map.webp red her shape, green her blade, blue how freely the cloth moves.
//   load(air, base)   a promise: false when there is no painting     draw(air, s)   the same s as air.lady     leave(air)
const TEXT = /* glsl */`
uniform sampler2D uNoble, uParts; uniform vec3 uFit, uTouch; uniform vec4 uHer; uniform float uWhite, uDim, uWide;   // where the top of the painting is and how tall it is, in dots | the rest as for the Lady
const vec2 MOON = vec2(.388, .204), HILT = vec2(.289, .573), TIP = vec2(.122, .766);      // in the painting
const float GLINT = 5.2, RUNS = 1.5;                                          // from one light on her blade to the next, how long it runs
const vec2 LAIR = vec2(.760, .292); const float APART = .0150, WIDE = .0082;       // where it hides, in the painting; from the middle of its face to an eye, and how large an eye is, in heights of it
// Something stands in the dark at the top of the steps, and looks at us. One only sees its eyes: white, far too open, a very small pupil in each. It hardly ever shuts them, and its head leans to one side, slowly, then to the other.
float eyes(vec2 q, float t) {
  vec2 e = q - vec2((LAIR.x - .5) * uWide, LAIR.y) - vec2(.0022 * sin(t * .23), .0016 * sin(t * .9)); float a = .10 + .13 * sin(t * .19) * smoothstep(-.4, .6, sin(t * .083 + 1.2)), c = cos(a), s = sin(a); e = vec2(c * e.x + s * e.y, c * e.y - s * e.x);
  float n = floor(t / 6.7), b = t - n * 6.7 - 1.2 - 3.8 * dice(vec2(n, 3.)), open = smoothstep(3.4, 4.3, t) * (1. - smoothstep(.0, .07, b) * smoothstep(.30, .13, b)), side = sign(e.x); e.x = abs(e.x) - APART;
  float r = WIDE * (1. + .05 * side), px = 1. / uFit.z; vec2 f = vec2(e.x / 1.12, e.y / max(open, .02)); f.y *= mix(1.04, 1.30, step(0., f.y)); f.y += e.x * side * .10;
  float white = smoothstep(px * .6, -px * .6, length(f) - r) * step(.06, open), pupil = smoothstep(px * .5, -px * .5, length(e - vec2(-.0006 * side, .0004)) - max(r * .17, px * 1.05));
  return white * (1. - pupil) * (1. - .42 * smoothstep(.35, 1., length(f) / r) * smoothstep(-r * .6, r, -e.y) - .16 * smoothstep(.6, 1., length(f) / r));      // a little shade under the lid
}
float mass(vec2 q) { return mist(q) * .68 + mist(q * 2.1 + .37) * .32; }       // large and soft: no small curls
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), q = (p - uFit.xy) / uFit.z, u = vec2(.5 + q.x / uWide, q.y); float t = uT, gone = uHer.x, light = uHer.y;      // q: in heights of the painting, from the middle of its top
  float free = texture(uParts, u).b; vec2 k = q - uTouch.xy; float near = exp(-dot(k, k) * 60.) * uTouch.z;
  vec2 d = vec2(sin(q.y * 17. - t * 1.05 + q.x * 6.) * .0042 + sin(q.y * 31. - t * 1.7) * .0014, sin(q.x * 15. - t * .9) * .0022) * free * (.8 + .4 * sin(t * .31)); d.y += uHer.w * .0009 * smoothstep(.62, .30, q.y) * texture(uParts, u).r;
  vec2 w = u + d; float fine = max(0., log2(1600. / uFit.z)), v = textureLod(uNoble, w, fine * .8).r; vec3 part = textureLod(uParts, w, fine * .8).rgb; v = clamp(v + (v - textureLod(uNoble, w, fine + 1.3).r) * .55, 0., 1.);
  // where the painting ends, the night goes on
  float edge = smoothstep(.0, .30, u.x) * smoothstep(1., .72, u.x), wide = step(uFit.z * uWide, uSize.x); v *= mix(1., edge, wide) * step(0., u.y) * step(u.y, 1.) * smoothstep(1., .90, u.y);
  // the light of the moon comes on it, and it never stays quite the same: something passes in front of her
  float cloud = .86 + .14 * sin(t * .27) * sin(t * .11 + 1.), lit = uHer.z * cloud; vec2 m = u - MOON; m.x *= uWide; float R = length(m);
  v = v * mix(.10, 1., lit) * (1. + (light - .26) * .5) + near * .10 * v * 4.;
  // it falls through the window, down and to the right, and one sees it in the air
  vec2 r = vec2(dot(m, vec2(.93, -.37)), dot(m, vec2(.37, .93))); float bars = .55 + .45 * smoothstep(.25, .75, .5 + .5 * sin(r.x / (.030 + max(r.y, 0.) * .20) * 3.1)), beam = smoothstep(.0, .10, r.y) * smoothstep(.80, .10, r.y) * smoothstep(.070 + r.y * .24, .010 + r.y * .10, abs(r.x));
  v += beam * bars * lit * (.10 + .14 * mass(q * .9 + vec2(-t * .010, t * .006))) * (1. - .70 * part.r) + exp(-R * 15.) * .10 * lit;
  // her blade: a light runs along it, from her hand to its point, and stays there for an instant
  vec2 b = TIP - HILT, h = u - HILT; b.x *= uWide; h.x *= uWide; float along = dot(h, b) / dot(b, b), run = mod(t + 2.2, GLINT) / RUNS, at = along - (run * 1.25 - .12); float spark = exp(-at * at * 150.) * step(run, 1.1);
  v += part.g * lit * (.10 + .8 * spark);
  // and a pale air all round the steel. It breathes, and the light that runs takes it along
  vec2 near2 = h - b * clamp(along, .02, 1.); float off = length(near2), aura = (exp(-off * 95.) * .46 + exp(-off * 26.) * .30) * (.82 + .18 * sin(t * 1.3)) * (.80 + .40 * mist(q * 2.2 + vec2(-t * .02, t * .03))) * (1. + .9 * spark) * lit * smoothstep(-.10, .12, along);
  v += aura * (1. - part.g) * (1. - .45 * part.r);
  float star = smoothstep(.80, .94, run) * smoothstep(1.36, 1.0, run) * lit; vec2 c = (q - vec2((TIP.x - .5) * uWide, TIP.y) - vec2(.0035, -.010)) * uFit.z; v += star * (exp(-abs(c.x) * .9 - abs(c.y) * .16) + exp(-abs(c.y) * .9 - abs(c.x) * .22) + .5 * exp(-dot(c, c) * .03));
  v = mix(v, 1., eyes(q, t) * (1. - part.r) * smoothstep(.2, .9, uHer.z));
  // the smoke on the ground, in front of her: it comes from both sides, in large masses, and the moon is on their backs
  float low = q.y - (.700 + .05 * sin(q.x * 5. + t * .12)); float a = mass(q * vec2(.62, 1.25) + vec2(-t * .013, t * .004)), a2 = mass(q * vec2(.95, 1.9) + vec2(t * .017, .3 + t * .003));
  float back = smoothstep(.0, .22, low + .20 + (a2 - .5) * .42), front = smoothstep(.0, .15, low + (a - .5) * .50), moonlit = exp(-pow((q.x - .05) / .30, 2.)) * lit;
  float top = clamp((a - mass(q * vec2(.62, 1.25) + vec2(-t * .013, t * .004 - .035))) * 2.2 + .5, 0., 1.);
  v = mix(v, .05 + .95 * a2 * a2 * (.35 + moonlit), back * .60 * (1. - .90 * part.g)); v = mix(v, .06 + min(.46, (.10 + 1.25 * a * top) * (.42 + .80 * moonlit)), front * .90 * (1. - .75 * part.g)); v += aura * .55 * front;
  float down = p.y / uSize.y; v *= (1. - .85 * smoothstep(.80, 1., down)) * mix(1., .34, smoothstep(.035, .06, down) * smoothstep(.158, .125, down) * step(uSize.x, uSize.y));      // the name of the game has the dark for itself
  v *= 1. - .28 * smoothstep(.62, .70, down) * smoothstep(.46, .20, abs(p.x / uSize.x - .5)) * step(uSize.x, uSize.y) * (1. - part.g);      // and so have the words, but the steel keeps its light
  if (uSize.x > uSize.y) v *= 1. - .55 * smoothstep(.52, .72, down);
  for (int j = 0; j < 2; j++) {                                              // dust, only where the moon goes through the air
    float s = 46. + 20. * float(j), z = float(j) * 7.; vec2 e = p + vec2(sin(t * .2 + z) * 6. - t * 3., -t * (2. + 1.5 * float(j))), id = floor(e / s), f = e - id * s - (vec2(dice(id + z), dice(id + z + 31.)) * .8 + .1) * s;
    if (max(abs(f.x), abs(f.y)) < .5) v += beam * lit * .8 * smoothstep(.1, .9, sin(t * (.4 + dice(id) * .5) + dice(id + 5.) * 40.));
  }
  // he goes: the smoke rises over her, then the moon takes everything
  float up = smoothstep(0., 1., gone); if (up > 0.) v = mix(v, .16 + .5 * light * a, smoothstep(0., .30, q.y - 1.05 + up * 1.35 + (a - .5) * .5) * up);
  if (uWhite > 0.) v = mix(v, 1.05, smoothstep(-.36, .18, uWhite * 2.5 - .60 - R * 1.1 - (curls(q * 1.25 + vec2(0., t * .05)) - .5) * .62));
  ink(p, v * uDim);
}`;

const TALL = 1.10, HEAD = 0.250, FACE = 0.262, MID = 0.469, ROOM = 0.745;       // how tall the painting is and where her face comes, in heights of the screen; where her face is in it; what stands in the middle of the screen, and how much of its width has to be seen: from the point of her sword to what hides in the dark
const names = ['uNoble', 'uParts'];
export async function load(air, base) {
  const [a, b] = await Promise.all(['title_noble', 'title_noble_map'].map((n) => image(`${base}ui/${n}.webp`))); if (!a || !b || !air.gl) return false;
  air.nobly = a.width / a.height; air.keep('uNoble', a); air.keep('uParts', b, { as: air.gl.RGB8, of: air.gl.RGB }); return air.on;
}
export function draw(air, { t, gone = 0, light = 0.3, rise = 1, breath = 0, white = 0, dim = 1, tall = 1, touch = null }) {
  // on its side the screen is not tall enough for all of her: her face and her hands, and the night on both sides
  const flat = air.w > air.h, wide = air.nobly || 0.5625, H = (flat ? air.h * 1.9 : Math.min(air.h * TALL, air.w / (ROOM * wide))) * tall, x0 = air.w / 2 + (flat ? 0 : (0.5 - MID) * wide * H), y0 = air.h * (flat ? 0.40 : HEAD) - H * FACE;
  air.other(TEXT, { uSize: [air.w, air.h], uT: t, uFit: [x0, y0, H], uTouch: touch ? [(touch[0] / air.dot - x0) / H, (touch[1] / air.dot - y0) / H, touch[2]] : [0, 0, 0], uHer: [gone, light, rise, breath], uWhite: white, uDim: dim, uWide: wide });
}
export const shade = 0.12;                                                      // how dark it is under the words: the smoke is there, and one has to see it
export const leave = (air) => air.forget(...names);
