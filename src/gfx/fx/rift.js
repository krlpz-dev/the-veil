import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DstColorFactor, Mesh, OneFactor, ShaderMaterial, SrcColorFactor, Vector4, ZeroFactor } from 'three';
import { N, REACH, RUN, TOP } from '../../world/cracks.js';
import { clamp } from '../../core/mathx.js';
import { dataTexture } from '../assets.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';
import { CELL } from './atlas.js';
import { MODE } from './batch.js';

// A breach. What fills it is matter, and it behaves like water, but nothing of the world is seen in it: no light, no mist, no ripple.
// It lies on the ground, under everything that is painted there: a root, a fern, a stone go on standing in it. For bodies it comes a hand higher (OVER): whoever walks in it has no feet any more, and the dead are covered as it comes up.
// Then the ground itself: it has been lifted along each crack, and everything near the black has lost some of its light.
const DEEP = 0.21, GRID = 44, GRAINS = 90;                                  // metres it stands above the ground in the middle; squares on a side
const ASH = [0.50, 0.49, 0.44], R = Math.random;

const COMMON = /* glsl */`
uniform sampler2D uMap, uNoise; uniform vec4 uAt, uNow;                     // corner xz, 1 / size, radius | metres the cracks have run, half their width (m), how far the black has come up, where in the noise
const float REACH = ${REACH.toFixed(2)}, RUN = ${RUN.toFixed(2)}, TOP = ${TOP.toFixed(2)};
float crackAt(vec4 m, float rough) { return uNow.y * m.a * smoothstep(0.0, 0.5, uNow.x - m.g * RUN) * (0.35 + 1.5 * rough); }      // half its width here, now`;

const V_BLACK = /* glsl */`
${COMMON}
varying vec3 vPos;
void main() {
  vec2 q = position.xz; vec4 m = texture(uMap, q); float up = clamp((uNow.z - m.b * TOP) * uAt.w, 0.0, 0.6) / 0.6;
  vPos = vec3(uAt.xy + q / uAt.z, 0.0).xzy;
#ifdef OVER
  vPos.y = 0.012 + ${DEEP.toFixed(2)} * up * up * (3.0 - 2.0 * up);
#else
  vPos.y = 0.009;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`;
const F_BLACK = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
${COMMON}
varying vec3 vPos;
void main() {
  vec2 p = vPos.xz; vec4 m = texture(uMap, (p - uAt.xy) * uAt.z), a = texture(uNoise, p * 0.43 + uNow.w), b = texture(uNoise, p * 1.7 - uNow.w);
  float fine = (a.r - 0.5) * 0.30 + (b.g - 0.5) * 0.16, c = crackAt(m, b.b) - m.r * REACH + (b.r - 0.5) * 0.012, pool = (uNow.z - m.b * TOP) * uAt.w + fine, e = max(c, pool);
  if (e > 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
#ifdef OVER
  discard;
#else
  float torn = smoothstep(0.47, 0.60, texture(uNoise, p * 0.8 - uNow.w * 3.0).r), bare = pool > c ? torn * (0.010 + 0.026 * b.b) : 0.0; if (e < -bare || bare <= 0.0) discard;                                  // what is left of the ground at its edge: bare fibre, in long torn stretches. None along the cracks
  float l = dot(lightAt(vec3(p.x, 0.1, p.y)), vec3(0.3, 0.55, 0.15));
  gl_FragColor = vec4(vec3(0.50, 0.47, 0.39) * clamp(0.30 + 1.1 * l, 0.0, 1.25), 1.0);
#endif
}`;

const V_SOIL = /* glsl */`
${COMMON}
varying vec3 vPos;
void main() { vPos = vec3(uAt.x + position.x / uAt.z, 0.006, uAt.y + position.z / uAt.z); gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }`;
const F_SOIL = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
${COMMON}
uniform float uLift;
varying vec3 vPos;
void main() {
  vec2 p = vPos.xz, q = (p - uAt.xy) * uAt.z; vec4 m = texture(uMap, q), b = texture(uNoise, p * 1.7 - uNow.w), a = texture(uNoise, p * 0.43 + uNow.w); const float D = 1.5 / ${N.toFixed(1)};
  float run = smoothstep(0.0, 0.7, uNow.x - m.g * RUN), far = m.r * REACH, on = run * smoothstep(0.02, 0.4, m.a), dry = -((uNow.z - m.b * TOP) * uAt.w + (a.r - 0.5) * 0.30);
  vec2 g = vec2(texture(uMap, q + vec2(D, 0.0)).r - texture(uMap, q - vec2(D, 0.0)).r, texture(uMap, q + vec2(0.0, D)).r - texture(uMap, q - vec2(0.0, D)).r); g /= max(length(g), 0.02);      // away from the crack
  // each side of it leans away from it: one catches the light, the other loses it
  vec2 to = uGazePos.xz - p; to /= max(length(to), 0.4);
  float lean = exp(-far / 0.115) * on * uLift * (0.55 + 0.9 * b.b), k = (dot(g, to) * 0.62 + dot(g, normalize(uMoonDir.xz)) * 0.38) * lean;
  float v = 0.5 + 0.44 * clamp(k, -0.85, 1.0); v *= 1.0 - 0.62 * on * min(1.0, uLift) * exp(-max(far - crackAt(m, b.b), 0.0) / 0.022);
  v *= mix(1.0, mix(0.30, 1.0, smoothstep(-0.02, 0.75, dry)), clamp(uNow.z * 1.6 + 0.2, 0.0, 1.0));
  gl_FragColor = vec4(vec3(v), 1.0);
}`;

export class Rift {
  constructor(stage) {
    this.stage = stage; this.map = null; this.grains = null; this.lift = 0;
    this.uniforms = { ...lightUniforms, uMap: { value: null }, uNoise: { value: null }, uAt: { value: new Vector4() }, uNow: { value: new Vector4() }, uLift: { value: 0 } };
    const grid = (n) => { const g = new BufferGeometry(), p = new Float32Array((n + 1) ** 2 * 3), idx = []; for (let j = 0, o = 0; j <= n; j++) for (let i = 0; i <= n; i++, o += 3) { p[o] = i / n; p[o + 2] = j / n; if (i < n && j < n) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(idx); return g; };
    this.black = new Mesh(grid(1), new ShaderMaterial({ uniforms: this.uniforms, vertexShader: V_BLACK, fragmentShader: F_BLACK }));
    this.over = new Mesh(grid(GRID), new ShaderMaterial({ uniforms: this.uniforms, vertexShader: V_BLACK, fragmentShader: F_BLACK, defines: { OVER: 1 }, depthWrite: false }));      // after the bodies and before what is painted
    this.soil = new Mesh(grid(1), new ShaderMaterial({ uniforms: this.uniforms, vertexShader: V_SOIL, fragmentShader: F_SOIL, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: DstColorFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }));      // twice what is under it, times this: a half leaves it as it was
    this.over.renderOrder = 12; this.black.renderOrder = 25; this.soil.renderOrder = 2; this.black.name = 'rift'; this.over.name = 'rift over'; this.soil.name = 'rift soil'; this.all = [this.over, this.black, this.soil];
    for (const m of this.all) { m.frustumCulled = false; m.visible = false; stage?.scene?.add(m); }
  }
  // map: world/cracks.js, once it has a place.
  open(map) {
    const u = this.uniforms; this.close(); this.map = map; u.uMap.value = dataTexture(map.data, N, N); u.uNoise.value = this.stage.kit.noise;
    u.uAt.value.set(map.x - map.half, map.z - map.half, 1 / (2 * map.half), map.r); u.uNow.value.set(0, 0, -1, (map.seed % 97) / 97); for (const m of this.all) m.visible = true;
  }
  // walk: metres the cracks have run. wide: half their width where it is widest, metres. level: how far the black has come up. lift: how far the earth stands up along them, 0..1.
  now(walk, wide, level, lift) { const n = this.uniforms.uNow.value; n.x = walk; n.y = wide; n.z = level; this.uniforms.uLift.value = lift; }
  close() { this.map = null; this.grains = null; for (const m of this.all) m.visible = false; this.uniforms.uMap.value?.dispose(); this.uniforms.uMap.value = null; }

  // Dry earth, from all around, slides towards it and is not there any more.
  draw(B, dt) {
    const m = this.map, l = this.uniforms.uNow.value.z; if (!m || l < 0.12) return; const G = (this.grains ||= Array.from({ length: GRAINS }, () => ({ life: 0, wait: R() * 1.5 })));
    for (const o of G) {
      if (o.life <= 0) { if ((o.wait -= dt) > 0) continue; o.a = R() * Math.PI * 2; o.edge = m.shore(o.a, l); o.d = 0.12 + 0.75 * R() * R(); o.v = 0; o.k = 0.5 + 0.8 * R(); o.w = R() < 0.2 ? 0.022 : 0.013; o.life = 1; o.age = 0; if (o.edge < 0.1) { o.life = 0; o.wait = 1; continue; } }
      o.age += dt; o.v += dt * (0.10 + 0.9 * (1 - clamp(o.d / 0.9)) ** 2); o.d -= o.v * dt; const s = Math.sin(o.a), c = Math.cos(o.a), r = o.edge + o.d; if (o.d < -0.05 || m.depth(m.x + s * r, m.z + c * r, l) > 0.02) { o.life = 0; o.wait = R() * 1.2; continue; }      // it has come up to it, or the other way round
      const r2 = r + 0.02 + 0.10 * o.v, a = clamp(o.age * 2.5) * clamp(1 + o.d / 0.05) * 0.85; B.put(m.x + s * r, 0.035, m.z + c * r, o.w, m.x + s * r2, 0.035, m.z + c * r2, MODE.STREAK, ASH[0] * o.k, ASH[1] * o.k, ASH[2] * o.k, a, CELL.square, 1.6, 0, 0.5);
    }
  }
}
