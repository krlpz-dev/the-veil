import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, DynamicDrawUsage, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, Mesh, Vector3 } from 'three';
import { noiseTexture } from './noise.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';
import { MAX_FIRES } from '../light.js';
import { SIN, COS } from '../camera.js';

// The smoke of what is still burning, black and thick, which the wind throws across the roads: great swollen masses (tools/smoke_sheet.py), each with smaller ones torn off behind it, and holes between them.
// They pass above all that stands, so that no roof cuts them. They open round him: nobody can be hidden at arm's length.
// at() and veils() are the same masses, for those who look for him: what he sees pass between them and him does hide him.
const HIGH = 1.5, W = 43, WEST = 16, D = 38;                                             // metres: how high they go by; the land they are laid on, which goes with the picture: wider than a phone on its side, longer than one that stands, and nothing comes or goes in sight. A flight starts that far to the west, and its tail is long
const FLIGHTS = 12, EACH = 3, MAX = FLIGHTS * EACH, SIDE = 0.4;                 // a mass and what follows it; how much of its cell a mass fills, from its middle
const VERT = /* glsl */`
#define FIRES ${MAX_FIRES}
attribute vec2 corner; attribute vec4 iA, iB;                                    // x, z, metres across, how much of it there is | cell, how it is turned, its own number
uniform vec4 uFirePos[FIRES]; uniform vec3 uFireCol[FIRES];
varying vec2 vUv, vCell; varying vec3 vP; varying vec4 vTurn; flat varying vec4 vFire; flat varying vec3 vHot;
void main() {
  vec2 u = corner * vec2(.88, iB.x > 6.5 || abs(iB.x - 4.5) < 1. ? .7 : .84); float c = cos(iB.y), s = sin(iB.y); vUv = u + .5;              // no more of its cell than it fills
  vec2 e = vec2(c * u.x + s * u.y, s * u.x - c * u.y) * iA.z * vec2(1.25, 1.); vCell = vec2(mod(iB.x, 4.), floor(iB.x / 4.)); vTurn = vec4(c, s, iA.w, iB.z);
  vP = vec3(iA.x + e.x, ${HIGH.toFixed(1)} + e.y * ${COS.toFixed(5)}, iA.y - e.y * ${SIN.toFixed(5)});
  float all = 0.; vFire = vec4(0.); vHot = vec3(0.);                                                                          // the fires it goes over, as one: the nearest counts for nearly all of it. Most masses have none
  for (int i = 0; i < FIRES; i++) { vec4 f = uFirePos[i]; float n = f.w > 0. ? max(0., f.w + iA.z * .7 + 1. - distance(f.xz, iA.xy)) : 0.; n *= n; n *= n; all += n; vFire += f * n; vHot += uFireCol[i] * n; }
  if (all > 0.) { vFire /= all; vHot *= vec3(1., .5, .24) / all; }
  gl_Position = iA.w <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
uniform sampler2D uSoot, uNoise; uniform vec3 uHim;                              // his chest
varying vec2 vUv, vCell; varying vec3 vP; varying vec4 vTurn; flat varying vec4 vFire; flat varying vec3 vHot;
void main() {
  vec3 l = vP - uHim; float r = length(vec2(l.x, l.y * uView.z - l.z * uView.y)); if (r < 1.9) discard;                        // seen from where we are, all round his chest
  if (textureLod(uSoot, (vCell + clamp(vUv, .06, .94)) * vec2(.25, .5), 4.).a < .012) discard;                                         // nothing of it anywhere near: half of a cell costs nothing more
  float t = uTime * .03 + vTurn.w * 7.; vec4 n = texture2D(uNoise, vUv * .6 + vec2(vTurn.w - t * .3, t)), m = texture2D(uNoise, vUv * vec2(1.3, 2.3) + (n.rg - .5) * .5 + vec2(-t * 1.6, t * .5 + vTurn.w));
  vec2 q = vUv + (n.rg - .5) * .075 + (m.rg - .5) * .035; if (q.x < .01 || q.y < .01 || q.x > .99 || q.y > .99) discard;             // it rolls over on itself as it goes
  vec4 s = texture2D(uSoot, (vCell + q) * vec2(.25, .5)); float grain = bayer8(gl_FragCoord.xy) - .5, w = m.g * .6 + m.b * .4 - .45;
  float open = smoothstep(1.9, 4.4, r + (n.r - .5) * 2.4), d = s.a * 1.25 + .06 + w * .62 + (n.g - .5) * .3 - (1. - vTurn.z) * .75 - (1. - open) * 1.3 + grain * .13;                  // the air tears it, in shreds that lie along the wind
  float k = d < .24 ? 0. : d < .36 ? .26 : d < .5 ? .52 : d < .68 ? .74 : .9; if (k <= 0.) discard;                                     // cut in a few flat tones, as the smoke that rises from the houses
  float up = floor(clamp(s.r + w * .5, 0., 1.) * 5. + grain * .9 + .5) / 5., low = s.g;
  vec3 sum = (uMoon * .145 + uFog * .17) * (.07 + 1.15 * up * up);                                                                  // soot: black inside, and only its back takes a little of the night
  if (vFire.w > 0.) { vec3 f = vFire.xyz - vP; f.z += 1.; sum += vHot * fireFall(dot(f, f), vFire.w) * (.002 + .035 * low * low); }                      // its belly takes that of the fire it goes over
  k *= 1. - uDark; gl_FragColor = vec4(toScreen(sum) * k, k);
}`;
const chance = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export class Drift {
  constructor() {
    const g = new InstancedBufferGeometry(), at = (n) => { const a = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a; };
    g.setAttribute('corner', new BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = MAX; this.a = at('iA'); this.b = at('iB');
    this.gone = 0; this.thick = 0; this.seed = 0;
    this.uniforms = { ...lightUniforms, uNoise: { value: noiseTexture() }, uSoot: { value: null }, uHim: { value: new Vector3(0, 1.2, 0) } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 46; this.mesh.name = 'drift'; this.mesh.visible = false;
  }
  // thick: how much of it this country has (data/biomes.js), 0 for none. Never twice the same masses.
  build(thick = 0) { this.thick = thick; this.gone = Math.random() * 400; this.seed = Math.random() * 90; this.mesh.visible = false; if (!thick) this.a.array.fill(0); }
  // soot: the picture of it, once it is here (gfx/kit.js).
  update(dt, wind, time, him, soot, eye = him) {
    if (!this.thick) return;
    this.gone += dt * (0.9 + 2.6 * wind); if (him) this.uniforms.uHim.value.set(him.x, 1.2, him.z); this.uniforms.uSoot.value = soot || null; this.mesh.visible = !!soot && this.uniforms.uDark.value < 0.98;
    const A = this.a.array, B = this.b.array, cx = eye?.x || 0, cz = eye?.z || 0;
    for (let f = 0, o = 0; f < FLIGHTS; f++) {
      // Each flight goes its own pace, a little towards us. When it has left on one side it comes back on the other, and is another one.
      const s = this.seed + f, pace = 0.8 + 0.4 * chance(s, 1), x = (f + chance(s, 2) * 0.7) * W / FLIGHTS * 5 + this.gone * pace, z = (f + chance(s, 3) * 0.8) * D / FLIGHTS + this.gone * pace * 0.16, lx = Math.floor((x - cx + WEST) / W), lz = Math.floor((z - cz) / D + 0.5), lap = s + lx * 13.7 + lz * 5.3;
      const mx = x - lx * W, mz = z - lz * D, big = 6.2 + 2.6 * chance(lap, 4), many = this.thick * (0.94 + 0.12 * Math.sin(time * 0.19 + f * 2.4)), here = chance(lap, 5) < 0.55 + 0.4 * this.thick;
      for (let i = 0; i < EACH; i++, o += 4) {
        const c = lap + i * 1.9, size = i ? big * (0.92 - 0.12 * i + 0.15 * chance(c, 6)) : big, back = i * big * (0.52 + 0.1 * chance(c, 7));
        A[o] = mx - back; A[o + 1] = mz - (i ? (chance(c, 8) - 0.4) * 2.8 + i * 0.35 : 0); A[o + 2] = size; A[o + 3] = here ? Math.min(1, 0.45 + 0.55 * many - i * 0.1) : 0;
        B[o] = i ? 3 + Math.floor(chance(c, 9) * 5) : Math.floor(chance(c, 9) * 4); B[o + 1] = (chance(c, 10) - 0.5) * 0.7 + 0.1 * Math.sin(time * 0.11 + c); B[o + 2] = chance(c, 11); B[o + 3] = 0;
      }
    }
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
  // How thick it is over that point: 0 one sees through, 1 nothing.
  at(x, z) {
    if (!this.thick) return 0; const A = this.a.array; let m = 0;
    for (let o = 0; o < MAX * 4; o += 4) { if (A[o + 3] <= 0) continue; const r = A[o + 2] * SIDE, dx = (x - A[o]) / (r * 1.25), dz = ((z - A[o + 1]) * SIN) / (r * 0.85), l = dx * dx + dz * dz; if (l < 1) m = Math.max(m, Math.min(1, (1 - l) * 2) * A[o + 3]); }
    return m;
  }
  // What is left of a look from there to here.
  veils(ax, az, bx, bz) { if (!this.thick) return 1; let m = 0; for (const k of [0.15, 0.4, 0.65, 0.9]) m += this.at(ax + (bx - ax) * k, az + (bz - az) * k); return 1 - 0.55 * Math.min(1, m * 0.5); }
}
