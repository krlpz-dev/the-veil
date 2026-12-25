import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, Vector4, CustomBlending, OneFactor, OneMinusSrcAlphaFactor } from 'three';
import { lightUniforms, LIGHT_GLSL, SPRAYED } from './light.js';
import { NONE, DEEP } from '../world/relief.js';

// What goes up beside the way (world/relief.js): grass wherever it holds, bare rock wherever it does not, and the path that climbs between the two.
// The grass is the one of the ground, lit and worn in the same way: nobody must see where one ends and the other begins.
const VERT = /* glsl */`
attribute vec2 aOver;                                                       // how far from the way, how much one walks there
varying vec3 vPos, vNor; varying vec2 vOver;
void main() { vPos = position; vNor = normal; vOver = aOver; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const FRAG = (hide) => /* glsl */`
${LIGHT_GLSL}
varying vec3 vPos, vNor; varying vec2 vOver;
uniform sampler2DArray uGroundC, uGroundN, uStoneC, uStoneN; uniform sampler2D uNoise;
uniform vec4 uTurf, uPath, uRock; uniform float uFar; uniform vec4 uTouch;                      // layer, gain, 1 / metres, 1 / its light. uTouch: contrast and relief of the grass, then of the earth
${hide}
${SPRAYED}
struct Paint { vec3 c, n; float h, rough; };
Paint ground(vec4 what, vec2 touch, vec3 N, float wind) {
  vec2 uv = (vPos.xz - uGale.xy * wind * 0.16) * what.z; vec4 nh = texture(uGroundN, vec3(uv, what.x), -0.75); Paint p;
  p.c = texture(uGroundC, vec3(uv, what.x), -0.75).rgb * what.y; p.c *= pow(clamp(dot(p.c, vec3(0.3, 0.55, 0.15)) * what.w, 0.25, 2.2), touch.x);
  vec2 t = (nh.rg * 2.0 - 1.0) * mix(0.45, 1.0, touch.y); p.h = nh.b; p.rough = nh.a; p.c *= mix(1.0, mix(0.62, 1.22, smoothstep(0.12, 0.85, nh.b)), touch.y);
  p.n = normalize(vec3(t.x, 0.0, -t.y) + N * 0.8 * sqrt(max(1.0 - dot(t, t), 0.05)));
  if (wind > 0.0) { p.c = paled(p.c, p.h, wind); p.n = normalize(p.n + vec3(uGale.x, 0.0, uGale.y) * wind * 0.5); } return p;
}
// A face of rock, painted as one sees it: from the front, or from the side.
Paint face(vec3 N, bool side) {
  float s = N.x > 0.0 ? -1.0 : 1.0, down = side ? -s * vPos.x : (N.z > 0.0 ? vPos.z : -vPos.z); vec3 T = side ? vec3(0.0, 0.0, s) : vec3(1.0, 0.0, 0.0);
  vec2 uv = vec2(side ? s * vPos.z : vPos.x, down * 0.55 - vPos.y) * uRock.z + (side ? vec2(0.37, 0.21) : vec2(0.0));       // it goes down a slope as far as one walks, not as far as one falls
  vec4 nh = texture(uStoneN, vec3(uv, uRock.x), -0.6); Paint p; p.c = texture(uStoneC, vec3(uv, uRock.x), -0.6).rgb * uRock.y; vec2 t = nh.rg * 2.0 - 1.0;
  T = normalize(T - N * dot(T, N)); p.n = normalize(T * t.x * 1.25 + cross(N, T) * t.y * 1.25 + N * 0.8); p.h = nh.b; p.rough = nh.a; return p;
}
Paint blend(Paint a, Paint b, float k) { return Paint(mix(a.c, b.c, k), normalize(mix(a.n, b.n, k)), mix(a.h, b.h, k), mix(a.rough, b.rough, k)); }
void main() {
#ifndef FALL
  hideHero(vPos.z, vPos.y);
#endif
  vec3 N = normalize(vNor); float y = vPos.y; vec4 big = texture(uNoise, vPos.xz * 0.061), mid = texture(uNoise, vec2(vPos.x + y * 0.5, vPos.z - y * 0.6) * 0.23);
  float lies = N.y + (mid.r - 0.5) * 0.3 + (big.b - 0.5) * 0.16, holds = smoothstep(0.66, 0.84, lies);                        // the grass lets go of what is too steep
  float m = big.r * 0.65 + texture(uNoise, vPos.xz * 0.0137 + 0.31).g * 0.35, ao = 1.0, edge = 1.0; Paint p, q;
  if (holds > 0.01) {
    p = ground(uTurf, uTouch.xy, N, gale(vPos.xz));
    float wb = vOver.y + 0.55 * smoothstep(0.5, 0.78, big.g * 0.6 + big.b * 0.4), wa = 1.0 - vOver.y;                         // worn as the lawns of the ground are (ground.js)
    if (wb > 0.02) { q = ground(uPath, uTouch.zw, N, 0.0); p = blend(p, q, smoothstep(-0.11, 0.11, (wb - wa) / (wa + wb) * 0.75 + (q.h - p.h) * 0.95)); }
    ao = mix(0.62, 1.0, smoothstep(0.05, 0.75, p.h)); p.c *= mix(0.62, 1.28, m); p.c *= mix(vec3(1.05, 0.99, 0.92), vec3(0.94, 1.0, 1.06), big.g);
  }
  if (holds < 0.99) {
    float s = smoothstep(-0.07, 0.07, abs(N.x) - abs(N.z) * 1.15 + (mid.g - 0.5) * 0.24); q = face(N, s > 0.5); if (s > 0.02 && s < 0.98) q = blend(face(N, false), face(N, true), s);
    q.c *= mix(0.7, 1.22, big.r) * mix(0.42, 1.0, smoothstep(-0.05, 1.15, y + (big.g - 0.5) * 0.5));                         // dark at its foot
    q.c *= 1.0 - 0.45 * smoothstep(0.38, 0.62, lies) * (1.0 - holds);                                                       // and under the lip of the grass
    float rao = mix(0.55, 1.0, smoothstep(0.1, 0.7, q.h)); if (holds <= 0.01) { p = q; ao = rao; } else { float k = smoothstep(-0.16, 0.16, holds - 0.5 + (p.h - q.h) * 0.55); p = blend(q, p, k); ao = mix(rao, ao, k); }
  }
  if (uSnow > 0.0) { float s = snows(m * 0.75 + big.a * 0.35, p.h) * smoothstep(0.45, 0.80, lies); p.c = mix(p.c, SNOW * (0.80 + 0.32 * m), s); p.n = normalize(mix(p.n, N, s * 0.8)); p.rough = mix(p.rough, 0.95, s); ao = mix(ao, 1.0, s * 0.7); }
  gBias = 0.35;
  vec3 c = shade(p.c, p.n, vPos, clamp(p.rough, 0.1, 1.0), 0.0, ao, 0.0) * (uFar > 0.0 ? mix(1.0, uFar, vOver.x) : smoothstep(0.62, 0.0, vOver.x - p.h * 0.34 - (big.g - 0.5) * 0.5));                            // the land dies away from us; under a vault nothing is left of it, and what stands out goes last
#ifdef FALL
  c *= exp(min(y, 0.0) * 0.22); float a = uShaft.w > 0.0 ? sprayed(vPos) : smoothstep(-5.8, -0.9, y + (big.b - 0.5) * 2.4);                                    // it melts in the mist below
  gl_FragColor = vec4(finish(c, vec3(vPos.x, 0.0, vPos.z), gl_FragCoord.xy) * a, a);
#else
  gl_FragColor = vec4(finish(c, vPos, gl_FragCoord.xy), 1.0);
#endif
}`;

export class Crag {
  constructor(stage) {
    const { hide } = stage.chunks, V = () => ({ value: new Vector4() });
    this.uniforms = { ...lightUniforms, ...stage.hideUniforms, uGroundC: { value: null }, uGroundN: { value: null }, uStoneC: { value: null }, uStoneN: { value: null }, uNoise: { value: null }, uTurf: V(), uPath: V(), uRock: V(), uTouch: V(), uFar: { value: 0.36 } };
    const make = (extra) => new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG(hide), ...extra });
    this.mesh = new Mesh(new BufferGeometry(), make({})); this.mesh.renderOrder = 11; this.mesh.name = 'crag';
    this.fall = new Mesh(this.mesh.geometry, make({ defines: { FALL: '' }, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); this.fall.renderOrder = -5; this.fall.name = 'crag falls';
    for (const m of [this.mesh, this.fall]) { m.frustumCulled = false; m.visible = false; }
  }
  build(zone, kit) {
    const q = zone.relief; this.land = zone.biome; for (const m of [this.mesh, this.fall]) { m.geometry.dispose(); m.visible = false; m.full = false; } if (!q) return; this.uniforms.uFar.value = zone.floor?.under ? 0 : 0.36;
    const { w, h, y, cell } = q, at = new Int32Array(w * h).fill(-1), pos = [], nor = [], over = [], solid = [], falls = [], deep = DEEP * 1000 + 200, Y = (k, o) => (y[k] === NONE ? y[o] : y[k]);
    const node = (k) => {
      if (at[k] >= 0) return at[k]; const i = k % w, j = (k / w) | 0, dx = (Y(i < w - 1 ? k + 1 : k, k) - Y(i ? k - 1 : k, k)) / 1000 / (cell * 2), dz = (Y(j < h - 1 ? k + w : k, k) - Y(j ? k - w : k, k)) / 1000 / (cell * 2), l = Math.hypot(dx, 1, dz);
      pos.push(q.x + i * cell, y[k] / 1000, q.z + j * cell); nor.push(-dx / l, 1 / l, -dz / l); over.push(q.far[k] / 255, q.path[k] / 255); return (at[k] = pos.length / 3 - 1);
    };
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const a = j * w + i, b = a + 1, c = a + w, d = c + 1, ya = y[a], yb = y[b], yc = y[c], yd = y[d]; if (ya === NONE || yb === NONE || yc === NONE || yd === NONE || Math.max(ya, yb, yc, yd) < deep) continue;
      const list = Math.min(ya, yb, yc, yd) < -400 ? falls : solid, A = node(a), B = node(b), C = node(c), D = node(d); if (Math.abs(ya - yd) > Math.abs(yb - yc)) list.push(A, C, B, B, C, D); else list.push(A, C, D, A, D, B);     // cut along the crest, not across it
    }
    for (const [m, list] of [[this.mesh, solid], [this.fall, falls]]) {
      const g = m.geometry = new BufferGeometry(); if (!(m.full = list.length > 0)) continue;
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aOver', new BufferAttribute(new Float32Array(over), 2)); g.setIndex(list);
    }
    this.dress(kit);
  }
  // The pictures come after the place now and then.
  dress(kit) {
    if (!this.land) return; const u = this.uniforms; u.uGroundC.value = kit.groundC.texture; u.uGroundN.value = kit.groundN.texture; u.uStoneC.value = kit.stoneC.texture; u.uStoneN.value = kit.stoneN.texture; u.uNoise.value = kit.noise;
    const here = kit.raised(this.land, u); for (const m of [this.mesh, this.fall]) m.visible = !!m.full && here;
  }
}
