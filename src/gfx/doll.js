import { OrthographicCamera, Scene, Vector3, WebGLRenderTarget, NoColorSpace } from 'three';
import { lightUniforms as U, NO_CAST, NO_POLAR } from './light.js';
import { segmentsAt } from './materials.js';

// Somebody who stands in front of whoever looks at him: the same body in the same clothes, alone in the dark, under a light of its own.
// It is not on the screen: what comes back is grey tones and red ones, for the press of the interface to print (src/ui/press.js).
//
//   const d = new Doll(stage, body, bare)   body: made for this alone (game.makeBody); it leaves the place it was born in. bare: what he is without his clothes
//   d.size(w, h, { tall, low, over })    in dots. over: pictures are taken that many times larger, then reduced. 1: the card of the phone smooths the edges by itself. tall: metres from the bottom of the picture to the top. low: height of the bottom
//   d.shoot(dt, yaw) -> { tone, red, edge }    0..255 each, edge: how much of him there is in this dot. yaw 0: he faces us
//   d.dress(look)  d.takes(held, rest)   what he wears, what he carries. A weapon he has just taken stays in his hands for a moment
//   d.bleeds([{ seg }])                  what is open on him
//   d.spot(seg)                          where the middle of a part of him is, in dots
const FRONT = 0.1;                       // how much we look down on him
const SHOWS = 2.2, P = new Vector3();
const LIGHT = { uGazeInt: 0, uGazeRad: 1, uMist: 0, uDark: 0, uExposure: 1, uSky: [0.34, 0.36, 0.38], uUnder: [0.05, 0.05, 0.05], uMoon: [2.6, 2.6, 2.6], uMoonDir: [-0.62, 0.55, 0.56], uFog: [0, 0, 0] };

export class Doll {
  constructor(stage, body, bare = null) {
    this.stage = stage; this.body = body; this.bare = bare; this.look = null; this.shows = 0; this.scene = new Scene(); this.scene.matrixWorldAutoUpdate = false; stage.removeCaster(body.group); this.scene.add(body.group);
    body.group.traverse((m) => { const u = m.material?.uniforms; if (u?.uSegAt) u.uSegAt.value = segmentsAt(m.geometry); });      // where each part of him is, or a wound would cover all of him: nobody has asked for his shadow yet
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20); this.view = new Vector3(0, Math.sin(FRONT), Math.cos(FRONT)); this.target = null; this.w = this.h = 0; this.kept = {};
  }
  size(w, h, { tall = 2.05, low = -0.08, over = 2 } = {}) {
    if (w === this.w && h === this.h && tall === this.tall && over === this.over) return this; this.over = over; this.w = w; this.h = h; this.tall = tall; this.low = low; this.target?.dispose();
    this.target = new WebGLRenderTarget(w * over, h * over, { colorSpace: NoColorSpace, depthBuffer: true, samples: over > 1 ? 0 : 4 }); this.raw = new Uint8Array(w * h * over * over * 4); this.tone = new Uint8Array(w * h); this.red = new Uint8Array(w * h); this.edge = new Uint8Array(w * h);
    const c = this.camera, half = (tall * w) / h / 2; c.left = -half; c.right = half; c.top = tall / 2; c.bottom = -tall / 2; c.updateProjectionMatrix();
    const mid = low + tall / 2, v = this.view; c.position.set(v.x * 6, mid + v.y * 6, v.z * 6); c.lookAt(0, mid, 0); c.updateMatrixWorld(); return this;
  }
  // The light of this place is put aside, and given back.
  lit(fn) {
    const { kept } = this, set = (u, v) => { if (v?.isVector3 || Array.isArray(v)) { if (Array.isArray(v)) u.value.set(...v); else u.value.copy(v); } else u.value = v; };
    for (const k in LIGHT) { const v = U[k].value; kept[k] = v?.isVector3 ? v.clone() : v; set(U[k], LIGHT[k]); } U.uMoonDir.value.normalize();
    const view = U.uView.value.clone(), focus = U.uFocus.value.clone(), polar = U.uPolar.value, cast = U.uCast.value, far = U.uFirePos.value.map((f) => f.w); U.uView.value.copy(this.view); U.uFocus.value.set(0, 0, 0); U.uPolar.value = NO_POLAR; U.uCast.value = NO_CAST; for (const f of U.uFirePos.value) f.w = 0;
    try { fn(); } finally { for (const k in LIGHT) set(U[k], kept[k]); U.uView.value.copy(view); U.uFocus.value.copy(focus); U.uPolar.value = polar; U.uCast.value = cast; U.uFirePos.value.forEach((f, i) => { f.w = far[i]; }); }
  }
  shoot(dt = 0, yaw = 0) {
    const { stage, body, w, h, raw, tone, red, edge, over: OVER } = this, r = stage.renderer; body.x = body.z = body.y = 0; body.yaw = yaw; body.group.visible = true;
    if (this.shows > 0 && (this.shows -= dt) <= 0 && body.weapon) { body.stow(); body.anim.carry(false); }
    for (let left = Math.min(dt, 0.1); left > 1e-4; left -= 1 / 60) body.update(Math.min(left, 1 / 60));
    this.lit(() => { this.scene.updateMatrixWorld(); const was = r.getRenderTarget(); r.setRenderTarget(this.target); r.setClearColor(0, 0); r.clear(true, true, false); r.render(this.scene, this.camera); r.readRenderTargetPixels(this.target, 0, 0, w * OVER, h * OVER, raw); r.setClearColor(0, 1); r.setRenderTarget(was); });
    const W = w * OVER; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let R = 0, G = 0, B = 0, a = 0; for (let j = 0; j < OVER; j++) for (let i = 0; i < OVER; i++) { const o = (((h - 1 - y) * OVER + j) * W + x * OVER + i) * 4; R += raw[o]; G += raw[o + 1]; B += raw[o + 2]; a += raw[o + 3]; }
      const n = OVER * OVER, o = y * w + x; edge[o] = a / n; if (OVER === 1 && a > 0 && a < 255) { const k = 255 / a; R *= k; G *= k; B *= k; } const l = (R * 0.32 + G * 0.56 + B * 0.12) / n; tone[o] = a > n * 127 ? Math.max(3, Math.min(255, l)) : 0; red[o] = a > n * 127 && R > n * 5 ? Math.max(0, Math.min(255, ((R - (G + B) * 0.8) / (R + G + B)) * 300)) : 0;      // blood, and not brown cloth in full light
    }
    return this;
  }
  // clothes: src/gfx/wardrobe.js, which may have to fetch them first.
  dress(look, clothes) {
    if (this.look === look) return; this.look = look; const put = () => { if (this.look === look && this.body) this.body.wear(clothes.dress(this.bare, look)); };
    if (clothes.ready(look)) put(); else clothes.need(look).then(put, () => {});
  }
  takes(held, rest, now = false) {
    const { body } = this; if (held !== body.weapon) { body.equip(held); body.anim.carry(!now && !!held); if (now || !held) body.sheath.sleep(); else { body.sheath.snap(); this.shows = SHOWS; } } if (rest !== body.second) body.bear(rest); if (now) this.settle();
  }
  settle() { for (let i = 0; i < 50; i++) this.body.update(1 / 60); }
  bleeds(list, gore = null) { const g = this.body.gore; for (let s = 0; s < g.length; s++) g[s] = list.some((o) => o.seg === s) ? 0.5 : (gore?.[s] || 0) * 0.6; }
  spot(seg, out = {}) { const c = this.body.capsules.find((q) => q.seg === seg) || this.body.capsules[0]; P.set((c.ax + c.bx) / 2, (c.ay + c.by) / 2, (c.az + c.bz) / 2).project(this.camera); out.x = ((P.x + 1) / 2) * this.w; out.y = ((1 - P.y) / 2) * this.h; return out; }
  dispose() { this.target?.dispose(); this.body.dispose(); this.target = this.body = null; }
}
