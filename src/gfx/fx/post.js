import { Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, NoBlending, Vector2, Vector3, Vector4 } from 'three';
import { clamp, damp } from '../../core/mathx.js';
import { noiseTexture } from './noise.js';
import { FLOCK } from '../../data/flock.js';

// The last pass: from the small painted picture to the screen. Everything the eye itself does lives here.
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = /* glsl */`
uniform sampler2D uSrc; uniform vec2 uSrcSize, uOutSize, uShift; uniform vec4 uGazeS;  // uv of the point the light looks at, radius (fraction of the height), aspect
uniform vec4 uPass; uniform vec3 uAir; uniform sampler2D uNoise, uSmoke, uFlock; uniform float uDusk, uWind; uniform vec4 uBirds[5], uHangs[5];                                   // the air between two places: how much of it, which (0 leaves, 1 mist, 2 the dark, 3 smoke, 4 spray, 5 a candle, 6 a shaft, 7 a sheet of water, 8 a banner, 9 a hedge, 10 shutters, 11 sparks, 12 pages), seconds, where in the noise
uniform vec4 uA, uB; uniform vec3 uHit; uniform float uSeed;                                      // night, hurt, flash, desat | vignette, dying, grain, how much colour has gone
uniform vec3 uTide;                                                                             // how much of it, seconds, where in the noise
uniform vec4 uHush;                                                                             // where it was said (uv), how far it has gone (heights of the picture), how much of it
uniform vec4 uHeave;                                                                           // the ground has given way: where (uv), how far it is felt already (heights of the picture), how much it moves things
uniform float uRoom;                                                                            // inside a house: how dark it is towards the edges
uniform vec2 uEnd;                                                                              // he is dead: how much of the colours has gone, how much of the picture is under the ink
uniform float uLost;                                                                            // how much of his mind is gone
uniform vec4 uRip; uniform vec3 uTorn;                                                          // from, to (uv) | how far it opens (heights of the picture), how far it has run, where in the noise
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 4375.85); }
vec4 pick(vec2 uv) {                                                           // sharp bilinear: painted pixels, clean edges
  vec2 t = uv * uSrcSize, s = max(uOutSize / uSrcSize, 1.), f = fract(t) - .5, e = .5 - .5 / s;
  f = (f - clamp(f, -e, e)) * s + .5;
  return texture2D(uSrc, (floor(t) + f) / uSrcSize);
}
// The light goes out around him, last of all where he is, and comes back there first. k: how much of it has gone.
float dark(float k, float r) {
  float e = mix(2.6, -.25, k) + (texture2D(uNoise, (vec2(vUv.x * uGazeS.w, vUv.y) + uPass.w) * vec2(.42, .75) + uPass.z * vec2(.020, .011)).r - .5) * .5;
  return max(smoothstep(e, e + .85, r * .8 + (1. - vUv.y) * .3), smoothstep(.74, 1., k));
}
// On the painted pixels, dot by dot: a screen of sixteen tones.
float dots(vec2 a) { a = floor(a); vec2 b = floor(a * .5); return fract(b.x * .5 + b.y * b.y * .75) * .25 + fract(a.x * .5 + a.y * a.y * .75); }
// A bank of smoke, higher than the picture, which the wind drives across the road (tools/smoke.py): first its shade, then its billows, one behind the other, with embers still in them, and all of it goes on its way.
// Its billows are worn from their edges in: what bulges most is there first and leaves last. go: 0 to 1 on the way in, 1 to 2 on the way out. It slows down in the middle, where nobody sees that a place is being built.
vec3 smoke(vec3 c, float go) {
  vec2 g = floor(vUv * uSrcSize), p = (g + .5) / uSrcSize * vec2(uGazeS.w, 1.); float wide = uGazeS.w, near = 1. - abs(go - 1.), in_ = 1. - pow(1. - min(go, 1.), 1.45), out_ = pow(max(go - 1., 0.), 1.2), far = in_ + out_, o = uPass.w * 7.;
  float x = p.x - (p.y - .5) * .22, head = -.22 + (wide + .64) * in_, tail = -.52 + (wide + .64) * out_, full = smoothstep(.72, .94, near) * .7, d = dots(g) - .5;      // the wind is stronger above
  float l = (texture2D(uNoise, vec2(p.x * .28 - far * .25 + o, p.y * .45)).r - .5) * .5; c *= 1. - .62 * smoothstep(.34, -.12, x - head - l) * smoothstep(-.34, .12, x - tail - l);
  vec3 through_ = c * (1. - full / .7) * .10; float thin = smoothstep(1., 1.9, go), ends = smoothstep(0., .07, go) - smoothstep(1.86, 1.99, go);
  for (int i = 0; i < 3; i++) {                                                // the farthest first, small and slow
    float f = float(i), s = 1.55 - f * .33, v = .55 + f * .22; vec2 u = vec2((p.x - far * v) * s * .8, p.y * s + far * .06) + vec2(.13, .22) * (1. + f * 2.6) + o * vec2(.31, .47);
    vec3 t = texture2D(uSmoke, u).rgb; t = texture2D(uSmoke, u + vec2((t.g - .5) * .06 * (go - 1.), 0.)).rgb;                     // what is nearer goes by faster
    vec2 w = vec2(p.x * .3 - far * v * .3, p.y * .42) * s * .7 + o + f * .37; float n = (texture2D(uNoise, w).r - .5) * .62, m = min((head + n - x) / .36, (x - tail - (texture2D(uNoise, w * vec2(.55, 1.5)).r - .5) * .7) / .46) + .12 * (1. - v);
    float fine = texture2D(uSmoke, u * 2.7 + .4).r, a = smoothstep(.0, .17 + .5 * thin, t.g - 1. + m * 1.25 + full + d * .12 + (fine - .6) * (.10 + .45 * thin)) * smoothstep(-.05, .2, m + full) * ends; if (a <= 0.) continue;
    float lit = floor((pow(t.r, 1.5) * (.40 + .60 * t.g) * (.60 + .62 * fine)) * 14. + d + .5) / 14.;
    vec2 q = p - vec2(wide * (.25 + .5 * uPass.w) + (far - 1.) * v, .24); float glow = smoothstep(.29, 0., length(q * vec2(.7, 1.))) + .7 * smoothstep(.20, 0., length(q - vec2(-.24, .42)));
    vec3 k = mix(vec3(.033, .029, .028), uAir, lit) + vec3(.58, .16, .03) * pow(t.b, 4.) * (1. - t.r) * glow * smoothstep(.30, .75, near) * (.8 + .3 * texture2D(uNoise, vec2(uPass.z * .23, f * .3)).r);
    c = mix(c, (k * (.62 + .19 * f) + through_) * (.78 + .22 * p.y), a);
  }
  for (int i = 0; i < 2; i++) {                                                // bits of what burns, carried along: most of them black, a few still red
    float f = float(i), s = 15. + f * 8.; vec2 q = p * s - vec2(far * (1.9 + f * .4) + uPass.z * .22, -uPass.z * .05 + .02 * sin(p.x * 9. + uPass.z * 2.)) * s + o * 9., e = floor(q); float a = h1(e.x + e.y * 57. + f * 131.), b = h1(a * 91.7 + 1.3);
    vec2 r = abs((fract(q) - .5 - (vec2(b, h1(b * 47.1)) - .5) * .8) / s * uSrcSize.y); if (a > .16 * smoothstep(.06, .30, near) || r.y > .9 || r.x > (b < .36 ? 2.6 : 1.4)) continue;
    c = b < .36 ? mix(vec3(.62, .15, .03), vec3(.95, .50, .17), b * 2.7) : vec3(.02 + .20 * step(.8, b));
  }
  return c * (1. - uDusk * smoothstep(.62, .985, near));                        // another country lies behind it: no light comes through any more
}
// A gust lifts the sea over the edge. A bank of spray, drawn out by the wind (tools/spray.py), comes from the side of the water, and the hard light of the cliffs stands in it. Nothing is left of the land but a few of its birds, which hang where they hung:
// they are black, and one only sees them where there is something pale behind them. Then the same wind tears the bank, and it goes in shreds, the thinnest first. go: 0 to 1 on the way in, 1 to 2 on the way out.
float shine(vec2 p, float o) {                                                // the beams of the cliffs, as they fall across the picture: some wide, some thin, and less and less of them as they come down
  float s = dot(p, vec2(.835, .551)), e = mix(.13, .045, p.y), a = texture2D(uNoise, vec2(s * .47 + o, .31 + o)).r, b = texture2D(uNoise, vec2(s * 1.9 - o, .77)).g;
  return smoothstep(.53 - e, .53 + e, a) * (.30 + .70 * smoothstep(.25, .75, b)) * mix(.22, 1., p.y);
}
float hung(vec2 p, int i, float go, float far) {                               // one of the birds: how black it is here
  vec4 r = uBirds[i], q = uHangs[i]; vec2 l = (p - q.xy + vec2(0., (go - 1.) * far)) / q.z, w = vec2(r.z * 2. / r.w, 1.) * .5; if (any(greaterThan(abs(l), w))) return 0.;
  return smoothstep(.10, .60, sqrt(textureLod(uFlock, r.xy + r.zw * vec2((q.w < 0. ? -l.x : l.x) / w.x * .5 + .5, .5 - l.y), max(log2(r.w * 1024. / (q.z * uSrcSize.y)), 0.) + abs(q.w) - 1.).r));
}
vec3 spray(vec3 c, float go) {
  vec2 g = floor(vUv * uSrcSize), b = (g + .5) / uSrcSize * vec2(uGazeS.w, 1.), p = vec2(uWind < 0. ? b.x : uGazeS.w - b.x, b.y); float wide = uGazeS.w, near = 1. - abs(go - 1.), in_ = 1. - pow(1. - min(go, 1.), 1.5), out_ = pow(max(go - 1., 0.), 1.15), far = in_ + out_, o = uPass.w * 7.;
  p = vec2(p.x * .97 + p.y * .24, p.y * .97 - p.x * .24); float x = p.x - .12, head = -.40 + (wide + .95) * in_, d = dots(g) - .5, whole = smoothstep(.70, .95, near), ends = smoothstep(0., .06, go) - smoothstep(1.88, 1.99, go), behind = 0.;
  c *= 1. - .55 * smoothstep(.30, -.25, x - head) * (1. - smoothstep(1.05, 1.7, go));                                    // it takes the light away before it is there
  for (int i = 0; i < 3; i++) {                                                // the farthest first, small and slow
    float f = float(i), s = 1.15 - f * .28, v = .50 + f * .30; vec2 u = vec2((p.x - far * v) * s * .62, p.y * s) + vec2(.17, .29) * (1. + f * 2.3) + o * vec2(.31, .47);
    vec3 t = texture2D(uSmoke, u).rgb; float fine = texture2D(uSmoke, u * 2.6 + .3).r, n = texture2D(uNoise, vec2(p.x * .22 - far * v * .2 + f * .37 + o, p.y * .8 + f * .21)).r - .5;
    float here = clamp((head - (1. - v) * .25 + n * .62 + (t.g - .5) * .42 - x) / .24, 0., 1.), lip = go < 1. ? here * (1. - here) * 4. * (1. - whole) : 0., torn = out_ * (1.14 + .35 * n) - .1 * f, a = go < 1. ? here * mix(smoothstep(.15, .85, t.g), 1., whole) : smoothstep(torn - .02, torn + .30, t.g * .82 + .18 - (1. - whole) * .1 + (fine - .5) * .2 * (1. - whole));
    a = max(a, whole * step(f, .5)) * ends * (.90 - .22 * f); if (a > 0.) {
      float l = (t.r * .8 + fine * .35 - .12) * (.34 + .06 * f) + shine(b + vec2(.03 * f, 0.), o + far * .03) * (.18 + .72 * t.r * (.6 + .8 * fine)) + lip * .24 * t.r; l = floor(l * 16. + d + .5) / 16.;
      c = mix(c, mix(vec3(.034, .040, .049), uAir, l), a); behind += (1. - behind) * a;
    }
    c *= 1. - (i == 0 ? max(hung(b, 0, go, .03), hung(b, 1, go, .04)) * .78 : i == 1 ? max(hung(b, 2, go, .06), hung(b, 3, go, .08)) * .92 : hung(b, 4, go, .11) * (1. - .66 * smoothstep(.40, .78, t.g))) * smoothstep(.45, .95, behind);
  }
  for (int i = 0; i < 2; i++) {                                                // drops, faster than all the rest
    float f = float(i), s = 13. + f * 8.; vec2 q = (p - vec2(far * (2.3 + f * .6) + uPass.z * .12, uPass.z * -.03)) * s + o * 9., e = floor(q); float a = h1(e.x + e.y * 57. + f * 131.), k = h1(a * 91.7 + 1.3);
    vec2 r = abs((fract(q) - .5 - (vec2(k, h1(k * 47.1)) - .5) * .8) / s * uSrcSize.y); if (a < .20 * smoothstep(.05, .30, near) * (1. - .55 * whole) && r.y < .7 && r.x < 1. + 3.5 * k && x < head + .10) c = mix(c, uAir * (.75 + .45 * k), .85);
  }
  vec2 e = vUv * 2. - 1.; return c * (1. - .42 * near * smoothstep(.15, 1.7, dot(e, e))) * (1. - uDusk * smoothstep(.62, .985, near));                        // another country lies behind it: no light comes through any more
}
// A candle goes out, and a moment later another one is lit, somewhere else. go: 0 to 1 on the way in, 1 to 2 on the way out.
vec3 candle(vec3 c, float go) {
  float out_ = step(1., go), k = 1. - abs(go - 1.), t = uPass.z * 1.9 + uPass.w * 7.; vec2 p = (vUv - uGazeS.xy - out_ * vec2((uPass.w - .5) * .34, .13) * smoothstep(0., 1., k)) * vec2(uGazeS.w, 1.12);
  float shakes = texture2D(uNoise, vec2(t, uPass.w)).r + texture2D(uNoise, vec2(t * 2.7, uPass.w + .4)).g - 1., grain = texture2D(uNoise, (floor(vUv * uSrcSize) + .5) / uSrcSize * vec2(uGazeS.w, 1.) * 2.2 + uPass.w).b - .5;
  float far = mix(1.55, -.16, out_ > .5 ? pow(k, .55) : k) + shakes * .55 * smoothstep(.0, .35, k) + grain * .16, l = clamp(1.15 - length(p) / max(far, .001), 0., 1.) * step(.001, far), lit = floor(l * 5. + dots(floor(vUv * uSrcSize)) * .9) / 5.;
  float w = smoothstep(.05, .7, k); return mix(uAir, mix(c, c * vec3(1.22, 1., .72) + dot(c, vec3(.33)) * vec3(.24, .12, .02), w) , mix(1., min(lit * 1.25, 1.), smoothstep(0., .18, k)) * (1. - smoothstep(.90, 1., k)));
}
// He goes down. The place he leaves is a round of light above him, as the mouth of a well is for whoever lies at the bottom of it: the rock goes up past him, the round grows smaller, then it is a star, then nothing. It opens again somewhere else.
// uSmoke: the wall, unrolled (tools/well.py). go: 0 to 1 on the way in, 1 to 2 on the way out. In the picture, lengths are parts of its height. In the shaft, they are its half width: what one sees at r is WIDE / r above the eye.
#define WIDE .46
vec3 wall(float a, float z, float r, float o, float px, float dim) { return textureLod(uSmoke, vec2(a * 3., z * .4775 + o), clamp(log2(max(px / (6.2832 * r) * 3., px * WIDE / (r * r) * .4775) * 512.) - .5, dim, 7.)).rgb; }
vec3 well(vec3 c, float go) {
  float k = 1. - abs(go - 1.), o = uPass.w * 7., px = 1. / uSrcSize.y; vec2 g = floor(vUv * uSrcSize), at = (g + .5) / uSrcSize, mid = vec2(.5, .56), p = (at - mid) * vec2(uGazeS.w, 1.); float r = max(length(p), .0008), a = atan(p.y, p.x) * .1591549, d = dots(g) - .5;
  // its mouth: nobody has cut it, and it is worn
  float whole = length(vec2(uGazeS.w * .5, .56)) * 1.18, mouth = whole * pow(1. - k, 2.) + .0042 * smoothstep(1., .94, k), torn = (texture2D(uNoise, vec2(a * 2. + o, .21)).r - .5) * .42 + (texture2D(uNoise, vec2(a * 5. + o, .63)).g - .5) * .14, day = smoothstep(.16, .60, k), up = WIDE / r, low = WIDE / mouth;
  // how far under the mouth
  float at_ = low - up, deep = at_ - up * (torn + (wall(a, at_, r, o, px, 3.).b - .5) * .10);
  // the sky in it: the place itself, going away (never faster than its round, or one would see where the picture ends), then only that there is light
  if (deep < 0. || r < px * .8) {
    float fits = min(1., mouth * 1.3 / min(uGazeS.w * .5, .44)); vec2 q = p * whole / mouth, in_ = mid + p / (fits * (2. - fits)) / vec2(uGazeS.w, 1.); float cloud = texture2D(uNoise, q * .21 + o).r * .62 + texture2D(uNoise, q * .55 - o + uPass.z * .01).g * .38; vec3 seen = texture2D(uSrc, in_).rgb, pale = uAir * (.50 + .78 * smoothstep(.30, .72, cloud)) * mix(.62, 1.35, smoothstep(.3, .95, k));
    vec3 sky = mix(seen, pale, day * (.86 + .14 * cloud)); return floor(sky * 40. + d + .5) / 40. * (1. - smoothstep(.96, 1., k));
  }
  vec3 t = wall(a, at_, r, o, px, 0.); float rim = exp(-deep * 7.), falls = exp(-deep * .80);
  float l = smoothstep(.16, 1., t.g) * (.30 + 1.05 * t.r) * (.55 + .6 * t.b) * falls * 1.15 + rim * (.10 + .6 * t.g) * .5; l *= .30 + .70 * day;
  // what hangs in the shaft takes the light: a halo, and beams that come down with him
  float off = (r - mouth) / (mouth + .10), beam = texture2D(uNoise, vec2(a * 3. + o, uPass.z * .035)).r * texture2D(uNoise, vec2(a * 7. - o, .4 - uPass.z * .05)).g; l += day * (.17 * exp(-max(off, 0.) * 3.2) + .85 * beam * beam * exp(-max(off, 0.) * 1.15)) * smoothstep(.0, .05, mouth);
  l = floor(clamp(l, 0., 1.) * 15. + d + .5) / 15.; vec3 w = mix(vec3(.007, .007, .009), uAir * mix(vec3(.96, .86, .72), vec3(1.), l) * .92, l);
  // drops that fall with him
  for (int i = 0; i < 2; i++) { float f = float(i), n = 38. + f * 27., s = floor((a + .5) * n), z = up * 2.2 + uPass.z * (4.4 + f * 1.9) + h1(s + f * 57.) * 40., e = floor(z); if (h1(s * 3.1 + e * 17.3 + f * 91.) < .06 && abs(fract((a + .5) * n) - .5) * r * 6.2832 / n < px * .7 && fract(z) < .16 && r > mouth * 1.2) w = max(w, uAir * (.16 + .55 * falls)); }
  return w * (1. - smoothstep(.95, 1., k));
}
// The last of a wave, thinner than a finger. It comes over everything from ahead with its lace before it, a second one runs over the first, and what lies under them moves; then there is only the sky in it. It goes back the way it came and leaves the ground wet.
// uSmoke: what it carries (tools/ebb.py). go: 0 to 1 on the way in, 1 to 2 on the way out. Lengths are heights of the picture, from its top.
float lobes(float x, float o) {                                               // the edge of a sheet of water: round tongues, and a point between one and the next
  float s = x * 2.5 + o * 5., m = -9.; for (int i = 0; i < 4; i++) { float c = floor(s) + float(i) - 1.5, a = s - c - .5 - (h1(c + o * 31.) - .5) * .6; m = max(m, h1(c * 1.7 + o * 17.) * .15 - a * a * .12); }
  return m + (texture2D(uNoise, vec2(x * .9 + o, .37)).r - .5) * .05 + (texture2D(uNoise, vec2(x * 3.1 - o, .81)).g - .5) * .014;
}
vec3 ebb(vec3 c, float go) {
  vec2 g = floor(vUv * uSrcSize), at = (g + .5) / uSrcSize; float wide = uGazeS.w, x = at.x * wide, y = 1. - at.y, near = 1. - abs(go - 1.), back = max(go - 1., 0.), o = uPass.w * 7., d = dots(g) - .5, whole = smoothstep(.56, .97, near), ran = mix(back, back * back * (3. - 2. * back), .65);
  // what it has left behind it: wet sand, and the little valleys in which the last of it runs away
  if (go > 1.) {
    float e = y - 1.42 + 1.78 * ran - lobes(x, o + 1.3), wet = step(0., e) * exp(-max(e, 0.) * 1.1) * (1. - smoothstep(.70, 1., back)); vec4 t = texture2D(uSmoke, vec2(x, y - back * .10) * 1.15 + o);
    c = mix(c, c * .62 + uAir * (.05 + .30 * t.b * smoothstep(.55, .05, e)) * (.4 + .9 * texture2D(uNoise, vec2(x * .5, y * .9) + o).r) * smoothstep(.004, .07, dot(c, vec3(.33))), wet);
  }
  for (int i = 0; i < 2; i++) {
    float f = float(i), in_ = clamp((go - .16 * f) / (.80 + .04 * f), 0., 1.), far = go < 1. ? -.20 + (i == 0 ? 1.02 : 1.62) * (1. - pow(1. - in_, 1.7)) : (i == 0 ? .82 : 1.42) - 1.78 * ran, e = far + lobes(x, o + 1.3 * f) - y;
    if (go < 1.) c *= 1. - .42 * smoothstep(-.035, 0., e) * step(e, 0.);       // the line of shade it pushes before it
    if (e <= 0. || (i == 0 && go > 1.)) continue;
    float deep = smoothstep(0., .55, e), run = go < 1. ? far * .82 : 1.164 - ran * .22; vec2 u = vec2(x, y - run) * vec2(.62, .74) + o * vec2(.31, .47) + f * .37, s; float h0 = texture2D(uSmoke, u, 2.5).g; s = vec2(texture2D(uSmoke, u + vec2(.007, 0.), 2.5).g, texture2D(uSmoke, u + vec2(0., .007), 2.5).g) - h0;
    vec2 u2 = u * 2.7 + vec2(uPass.z * .012, .2); s += .30 * (vec2(texture2D(uSmoke, u2 + vec2(.007, 0.), 2.).g, texture2D(uSmoke, u2 + vec2(0., .007), 2.).g) - texture2D(uSmoke, u2, 2.).g);
    float lift = smoothstep(0., .07, e) * (1. - .35 * whole) * (1. - .45 * smoothstep(.05, .6, back)), sky = texture2D(uNoise, vec2(x * .42, y * .8 + far * .12) + s * .5 + o).r * .65 + texture2D(uNoise, vec2(x * 1.3, y * 2.1 + far * .3) + s * .8 - o).g * .35;
    vec3 under = (i == 0 ? pick(vUv + s * vec2(-.05, .05) * lift).rgb : mix(c, pick(vUv + s * vec2(-.05, .05) * lift).rgb, .6)) * mix(.90, .66, deep);
    float gives = clamp(.06 + .20 * deep + s.y * 2.6 * lift + (sky - .46) * .75 * deep, 0., 1.); gives = mix(gives, 1., whole);      // how much of the sky it gives back: all of it, when it is still
    vec3 w = mix(under, uAir * ((.30 + .95 * sky) * mix(1.12, .84, y) + s.y * .95), gives);
    // the lace
    vec2 q = vec2(x, go < 1. ? y - far : (y + ran * .16) * .62) * 1.25 + o * vec2(.57, .23) + f * .43; float n = texture2D(uSmoke, q + s * .10).r, fine = texture2D(uSmoke, q * 2.4 + .3).r, worn = go < 1. ? mix(.12, .86, smoothstep(0., .36, e)) : mix(mix(.90, .30, smoothstep(0., .22, back)), .90, smoothstep(.30, .90, back)), foam = smoothstep(worn, worn + .24, n + fine * .30 * smoothstep(.12, 0., e) + d * .06);
    foam = max(foam, step(e, .0035 + .010 * fine + .006 * n) * (go < 1. ? 1. : .55)); w = mix(w, uAir * 1.62, foam * (go < 1. ? .92 - .35 * whole : .55));
    c = floor(w * 20. + d + .5) / 20.;
  }
  return c * (1. - uDusk * smoothstep(.62, .985, near));                        // another country lies behind it: no light comes through any more
}
// A banner that nobody holds any more. The wind drives it across, from the side it blows from; it takes the whole picture, turns once, and goes on.
// uSmoke: the cloth (tools/passes.py). go: 0 to 1 on the way in, 1 to 2 on the way out. Lengths are heights of the picture.
vec3 banner(vec3 c, float go) {
  vec2 g = floor(vUv * uSrcSize), at = (g + .5) / uSrcSize; float wide = uGazeS.w, x = (uWind < 0. ? 1. - at.x : at.x) * wide, y = at.y, near = 1. - abs(go - 1.), o = uPass.w * 7., d = dots(g) - .5, z = uPass.z, in_ = 1. - pow(1. - min(go, 1.), 1.55), out_ = pow(max(go - 1., 0.), 1.35);
  float beat = sin(y * 5.2 - z * 5.5 + o) * .035 + sin(y * 11.7 + z * 8.3 + o * 2.) * .014, rag = (texture2D(uNoise, vec2(y * .9 + o, .31)).r - .5) * .20 + (texture2D(uNoise, vec2(y * 4.1 - o, .77)).g - .5) * .06;
  // its near edge comes in ragged; the one it was nailed by goes out straight
  float front = -.16 + (wide + .46) * in_ + beat + rag * (1. - .5 * near), tail = -.34 + (wide + .52) * out_ + beat * 1.4 + rag * .3; float u = front - x, v = x - tail;
  c *= 1. - .55 * smoothstep(-.16, 0., u) * step(u, 0.) * step(0., v + .2) - .45 * smoothstep(-.14, 0., v) * step(v, 0.) * step(1., go);           // the shade it throws
  if (u <= 0. || (go > 1. && v <= 0.)) return c;
  float run = in_ * .9 + out_ * 1.1, fold = texture2D(uSmoke, vec2(x * .62 - run * .8 + o, y * .30 + beat)).g, deep = texture2D(uSmoke, vec2(x * 1.25 - run * 1.25 + o * .7, y * .42 - beat)).g; vec2 q = vec2(x - run * .9 + fold * .10, y + beat * .8 + fold * .05) * 1.9 + o; vec3 t = texture2D(uSmoke, q).rgb;
  float full = smoothstep(.74, .95, near), hole = smoothstep(.75, .83, t.b + .10 * smoothstep(.12, 0., min(u, go > 1. ? v : 1.)) - .5 * full), lit = .22 + 1.15 * smoothstep(.18, .92, fold) * (.45 + .75 * deep); vec3 w = uAir * lit * (.35 + 1.55 * t.r) * (1. - .55 * full) + vec3(.012, .010, .009);
  w *= .55 + .45 * smoothstep(0., .02, min(u, go > 1. ? v : 1.)); w = floor(w * 64. + d + .5) / 64.; return mix(w * (1. - uDusk * smoothstep(.62, .985, near)), c * .55, hole * (1. - full));
}
// A hedge closes in front of the picture, from both sides, leaf by leaf, and opens again.
vec3 thicket(vec3 c, float go) {
  vec2 g = floor(vUv * uSrcSize), at = (g + .5) / uSrcSize; float wide = uGazeS.w, y = at.y, near = 1. - abs(go - 1.), o = uPass.w * 7., d = dots(g) - .5, k = go < 1. ? 1. - pow(1. - go, 1.7) : 1. - pow(go - 1., 1.35), mid = .5 + (uPass.w - .5) * .16 + (texture2D(uNoise, vec2(y * .5 + o, .4)).r - .5) * .12;
  float s = at.x < mid ? -1. : 1., x = abs(at.x - mid) * wide, most = max(mid, 1. - mid) * wide + .10;
  for (int i = 0; i < 3; i++) {                                                // the farthest boughs first
    float f = float(i), gap = most * (1. - clamp(k * (1.42 - f * .13) - .05 * f, 0., 1.35)); float sway = sin(uPass.z * (1.3 + f * .4) + y * 6. + f) * .006; vec2 u = vec2(x - gap, y) * (1.7 - f * .42) * vec2(s, 1.) + vec2(o + f * .37 + sway, o * .6 + f * .21); vec3 t = texture2D(uSmoke, u).rgb;
    float rough = (texture2D(uNoise, vec2(y * 1.5 + o + f, .2 + s * .1)).r - .5) * .22 + (t.g - .5) * .12, e = x - gap + rough; if (e > -.05 && e < 0.) c *= .72; if (e <= 0.) continue;
    float in2 = smoothstep(0., .30, e); vec3 w = uAir * (.10 + 1.7 * t.r * (.35 + .9 * t.b)) * mix(1.25, .42, in2) * (.45 + .30 * f); c = floor(w * 72. + d + .5) / 72.;
  }
  return c * (1. - .82 * smoothstep(.70, 1., near)) * (1. - uDusk * smoothstep(.62, .985, near));
}
// Somebody closes the shutters on him, one leaf after the other, and opens them on another street. He is inside: what he sees of them is their dark side, and the light between the boards.
vec3 shutters(vec3 c, float go) {
  vec2 g = floor(vUv * uSrcSize), at = (g + .5) / uSrcSize; float wide = uGazeS.w, d = dots(g) - .5, o = uPass.w * 7., back = max(go - 1., 0.), left = step(at.x, .5), k = go < 1. ? min(go * (1.16 - .14 * left), 1.) : 1. - max(back * 1.1 - .1 * left, 0.);
  float turn = go < 1. ? k * k * (1.9 - .9 * k) : k * k * (3. - 2. * k), a = 1.5708 * (1. - turn) + .035 * sin(uPass.z * 9. + left) * (1. - turn) * turn, half_ = wide * .5 + .002;       // how far each leaf still has to go: a quarter of a turn
  float x = (left > .5 ? at.x : 1. - at.x) * wide, s = sin(a), co = cos(a), u = x / max(co * half_ + x * s * .55, .0004), deep = 1. - u * s * .32, y = (at.y - .5) * deep + .5; c *= 1. - .5 * smoothstep(0., .8, turn);
  if (u >= 1.) return c * (1. - .55 * smoothstep(.10, 0., x - co * half_));
  vec2 q = vec2(u * half_ * 1.55 + left * .37 + o, y * .9 + o * .3); vec3 t = texture2D(uSmoke, q).rgb; float rail = min(abs(y - .20), abs(y - .80)), bar = 1. - smoothstep(.030, .034, rail), under = smoothstep(.075, .034, rail) * (1. - bar); if (bar > .5) t = texture2D(uSmoke, q.yx * vec2(1., 1.4) + .21).rgb;
  float lit = .62 + 2.4 * s * co + .25 * (1. - turn), nail = bar * (1. - smoothstep(.004, .008, length(vec2(abs(fract(u * 4.) - .5) * half_ * .25, rail - .012)))); vec3 w = uAir * lit * (.35 + 1.7 * t.r * (.55 + .7 * t.b)) * (1. - .35 * under) * (1. + .35 * bar) * (1. - .7 * nail);
  float slit = max(smoothstep(.55, .95, t.g) * (1. - bar) * step(.42, texture2D(uNoise, vec2(floor(q.x * 4. + .5) * .37, y * .8 + o)).r), smoothstep(.988, 1., u)) * (1. - smoothstep(.80, .97, turn)); w = mix(w * (1. - .6 * t.g * (1. - bar)), c * 1.3, slit * .8);
  w = floor(w * 72. + d + .5) / 72.; return w * (1. - .75 * smoothstep(.80, 1., turn)) * (1. - uDusk * smoothstep(.62, .985, 1. - abs(go - 1.)));
}
// A shower of sparks goes across the picture, takes the light with it and dies in the dark. The last of them are still falling when the other place is there.
vec3 sparks(vec3 c, float go) {
  vec2 g = floor(vUv * uSrcSize), at = (g + .5) / uSrcSize, p = vec2(uWind < 0. ? 1. - at.x : at.x, at.y) * vec2(uGazeS.w, 1.); float wide = uGazeS.w, near = 1. - abs(go - 1.), back = max(go - 1., 0.), o = uPass.w * 7., d = dots(g) - .5, run = min(go, 1.);
  float head = -.35 + (wide + 1.25) * (1. - pow(1. - run, 1.4)), rough = (texture2D(uNoise, p * vec2(.7, .5) + o).r - .5) * .5, e = head - p.x - (p.y - .5) * .35 + rough, dark = go < 1. ? smoothstep(.05, 1.15, e) : 1. - smoothstep(0., .62, back * 1.7 - p.y * .5 - .1 + rough * .6);
  dark = max(dark, smoothstep(.88, .97, near)); float glow = go < 1. ? exp(-abs(e - .06) * 4.5) * (1. - smoothstep(.75, .95, run)) * smoothstep(0., .12, go) : 0.; c += vec3(.30, .085, .015) * glow * (.35 + dot(c, vec3(1.2))); c = mix(c, uAir * (.8 + .6 * texture2D(uNoise, p * .6 + o).g), dark);
  for (int i = 0; i < 4; i++) {                                                // each of them is a short line along the way it goes: up and over at first, then down
    float f = float(i), s = 5. + f * 3.4, fall = go * 1.5 + f * .2; vec2 v = normalize(vec2(1., .55 - fall * .75)), b = vec2(dot(p, v), dot(p, vec2(-v.y, v.x))); b.x -= go * (1.5 + f * .35) + uPass.z * .10; b = b * vec2(s * .62, s * 2.2) + o * (3. + f); vec2 q = floor(b), l = fract(b) - .5;
    float a = h1(q.x + q.y * 57. + f * 131.), k = h1(a * 91.7 + 1.3), life = smoothstep(.0, .12, near) * (go < 1. ? smoothstep(-.12, .03, e) * smoothstep(1.9, .5, e + k * .5) * (1. - smoothstep(.72, .94, near)) : (1. - smoothstep(.1, .75, back + k * .35)) * .7 * smoothstep(.0, .14, back));
    if (a > (go < 1. ? .62 : .26)) continue; float px = s * 2.2 / uSrcSize.y, tail = .10 + .34 * k, t = (l.x + tail * .5) / tail; if (abs(l.y - (k - .5) * .7) > px * (.7 + .6 * step(.7, k)) || t < 0. || t > 1.) continue; c = mix(c, mix(vec3(.55, .10, .015), vec3(1., .72, .34), t * t * (.5 + .5 * k)), life * (.5 + .5 * t));
  }
  return floor(c * 96. + d * .6 + .5) / 96. * (1. - uDusk * smoothstep(.62, .985, near));
}
// The pages of a book somebody has thrown on a fire. They come down slowly, more and more of them, until there is nothing else, and the last ones fall away. uSmoke: one of them (tools/passes.py).
vec3 pages(vec3 c, float go) {
  vec2 g = floor(vUv * uSrcSize), at = (g + .5) / uSrcSize; float wide = uGazeS.w, near = 1. - abs(go - 1.), o = uPass.w * 7., d = dots(g) - .5, z = uPass.z, cover = smoothstep(.05, .92, near); c *= 1. - .55 * cover;
  for (int i = 0; i < 5; i++) {                                                // the farthest first, small and slow
    float f = float(i), s = 5.2 - f * .85, fall = go * (.42 + f * .17) + z * .03; vec2 b = vec2(at.x * wide + sin(z * .7 + f * 2.) * .012 + f * .13 + o, at.y + fall + f * .37) * s; b.y += h1(floor(b.x) * 7.3 + f * 31.) * 1.; vec2 q = floor(b);
    for (int j = 0; j < 9; j++) {                                              // a page hangs over into the cells next to its own
      vec2 n = q + vec2(mod(float(j), 3.) - 1., floor(float(j) / 3.) - 1.); float a = h1(n.x * 1.7 + n.y * 57. + f * 131.), k = h1(a * 91.7 + 1.3); if (a > cover * 1.35 - .10 * f) continue;
      float r = (k - .5) * 5. + sin(z * (.6 + k) + a * 40.) * .22 + go * (k - .5) * 1.4, tip = .45 + .55 * abs(cos(a * 19. + go * 2.2 + z * .5)); vec2 l = b - n - .5 - (vec2(k, h1(k * 47.1)) - .5) * .5; l = vec2(l.x * cos(r) - l.y * sin(r), l.x * sin(r) + l.y * cos(r)) / vec2(.98, 1.32 * tip) + .5;
      if (any(greaterThan(abs(l - .5), vec2(.5)))) continue; l.x = k > .5 ? l.x : 1. - l.x; vec3 t = textureLod(uSmoke, l, max(log2(512. * s / uSrcSize.y / 1.1), 0.)).rgb; if (t.b < .22) { if (t.b > .04) c *= .8; continue; }
      float char_ = smoothstep(.62, .24, t.b), lit = (.20 + .8 * tip) * (.30 + .14 * f) * (1. - .55 * near); c = uAir * 11. * lit * vec3(1., .95, .86) * (t.r - .52 * t.g) * (1. - .93 * char_) + vec3(.10, .022, .003) * smoothstep(.30, .22, t.b) * step(.6, a / max(cover, .1));
    }
  }
  c = floor(c * 72. + d + .5) / 72.; return mix(c, uAir * .35, smoothstep(.84, 1., near)) * (1. - uDusk * smoothstep(.62, .985, near));
}
// He walks out of one country and into the next. It comes from ahead, over him, and goes back ahead of him: always from the top of the picture.
vec3 through(vec3 c, float r) {
  if (uPass.y > 11.5) return pages(c, uPass.x);
  if (uPass.y > 10.5) return sparks(c, uPass.x);
  if (uPass.y > 9.5) return shutters(c, uPass.x);
  if (uPass.y > 8.5) return thicket(c, uPass.x);
  if (uPass.y > 7.5) return banner(c, uPass.x);
  if (uPass.y > 6.5) return ebb(c, uPass.x);
  if (uPass.y > 5.5) return well(c, uPass.x);
  if (uPass.y > 4.5) return candle(c, uPass.x);
  if (uPass.y > 3.5) return spray(c, uPass.x);
  if (uPass.y > 2.5) return smoke(c, uPass.x);
  if (uPass.y > 1.5) return mix(c, uAir, dark(uPass.x, r));
  vec2 p = vec2(vUv.x * uGazeS.w, vUv.y) + uPass.w; float k = uPass.x, up = 1. - vUv.y, side = abs(vUv.x - .5); vec3 air = uAir * (1. - uDusk * smoothstep(.55, .985, k));      // another country lies behind it
  if (uPass.y < .5) {                                                          // boughs between him and us: first their shade, then themselves
    vec4 a = texture2D(uNoise, p * .55 + vec2(uPass.z * .012, 0.)), b = texture2D(uNoise, p * 2.3 - vec2(uPass.z * .02, 0.));
    float m = up * .62 - side * .30 + (a.r - .5) * .85 + (b.g - .5) * .42 + (b.b - .4) * .22, w = k * 1.72 - .60 - m + 9. * step(.985, k);
    c *= 1. - .72 * smoothstep(-.42, .02, w);
    return mix(c, air * (.55 + .9 * step(.52, b.g) * step(.34, a.r)), smoothstep(0., .035, w));
  }
  vec4 a = texture2D(uNoise, p * vec2(.42, .75) + vec2(uPass.z * .020, uPass.z * .011)), b = texture2D(uNoise, p * vec2(1.1, 1.9) + vec2(uPass.z * .035, -uPass.z * .016));
  float n = a.r * .68 + b.g * .32, w = k * 1.62 - .22 - up * .45 - (n - .5) * .75 + step(.985, k); return mix(c, air * (.62 + .76 * n), smoothstep(0., .62, w));                          // a bank of mist
}
// What comes from behind him lights nothing and has no edge: it moves what it has not reached yet. p: heights of the picture, from the bottom left. More than 0: inside.
float tide(vec2 p) {
  vec4 a = texture2D(uNoise, vec2(p.x * .50 + uTide.z, p.y * .34 - uTide.y * .021)), b = texture2D(uNoise, vec2(p.x * 1.55 - uTide.z, p.y * .80 - uTide.y * .058));
  return uTide.x * (.015 + .16 * a.r + .115 * a.b * b.r + .045 * b.b) - p.y;
}
// The picture itself is torn, along a line, as one tears paper: both sides go away from each other with everything that is painted on them, and there is nothing behind.
// How much of the colour is left here; under zero, the bare fibre of what was torn.
float zig(float x) { float i = floor(x); return mix(h1(i), h1(i + 1.), fract(x)) - .5; }      // broken lines: paper does not tear in curves
float rip(inout vec2 at) {
  vec2 s = vec2(uGazeS.w, 1.), p = (floor(vUv * uSrcSize) + .5) / uSrcSize * s, a = uRip.xy * s, d = uRip.zw * s - a; float L = max(length(d), .001); vec2 u = d / L, n = vec2(-u.y, u.x);
  p -= a; float f = dot(p, u), g = f / (L * max(uTorn.y, .01)); if (g < 0. || g > 1.) return 1.;
  float w = uTorn.x * pow(g, .45) * pow(1. - g, .7) * 1.75, k = uTorn.z * 91., ends = smoothstep(0., .10, g);                   // widest a little before the middle, a point at both ends
  float e = dot(p, n) + (zig(f * 9. + k) * .022 + zig(f * 26. + k * 2.) * .019) * ends + zig(f * 74. + k * 3.) * .0105 + zig(f * 210. + k * 7.) * .0045, side = e > 0. ? 1. : -1., m = w * (1. + .5 * side * zig(f * 9. + k * 5.)), x = abs(e) - m;      // both sides are the same line: they would still fit together
  if (x < 0.) return 0.;
  at -= n / s * side * m * exp(-x / (m * 2.6 + .003));                          // what was here has gone aside, less and less
  float bare = (side > 0. ? .0012 + .0080 * max(zig(f * 88. + k) + zig(f * 260. + k) * .6 + .12, 0.) : .0045 * max(zig(f * 120. + k) - .12, 0.)) * smoothstep(0., .5, w / .014);
  return x < bare ? -1. : mix(.30, 1., smoothstep(0., .014, x));
}
// A silence: the place stops, and it is only a print of itself. Whoever is still alive in it has kept his colours (uApart of materials.js: what he is painted with has left no alpha).
float b2(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
vec3 print_(vec3 c) {
  vec2 g = floor(vUv * uSrcSize); float l = dot(c, vec3(.30, .59, .11)), t = floor(clamp(sqrt(l) * 1.3 - .13, 0., 1.) * 3. + b2(g * .5) * .25 + b2(g));      // the four tones of the interface (ui/press.js)
  return t < .5 ? vec3(.047, .047, .051) : t < 1.5 ? vec3(.122, .204, .200) : t < 2.5 ? vec3(.380, .486, .443) : vec3(.812, .776, .682);
}
// The end of a life. An engraver goes over the picture until nothing of it is left: strokes one way, then across them, then all of it is black. He begins at the edges, and he comes to the dead man last.
float stroke(vec2 g, float turn) { return abs(fract((g.x * turn + g.y * .62 + 3. * texture2D(uNoise, g * .0021).r) / 9.) - .5) * 2.; }
vec3 inks(vec3 c, float k) {
  vec2 g = floor(vUv * uSrcSize), f = (g + .5) / uSrcSize, p = (f - uGazeS.xy) * vec2(uGazeS.w * 1.5, 1.); float n = (texture2D(uNoise, f * vec2(uGazeS.w, 1.) * .9 + .37).r - .5) * .55 + (texture2D(uNoise, f * vec2(uGazeS.w, 1.) * 4.1).g - .5) * .16, a = (length(p) + n - mix(1.15, -.78, k)) / .72;
  if (a <= 0.) return c; float grain = (h1(g.x * .37 + g.y * 57.3) - .5) * .16;
  return stroke(g, 1.) < a * 1.9 + grain || stroke(g, -1.) < a * 1.9 - .55 + grain ? vec3(12., 12., 13.) / 255. : c * (1. - .5 * min(a, 1.));
}
void main() {
  vec2 at = vUv; float sea = -1., torn = 1., still = 0.;
  if (uHush.w > 0.) { vec2 p = (vUv - uHush.xy) * vec2(uGazeS.w, 1.5); float d = length(p), a = d - uHush.z; still = uHush.w * step(a + (texture2D(uNoise, p * 3.).r - .5) * .03, 0.); at -= p / max(d, .001) / vec2(uGazeS.w, 1.5) * .011 * exp(-a * a * 1200.) * smoothstep(.06, .18, uHush.z); }
  if (uHeave.w > 0.) { vec2 p = (vUv - uHeave.xy) * vec2(uGazeS.w, 1.5); float d = length(p), a = d - uHeave.z; at -= p / max(d, .001) / vec2(uGazeS.w, 1.5) * uHeave.w * smoothstep(0.02, 0.16, d) * exp(-a * a * 420.); }
  if (uTorn.x > 0.) torn = rip(at);
  if (uTide.x > 0.) { sea = tide(vec2(vUv.x * uGazeS.w, vUv.y)); float k = smoothstep(-.11, .01, sea); at += vec2((texture2D(uNoise, vUv * vec2(.9, 1.4) + uTide.y * .03).g - .5) * .05, .045) * k * k * uTide.x; }
  vec4 src = pick(at + uShift / uSrcSize); vec3 c = src.rgb; still *= src.a;       // the camera moves by whole pixels, the rest is here
  c = torn < 0. ? vec3(.50, .47, .39) * (.42 + 1.7 * dot(c, vec3(.33))) : c * torn;
  vec2 d = (vUv - uGazeS.xy) * vec2(uGazeS.w, 1.);
  float r = length(d) / max(uGazeS.z, .02), l = dot(c, vec3(.30, .59, .11));
  vec2 q = vUv * 2. - 1.; float edge = dot(q * vec2(.9, .75), q * vec2(.9, .75));
  c *= 1. - uB.x * smoothstep(.35, 1.9, edge) * .62;                           // vignette
  c *= 1. - smoothstep(1.2, 3.2, r) * uB.x * .30;
  if (uB.w > 0.) c = mix(c, vec3(l) * vec3(.93, .98, 1.04), clamp(uB.w * (.30 + 1.1 * smoothstep(.0, .85, edge)), 0., 1.));      // the colours go first, from the edges in
  if (still > 0.) c = mix(c, print_(c), still);
  if (uLost > 0.) {                                                            // it comes in from the edges, dot by dot: there the picture is only a print of itself, and he is the last to be one
    vec2 g = floor(vUv * uSrcSize), p = (vUv - uGazeS.xy) * vec2(1.8, 1.25); float w = dot(p, p) + (texture2D(uNoise, vec2(vUv.x * uGazeS.w, vUv.y) * vec2(1.7, 1.5)).r - .5) * .5 - mix(1.12, .02, uLost);
    if (w > 0. && w / .30 > b2(g * .5) * .25 + b2(g)) c = print_(c);
  }
  if (uRoom > 0.) {                                                            // dot by dot, in the four tones of the engravings, down to black
    vec2 g = floor(vUv * uSrcSize), f = (g + .5) / uSrcSize * 2. - 1.; float w = uRoom * smoothstep(.22, 1.12, dot(f * vec2(.86, .92), f * vec2(.86, .92)) + (texture2D(uNoise, f * vec2(.42, .80) + .37).r - .5) * .42), t = floor(w * 3. + b2(g * .5) * .25 + b2(g));
    c *= t < .5 ? 1. : t < 1.5 ? .52 : t < 2.5 ? .20 : .03;
  }
  if (sea > -.12) c *= 1. - smoothstep(-.009, .004, sea) - .55 * smoothstep(-.12, -.009, sea) * (1. - smoothstep(-.009, .004, sea));
  float hu = uA.y * smoothstep(.02, .80, edge);
  c = mix(c, vec3(l), clamp(max(uA.w, hu * 1.3), 0., 1.)); c *= 1. - hu * .92;
  if (uB.y > 0.) { float k = mix(1.9, .02, sqrt(uB.y)); c = mix(c, vec3(l), uB.y * .7) * (1. - smoothstep(k, k + .30, r)); }
  if (uEnd.x > 0.) { float k = smoothstep(0., .5, uEnd.x * 2.6 - length((vUv - uGazeS.xy) * vec2(uGazeS.w, 1.)) * 1.6), v = dot(c, vec3(.30, .59, .11)); c = mix(c, (pow(v, .92) * 1.18 + .024) * vec3(.98, 1., 1.02), k); }      // it goes from him outwards, and leaves the grey of ashes
  // the lethal blow: around the wound only (uHit: uv, radius), first nothing is left but what shines, then everything at once; no colour
  if (uA.z > 0.) { float k = 1. - smoothstep(.45, 1., length((vUv - uHit.xy) * vec2(uGazeS.w, 1.)) / uHit.z); if (k > 0.) c = mix(c, uA.z > 1.5 ? vec3(smoothstep(.50, .58, l)) : vec3(.72, .74, .76) * smoothstep(.13, .30, l), .85 * k); }
  if (uPass.x > 0.) c = through(c, r);
  c += (h(floor(vUv * uSrcSize)) - .5) * uB.z * (.35 + l);
  if (uEnd.y > 0.) c = inks(c, uEnd.y);
  if (uA.x > 0.) c = mix(c, vec3(12., 12., 13.) / 255., dark(uA.x, r));                              // the night between two lives, as black as the paper of the interface
  gl_FragColor = vec4(c, 1.);
}`;

// The birds one still sees in the spray: where in the picture (fractions of it, from the bottom left), how large (heights of the picture), how blurred.
const BIRDS = [[0.32, 0.40, 0.040, 0.5], [0.70, 0.29, 0.048, 0.3], [0.44, 0.68, 0.066, 0], [0.16, 0.81, 0.088, 0], [0.82, 0.60, 0.100, 0.4]];
const AIRS = ['leaves', 'mist', 'dark', 'smoke', 'spray', 'candle', 'well', 'ebb', 'banner', 'thicket', 'shutters', 'sparks', 'pages'], TURNS = ['smoke', 'spray', 'candle', 'well', 'ebb', 'banner', 'thicket', 'shutters', 'sparks', 'pages'], GAPE = 0.021, HEAVE = 0.85;               // heights of the picture: half of what is missing where it is widest; seconds a push from below takes to leave the picture
export class Post {
  constructor(stage) {
    this.stage = stage; this.went = 0; this.night = 0; this.hurt = 0; this.desat = 0; this.vignette = 1; this.dying = 0; this.grain = 0.035; this.flashN = 0; this.quiet = 0; this.beat = 0; this.wait = null; this.drain = 0; this.lost = 0; this.tide = 0; this.swell = 0; this.torn = null; this.room = 0; this.grey = 0; this.ink = 0;      // torn: { x, y, z, ux, uz, len, open, run } of game/works.js
    this.uniforms = { uSrc: { value: null }, uSrcSize: { value: new Vector2(540, 1170) }, uOutSize: { value: new Vector2(1080, 2340) }, uShift: { value: new Vector2() }, uGazeS: { value: new Vector4(0.5, 0.5, 0.3, 0.46) }, uA: { value: new Vector4() }, uB: { value: new Vector4() }, uSeed: { value: 0 }, uRoom: { value: 0 }, uEnd: { value: new Vector2() }, uPass: { value: new Vector4() }, uAir: { value: new Vector3() }, uNoise: { value: noiseTexture() }, uSmoke: { value: noiseTexture() }, uDusk: { value: 0 }, uWind: { value: 1 }, uFlock: { value: noiseTexture() }, uBirds: { value: BIRDS.map(() => new Vector4()) }, uHangs: { value: BIRDS.map(() => new Vector4()) }, uTide: { value: new Vector3() }, uHush: { value: new Vector4() }, uHeave: { value: new Vector4() }, uLost: { value: 0 }, uRip: { value: new Vector4() }, uTorn: { value: new Vector3() }, uHit: { value: new Vector3(0.5, 0.5, 0.1) } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    this.scene = new Scene(); this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); const m = new Mesh(new PlaneGeometry(2, 2), this.material); m.frustumCulled = false; this.scene.add(m);
    this.v = new Vector3(); this.size = new Vector2();
  }
  // Two pictures, a thumb's width, and then not again for seven seconds: a screen that flashes hurts some people, and what comes often is no longer an event.
  flash(frames = 2) { if (this.quiet > 0) return; this.quiet = 7; this.flashN = frames; }
  // It has no light and no colour: it moves what is there, once, from that point outwards.
  heaves(x, z) { this.heave = { x, z, t: 0 }; }
  // Two beats of a heart that missed one.
  hit(amount = 0.5) { this.beat = 0.0001; this.beatK = clamp(0.45 + amount * 0.8); }
  // The air of a country (data/biomes.js), k of it. dusk: 1 when it is another country that lies behind it. From one to another it changes while nothing else can be seen.
  air(a, k, turn = 0, dusk = 0, wind = 1) { const U = this.uniforms; U.uWind.value = wind; if (a?.kind === 'spray' && turn !== this.hung) this.hangs(turn); const p = U.uPass.value, out = k < this.went; this.went = k; p.x = clamp(k); if (out && TURNS.includes(a?.kind) && p.x > 0) p.x = 2 - p.x; if (!a) return; p.y = AIRS.indexOf(a.kind); p.w = turn; U.uDusk.value = dusk; U.uAir.value.fromArray(a.color); }
  // The bank this land is left through, and the birds that hang in it.
  dress(bank, flock) { const U = this.uniforms; if (bank) U.uSmoke.value = bank; if (flock) U.uFlock.value = flock; }
  // Which birds hang in the spray this time, and where: never the same picture twice.
  hangs(turn) {
    this.hung = turn; const U = this.uniforms, { w, h, birds } = FLOCK; let q = turn; const dice = () => (q = (q * 9301.7 + 0.2113) % 1), side = dice() < 0.5, first = Math.floor(dice() * birds.length);
    for (const [i, [x, y, tall, soft]] of BIRDS.entries()) {
      const [l, t, a, c] = birds[(first + i * 7) % birds.length]; U.uBirds.value[i].set(l / w, t / h, a / w, c / h);
      U.uHangs.value[i].set(((side ? 1 - x : x) + (dice() - 0.5) * 0.1) * U.uGazeS.value.w, y + (dice() - 0.5) * 0.09, tall * (0.85 + dice() * 0.4), (1 + soft) * (dice() < 0.5 ? -1 : 1));
    }
  }
  render(renderer, src, dt = 0.016, time = 0, real = Math.max(dt, 1 / 60)) {
    const U = this.uniforms, s = this.stage, w = s?.gaze;
    let hurt = this.hurt; this.quiet -= real;
    if (this.beat > 0) { this.beat += real; const b = this.beat, k = Math.exp(-b * 7) + 0.75 * Math.exp(-Math.max(0, b - 0.32) * 6) * (b > 0.32 ? 1 : 0); hurt = Math.max(hurt, k * this.beatK); if (b > 1.4) this.beat = 0; }
    U.uSrc.value = src.isTexture ? src : src.texture; const img = U.uSrc.value.image; if (img?.width) U.uSrcSize.value.set(img.width, img.height);
    const sh = s?.cam?.shift; if (sh) U.uShift.value.set(sh[0], sh[1]);
    const t = renderer.getRenderTarget(); if (t) U.uOutSize.value.set(t.width, t.height); else renderer.getDrawingBufferSize(U.uOutSize.value);
    if (w && s.camera) { this.v.copy(w.pos).project(s.camera); const a = s.camera.aspect || 0.46, hgt = 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(w.pos); U.uGazeS.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, Math.max(0.03, w.light.radius / hgt), a); }
    U.uA.value.set(clamp(this.night), clamp(hurt), this.flashN > 0 ? this.flashN : 0, clamp(this.desat)); U.uB.value.set(this.vignette, clamp(this.dying), this.grain, clamp(this.drain)); U.uTide.value.set(clamp(this.tide), time, this.swell); U.uLost.value = clamp(this.lost); U.uRoom.value = this.room; U.uEnd.value.set(clamp(this.grey), clamp(this.ink)); U.uSeed.value = (Math.floor(time * 24) * 0.137) % 1; U.uPass.value.z = time;
    const S = s?.still, H = U.uHush.value; H.w = 0;
    if (S && S.k > 0 && s.camera) { this.v.set(S.x, 0.9, S.z); const tall = 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(this.v); this.v.project(s.camera); H.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, S.r / tall, clamp(S.k)); }
    const E = this.heave, W = U.uHeave.value; W.w = 0; if (E && s?.camera) { E.t += dt; if (E.t > HEAVE) this.heave = null; else { this.v.set(E.x, 0, E.z).project(s.camera); W.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, E.t * 1.15, 0.017 * (1 - E.t / HEAVE)); } }
    const T = this.torn, O = U.uTorn.value; O.x = 0;
    if (T && T.open > 0 && s?.camera) {
      const v = this.v, R = U.uRip.value; v.set(T.x, T.y, T.z).project(s.camera); R.x = v.x * 0.5 + 0.5; R.y = v.y * 0.5 + 0.5; v.set(T.x + T.ux * T.len, T.y, T.z + T.uz * T.len).project(s.camera); R.z = v.x * 0.5 + 0.5; R.w = v.y * 0.5 + 0.5;
      O.set(T.open * GAPE, clamp(T.run), T.seed ??= Math.random());
    }
    if (this.flashN > 0) {
      const at = s?.fx?.struck, p = at && at.t < 0.4 ? at : s?.hero || s?.cam?.target;
      if (p && s.camera) { this.v.set(p.x, at === p ? p.y : (p.y || 0) + 1, p.z).project(s.camera); U.uHit.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, 0.095); }
      this.flashN--;
    }
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(this.scene, this.cam); renderer.autoClear = auto;
  }
}
