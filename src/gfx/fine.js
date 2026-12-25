import { WebGLRenderTarget, DepthTexture, UnsignedIntType, UnsignedByteType, RGBAFormat, NoColorSpace, LinearFilter, NearestFilter, Scene, OrthographicCamera, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, Vector2, Vector3, Vector4, Matrix4, CustomBlending, OneFactor, MaxEquation, RepeatWrapping } from 'three';
import { fullScreen } from './shadows.js';
import { lightUniforms, LIGHT_GLSL } from './light.js';
import { FINE, RICH } from './fineflag.js';
import { COS, SIN } from './camera.js';
import { MOONLIGHT } from '../data/moonlight.js';
export { FINE };

// The graphic trial: what the moon reaches, the air between us and the ground, what shines, and the film it is all taken on.
//   maps      once for each place: its painted things seen along the moon, laid on the ground and blurred the more the higher they are; the colours of its windows in the same way
//   wisps     once for all: a piece of torn mist without a seam, drawn out by eddies
//   air       each picture, at a quarter of its size: what light there is in the air near the ground, and the dark of the corners
//   sheets    in the last pass, at the full size: three sheets of mist one above the other, whose edges are cut, and which take the light of the air
//   bloom     four small pictures of what shines
//   develop   the picture is brought back to light, takes the air and the bloom, and goes through the curve of a film (ACES)
const target = (w, h, o) => new WebGLRenderTarget(w, h, { format: RGBAFormat, type: UnsignedByteType, colorSpace: NoColorSpace, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter, ...o });
const alone = (m) => { const s = new Scene(); s.matrixWorldAutoUpdate = false; s.add(m); return s; };
const PER_M = 24, MOST = 1024, EDGE = 3;                                      // texels a metre, texels a side, metres round the place

const CAST_VERT = /* glsl */`
attribute vec4 aUv; uniform vec4 uRect; uniform vec2 uAlong; varying vec2 vUv1; varying float vY;
void main() { vUv1 = aUv.xy; vY = position.y; vec2 g = position.xz + uAlong * position.y; gl_Position = vec4((g - uRect.xy) * uRect.zw * 2.0 - 1.0, 0.0, 1.0); }`;
const SLICE = 'vec4(step(vY, 1.0), step(1.0, vY) * step(vY, 3.0), step(3.0, vY), 1.0)';
const CAST_FRAG = /* glsl */`
uniform sampler2D uPic; uniform float uTint; varying vec2 vUv1; varying float vY;
void main() {
  vec4 c = texture(uPic, vUv1); if (c.a < 0.45) discard;
  if (uTint < 0.5) { gl_FragColor = ${SLICE}; return; }
  float hi = max(c.r, max(c.g, c.b)), sat = (hi - min(c.r, min(c.g, c.b))) / max(hi, 0.001), k = smoothstep(0.42, 0.62, sat) * smoothstep(0.010, 0.05, hi) * step(0.6, vY);       // the stone of the frame has no colour
  gl_FragColor = vec4(pow(c.rgb / max(hi, 0.001), vec3(1.35)) * sqrt(hi) * k, k);
}`;
const WALL_FRAG = `varying float vY; void main() { gl_FragColor = ${SLICE}; }`;
// What stands higher than the picture and is never seen: the crowns of the wood, or the wall of a nave whose windows have no glass left. Only its shadow comes down.
const GOBO = /* glsl */`
varying vec2 vUv; uniform sampler2D uNoise; uniform vec4 uRect, uPool; uniform vec2 uAlong; uniform float uKind;
void main() {
  vec2 g = uRect.xy + vUv / uRect.zw, f = normalize(uAlong); float a = dot(g, vec2(f.y, -f.x)), b = dot(g, f), k; vec4 n = texture(uNoise, g * 0.031 + 0.4), m = texture(uNoise, vec2(a, b * 0.62) * 0.13);
  if (uKind < 1.5) {
    float open = uPool.z > 0.0 ? smoothstep(1.9, 1.05, length((g - uPool.xy) / uPool.zw)) : 0.0; k = smoothstep(0.60, 0.44, n.r * 0.62 + m.g * 0.38 + open * 0.2) * 0.95 * (1.0 - open);
  } else {
    float row = floor(b / 10.4), s = a + row * 2.1 + (n.g - 0.5) * 0.04, i = floor(s / 4.5), x = s - (i + 0.5) * 4.5, y = b - row * 10.4 + (n.b - 0.5) * 0.04, w = 1.3, tall = 8.4;        // lancets, two lights each, a bar across at every arm's length
    float arch = y > tall - 2.0 ? sqrt(max(1.0 - pow((y - tall + 2.0) / 2.0, 2.0), 0.0)) : 1.0, in_ = smoothstep(0.0, 0.07, w * arch - abs(x)) * smoothstep(0.55, 0.68, y) * smoothstep(tall, tall - 0.08, y);
    in_ *= smoothstep(0.09, 0.14, abs(x)) * mix(1.0, smoothstep(0.03, 0.07, abs(fract(y / 1.45) - 0.5)), 0.85); in_ *= 1.0 - smoothstep(0.70, 0.76, m.b) * 0.7; k = 0.94 * (1.0 - in_);
  }
  gl_FragColor = vec4(0.0, 0.0, k, 1.0);
}`;
const BLUR = /* glsl */`
varying vec2 vUv; uniform sampler2D uPic; uniform vec2 uStep; uniform vec4 uWide;
void main() {
  vec4 s = vec4(0.0); float w = 0.0;
  for (int i = -7; i <= 7; i++) { float x = float(i) / 7.0, g = exp(-x * x * 3.2); w += g; s += vec4(texture(uPic, vUv + uStep * uWide.x * x).r, texture(uPic, vUv + uStep * uWide.y * x).g, texture(uPic, vUv + uStep * uWide.z * x).b, texture(uPic, vUv + uStep * uWide.w * x).a) * g; }
  gl_FragColor = s / w;
}`;

const AIR = /* glsl */`
${LIGHT_GLSL}
varying vec2 vUv; uniform highp sampler2D uDepth; uniform sampler2D uNoise; uniform mat4 uBack; uniform vec3 uFrom, uHue; uniform vec4 uAir, uLit; uniform vec2 uHalf, uSizeAir; uniform float uTake, uShade;
vec3 placed(vec2 uv, float d) { vec4 q = uBack * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
float hides(highp sampler2D map, int row, vec3 l, vec3 p) {                    // one look, for the air: is there a wall or a trunk between p and this light
  vec2 q = p.xz - l.xz; int n = textureSize(map, 0).x; return 1.0 - behind(texelFetch(map, ivec2(int((atan(q.y, q.x) * 0.15915494 + 0.5) * float(n)) & (n - 1), row), 0), length(q) - 0.15, p.y, l.y);
}
void main() {
  float d = textureLod(uDepth, vUv, 0.0).r; vec3 p = placed(vUv, d); float j = bayer4(gl_FragCoord.xy) + 0.03125;                 // sixteen looks side by side, and TIDY takes the middle of the sixteen: nothing is left of the pattern
  // the dark of the corners: how much of what lies round this point is nearer to us than it is. Only what is within a forearm of it: what stands far in front of the ground is no corner, and would wear a black rim.
  float shut = 0.0; vec3 up = uView;
  if (uShade > 0.0) for (int i = 0; i < 6; i++) {
    float a = (float(i) + j) * 2.39996, r = (0.12 + 0.88 * (float(i) + 0.5) / 6.0); vec2 o = vec2(cos(a), sin(a)) * r * uHalf; float e = textureLod(uDepth, vUv + o, 0.0).r;
    vec3 q = placed(vUv + o, e) - p; float h = dot(q, up), l = length(q - up * h); shut += smoothstep(0.02 + l * 1.05, 0.16 + l * 1.4, h) * (1.0 - smoothstep(0.22, 0.50, h));       // the ground itself comes nearer to us towards the bottom: that is not a corner
  }
  float ao = 1.0 - uShade * shut / 6.0;
  // the light one crosses from the top of the mist down to what we see. How much mist there is to take it: SHEETS
  vec3 way = p - uFrom; way /= -way.y; float top = uAir.y * 1.25, low = max(p.y, 0.0); vec3 s = vec3(0.0);
  if (low < top && uAir.x > 0.0 && uTake > 0.5) {
    float n = uTake, dy = (top - low) / n;
    for (float i = 0.0; i < n; i++) {
      float y = top - (i + j) * dy; vec3 at = p - way * (y - p.y);
      float moon = moonVis(at) * breathes(landsAt(at)); vec3 l = (uSky * 0.22 + uFog * 0.25) * (1.0 - uDark) + uKey * moon * uLit.x * (1.0 - uDark);
      if (uGlassK > 0.0) l += panes(at) * uLit.y * (1.0 - uDark);
      vec3 g = uGazePos - at; float f = gazeFall(g); if (f > 0.004) l += uGazeCol * f * uLit.w * hides(uPolar, 0, uGazePos, at);
      for (int m = 0; m < FIRES; m++) { vec3 r = uFirePos[m].xyz - at; float d2 = dot(r, r), R = uFirePos[m].w; if (d2 >= R * R) continue; float b = fireFall(d2 + 0.35, R); if (uFireRow[m] >= 0.0) b *= hides(uPolarFire, int(uFireRow[m] + 0.5), uFirePos[m].xyz, at); l += uFireCol[m] * b * uLit.z * (1.0 - uDark); }
      s += l * uHue / n;
    }
    s *= behindDoor(p.xz); if (uEnds.z > 0.0) s *= smoothstep(uEnds.x, uEnds.x + uEnds.z, p.z) * (1.0 - smoothstep(uEnds.y - uEnds.z, uEnds.y, p.z));
  }
  float r = (bayer8(gl_FragCoord.xy) - 0.5) / 255.0; gl_FragColor = vec4(sqrt(clamp(s, 0.0, 1.0)) + r, ao + r);
}`;

// A cloud that eddies have drawn out into threads. Red, green: two of them. Blue: the side of the first that is turned to the light. Every step is a whole number of tiles, so that it has no seam.
const WISPS = /* glsl */`
varying vec2 vUv; uniform sampler2D uNoise;
float hill(vec2 u) { return textureLod(uNoise, u, 2.0).r + 0.45 * textureLod(uNoise, u * 2.0 + 0.37, 2.0).g; }
vec2 blown(vec2 u, float far) { const float e = 0.030; for (int i = 0; i < 28; i++) { float a = hill(u + vec2(0.0, e)) - hill(u - vec2(0.0, e)), b = hill(u + vec2(e, 0.0)) - hill(u - vec2(e, 0.0)); u += vec2(a, -b) * far; } return u; }
float cloud(vec2 u) { return textureLod(uNoise, u + 0.61, 1.0).r * 0.50 + textureLod(uNoise, u * 2.0 + 0.13, 0.0).g * 0.32 + textureLod(uNoise, u * 5.0, 0.0).r * 0.18; }
void main() {
  float a = cloud(blown(vUv, 0.0042)), b = cloud(blown(vUv + 0.5, -0.0038) + 0.29), c = cloud(blown(vUv + vec2(0.006, 0.010), 0.0042));
  gl_FragColor = vec4(clamp(vec3((a - 0.5) * 1.9 + 0.5, (b - 0.5) * 1.9 + 0.5, (a - c) * 3.2 + 0.5), 0.0, 1.0), 1.0);
}`;
// What the mist adds to the picture c, seen at p. uSheet: how much of the ground it covers, metres of one piece of it, how thick it gets, how fast it goes. l: the light there.
// Three sheets, the lowest first. Each one has holes, edges that are sharp on one side of a bank and melt on the other, and changes shape as it goes: two states of it, each blown a little further, take turns.
const SHEETS = /* glsl */`
uniform sampler2D uWisps, uNoise; uniform mat4 uBack; uniform vec3 uFrom, uHim; uniform vec4 uSheet, uWater; uniform float uTime, uTall;
vec3 sheets(vec3 c, vec3 l, vec2 uv) {
  vec4 q = uBack * vec4(vec3(uv, textureLod(uDepth, uv, 0.0).r) * 2.0 - 1.0, 1.0); vec3 p = q.xyz / q.w, way = p - uFrom; way /= -way.y;
  if (p.y > uTall) return c; vec2 bend = (textureLod(uNoise, p.xz * vec2(0.036, 0.026) + 0.2, 2.0).rg - 0.5) * 0.30;
  for (int i = 0; i < 3; i++) {
    float f = float(i), y = uTall * (0.10 + 0.36 * f), over = smoothstep(0.0, 0.10 + 0.14 * f, y - max(p.y, 0.0)); if (over <= 0.0) continue;
    vec2 g = (p - way * (y - p.y)).xz, w = g + uTime * uSheet.w * vec2(0.15 + 0.07 * f, 0.035 - 0.05 * f), z = w * vec2(1.0, 0.72) / (uSheet.y * (1.0 - 0.17 * f)) + f * vec2(0.37, 0.61); z = mat2(0.86, 0.51, -0.51, 0.86) * z;
    // where there is some: whole stretches of ground have none, and it comes and goes
    vec2 lies = textureLod(uNoise, g * vec2(0.021, 0.016) + uTime * uSheet.w * vec2(0.0016, -0.0011) + f * 0.23, 0.0).rg; float much = lies.r, near = uWater.z > 0.0 ? smoothstep(1.9, 0.9, length((g - uWater.xy) / uWater.zw)) : 0.0;
    float here = uSheet.x + (much - 0.5) * 1.30 + near * 0.05 - 0.10 * f, him = length((g - uHim.xz) * vec2(1.0, 0.8)); here -= 0.34 * smoothstep(1.5, 0.3, him);       // it opens round whoever walks in it
    if (here <= 0.02) continue;
    float t = uTime * uSheet.w * 0.045 + f * 0.33, t0 = fract(t), t1 = fract(t + 0.5), k = abs(t0 * 2.0 - 1.0);
    vec3 a = mix(textureLod(uWisps, z - bend * t0, 0.0).rgb, textureLod(uWisps, z - bend * t1 + 0.43, 0.0).rgb, k); float d = f > 0.5 && f < 1.5 ? a.g : a.r;
    // an edge as sharp as here, as soft as there
    float edge = mix(0.05, 0.34, smoothstep(0.35, 0.75, lies.g)), at = 1.0 - here, body = smoothstep(at - edge * 0.25, at + edge, d), inner = smoothstep(at, at + 0.55, d);
    c = mix(c, l * (0.62 + 0.55 * inner + (a.b - 0.5) * 0.9), clamp(body * (0.34 + 0.66 * inner) * uSheet.z * over * (1.0 - 0.18 * f), 0.0, 0.95));
  }
  return c;
}`;

// The middle of sixteen looks, but only of those that see what lies as far as this one: the mist behind a trunk does not take the dark of the trunk.
const FAR = /* glsl */`uniform highp sampler2D uDepth; uniform vec2 uNear; float far(vec2 uv) { return uNear.x * uNear.y / (uNear.y - textureLod(uDepth, uv, 0.0).r * (uNear.y - uNear.x)); }
float alike(float d) { d *= d * 9.0; return 1.0 / (1.0 + d * d); }`;
const TIDY = /* glsl */`
varying vec2 vUv; uniform sampler2D uPic; uniform vec2 uStep; ${FAR}
void main() {
  float d = far(vUv), w = 0.0; vec4 s = vec4(0.0);
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 at = vUv + vec2(float(x), float(y)) * uStep; float k = alike(far(at) - d); s += textureLod(uPic, at, 0.0) * k; w += k; }
  gl_FragColor = s / w;
}`;

// What finish() (light.js) has done to the light of the picture, undone.
const LIGHT_BACK = /* glsl */`
vec3 back(vec3 c) { c = clamp(c, 0.0, 1.0); c *= c * (c * 0.305306 + 0.682171) + 0.012523; return -log(1.0 - min(c, 0.95)) / 1.12; }`;
const BRIGHT = /* glsl */`
varying vec2 vUv; uniform sampler2D uPic; uniform vec2 uStep; ${LIGHT_BACK}
vec3 at(vec2 o) { return texture(uPic, vUv + o * uStep).rgb; }
void main() { vec3 c = back((at(vec2(-1.0, -1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, 1.0))) * 0.25); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(sqrt(min(c * smoothstep(0.38, 1.4, l) / (2.0 + l * 0.7), 1.0)), 1.0); }`;
const SMALLER = /* glsl */`
varying vec2 vUv; uniform sampler2D uPic; uniform vec2 uStep;
vec3 at(vec2 o) { vec3 c = texture(uPic, vUv + o * uStep).rgb; return c * c; }
void main() { gl_FragColor = vec4(sqrt((at(vec2(0.0)) * 4.0 + at(vec2(-1.0, -1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, 1.0))) * 0.125), 1.0); }`;
const LARGER = /* glsl */`
varying vec2 vUv; uniform sampler2D uPic, uWith; uniform vec2 uStep; uniform float uMore;
vec3 at(vec2 o) { vec3 c = texture(uPic, vUv + o * uStep).rgb; return c * c; }
void main() {
  vec3 c = (at(vec2(-1.0, 0.0)) + at(vec2(1.0, 0.0)) + at(vec2(0.0, -1.0)) + at(vec2(0.0, 1.0))) / 12.0 * 1.0 + (at(vec2(-0.5, -0.5)) + at(vec2(0.5, -0.5)) + at(vec2(-0.5, 0.5)) + at(vec2(0.5, 0.5))) / 6.0;
  vec3 w = texture(uWith, vUv).rgb; gl_FragColor = vec4(sqrt(min(c * uMore + w * w, 1.0)), 1.0);
}`;
const DEVELOP = /* glsl */`
varying vec2 vUv; uniform sampler2D uPic, uAirPic, uShines; uniform vec2 uStep; uniform vec3 uLow, uHigh; uniform vec4 uFilm; ${FAR} ${LIGHT_BACK} ${SHEETS}
float b2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
vec3 aces(vec3 c) {                                                             // the fit of Stephen Hill
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
void main() {
  vec4 src = texture(uPic, vUv); vec3 c = back(src.rgb);
  // the air was looked at in a small picture: of its four points round this one, those count that lie as far
  vec2 g0 = vUv / uStep - 0.5, f0 = fract(g0), a0 = (floor(g0) + 0.5) * uStep; vec4 air = vec4(0.0); float d = far(vUv), sum = 0.0;
  for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1), float(i >> 1)), at = a0 + o * uStep, m = mix(1.0 - f0, f0, o); float k = (m.x * m.y + 0.002) * alike(far(at) - d); air += texture(uAirPic, at) * k; sum += k; }
  air /= max(sum, 1e-6);
  c = c * air.a; c = sheets(mix(c, air.rgb * air.rgb * uFilm.z, uFilm.w), air.rgb * air.rgb * uFilm.z, vUv); vec3 b = texture(uShines, vUv).rgb; c += b * b * uFilm.y;
  float l = dot(c, vec3(0.27, 0.62, 0.11)); c *= mix(uLow, uHigh, smoothstep(0.01, 0.5, l)); c = aces(c * uFilm.x);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(0.41666)) - 0.055, step(vec3(0.0031308), c));
  vec2 g = gl_FragCoord.xy; gl_FragColor = vec4(c + ((b2(g * 0.25) * 0.0625 + b2(g * 0.5) * 0.25 + b2(g)) / 1.3125 - 0.5) / 255.0, src.a);
}`;

// With the mist alone there is no film: the picture keeps its own colours, and only what the air adds to it or hides of it is laid on.
const LAID = /* glsl */`
vec3 shown(vec3 c) { c = 1.0 - exp(-max(c, 0.0) * 1.12); return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(0.41666)) - 0.055, step(vec3(0.0031308), c)); }
`, PLAIN = DEVELOP.replace('void main() {', `${LAID}void main() {`).replace(/  c = c \* air\.a[^]*?\n  vec2 g = /, '  c = clamp(src.rgb + shown(sheets(mix(c, air.rgb * air.rgb * uFilm.z, uFilm.w), air.rgb * air.rgb * uFilm.z, vUv)) - shown(c), 0.0, 1.0);\n  vec2 g = ');

export class Fine {
  constructor(stage) {
    this.stage = stage; this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); this.look = null; this.dirty = false; this.moon = this.glass = this.spare = null; this.scenes = [];
    const U = lightUniforms, pass = (frag, u) => { const m = fullScreen(frag, u), s = alone(m); this.scenes.push(s); return { s, u }; }, v = (x) => ({ value: x });
    this.rect = v(new Vector4(0, 0, 1, 1)); this.along = v(new Vector2());
    const cast = (fragmentShader, u) => new ShaderMaterial({ uniforms: { uRect: this.rect, uAlong: this.along, ...u }, vertexShader: CAST_VERT, fragmentShader, side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor });
    this.cards = [0, 1].map(() => cast(CAST_FRAG, { uPic: v(null), uTint: v(0) })); this.walls = cast(WALL_FRAG, {});
    this.blur = pass(BLUR, { uPic: v(null), uStep: v(new Vector2()), uWide: v(new Vector4()) });
    this.air = pass(AIR, { ...U, uDepth: v(null), uNoise: v(null), uBack: v(new Matrix4()), uFrom: v(new Vector3()), uHue: v(new Vector3(1, 1, 1)), uAir: v(new Vector4()), uLit: v(new Vector4()), uHalf: v(new Vector2()), uSizeAir: v(new Vector2()), uTake: v(7), uShade: v(0.6) });
    this.tidy = pass(TIDY, { uPic: v(null), uStep: v(new Vector2()), uDepth: this.air.u.uDepth, uNear: (this.near = v(new Vector2(1, 2))) });
    this.gobo = pass(GOBO, { uNoise: v(null), uRect: this.rect, uAlong: this.along, uKind: v(1), uPool: U.uPool });
    this.bright = pass(BRIGHT, { uPic: v(null), uStep: v(new Vector2()) }); this.smaller = pass(SMALLER, { uPic: v(null), uStep: v(new Vector2()) }); this.larger = pass(LARGER, { uPic: v(null), uWith: v(null), uStep: v(new Vector2()), uMore: v(1) });
    this.film = pass(RICH ? DEVELOP : PLAIN, { uPic: v(null), uAirPic: v(null), uShines: v(null), uStep: v(new Vector2()), uLow: v(new Vector3(1, 1, 1)), uHigh: v(new Vector3(1, 1, 1)), uFilm: v(new Vector4(1, 0, 1, 0)), uDepth: this.air.u.uDepth, uNear: this.near, uWisps: v(null), uNoise: this.air.u.uNoise, uBack: this.air.u.uBack, uFrom: this.air.u.uFrom, uHim: U.uFocus, uSheet: v(new Vector4()), uWater: U.uPool, uTime: U.uTime, uTall: v(1) });
    this.weave = pass(WISPS, { uNoise: v(null) }); this.wisps = null;
    this.airT = target(4, 4); this.clean = target(4, 4); this.out = target(4, 4); this.glow = [0, 1, 2, 3].map(() => target(4, 4)); this.back = [0, 1, 2].map(() => target(4, 4)); this.inv = new Matrix4();
    // what one sees through needs to know how far everything is
    const t = stage.target; t.depthTexture = new DepthTexture(4, 4, UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = NearestFilter;
  }
  sized(w, h) {
    for (const t of [this.airT, this.clean]) t.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); this.out.setSize(w, h);
    if (RICH) this.glow.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)))); if (RICH) this.back.forEach((t, i) => t.setSize(this.glow[i].width, this.glow[i].height));
  }
  // ---- a new place
  build(zone) {
    const all = MOONLIGHT[zone.pictures || zone.biome] || MOONLIGHT[zone.biome] || MOONLIGHT.foret, L = this.look = RICH ? all : { ...all, ...all.alone }, U = lightUniforms, b = zone.bounds; this.zone = zone;
    U.uKey.value.fromArray(L.key); U.uFall.value.set(L.fall[0], L.fall[1], L.breath, 0); U.uDamp.value = L.damp; U.uGlassK.value = 0;
    const m = this.stage.mood, k0 = L.fill ?? 1; for (const n of ['sky', 'under', 'moon']) m[n] = m[n].map((c) => c * k0);
    const l = zone.lake; if (l) U.uPool.value.set(l.x, l.z, l.rx, l.rz); else U.uPool.value.set(0, 0, 0, 0);
    let x0 = b.minX - EDGE, z0 = b.minZ - EDGE, W = b.maxX - b.minX + EDGE * 2, H = b.maxZ - b.minZ + EDGE * 2; const k = Math.min(PER_M, MOST / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
    this.rect.value.set(x0, z0, 1 / W, 1 / H); U.uMoonRect.value.copy(this.rect.value); this.along.value.set(...L.fall); this.perM = k;
    for (const n of ['moon', 'glass', 'spare']) { this[n]?.dispose(); this[n] = null; } this.dirty = L.key[2] > 0; if (this.dirty) { this.moon = target(w, h); this.spare = target(w, h); if (L.glass) this.glass = target(w, h); }
    const a = this.air.u, f = this.film.u; a.uAir.value.set(L.fog[0], L.fog[1], 0, 0); a.uHue.value.fromArray(L.hue); a.uLit.value.fromArray(L.lit); this.film.u.uSheet.value.fromArray(L.mist); if (RICH) this.film.u.uSheet.value.z *= 0.85; this.film.u.uTall.value = L.fog[1]; f.uLow.value.fromArray(L.low); f.uHigh.value.fromArray(L.high);
  }
  lost() { this.wisps = null; this.arrived(); }                                    // the phone has taken its memory back: all that was drawn once is drawn again
  arrived() { if (this.look && this.look.key[2] > 0) this.dirty = true; }
  // The cards of the place, each one a piece of paper that stands: where its corners are, and what is painted there.
  papers(book, only) {
    const pos = [], uv = [], idx = [];
    for (const [p, r] of book.cards || []) {
      const pane = /^glass_(blue|red)/.test(p.id); if (r.flat || r.hang || p.wall !== undefined || (only && !pane) || r.h3 < 0.25) continue;
      const s = p.s || 1, k = p.flip ? -s : s, x = p.x + (r.dx || 0) * k, z = p.z + (r.dz || 0) * s, y = p.y || 0, top = (r.up * s) / COS, foot = r.v0 + (r.up / (r.up + r.down)) * (r.v1 - r.v0), o = pos.length / 3;
      pos.push(x - r.left * k, y, z, x + r.right * k, y, z, x - r.left * k, y + top, z, x + r.right * k, y + top, z); uv.push(r.u0, foot, 0, 0, r.u1, foot, 0, 0, r.u0, r.v0, 0, 0, r.u1, r.v0, 0, 0); idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    }
    return pos.length ? this.sheet(pos, uv, idx) : null;
  }
  sheet(pos, uv, idx) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aUv', new BufferAttribute(new Float32Array(uv), 4)); g.setIndex(idx); return g; }
  // Walls have a thickness: both faces and the two ends, from the ground to the top, in the three slices of height.
  stones(zone) {
    const pos = [], uv = [], idx = [], quad = (a, b, y0, y1) => { const o = pos.length / 3; pos.push(a[0], y0, a[1], b[0], y0, b[1], a[0], y1, a[1], b[0], y1, b[1]); for (let i = 0; i < 16; i++) uv.push(0); idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
    for (const w of zone.walls || []) {
      const p = w.path, m = w.closed ? p.length : p.length - 1, t = (w.t || 0.4) / 2, h = w.h || 1;
      for (let i = 0; i < m; i++) {
        const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], l = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / l) * t, nz = ((bx - ax) / l) * t, q = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
        for (const [y0, y1] of [[0, 1], [1, 3], [3, 9]]) if (h > y0 + 0.02) for (let e = 0; e < 4; e++) quad(q[e], q[(e + 1) % 4], y0 + 0.001, Math.min(y1, h) - 0.001);
      }
    }
    return pos.length ? this.sheet(pos, uv, idx) : null;
  }
  bake(r) {
    const { stage, zone } = this, kit = stage.kit, page = kit.pages?.[zone.pictures || zone.biome], pics = [kit.propC, page?.C], U = lightUniforms; this.dirty = false;
    const draw = (to, only) => {
      const s = new Scene(); s.matrixWorldAutoUpdate = false; const all = [];
      stage.sprites.books.forEach((b, i) => { const g = pics[i] && this.papers(b, only); if (!g) return; const m = this.cards[i]; m.uniforms.uPic.value = pics[i]; m.uniforms.uTint.value = only ? 1 : 0; all.push([g, m]); });
      if (!only) { const g = this.stones(zone); if (g) all.push([g, this.walls]); }
      for (const [g, m] of all) { const q = new Mesh(g, m); q.frustumCulled = false; s.add(q); }
      r.setRenderTarget(to); r.setClearColor(0, 0); r.clear(true, false, false); if (!only && this.look.gobo) { this.gobo.u.uNoise.value = kit.noise; this.gobo.u.uKind.value = this.look.gobo; r.render(this.gobo.s, this.cam); } r.render(s, this.cam); r.setClearColor(0x000000, 1); for (const [g] of all) g.dispose(); return all.length;
    };
    // the higher it is, the softer its shadow
    const soften = (t, wide) => { const u = this.blur.u; for (const [from, to, x, y] of [[t, this.spare, 1 / t.width, 0], [this.spare, t, 0, 1 / t.height]]) { u.uPic.value = from.texture; u.uStep.value.set(x, y); u.uWide.value.set(...wide).multiplyScalar(this.perM); r.setRenderTarget(to); r.render(this.blur.s, this.cam); } };
    draw(this.moon, false); soften(this.moon, [0.06, 0.13, this.look.soft, this.look.soft]); U.uMoonMap.value = this.moon.texture; U.uFall.value.w = 1;
    if (this.glass) { const n = draw(this.glass, true); soften(this.glass, [0.10, 0.10, 0.10, 0.10]); U.uGlassMap.value = this.glass.texture; U.uGlassK.value = n ? this.look.glass : 0; }
    r.setRenderTarget(null);
  }
  // Drawn by the phone itself, once: nothing to fetch.
  weaves(r) { const n = 512, t = this.wisps = target(n, n, { wrapS: RepeatWrapping, wrapT: RepeatWrapping }); this.weave.u.uNoise.value = this.stage.kit.noise; r.setRenderTarget(t); r.render(this.weave.s, this.cam); r.setRenderTarget(null); this.film.u.uWisps.value = t.texture; }
  before(r) { if (!this.wisps && this.stage.kit) this.weaves(r); if (this.dirty && this.stage.kit) this.bake(r); }
  // ---- one picture: from what the scene has painted to what the last pass shows
  render(r, camera, scene) {
    const { stage, look: L } = this, plan = stage.plan, w = scene.width, h = scene.height, run = (p, to) => { r.setRenderTarget(to); r.render(p.s, this.cam); };
    const a = this.air.u; a.uDepth.value = scene.depthTexture; a.uNoise.value = stage.kit?.noise || null; a.uBack.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); a.uFrom.value.setFromMatrixPosition(camera.matrixWorld);
    const tall = stage.cam.span; a.uHalf.value.set((0.40 / tall) * (h / w), 0.40 / tall); a.uTake.value = Math.min(plan.air ?? 4, 4);          // the light alone changes slowly: four looks are enough
    a.uShade.value = plan.air === 0 || !RICH ? 0 : 0.9; run(this.air, this.airT);
    const t = this.tidy.u; t.uPic.value = this.airT.texture; t.uStep.value.set(1 / this.airT.width, 1 / this.airT.height); this.near.value.set(camera.near, camera.far); run(this.tidy, this.clean);
    let from = scene; if (RICH) {
    this.glow.forEach((t, i) => { const p = i ? this.smaller : this.bright; p.u.uPic.value = from.texture; p.u.uStep.value.set(1 / from.width, 1 / from.height); run(p, t); from = t; });
    from = this.glow[3]; for (let i = 2; i >= 0; i--) { const u = this.larger.u, to = this.back[i]; u.uPic.value = from.texture; u.uWith.value = this.glow[i].texture; u.uStep.value.set(1 / from.width, 1 / from.height); u.uMore.value = 0.85; run(this.larger, to); from = to; }
    }
    const f = this.film.u; f.uPic.value = scene.texture; f.uAirPic.value = this.clean.texture; f.uShines.value = from.texture; f.uStep.value.set(1 / this.airT.width, 1 / this.airT.height); f.uFilm.value.set(L.expose, L.bloom, lightUniforms.uExposure.value, L.fog[0]); run(this.film, this.out);
    r.setRenderTarget(null); return this.out.texture;
  }
}
