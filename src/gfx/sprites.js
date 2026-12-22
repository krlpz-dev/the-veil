import { Mesh, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, ShaderMaterial, Vector4, DynamicDrawUsage } from 'three';
import { lightUniforms, LIGHT_GLSL } from './light.js';
import { SIN, COS } from './camera.js';
import { PROPS } from '../data/props.js';
import { EYE_SINK_GLSL } from './fx/index.js';

// Every painted thing of the world. A sprite is an L-shaped card: what is above its foot stands up, what is below lies on the ground,
// so roots run under the feet and everything sorts per pixel with the bodies. One instanced draw call for the whole place.
// A prop with `wall` (yaw of a face) is painted from the front and hangs flat on that face.

// Painted things in front of the hero open around him, in an ordered pattern, and around the two who are about to strike.
// uHide, uShow: centre in internal pixels, half width, half height; uHideZ: how deep each of the three stands.
export const HIDE_GLSL = /* glsl */`
uniform vec4 uHide, uShow[2]; uniform vec3 uHideZ;
float opening(vec4 o, float depth, float z) {
  return o.z < 1.0 || z < depth + 0.12 ? 0.0 : (1.0 - smoothstep(0.8, 1.0, length((gl_FragCoord.xy - o.xy) / o.zw))) * smoothstep(depth + 0.12, depth + 0.5, z);
}
void hideHero(float z, float y) {
  float k = max(opening(uHide, uHideZ.x, z), max(opening(uShow[0], uHideZ.y, z), opening(uShow[1], uHideZ.z, z)));
  if (k > 0.0 && bayer4(gl_FragCoord.xy) < k * smoothstep(0.25, 0.7, y) - 0.03) discard;
}`;

const VERT = /* glsl */`
#define SINP ${SIN.toFixed(6)}
#define COSP ${COS.toFixed(6)}
attribute vec4 iPos;      // x, z, scale (negative: mirrored), height above the ground
attribute vec4 iRect;     // u0 v0 u1 v1
attribute vec4 iBox;      // metres in the picture plane: left, right, above the foot, below it
attribute vec4 iMisc;     // sway, light radius of the foot, real height, alpha
attribute vec3 iKind;     // 0 standing, 1 flat on the ground, 2 hung on a wall; tone; yaw of the wall
varying vec3 vPos; varying vec2 vUv1; varying vec4 vMisc; varying vec4 vInfo; varying vec2 vWall;
uniform float uTime; uniform vec4 uGust;
${EYE_SINK_GLSL}
void main() {
  float s = abs(iPos.z), side = sign(iPos.z);
  float px = mix(-iBox.x, iBox.y, position.x) * s;
  float sink = iMisc.z < 1.1 ? 1.0 - eyeSink(iPos.xy) : 1.0;                  // small things go down when the ground opens
  float top = position.y * iBox.z * sink, low = (1.0 - position.y) * iBox.w * sink;
  vec3 w = vec3(iPos.x + px * side, iPos.w, iPos.y);
  float v;
  float seed = fract(iPos.x * 0.37 + iPos.y * 0.71) * 6.283;
  vWall = vec2(sin(iKind.z), cos(iKind.z));
  if (iKind.x > 1.5) {                                                          // hung: it swings from its top
    v = mix(iRect.w, iRect.y, position.y);
    float k = (1.0 - position.y) * iMisc.x * position.z, blow = sin(uTime * 0.8 + seed) * 0.05 + sin(uTime * 1.9 + seed * 2.0) * 0.02 + uGust.x * 0.1;
    w.xz = iPos.xy + vec2(vWall.y, -vWall.x) * (px * side + k * blow) + vWall * (0.035 + k * abs(blow) * 0.8);
    w.y = iPos.w + mix(-iBox.w, iBox.z, position.y) * s * position.z;
  } else if (position.z > 0.5) {
    v = iRect.y + (1.0 - position.y) * iBox.z / (iBox.z + iBox.w) * (iRect.w - iRect.y);
    if (iKind.x > 0.5) w.z -= top * s / SINP;
    else {
      w.y += top * s / COSP;
      float k = position.y * iMisc.x;
      w.x += k * (sin(uTime * 0.9 + seed + iPos.x * 0.35) * 0.05 + sin(uTime * 2.3 + seed * 2.0) * 0.018 + uGust.x * 0.12) * min(1.0 + iMisc.z * 0.25, 2.4);
    }
  } else {
    v = iRect.w - position.y * iBox.w / (iBox.z + iBox.w) * (iRect.w - iRect.y);
    w.z += low * s / SINP;
    w.y += 0.012;
  }
  vPos = w; vUv1 = vec2(mix(iRect.x, iRect.z, position.x), v);
  vMisc = iMisc; vInfo = vec4(side, iKind.x, iKind.y, seed);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = (blood) => /* glsl */`
#define SINP ${SIN.toFixed(6)}
#define COSP ${COS.toFixed(6)}
${LIGHT_GLSL}
varying vec3 vPos; varying vec2 vUv1; varying vec4 vMisc; varying vec4 vInfo; varying vec2 vWall;
uniform sampler2D uPropC, uPropN, uZone; uniform vec4 uZoneRect; uniform vec2 uTexel;
${blood || ''}
${HIDE_GLSL}
void main() {
  vec2 uv = vUv1;
  float up = max(vPos.y, 0.0);
  // leaves tremble one by one, by whole texels
  bool hung = vInfo.y > 1.5;
  if (vMisc.x > 0.3 && !hung) {
    vec2 cell = floor(uv / uTexel / 7.0);
    float ph = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
    uv += uTexel * vMisc.x * smoothstep(0.1, 0.6, up) * vec2(sin(uTime * 1.6 + ph), cos(uTime * 1.27 + ph)) * 1.1;
  }
  vec4 c = texture(uPropC, uv);
  float cut = vMisc.w > 0.995 ? 0.5 : mix(1.02, 0.12, vMisc.w) + (bayer8(gl_FragCoord.xy) - 0.5) * 0.9 * step(vMisc.w, 0.995);
  if (c.a < cut) discard;
  if ((vMisc.z > 0.9 || vPos.y > 1.1) && (vInfo.y < 0.5 || hung)) hideHero(vPos.z, vPos.y);
  vec4 nt = texture(uPropN, uv);
  vec2 t = nt.rg * 2.0 - 1.0; t.x *= vInfo.x;
  float tz = sqrt(max(1.0 - dot(t, t), 0.04));
  vec3 n = hung ? normalize(vec3(vWall.y * t.x + vWall.x * tz, t.y, -vWall.x * t.x + vWall.y * tz)) : normalize(vec3(t.x, t.y * COSP + tz * SINP, -t.y * SINP + tz * COSP));
  float thick = nt.b * step(0.05, vMisc.x);
  float l0 = dot(c.rgb, vec3(0.3, 0.59, 0.11));
  float leaf = hung ? 0.0 : step(0.05, vMisc.x) * smoothstep(1.0, 3.2, vMisc.z);
  vec3 alb = mix(c.rgb, vec3(l0), 0.3 * leaf) * vInfo.z * mix(0.32, 1.7, smoothstep(0.012, 0.15, l0));      // black hearts, pale tips
  float foot = mix(0.5, 1.0, smoothstep(0.0, 0.55, up / max(min(vMisc.z, 2.0), 0.25)));
  float zone = texture(uZone, (vPos.xz - uZoneRect.xy) * uZoneRect.zw).a;
  float inside = smoothstep(-0.15, 0.7, zone);
  float rough = 0.85, spec = 0.0;
${blood ? '  if (up < 0.16) { vec3 nn = n, st = alb; bloodOn(vPos.xz, st, nn, rough, spec); alb = mix(st, alb, smoothstep(0.02, 0.16, up)); }' : ''}
  gBias = vMisc.y + 0.12; gWrap = 0.22; gWisp = hung ? 1.0 : mix(1.0, 0.3, smoothstep(1.0, 3.4, up));   // it floats at shoulder height: crowns stay with the night
  vec3 lit3 = shade(alb, n, vPos, clamp(rough - spec, 0.1, 1.0), 0.0, foot * mix(0.45, 1.0, inside), thick);
  gl_FragColor = vec4(finish(lit3 * mix(0.45, 1.0, inside), vPos, gl_FragCoord.xy), 1.0);
}`;

const CARD = new Float32Array([0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]);
const CARD_INDEX = [0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7];

class Batch {
  constructor(material, count) {
    const g = this.geometry = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(CARD, 3));
    g.setIndex(CARD_INDEX);
    this.a = {};
    for (const [name, size] of [['iPos', 4], ['iRect', 4], ['iBox', 4], ['iMisc', 4], ['iKind', 3]]) {
      this.a[name] = new InstancedBufferAttribute(new Float32Array(count * size), size);
      g.setAttribute(name, this.a[name]);
    }
    g.instanceCount = 0;
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false;
  }
  put(i, r, x, z, s, flip, y, alpha, tone, wall) {
    const a = this.a;
    a.iPos.setXYZW(i, x, z, flip ? -s : s, y);
    a.iRect.setXYZW(i, r.u0, r.v0, r.u1, r.v1);
    if (r.hang && wall === undefined) wall = 0;
    const k = wall !== undefined && !r.hang ? 1 / COS : 1;               // on a wall, what was painted from the camera gets its real height back
    a.iBox.setXYZW(i, r.left, r.right, r.up * k, r.down * k);
    a.iMisc.setXYZW(i, r.sway, r.cast * s, r.h3 * s, alpha);
    a.iKind.setXYZ(i, wall !== undefined ? 2 : r.flat ? 1 : 0, tone, wall || 0);
  }
  count(n) { this.geometry.instanceCount = n; this.mesh.visible = n > 0; for (const k in this.a) this.a[k].needsUpdate = true; }
}

export class Sprites {
  constructor(stage) {
    this.stage = stage;
    const { blood, shared } = stage.chunks;
    this.uniforms = Object.assign({
      ...lightUniforms, ...stage.hideUniforms, uPropC: { value: null }, uPropN: { value: null }, uZone: { value: null }, uZoneRect: { value: new Vector4() },
      uTexel: { value: [1 / 4096, 1 / 4096] }, uGust: { value: new Vector4() },
    }, shared);
    this.material = new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG(blood), side: 2 });
    this.batch = null;
    this.live = new Batch(this.material, 16);            // the few that move or vanish
    for (const k in this.live.a) this.live.a[k].setUsage(DynamicDrawUsage);
    this.live.mesh.renderOrder = 19; this.live.mesh.name = 'live sprites';
    this.alive = [];
    this.gust = { v: 0, to: 0, t: 0 };
  }
  build(zone, map, kit) {
    const u = this.uniforms;
    u.uPropC.value = kit.propC; u.uPropN.value = kit.propN; u.uTexel.value = kit.propTexel; u.uZone.value = map.texture; u.uZoneRect.value.fromArray(map.rect);
    if (this.batch) { this.stage.scene.remove(this.batch.mesh); this.batch.geometry.dispose(); }
    const list = (zone.props || []).filter((p) => kit.props[p.id]).sort((a, b) => b.z - a.z);
    const b = this.batch = new Batch(this.material, Math.max(1, list.length));
    b.mesh.name = 'sprites';
    list.forEach((p, i) => {
      const h = Math.sin(p.x * 91.7 + p.z * 47.3) * 43758.5, tone = 0.86 + (h - Math.floor(h)) * 0.26;
      b.put(i, kit.props[p.id], p.x, p.z, p.s || 1, p.flip, p.y || 0, 1, tone, p.wall);
    });
    b.count(list.length);
    this.stage.scene.add(b.mesh);
    this.alive.length = 0; this.live.count(0);
  }
  // One sprite that belongs to somebody: { x, z, y, s, alpha, visible, remove() }.
  sprite(id, x, z, { s = 1, flip = false, y = 0, alpha = 1, wall } = {}) {
    const o = { id, x, z, y, s, flip, alpha, wall, visible: true, remove: () => { const i = this.alive.indexOf(o); if (i >= 0) this.alive.splice(i, 1); } };
    if (this.alive.length < 16) this.alive.push(o);
    return o;
  }
  update(dt, time) {
    const g = this.gust;                                  // the wind comes in slow breaths
    g.t -= dt; if (g.t <= 0) { g.t = 2.5 + Math.random() * 5; g.to = Math.random() < 0.5 ? 0 : Math.random() * 1.4 - 0.4; }
    g.v += (g.to - g.v) * Math.min(1, dt * 0.8);
    this.uniforms.uGust.value.x = g.v;
    const kit = this.stage.kit;
    if (!kit) return;
    let n = 0;
    for (const o of this.alive) if (o.visible && o.alpha > 0.01 && kit.props[o.id]) this.live.put(n++, kit.props[o.id], o.x, o.z, o.s, o.flip, o.y, Math.min(o.alpha, 1), 1, o.wall);
    if (n || this.live.geometry.instanceCount) this.live.count(n);
  }
}

// Rectangles of env.json in the form the cards want.
export function propRects(env, W, H, names) {
  const out = {}, ppm = env.ppm || 90;
  for (const [id, r] of Object.entries(env[names] || {})) {
    const d = PROPS[id] || PROPS[r.like] || PROPS[id.replace(/_\d+$/, '')] || {};
    const ax = r.ax ?? r.w / 2, ay = r.ay ?? r.h, e = 0.5;
    out[id] = {
      u0: (r.x + e) / W, v0: (r.y + e) / H, u1: (r.x + r.w - e) / W, v1: (r.y + r.h - e) / H, w: r.w, h: r.h, size: r.size,
      left: ax / ppm, right: (r.w - ax) / ppm, up: Math.max(ay, 1) / ppm, down: Math.max(r.h - ay, 0) / ppm, half: r.w / ppm / 2,
      sway: r.sway ?? d.sway ?? 0, cast: r.cast ?? d.cast ?? 0, h3: r.h3 ?? d.h ?? 1, solid: r.solid ?? d.solid ?? 0, flat: !!r.flat, hang: !!r.hang,
    };
  }
  return out;
}
