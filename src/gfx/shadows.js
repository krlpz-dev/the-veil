import {
  FloatType, LinearFilter, WebGLRenderTarget, OrthographicCamera, Mesh, BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute,
  ShaderMaterial, Scene, Vector2, Vector4, CustomBlending, OneFactor, MaxEquation, NoBlending, Vector3, DynamicDrawUsage,
} from 'three';
import { dataTexture } from './assets.js';
import { lightUniforms, CAST_H } from './light.js';
import { segmentsAt } from './materials.js';
import { J } from '../anim/skeleton.js';

const FAR = 1e6, NONE = new Vector2();

// For each angle around a light: where the shadow of what stands there begins, and how fast its top comes down.
// Two occluders per angle: the one that hides the most (tall), and the nearest low one. Texel = (near, slope, near, slope).
// Shadow height at distance d behind an occluder = lightY * (1 - d * slope): slope < 0 when the occluder is taller than the light.
export class PolarMap {
  constructor(angles, rows) {
    this.n = angles; this.rows = rows;
    this.data = new Float32Array(angles * rows * 4);
    this.texture = dataTexture(this.data, angles, rows, { type: FloatType, linear: false });
    for (let r = 0; r < rows; r++) this.clear(r);
  }
  clear(row) {
    const d = this.data, o = row * this.n * 4;
    for (let i = o; i < o + this.n * 4; i += 4) { d[i] = FAR; d[i + 1] = 0; d[i + 2] = FAR; d[i + 3] = 0; }
  }
  put(o, dist, slope) {
    const d = this.data;
    if (slope < 0.02) {                                       // as tall as the light: shadow without end
      if (dist < d[o]) { d[o] = dist; d[o + 1] = slope; }
    } else if (dist < d[o + 2] ? (slope <= d[o + 3] || d[o + 2] === FAR || dist < d[o + 2] - 0.6) : slope < d[o + 3] * 0.7) { d[o + 2] = dist; d[o + 3] = slope; }
  }
  // occluders: [{type:'circle',x,z,r,h}|{type:'seg',x1,z1,x2,z2,r,h}]. reach: metres.
  build(row, lx, ly, lz, occluders, reach) {
    this.clear(row);
    const n = this.n, base = row * n * 4, k = n / (Math.PI * 2);
    for (let i = 0; i < occluders.length; i++) {
      const s = occluders[i];
      if (s.off || s.h < 0.12) continue;
      if (s.type === 'circle') {
        const dx = s.x - lx, dz = s.z - lz, d2 = dx * dx + dz * dz, r = s.r, lim = reach + r;
        if (d2 > lim * lim || r <= 0) continue;
        const d = Math.sqrt(d2);
        if (d <= r + 0.02) continue;                          // the light is inside: it lights from within
        const half = Math.asin(r / d), mid = (Math.atan2(dz, dx) + Math.PI) * k, w = Math.max(half * k, 0.5);
        for (let a = Math.ceil(mid - w), end = Math.floor(mid + w); a <= end; a++) {
          const off = (a - mid) / k, sn = Math.sin(off) * d, q = Math.sqrt(Math.max(r * r - sn * sn, 0));
          const t = Math.max(Math.cos(off) * d - q, 0.02);
          this.put(base + ((a % n) + n) % n * 4, t, (ly - s.h) / (t * ly));
        }
      } else {
        const r = s.r, ax = s.x1 - lx, az = s.z1 - lz, bx = s.x2 - lx, bz = s.z2 - lz, ex = bx - ax, ez = bz - az;
        const l2 = ex * ex + ez * ez, tt = l2 > 0 ? Math.min(Math.max(-(ax * ex + az * ez) / l2, 0), 1) : 0;
        const nx = ax + ex * tt, nz = az + ez * tt, near = Math.sqrt(nx * nx + nz * nz);
        if (near > reach + r || near < r * 0.5) continue;
        // half an angular step of margin at both ends, for the thickness
        let a0 = Math.atan2(az, ax), a1 = Math.atan2(bz, bx), da = a1 - a0;
        if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2;
        if (da < 0) { a0 += da; da = -da; }
        const pad = Math.min(r / Math.max(near, 0.3), 0.5);
        const from = (a0 - pad * 0.7 + Math.PI) * k, to = (a0 + da + pad * 0.7 + Math.PI) * k;
        const il = 1 / Math.sqrt(l2 || 1), px = -ez * il, pz = ex * il, plane = Math.abs(ax * px + az * pz);
        for (let a = Math.ceil(from), end = Math.floor(to); a <= end; a++) {
          const th = a / k - Math.PI, cx = Math.cos(th), cz = Math.sin(th), den = Math.abs(cx * px + cz * pz);
          // along the wall, or past its end: fall back on the nearest end
          let t = den > 1e-3 ? (plane - r) / den : near;
          const lo = near - r, hi = Math.max(Math.hypot(ax, az), Math.hypot(bx, bz)) + r;
          t = Math.min(Math.max(t, lo, 0.02), hi);
          this.put(base + ((a % n) + n) % n * 4, t, (ly - s.h) / (t * ly));
        }
      }
    }
  }
}

const QUAD = new BufferGeometry();
QUAD.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

export function fullScreen(fragmentShader, uniforms, extra = {}) {
  const m = new ShaderMaterial({
    uniforms, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', ...extra,
  });
  const mesh = new Mesh(QUAD, m);
  mesh.frustumCulled = false;
  return mesh;
}

// Vertex part shared by the shadow of everything that moves. Flattens the mesh on the ground, away from the light.
const FLAT_VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform vec3 uFrom; uniform vec3 uMap; uniform float uReach, uFade; varying float vFade;
#ifdef SEGMENTS
attribute float _seg; attribute float _cap;
uniform float uSegOn[12];
#endif
void main() {
  vec3 transformed = position;
  #include <skinbase_vertex>
  #include <skinning_vertex>
  vec3 w = (modelMatrix * vec4(transformed, 1.0)).xyz;
  float y = clamp(w.y, 0.0, ${(CAST_H * 0.86).toFixed(2)});
  vec2 d = w.xz - uFrom.xz;
  vec2 g = uFrom.xz + d * (${CAST_H.toFixed(2)} / (${CAST_H.toFixed(2)} - y));
  vec2 e = g - w.xz;                                    // never longer than uReach
  float l = length(e);
  vFade = 1.0 - smoothstep(uFade * 0.7, uFade, length(d));      // the shadow is gone before its body is left out of the map
  g = w.xz + e * (min(l, uReach + (l - uReach) * 0.25) / max(l, 1e-4));
  gl_Position = vec4((g - uMap.xy) * uMap.z * 2.0, 0.0, 1.0);
#ifdef SEGMENTS
  int s = int(_seg + 0.5), c = int(_cap + 0.5);
  if (uSegOn[s] < 0.5 || (c > 0 && uSegOn[c - 1] > 0.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
}`;
const FLAT_FRAG = 'uniform vec4 uOut; varying float vFade; void main() { gl_FragColor = uOut * vFade; }';

// Where a body touches the ground it is dark, whatever the light: soft spots under the joints that are low, all in one draw call.
const FEET = [[J.Hips, 0.3], [J.Spine, 0.24], [J.Head, 0.13], [J.LeftForeArm, 0.1], [J.RightForeArm, 0.1], [J.LeftHand, 0.1], [J.RightHand, 0.1], [J.LeftLeg, 0.14], [J.RightLeg, 0.14], [J.LeftFoot, 0.15], [J.RightFoot, 0.15], [J.LeftToeBase, 0.13], [J.RightToeBase, 0.13]];
const MAX_SPOTS = 320;
class Spots {
  constructor(uMap) {
    const g = this.geometry = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    this.a = new InstancedBufferAttribute(new Float32Array(MAX_SPOTS * 4), 4); this.a.setUsage(DynamicDrawUsage); g.setAttribute('iSpot', this.a); g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({
      uniforms: { uMap }, side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
      vertexShader: 'attribute vec4 iSpot; uniform vec3 uMap; varying vec3 v; void main() { v = vec3(position.xy, iSpot.w); gl_Position = vec4((iSpot.xy + position.xy * iSpot.z - uMap.xy) * uMap.z * 2.0, 0.0, 1.0); }',
      fragmentShader: 'varying vec3 v; void main() { float d = clamp(1.0 - dot(v.xy, v.xy), 0.0, 1.0); gl_FragColor = vec4(0.0, 0.0, 0.0, d * d * v.z); }',
    }));
    this.mesh.frustumCulled = false; this.n = 0;
  }
  put(x, y, z, r, k) { if (this.n < MAX_SPOTS && y < 1.25) { const h = Math.max(y, 0); this.a.setXYZW(this.n++, x, z, (r + h * 0.36) * 2.1 * k, 0.85 * (1 - h / 1.25) ** 1.5); } }
  body(mesh, size) {
    const sk = mesh.skeleton, p = sk.pos;
    if (p) for (let i = 0; i < FEET.length; i++) { const j = FEET[i][0] * 3; this.put(p[j], p[j + 1] / size, p[j + 2], FEET[i][1], size); }
    else if (sk.spots) for (const q of sk.spots) this.put(q[0], q[1], q[2], q[3], 1);
    else if (sk.frame) this.put(sk.frame.pos[0], sk.frame.pos[1], sk.frame.pos[2], 0.14, 1);
  }
  done() { this.geometry.instanceCount = this.n; this.a.needsUpdate = true; }
}
const at = new Vector3();
export const FOE = { rim: 2.3, dim: 0.95, pool: 0.42, high: 0.22 }, SEATED = { rim: 3.9, dim: 2.1, pool: 0.2 };      // whoever sits on the ground is in the dark of it: the night has to come down to him

// A shadow is a soft shape: heavy meshes throw the shadow of a coarse twin. Same vertices, same skeleton and segments, a sixth of the triangles.
export function coarse(g) {
  const u = g.userData; if (u.coarse) return u.coarse;
  const index = g.index, p = g.attributes.position; if (!index || index.count < 6000 || !p) return (u.coarse = g);
  const seg = g.attributes._seg, cap = g.attributes._cap, first = new Map(), to = new Uint32Array(p.count), out = [], seen = new Set(), S = 1 / 0.05;
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * S)},${Math.round(p.getY(i) * S)},${Math.round(p.getZ(i) * S)},${seg ? seg.getX(i) : 0},${cap ? cap.getX(i) : 0}`;
    if (!first.has(k)) first.set(k, i); to[i] = first.get(k);
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = to[index.getX(i)], b = to[index.getX(i + 1)], c = to[index.getX(i + 2)]; if (a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((x, y) => x - y).join(); if (!seen.has(k)) { seen.add(k); out.push(a, b, c); }
  }
  const t = new BufferGeometry(); for (const n of ['position', 'skinIndex', 'skinWeight', '_seg', '_cap']) if (g.attributes[n]) t.setAttribute(n, g.attributes[n]);
  t.setIndex(out); t.boundingSphere = g.boundingSphere; t.userData.coarse = t;
  return (u.coarse = t);
}

// Ground map around the gaze. R: bodies, thrown by the gaze. G: bodies, thrown by the nearest fire. B: walls, trunks, stones (from the polar map).
// A: contact of the bodies with the ground.
export class CastMap {
  constructor(size = 512, metres = 15) {
    this.size = size; this.metres = metres;
    const opt = { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter };
    this.raw = new WebGLRenderTarget(size, size, opt);
    this.soft = new WebGLRenderTarget(size, size, opt);
    this.casters = new Map();                       // object -> [{ mesh, flat }]
    this.fireReach = 4.5;                           // bodies nearer than that to the fire throw a second shadow: farther where there is no other light (stage.js)
    this.scene = new Scene(); this.scene.matrixWorldAutoUpdate = false; this.scene.matrixAutoUpdate = false;
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.uFromW = { value: new Vector3() }; this.uFromF = { value: new Vector3() };
    this.uLamp = { value: new Vector2(0.5, 0.5) };              // where the gaze is in its own map
    this.uMapW = { value: new Vector3() }; this.uMapF = { value: new Vector3() };
    this.fadeW = { value: 1e4 }; this.fadeF = { value: 4.5 };
    this.outW = { value: new Vector4(1, 0, 0, 0) }; this.outF = { value: new Vector4(0, 1, 0, 0) };
    this.stat = fullScreen(/* glsl */`
      varying vec2 vUv; uniform highp sampler2D uPolar; uniform vec3 uGazePos; uniform vec3 uMap;
      float at(int k, float d, int n) {
        vec4 o = texelFetch(uPolar, ivec2(k & (n - 1), 0), 0);
        vec2 top = uGazePos.y * (1.0 - d * o.yw);
        vec2 s = smoothstep(o.xz, o.xz + 0.08, vec2(d)) * smoothstep(-0.12, 0.2, top);
        return max(s.x, s.y);
      }
      void main() {
        vec2 q = (vUv - 0.5) / uMap.z + uMap.xy - uGazePos.xz;
        float d = length(q); int n = textureSize(uPolar, 0).x;
        float u = (atan(q.y, q.x) * 0.15915494 + 0.5) * float(n), s = 0.0;
        for (int i = 0; i < 9; i++) s += at(int(floor(u + (float(i) - 4.0) * float(n) * 0.0014)), d, n) * (1.0 - abs(float(i) - 4.0) * 0.17);
        gl_FragColor = vec4(0.0, 0.0, s / 5.6, 0.0);
      }`, { uPolar: lightUniforms.uPolar, uGazePos: lightUniforms.uGazePos, uMap: this.uMapW });
    this.statScene = new Scene(); this.statScene.matrixWorldAutoUpdate = false; this.statScene.add(this.stat);
    // Penumbra: the farther from the light, the softer.
    this.blur = fullScreen(/* glsl */`
      varying vec2 vUv; uniform sampler2D uSrc; uniform float uTexel, uMetres; uniform vec2 uLamp;
      void main() {
        float d = distance(vUv, uLamp) * uMetres;
        float r = uTexel * clamp(d * 0.75, 0.7, 4.2);
        vec4 c = texture(uSrc, vUv) * 0.22;
        c += (texture(uSrc, vUv + vec2(0.92, 0.38) * r) + texture(uSrc, vUv + vec2(-0.92, -0.38) * r) + texture(uSrc, vUv + vec2(-0.38, 0.92) * r) + texture(uSrc, vUv + vec2(0.38, -0.92) * r)) * 0.125;
        c += (texture(uSrc, vUv + vec2(0.35, 0.35) * r) + texture(uSrc, vUv + vec2(-0.35, -0.35) * r) + texture(uSrc, vUv + vec2(-0.35, 0.35) * r) + texture(uSrc, vUv + vec2(0.35, -0.35) * r)) * 0.07;
        gl_FragColor = c;
      }`, { uSrc: { value: this.raw.texture }, uTexel: { value: 1 / size }, uMetres: { value: metres }, uLamp: this.uLamp });
    this.blurScene = new Scene(); this.blurScene.matrixWorldAutoUpdate = false; this.blurScene.add(this.blur);
    this.extras = [];                               // what draws its own shadow in the map: birds
    this.spots = new Spots(this.uMapW); this.crowd = 0;                 // how many bodies are close to the gaze
    this.draws = 0;
  }
  // One flat material per mesh: shares uSegOn with the material of the mesh.
  flat(mesh, fire) {
    const src = mesh.material, seg = !!(src && src.uniforms && src.uniforms.uSegOn), skin = !!mesh.isSkinnedMesh;
    const uniforms = { uFrom: fire ? this.uFromF : this.uFromW, uMap: fire ? this.uMapF : this.uMapW, uOut: fire ? this.outF : this.outW, uReach: { value: fire ? 3.2 : 5.5 }, uFade: fire ? this.fadeF : this.fadeW };
    if (seg) { uniforms.uSegOn = src.uniforms.uSegOn; if (src.uniforms.uSegAt) src.uniforms.uSegAt.value = segmentsAt(mesh.geometry); }
    return new ShaderMaterial({
      uniforms, vertexShader: FLAT_VERT, fragmentShader: FLAT_FRAG, defines: seg && skin ? { SEGMENTS: '' } : {},
      side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
    });
  }
  add(obj) {
    if (this.casters.has(obj)) return;
    this.casters.set(obj, []);
    obj.traverse((m) => { if (m.isSkinnedMesh) { coarse(m.geometry); segmentsAt(m.geometry); } });          // now, not in the middle of a fight
  }
  remove(obj) {
    const list = this.casters.get(obj);
    if (!list) return;
    for (const e of list) { e.gaze.dispose(); if (e.fire) e.fire.dispose(); }
    this.casters.delete(obj);
  }
  // The meshes of a caster may change while it lives (weapon taken or dropped, cape): looked at each frame, cheap.
  collect(obj, list) {
    let n = 0;
    obj.traverseVisible((m) => {
      if (!m.isMesh || m.userData.noCast) return;
      let e = list[n];
      if (!e || e.mesh !== m || e.src !== m.material) {
        e = list.find((v) => v.mesh === m && v.src === m.material) || { mesh: m, src: m.material, gaze: this.flat(m, false), fire: null };
        const old = list.indexOf(e);
        if (old >= 0) list.splice(old, 1);
        list.splice(n, 0, e);
      }
      n++;
    });
    while (list.length > n) { const e = list.pop(); e.gaze.dispose(); if (e.fire) e.fire.dispose(); }
    return n;
  }
  // aim: where the pool of the gaze lies, from the gaze: the map is laid under the pool. fire.k: how strong the second shadow is.
  render(renderer, gaze, fire, reach = 8, aim = NONE) {
    const half = this.metres / 2, scale = 1 / this.metres;
    // the map moves by whole texels: no crawling edges
    const tex = this.metres / this.size, cx = Math.round((gaze.x + aim.x) / tex) * tex, cz = Math.round((gaze.z + aim.y) / tex) * tex;
    this.uFromW.value.copy(gaze); this.uMapW.value.set(cx, cz, scale); this.uLamp.value.set((gaze.x - cx) * scale + 0.5, (gaze.z - cz) * scale + 0.5);
    lightUniforms.uCastW.value.set(cx, cz, scale, 1);
    if (fire) {
      const fx = Math.round(fire.x / tex) * tex, fz = Math.round(fire.z / tex) * tex;
      this.outF.value.y = fire.k ?? 1; this.fadeF.value = this.fireReach; this.uFromF.value.copy(fire); this.uMapF.value.set(fx, fz, scale);
      lightUniforms.uCastF.value.set(fx, fz, scale, fire.slot);
    } else lightUniforms.uCastF.value.w = -1;

    const auto = renderer.autoClear, target = renderer.getRenderTarget();
    renderer.autoClear = false;
    renderer.setRenderTarget(this.raw);
    renderer.render(this.statScene, this.camera);                // covers every pixel: no clear needed
    this.draws = 1;
    const root = this.scene, kids = root.children, spots = this.spots, lim = Math.min(half + 1, reach * 0.85);             // past that the light is too weak for a shadow to show
    kids.length = 0; spots.n = 0; this.crowd = 0;
    for (const [obj, list] of this.casters) {
      const n = this.collect(obj, list);
      for (let i = 0; i < n; i++) {
        const e = list[i], m = e.mesh, s = m.boundingSphere || m.geometry.boundingSphere;
        // bodies are skinned in world space, weapons are not: the sphere tells where a mesh really is
        if (s) at.copy(s.center).applyMatrix4(m.matrixWorld); else at.setFromMatrixPosition(m.matrixWorld);
        const dx = at.x - gaze.x, dz = at.z - gaze.z;
        if (m.isSkinnedMesh && dx * dx + dz * dz < 18) this.crowd++;
        if (m.isSkinnedMesh && Math.abs(at.x - cx) < half && Math.abs(at.z - cz) < half) spots.body(m, s ? Math.max(0.8, s.radius / 1.7) : 1);
        const foe = m.userData.foe;                                 // what lives and wants you stands on darker ground, under a harder edge of night
        if (foe) { const who = foe.owner, sits = !!who && (who.husk > 0 || (who.asleep && !!who.spawn?.up)), up = who && (who.alive !== false || sits), L = foe.light || (sits ? SEATED : FOE), u = m.material.uniforms; u.uRim.value += ((up ? L.rim : 1) - u.uRim.value) * 0.1; u.uDim.value += ((up ? L.dim : 0.8) - u.uDim.value) * 0.1; if (up && m.skeleton.pos) spots.put(m.skeleton.pos[J.Hips * 3], FOE.high, m.skeleton.pos[J.Hips * 3 + 2], L.pool, s ? Math.max(0.8, s.radius / 1.7) : 1); }
        if ((dx - aim.x) ** 2 + (dz - aim.y) ** 2 < lim * lim) kids.push(this.stand(e, 'gaze'));
        if (fire) {
          const fx = at.x - fire.x, fz = at.z - fire.z;
          if (fx * fx + fz * fz < this.fireReach * this.fireReach) { if (!e.fire) e.fire = this.flat(m, true); kids.push(this.stand(e, 'fire')); }
        }
      }
    }
    if (spots.n) { spots.done(); kids.push(spots.mesh); }
    for (const m of this.extras) if (m.visible) kids.push(m);
    if (kids.length) { renderer.render(root, this.camera); this.draws += kids.length; }
    renderer.setRenderTarget(this.soft);
    renderer.render(this.blurScene, this.camera);
    this.draws++;
    lightUniforms.uCast.value = this.soft.texture;
    renderer.setRenderTarget(target);
    renderer.autoClear = auto;
  }
  // A twin of the mesh with the flat material: same geometry, same skeleton, same matrix, never added to the real scene.
  stand(e, which) {
    const key = which === 'fire' ? 'twinF' : 'twinW';
    let t = e[key];
    if (!t) {
      const m = e.mesh;
      t = e[key] = new m.constructor(m.geometry, e[which]);
      t.matrixAutoUpdate = false; t.matrixWorldAutoUpdate = false; t.frustumCulled = false;
    }
    const m = e.mesh;
    t.geometry = coarse(m.geometry); t.matrixWorld = m.matrixWorld;
    if (m.isSkinnedMesh) t.boundingSphere = m.boundingSphere || m.geometry.boundingSphere;
    if (m.isSkinnedMesh) { t.skeleton = m.skeleton; t.bindMatrix = m.bindMatrix; t.bindMatrixInverse = m.bindMatrixInverse; t.bindMode = m.bindMode; }
    return t;
  }
  dispose() { this.raw.dispose(); this.soft.dispose(); for (const o of [...this.casters.keys()]) this.remove(o); }
}
