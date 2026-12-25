import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, Vector2 } from 'three';
import { lightUniforms, LIGHT_GLSL } from './light.js';

// Metal that runs in the open, in gutters of black stone (marks.molten, src/world/pour.js): red where it moves, a dark crust where it slows down.
//   stage.molten.gives(i, k)      how far along the gutter i the metal has come, 0..1. At once when the place is built: 1 where it runs, 0 where it is dry.
//   stage.molten.cools(i, k)      0: it runs, 1: it is stone
export const GUTTERS = 8;
const RIM = 0.2, VERT = 'attribute vec4 way; attribute float end; varying vec3 vPos; varying vec4 vWay; varying float vEnd; void main() { vPos = position; vWay = way; vEnd = end; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
// end: metres to the nearer of its ends, which are round. way: metres along it, metres from its middle, half of its width, which one it is
const FRAG = /* glsl */`
#define LIT_GROUND
${LIGHT_GLSL}
varying vec3 vPos; varying vec4 vWay; varying float vEnd; uniform sampler2D uNoise; uniform vec2 uRuns[${GUTTERS}];      // how many metres the metal has come, how cold it is
void main() {
  vec2 p = vPos.xz; float t = uTime, w = vWay.z, off = length(vec2(vWay.y, max(w - vEnd, 0.0))); vec4 n = texture(uNoise, p * 0.37), f = texture(uNoise, p * 1.35 + 0.31); vec2 run = uRuns[int(vWay.w + 0.5)];
  float edge = off - w + (n.r - 0.5) * 0.10 + (f.g - 0.5) * 0.05, out_ = edge - ${RIM.toFixed(2)} + (n.b - 0.5) * 0.08; if (out_ > 0.0) discard;
  float metal = smoothstep(0.02, -0.03, edge) * smoothstep(0.12, -0.12, vWay.x - run.x + (f.r - 0.5) * 0.7), hot = metal * (1.0 - run.y);
  // the stone of the gutter: worn, black with soot, and red on the side that looks at the metal
  float joint = smoothstep(0.05, 0.0, abs(fract(vWay.x / 0.62 + step(0.0, vWay.y) * 0.5) - 0.5) - 0.455), lip = smoothstep(-0.02, 0.05, edge) * smoothstep(0.0, -0.06, out_);
  vec3 alb = vec3(0.115, 0.105, 0.10) * (0.55 + 0.9 * n.g + 0.5 * (f.b - 0.5)) * mix(0.42, 1.0, lip) * mix(1.0, 0.55, joint * lip); gBias = 0.0;
  vec3 c = shade(alb, normalize(vec3(sign(vWay.y) * (0.35 - lip * 0.3) * -0.6, 1.0, 0.18)), vPos, 0.7, 0.0, 1.0, 0.0);
  float deep = smoothstep(0.03, -0.05, edge); c *= mix(1.25, 0.20 + 0.22 * smoothstep(-0.1, -0.9, vWay.y / w) + 0.25 * n.r * n.g, deep) * mix(1.0, 0.35, joint * lip); c *= 1.0 - 0.45 * smoothstep(-0.05, 0.0, out_);      // what is empty is a trench: dark, and its far side still has some light
  // the metal: two sheets that slide over one another, and plates of crust which it carries
  vec2 q = vec2(vWay.x - t * 0.34 * (1.0 - run.y), vWay.y); float a = texture(uNoise, q * vec2(0.42, 1.05)).g, b = texture(uNoise, q * vec2(1.05, 2.1) + vec2(-t * 0.05, 0.4)).r, mid = 1.0 - smoothstep(0.35, 1.0, off / w);
  float crust = smoothstep(0.30, 0.50, a * 0.65 + b * 0.35 + (1.0 - mid) * 0.22 + run.y * 0.7), vein = smoothstep(0.10, 0.0, abs(a - b) - 0.015);
  vec3 glow = mix(vec3(0.95, 0.22, 0.028), vec3(0.085, 0.010, 0.002), crust) * (0.72 + 0.5 * mid) + vec3(0.9, 0.30, 0.05) * vein * (1.0 - crust * 0.6); glow *= 0.92 + 0.08 * sin(t * 1.7 + vWay.x * 0.9);
  vec3 cold = shade(vec3(0.030, 0.027, 0.026) * (0.6 + n.g), vec3(0.0, 1.0, 0.0), vPos, 0.45, 0.4, 1.0, 0.0);
  c = mix(c, mix(cold, glow, 1.0 - run.y), metal); c += vec3(0.30, 0.05, 0.007) * (1.0 - metal) * exp(-max(edge, 0.0) * 9.0) * smoothstep(0.12, -0.12, vWay.x - run.x) * (1.0 - run.y) * 0.45;
  gl_FragColor = vec4(finish(c * mix(1.0 - uDark, 1.0, hot * 0.6), vPos, gl_FragCoord.xy), 1.0);
}`;

export class Molten {
  constructor() {
    this.runs = Array.from({ length: GUTTERS }, () => new Vector2()); this.list = []; this.uniforms = { ...lightUniforms, uNoise: { value: null }, uRuns: { value: this.runs } };
    this.mesh = new Mesh(new BufferGeometry(), new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.mesh.name = 'molten'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  build(zone, kit) {
    const l = (this.list = (zone.marks?.molten || []).slice(0, GUTTERS)); if (!(this.mesh.visible = l.length > 0)) return; this.uniforms.uNoise.value = kit.noise; const pos = [], way = [], end = [], ix = [];
    l.forEach(({ path, w, dry }, i) => {
      let s = 0; const from = pos.length / 3; path.forEach((p, k) => {
        const a = path[Math.max(0, k - 1)], b = path[Math.min(path.length - 1, k + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, o = w + RIM + 0.12; if (k) s += Math.hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1]);
        for (const m of [-1, 1]) { pos.push(p[0] + nx * o * m, 0.014, p[1] + nz * o * m); way.push(s, o * m, w, i); end.push(s); } if (k) { const n = from + k * 2; ix.push(n - 2, n, n - 1, n - 1, n, n + 1); }
      }); for (let k = from; k < end.length; k++) end[k] = Math.min(end[k], s - end[k]); l[i].long = s; this.runs[i].set(dry ? -1 : s + 1, 0);
    });
    const g = this.mesh.geometry; g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('way', new BufferAttribute(new Float32Array(way), 4)); g.setAttribute('end', new BufferAttribute(new Float32Array(end), 1)); g.setIndex(ix);
  }
  gives(i, k) { const l = this.list[i]; if (l) this.runs[i].x = k >= 1 ? l.long + 1 : k * l.long - (k > 0 ? 0 : 1); }
  cools(i, k) { if (this.runs[i]) this.runs[i].y = k; }
}
