import { PerspectiveCamera, WebGLRenderTarget, Matrix4, Vector3, Vector4, Color, LinearFilter, NoColorSpace, RGBAFormat, UnsignedByteType } from 'three';
import { RICH } from './fineflag.js';
import { MOONLIGHT } from '../data/moonlight.js';

// What black water shows of all that stands round it: the place, drawn once more, seen from under the ground as if the water were a window. Only where a place asks for it (zone.lake.mirror) and while one sees the water: it costs nothing anywhere else.
// The picture is the one of the screen, left and right changed over: a point of the water finds at its own place what it reflects.
const FLAT = /^(ground|abyss|cliffs|crag falls|lake|white lady|decals|rift|mist|smoke|drift|beams|trails|flock)/;          // what lies on the ground, and what hangs in the air
const OVER = new Matrix4().makeScale(1, -1, 1), HAND = new Matrix4().makeScale(-1, 1, 1), at = new Vector3(), clear = new Color();
const SHARE = 0.6;                                                          // of the points of the picture: the water blurs it anyway

// What every shader that shows it reads: the picture; 1 / the points of the screen, and whether there is one; where somebody has touched the water (centre xz, since when, how hard).
export const RINGS = 4;
export const GLASS = { uGlass: { value: null }, uPane: { value: new Vector3() }, uRing: { value: Array.from({ length: RINGS }, () => new Vector4()) } };

export class Mirror {
  constructor(stage) {
    this.stage = stage; this.on = false; this.camera = new PerspectiveCamera(); this.camera.matrixAutoUpdate = this.camera.matrixWorldAutoUpdate = false; this.target = null; this.hidden = [];
  }
  // lake: { x, z, rx, rz }, or null. tide: the whole ground is wet, and shows it everywhere.
  build(lake, tide = false, land = '') { const look = RICH && MOONLIGHT[land]; this.share = look?.mirror || SHARE; this.lake = lake && (lake.mirror || (look && !lake.milk)) ? lake : null; this.all = tide || !!look?.whole; this.on = !!this.lake || tide; if (!this.on && this.target) { this.target.dispose(); this.target = null; } }
  sized(w, h) {
    w = Math.max(8, Math.round(w * this.share)); h = Math.max(8, Math.round(h * this.share)); if (this.target?.width === w && this.target.height === h) return this.target; this.target?.dispose();
    this.target = new WebGLRenderTarget(w, h, { format: RGBAFormat, type: UnsignedByteType, colorSpace: NoColorSpace, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter }); this.target.scissorTest = true; return this.target;
  }
  // Where the water is in the picture: 0..1 from the left and from the bottom, a little wider than it is. Null when one does not see it.
  seen(camera) {
    if (this.all) return { x0: 0, x1: 1, y0: 0, y1: 1 }; const l = this.lake; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const a of [-1.25, 1.25]) for (const b of [-1.25, 1.25]) { at.set(l.x + a * l.rx, 0, l.z + b * l.rz).project(camera); x0 = Math.min(x0, at.x); x1 = Math.max(x1, at.x); y0 = Math.min(y0, at.y); y1 = Math.max(y1, at.y); }
    const c = (v) => Math.min(1, Math.max(0, v * 0.5 + 0.5)); return x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1 ? null : { x0: c(x0), x1: c(x1), y0: c(y0 - 0.05), y1: c(y1 + 0.05) };
  }
  // Gives back whether there is a picture to show.
  render(renderer, scene, camera, w, h) {
    if (!this.on || (RICH && this.stage.plan.wet === false)) return false; const box = this.seen(camera); if (!box) return false; const t = this.sized(w, h), v = this.camera, { hidden } = this, { uHide, uShow } = this.stage.hideUniforms, opens = [uHide.value.z, uShow.value[0].z, uShow.value[1].z];
    v.projectionMatrix.copy(camera.projectionMatrix); v.projectionMatrixInverse.copy(camera.projectionMatrixInverse); v.matrixWorld.copy(OVER).multiply(camera.matrixWorld).multiply(HAND); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    hidden.length = 0; for (const o of scene.children) if (o.visible && FLAT.test(o.name)) { o.visible = false; hidden.push(o); }
    uHide.value.z = uShow.value[0].z = uShow.value[1].z = 0;                 // nothing opens in front of him there
    t.scissor.set(Math.floor((1 - box.x1) * t.width), Math.floor(box.y0 * t.height), Math.ceil((box.x1 - box.x0) * t.width) + 1, Math.ceil((box.y1 - box.y0) * t.height) + 1);
    const a = renderer.getClearAlpha(); renderer.getClearColor(clear); renderer.setClearColor(0, 0); renderer.setRenderTarget(t); renderer.clear(true, true, false); renderer.render(scene, v); renderer.setClearColor(clear, a);      // where nothing stands there is nothing: the sky of the strand is behind it
    [uHide.value.z, uShow.value[0].z, uShow.value[1].z] = opens; for (const o of hidden) o.visible = true; return true;
  }
}
