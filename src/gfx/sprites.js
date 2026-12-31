import { Mesh, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, ShaderMaterial, Vector4, DynamicDrawUsage } from 'three';
import { lightUniforms, LIGHT_GLSL, GALE_GLSL } from './light.js';
import { SIN, COS } from './camera.js';
import { PROPS } from '../data/props.js';
import { EYE_SINK_GLSL } from './fx/index.js';
import { lifts, moving } from './layers.js';

// Every painted thing of the world. A sprite is an L-shaped card: what is above its foot stands up, what is below lies on the ground,
// so roots run under the feet and everything sorts per pixel with the bodies. One instanced draw call for the whole place.
// A prop with `wall` (yaw of a face) is painted from the front and hangs flat on that face.
// A long thing (a house, a hull) is painted once and drawn in upright strips, each at its own place on the ground: one walks along it as along a wall.
// What only one land shows is in a picture of its own (kit.pages): one more draw call there.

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
attribute vec4 iKind;     // 0 standing, 1 flat on the ground, 2 hung on a wall; tone; yaw of the wall, or how far it leans when it stands; how much lower in the picture its foot is one metre to the right
attribute vec2 iSpan;     // a long low thing: metres from this card's foot to its left end and to its right end in the picture
attribute vec2 iBack;     // y, metres: how much nearer to the eye what lies of it is, so that two things that lie on each other never fight (layers.js). x, metres: how much further away it is than it is painted, from a third of its height up. It does not move in the picture, only what is in front of it and behind it changes
attribute vec4 iCutA, iCutB; attribute float aBand;     // for each of the eight bands of the card: from where to where it is painted
varying vec3 vPos; varying vec2 vUv1; varying vec4 vMisc; varying vec4 vInfo; varying vec2 vWall;
uniform float uTime; uniform vec4 uGust;
${GALE_GLSL}
${EYE_SINK_GLSL}
void main() {
  float s = abs(iPos.z), side = sign(iPos.z);
  float cut = aBand < 3.5 ? iCutA[int(aBand + 0.5)] : iCutB[int(aBand - 3.5)];
  float across = mix(floor(cut / 256.0), mod(cut, 256.0), position.x) / 255.0, px = mix(-iBox.x, iBox.y, across) * s;
  float sink = iMisc.z < 1.1 ? 1.0 - eyeSink(iPos.xy) : 1.0;                  // small things go down when the ground opens
  float runs = iKind.x < 0.5 ? iKind.w * px / s : 0.0, over = iBox.z + runs, under = iBox.w - runs;                 // the foot of a strip follows the thing it is cut from: without this its image in water would go down in steps
  float top = position.y * over * sink, low = (1.0 - position.y) * under * sink;
  vec3 w = vec3(iPos.x + px * side, iPos.w, iPos.y);
  float v;
  float seed = fract(iPos.x * 0.37 + iPos.y * 0.71) * 6.283, blown = gale(iPos.xy);
  vWall = iKind.x > 1.5 ? vec2(sin(iKind.z), cos(iKind.z)) : iSpan.x + iSpan.y > 0.0 && (iPos.w < 0.3 || iKind.w * iKind.z != 0.0) ? (side > 0.0 ? iSpan : iSpan.yx) * s + vec2(px, -px) * side : vec2(0.0);      // on a wall, where it looks; on the ground, what there is of it on both sides of here; nothing for what stands on something else
  if (iKind.x > 1.5) {                                                          // hung: it swings from its top
    v = mix(iRect.w, iRect.y, position.y);
    float k = (1.0 - position.y) * iMisc.x * position.z, blow = sin(uTime * 0.8 + seed) * 0.05 + sin(uTime * 1.9 + seed * 2.0) * 0.02 + uGust.x * 0.1;
    w.xz = iPos.xy + vec2(vWall.y, -vWall.x) * (px * side + k * blow) + vWall * (0.035 + k * abs(blow) * 0.8);
    w.y = iPos.w + mix(-iBox.w, iBox.z, position.y) * s * position.z;
  } else if (position.z > 0.5) {
    v = iRect.y + (1.0 - position.y) * over / (iBox.z + iBox.w) * (iRect.w - iRect.y); w.z += runs * s / SINP;
    if (iKind.x > 0.5) { w.z -= top * s / SINP; w.y += 0.012; }                 // never in the very plane of the ground: the two would fight for each pixel
    else {
      w.y += top * s / COSP;
      if (iMisc.x < 0.0) w.y += position.y * 0.016 * s * (1.0 + sin(uTime * 1.25 + seed));      // it sleeps, and breathes
      float k = position.y * max(iMisc.x, 0.0);
      w.x += k * (sin(uTime * 0.9 + seed + iPos.x * 0.35) * 0.05 + sin(uTime * 2.3 + seed * 2.0) * 0.018 + uGust.x * 0.12) * min(1.0 + iMisc.z * 0.25, 2.4);
      if (blown > 0.0) { float bows = k * blown * (1.0 + 0.25 * sin(uTime * 23.0 + seed)); w.x += bows * (uGale.x * 0.7 + 0.1 * sin(uTime * 17.0 + seed)); w.y -= bows * 0.2; }
    }
  } else {
    v = iRect.w - position.y * under / (iBox.z + iBox.w) * (iRect.w - iRect.y);
    w.z += (runs + low) * s / SINP;
    w.y += 0.012;
  }
  // It rocks: it turns about its foot in the plane of the picture. What goes under the fold lies down, what comes over it stands up.
  if (iKind.x < 0.5 && iKind.z != 0.0) {
    float c = cos(iKind.z), n = sin(iKind.z), a = px * side, foot = runs * s, q = (position.z > 0.5 ? top * s : -low * s) - foot, h = a * n + q * c + foot;
    w = vec3(iPos.x + a * c - q * n, iPos.w + (h > 0.0 ? h / COSP : 0.012), iPos.y + (foot - min(h, 0.0)) / SINP);
  }
  vPos = w; vUv1 = vec2(mix(iRect.x, iRect.z, across), v);
  vMisc = iMisc; vInfo = vec4(side, iKind.x, iKind.y, seed);
  if (iBack.x > 0.0 && position.z > 0.5) w += normalize(w - cameraPosition) * (iBack.x / COSP * min(position.y * 3.0, 1.0));
  if (iBack.y > 0.0 && iKind.x < 1.5 && (position.z < 0.5 || iKind.x > 0.5)) w -= normalize(w - cameraPosition) * iBack.y;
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
  float own = max(vInfo.z - 2.0, 0.0), tint = own > 0.0 ? 1.0 : vInfo.z;                                    // what shines by itself says so with its tone
  float leaf = hung ? 0.0 : step(0.05, vMisc.x) * smoothstep(1.0, 3.2, vMisc.z);
  vec3 alb = mix(c.rgb, vec3(l0), 0.3 * leaf) * tint * mix(0.32, 1.7, smoothstep(0.012, 0.15, l0));      // black hearts, pale tips
  if (uSnow > 0.0 && !hung && own <= 0.0) { float g = dot(alb, vec3(0.3, 0.59, 0.11)); alb = mix(mix(alb, vec3(g), 0.75 * uSnow), SNOW * 0.9, uSnow * smoothstep(0.62, 0.90, n.y + (l0 - 0.05) * 1.5) * (1.0 - smoothstep(0.20, 0.32, l0)) * step(0.0, vMisc.x)); }      // on what looks at the sky, and the rest has lost its green
  float foot = mix(0.5, 1.0, smoothstep(0.0, 0.55, up / max(min(vMisc.z, 2.0), 0.25)));
  float zone = texture(uZone, (vPos.xz - uZoneRect.xy) * uZoneRect.zw).a;
  float inside = smoothstep(-0.15, 0.7, zone);
  float rough = mix(1.0, 0.85, smoothstep(0.0016, 0.0050, l0)), spec = 0.0;                              // a hole does not shine
${blood ? '  if (up < 0.16) { vec3 nn = n, st = alb; bloodOn(vPos.xz, st, nn, rough, spec); alb = mix(st, alb, smoothstep(0.02, 0.16, up)); }' : ''}
  gBias = vMisc.y + 0.12; gSpan = hung ? vec2(0.0) : vWall; gWrap = 0.22; gGaze = hung ? 1.0 : mix(1.0, 0.3, smoothstep(1.0, 3.4, up));   // it floats at shoulder height: crowns stay with the night
  vec3 at = vPos; if (gSpan.x + gSpan.y > 0.0) { float over = max(at.y - vMisc.z, 0.0); at.y -= over; at.z -= over * COSP / SINP; }      // what is painted higher than a low thing is lies further back, on top of it
  vec3 lit3 = shade(alb, n, at, clamp(rough - spec, 0.1, 1.0), 0.0, foot * mix(0.45, 1.0, inside), thick);
  lit3 *= mix(0.45, 1.0, inside);
  if (own > 0.0) lit3 = mix(lit3, c.rgb * vec3(0.96, 1.02, 1.0) * mix(0.42, 1.5, smoothstep(0.05, 1.1, up)), own);     // her feet are already in the night
  gl_FragColor = vec4(finish(lit3, vPos, gl_FragCoord.xy), 1.0);
}`;

// The empty paper around a branch costs as much as the branch: a card is cut into eight bands, six above the foot, two under it,
// each as wide as what is painted there. Position: side, height in its part, above or below the foot.
const UP = 6, LOW = 2, CARD = [], BAND = [], CARD_INDEX = [];
for (let b = 0; b < UP + LOW; b++) {
  const n = b < UP ? UP : LOW, k = b < UP ? b : b - UP, o = b * 4;
  for (const [x, y] of [[0, k / n], [1, k / n], [0, (k + 1) / n], [1, (k + 1) / n]]) { CARD.push(x, y, b < UP ? 1 : 0); BAND.push(b); }
  CARD_INDEX.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
}
const FULL = new Float32Array(UP + LOW).fill(255);

// Reads the paper once, before it is let go: rects[id].cut for a thing that stands, .hung for a thing on a wall.
export async function trim(img, rects, W = img.width, H = img.height) {          // W, H: the size its rects are counted in
  const S = 256, c = document.createElement('canvas'), list = Object.values(rects).flatMap((r) => r.strips || [r]); c.width = W; c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true });
  for (const r of list) { r.x0 = Math.floor(r.u0 * W); r.y0 = Math.floor(r.v0 * H); const foot = (r.up / (r.up + r.down)) * r.h; r.foot = foot; r.lim = [new Int32Array(UP + LOW), new Int32Array(UP + LOW)].map((a) => new Int32Array(a.length * 2).map((_, i) => (i & 1 ? -1 : 1e6))); }
  // which band the row y of the picture belongs to, for a thing that stands and for a thing that hangs
  const standing = (r, y) => (y < r.foot ? Math.min(UP - 1, Math.floor((1 - y / r.foot) * UP)) : UP + Math.min(LOW - 1, Math.floor((1 - (y - r.foot) / Math.max(r.h - r.foot, 1)) * LOW))), hung = (r, y) => Math.min(UP - 1, Math.floor((1 - y / r.h) * UP));
  for (let top = 0; top < H; top += S) {
    g.clearRect(0, 0, W, S); g.drawImage(img, 0, -top, W, H);
    const d = g.getImageData(0, 0, W, S).data;
    for (const r of list) for (let y = Math.max(top, r.y0), end = Math.min(top + S, r.y0 + r.h, H); y < end; y++) {
      const o = ((y - top) * W + r.x0) * 4 + 3; let a = 0, b = r.w - 1;
      while (a < r.w && d[o + a * 4] < 24) a++; if (a === r.w) continue; while (d[o + b * 4] < 24) b--;
      for (const q of [y - r.y0 - 1, y - r.y0 + 1]) { const v = Math.min(Math.max(q, 0), r.h - 0.01); [standing(r, v), hung(r, v)].forEach((k, i) => { const l = r.lim[i]; if (a < l[k * 2]) l[k * 2] = a; if (b > l[k * 2 + 1]) l[k * 2 + 1] = b; }); }
    }
    await new Promise((ok) => setTimeout(ok));
  }
  c.width = c.height = 0;
  for (const r of list) { if (r.runs) { delete r.lim; continue; } [r.cut, r.hung] = r.lim.map((l) => Float32Array.from({ length: UP + LOW }, (_, k) => (l[k * 2 + 1] < 0 ? 0 : Math.max(0, Math.floor(((l[k * 2] - 3) / r.w) * 255)) * 256 + Math.min(255, Math.ceil(((l[k * 2 + 1] + 4) / r.w) * 255))))); delete r.lim; }
}

class Batch {
  constructor(material, count) {
    const g = this.geometry = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(CARD), 3)); g.setAttribute('aBand', new BufferAttribute(new Float32Array(BAND), 1));
    g.setIndex(CARD_INDEX);
    this.a = {};
    for (const [name, size] of [['iPos', 4], ['iRect', 4], ['iBox', 4], ['iMisc', 4], ['iKind', 4], ['iSpan', 2], ['iBack', 2], ['iCutA', 4], ['iCutB', 4]]) {
      this.a[name] = new InstancedBufferAttribute(new Float32Array(count * size), size);
      g.setAttribute(name, this.a[name]);
    }
    g.instanceCount = 0;
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false;
  }
  put(i, r, x, z, s, flip, y, alpha, tone, wall, turn = 0, back = 0, lift = 0) {
    const a = this.a;
    a.iPos.setXYZW(i, x, z, flip ? -s : s, y);
    a.iRect.setXYZW(i, r.u0, r.v0, r.u1, r.v1);
    if (r.hang && wall === undefined) wall = 0;
    const k = wall !== undefined && !r.hang ? 1 / COS : 1;               // on a wall, what was painted from the camera gets its real height back
    a.iBox.setXYZW(i, r.left, r.right, r.up * k, r.down * k);
    a.iMisc.setXYZW(i, r.sway, r.cast * s, r.h3 * s, alpha);
    a.iKind.setXYZW(i, wall !== undefined ? 2 : r.flat ? 1 : 0, tone, wall || turn, r.runs || 0);
    a.iSpan.setXY(i, r.span[0], r.span[1]); a.iBack.setXY(i, back, lift);
    const c = (wall !== undefined ? r.hung : r.cut) || FULL; a.iCutA.setXYZW(i, c[0], c[1], c[2], c[3]); a.iCutB.setXYZW(i, c[4], c[5], c[6], c[7]);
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
    // One material for the things of everywhere, one for those of the land: the same but for the picture.
    const own = () => Object.assign({}, this.uniforms, { uPropC: { value: null }, uPropN: { value: null }, uTexel: { value: [1, 1] } });
    this.books = [this.uniforms, own()].map((uniforms, i) => {
      const material = new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG(blood), side: 2 }), live = new Batch(material, MOVING);      // live: the few that move or vanish
      for (const k in live.a) live.a[k].setUsage(DynamicDrawUsage);
      live.mesh.renderOrder = 19; live.mesh.name = i ? 'live sprites of the land' : 'live sprites'; return { uniforms, material, live, batch: null };
    });
    this.alive = []; this.lids = [];
    this.gust = { v: 0, to: 0, t: 0 };
  }
  // Which of the two books a thing is in, or none when its picture is not here.
  book(r) { return !r ? null : !r.page ? this.books[0] : r.page === this.land ? this.books[1] : null; }
  build(zone, map, kit) {
    this.land = zone.pictures || zone.biome; this.at = new Map(); this.leaving = []; this.alive.length = this.lids.length = 0; this.uniforms.uZone.value = map.texture; this.uniforms.uZoneRect.value.fromArray(map.rect);
    for (const b of this.books) {
      if (b.batch) { this.stage.scene.remove(b.batch.mesh); b.batch.geometry.dispose(); }
      const list = (zone.props || []).filter((p) => !p.live && this.book(kit.props[p.id]) === b).sort((a, c) => c.z - a.z), cards = [];
      for (const p of list) { const r = kit.props[p.id], own = r.strips && p.wall === undefined ? r.strips : [r]; this.at.set(p, { b, i: cards.length, n: own.length }); for (const q of own) cards.push([p, q]); }
      b.batch = new Batch(b.material, Math.max(1, cards.length)); b.batch.mesh.name = 'sprites'; b.cards = cards; this.stage.scene.add(b.batch.mesh); b.live.count(0);
    }
    const all = this.books.flatMap((b) => b.cards), up = lifts(all); let n = 0; for (const b of this.books) { b.lift = up.subarray(n, n + b.cards.length); n += b.cards.length; }
    this.dress(kit);
  }
  // The pictures, and the cards cut to them. Again when a picture comes after its place.
  dress(kit) {
    const page = kit.pages?.[this.land];
    for (const [b, C, N, texel] of [[this.books[0], kit.propC, kit.propN, kit.propTexel], [this.books[1], page?.C, page?.N, page?.texel]]) {
      const u = b.uniforms, { batch, cards } = b; if (C) { u.uPropC.value = C; u.uPropN.value = N; u.uTexel.value = texel; } if (!batch) continue;
      if (!C) { batch.count(0); continue; }
      cards.forEach(([p, r], i) => {
        const h = Math.sin(p.x * 91.7 + p.z * 47.3) * 43758.5, tone = 0.86 + (h - Math.floor(h)) * 0.26, s = p.s || 1;
        batch.put(i, r, p.x + (r.dx || 0) * (p.flip ? -s : s), p.z + (r.dz || 0) * s, s, p.flip, p.y || 0, 1, tone, p.wall, 0, p.back, b.lift[i]);
      });
      batch.count(cards.length);
    }
  }
  // One of the things of the place goes away, in dur seconds.
  fade(p, to = 0, dur = 0.6) { const q = this.at?.get(p); if (q) this.leaving.push({ ...q, a: q.b.batch.a.iMisc, to, dur, from: q.b.batch.a.iMisc.getW(q.i), t: 0 }); }
  // One sprite that belongs to somebody: { x, z, y, s, alpha, own, turn, visible, remove() }. own: how much it shines by itself, 0..1. turn: how far it leans to our left, in radians.
  sprite(id, x, z, { s = 1, flip = false, y = 0, alpha = 1, wall, own = 0 } = {}) {
    const o = { id, x, z, y, s, flip, alpha, wall, own, turn: 0, visible: true, remove: () => { const i = this.alive.indexOf(o); if (i >= 0) this.alive.splice(i, 1); } };
    if (this.alive.length < MOVING) this.alive.push(o);
    return o;
  }
  // A long thing that somebody lifts by one end: it keeps its strips, each where it stands, and they turn together about one point of its picture, like a lid. at: [x, y], that point, in metres of the picture from its foot, y up. turn: as above.
  lid(id, x, z, { s = 1, flip = false, at = [0, 0] } = {}) { const o = { id, x, z, s, flip, at, turn: 0, remove: () => { const i = this.lids.indexOf(o); if (i >= 0) this.lids.splice(i, 1); } }; this.lids.push(o); return o; }
  lifts(live, n, o, r) {
    const k = o.flip ? -o.s : o.s, c = Math.cos(o.turn) - 1, v = Math.sin(o.turn);
    for (const q of r.strips || [r]) { const a = ((q.dx || 0) - o.at[0]) * k, b = (-(q.dz || 0) * SIN - o.at[1]) * o.s; if (n < MOVING) live.put(n++, q, o.x + (q.dx || 0) * k + a * c - b * v, o.z + (q.dz || 0) * o.s, o.s, o.flip, (a * v + b * c) / COS, 1, 1, undefined, o.turn); } return n;
  }
  update(dt, time) {
    const g = this.gust;                                  // the wind comes in slow breaths
    g.t -= dt; if (g.t <= 0) { g.t = 2.5 + Math.random() * 5; g.to = Math.random() < 0.5 ? 0 : Math.random() * 1.4 - 0.4; }
    g.v += (g.to - g.v) * Math.min(1, dt * 0.8);
    this.uniforms.uGust.value.x = g.v;
    if (this.leaving?.length) this.leaving = this.leaving.filter((o) => { o.t = Math.min(1, o.t + dt / o.dur); for (let i = o.i; i < o.i + o.n; i++) o.a.setW(i, o.from + (o.to - o.from) * o.t); o.a.needsUpdate = true; return o.t < 1; });
    const kit = this.stage.kit;
    if (!kit) return;
    for (const b of this.books) {
      const { live } = b; let n = 0;
      if (b.uniforms.uPropC.value) for (const o of this.alive) if (o.visible && o.alpha > 0.01 && this.book(kit.props[o.id]) === b) live.put(n, kit.props[o.id], o.x, o.z, o.s, o.flip, o.y, Math.min(o.alpha, 1), o.own > 0 ? 2 + Math.min(o.own, 1) : 1, o.wall, o.turn, 0, moving(n++));
      if (b.uniforms.uPropC.value) for (const o of this.lids) if (this.book(kit.props[o.id]) === b) n = this.lifts(live, n, o, kit.props[o.id]);
      if (n || live.geometry.instanceCount) live.count(n);
    }
  }
}

const MOVING = 40;                                       // how many of them can move at once: a great oak and all who hang from it (src/game/tree.js)
const LOW_THING = 1.7, NO_SPAN = [0, 0];                // metres: what is higher (a tree, a house) keeps its own shadow
// Rectangles of env.json in the form the cards want.
export function propRects(env, W, H, names) {
  const out = {}, ppm = env.ppm || 90;
  for (const [id, r] of Object.entries(env[names] || {})) {
    const d = PROPS[id] || PROPS[r.like] || PROPS[id.replace(/_\d+$/, '')] || {};
    const ax = r.ax ?? r.w / 2, ay = r.ay ?? r.h, e = 0.5;
    out[id] = {
      u0: (r.x + e) / W, v0: (r.y + e) / H, u1: (r.x + r.w - e) / W, v1: (r.y + r.h - e) / H, w: r.w, h: r.h, size: r.size,
      left: ax / ppm, right: (r.w - ax) / ppm, up: Math.max(ay, 1) / ppm, down: Math.max(r.h - ay, 0) / ppm, half: r.w / ppm / 2,
      span: !r.flat && !r.hang && (r.h3 ?? d.h ?? 1) < LOW_THING ? [ax / ppm, (r.w - ax) / ppm] : NO_SPAN,
      sway: r.sway ?? d.sway ?? 0, cast: r.cast ?? d.cast ?? 0, h3: r.h3 ?? d.h ?? 1, solid: r.solid ?? d.solid ?? 0, flat: !!r.flat, hang: !!r.hang, fire: r.fire,
    };
    // strips: [from x, to x, where it stands] in pixels of the picture. Each one goes north by what its foot is above the foot of the whole; a texel in common, or a crack would show.
    if (r.folds) out[id].strips = r.folds.map(([a, b, feet], i, all) => {
      const c = (a + b) / 2, to = i < all.length - 1 ? b + 1 : b - e, l = all[i - 1], n = all[i + 1], half = (q) => (q ? (q[2] + feet) / 2 : null), y0 = half(l) ?? 2 * feet - (half(n) ?? feet), y1 = half(n) ?? 2 * feet - (half(l) ?? feet), [ya, yb] = [y0, y1].map((v) => Math.min(Math.max(v, 1), r.h)), y = (ya + yb) / 2;
      return { ...out[id], runs: (yb - ya) / (b - a), u0: (r.x + Math.max(a, e)) / W, u1: (r.x + to) / W, w: Math.round(to - a), left: (c - Math.max(a, e)) / ppm, right: (to - c) / ppm, up: Math.max(y, 1) / ppm, down: Math.max(r.h - y, 0) / ppm, dx: (c - ax) / ppm, dz: (y - ay) / ppm / SIN, span: out[id].span[1] ? [c / ppm, (r.w - c) / ppm] : NO_SPAN };
    });
  }
  return out;
}
