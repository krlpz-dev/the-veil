import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { layersOf } from '../data/wear.js';
import { decode, Sheet } from './assets.js';
import { coarse } from './shadows.js';
import { segmentsAt } from './materials.js';
import { sleeves } from '../anim/arms.js';

// Clothes. Every garment is a small file: a few meshes on the skeleton of the hero and three pages (colour, relief, roughness).
// The pages lie in arrays shared by everybody, so that a dressed body is one mesh, one material, one draw call, however many things he has on.
const ROOM = 36, PAGE = 512;
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

// One accessor of a .glb as a plain array, without the gaps.
function read(g, bin, i) {
  const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type], one = T.BYTES_PER_ELEMENT, from = (v.byteOffset || 0) + (a.byteOffset || 0), step = v.byteStride || n * one;
  if (step === n * one) return new T(bin.slice(from, from + a.count * step));
  const out = new T(a.count * n), src = new Uint8Array(bin), dst = new Uint8Array(out.buffer); for (let k = 0; k < a.count; k++) dst.set(src.subarray(from + k * step, from + k * step + n * one), k * n * one);
  return out;
}
// { meshes: { name: { count, pos, nor, uv, joints, weights, seg, cap, index, ranges } }, pages: { color, normal, orm } (blobs) }
export function readGarment(buffer) {
  const n = new DataView(buffer).getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, n))), bin = buffer.slice(28 + n), meshes = {}, pages = {};
  for (const m of g.meshes) {
    const p = m.primitives[0], a = p.attributes, r = (k) => read(g, bin, a[k]), index = read(g, bin, p.indices);
    meshes[m.name] = { count: g.accessors[a.POSITION].count, pos: r('POSITION'), nor: r('NORMAL'), uv: r('TEXCOORD_0'), joints: r('JOINTS_0'), weights: r('WEIGHTS_0'), seg: r('_SEG'), cap: r('_CAP'), index, ranges: m.extras?.ranges || [[0, index.length]] };
  }
  for (const im of g.images) { const v = g.bufferViews[im.bufferView]; pages[im.name] = new Blob([new Uint8Array(bin, v.byteOffset || 0, v.byteLength)], { type: im.mimeType }); }
  return { meshes, pages };
}

// One of these meshes by itself.
export function whole(m) {
  const g = new BufferGeometry(), nor = new Int8Array(m.count * 4); for (let k = 0; k < m.count; k++) for (let c = 0; c < 3; c++) nor[k * 4 + c] = m.nor[k * 3 + c];
  for (const [name, a, n, norm] of [['position', m.pos, 3], ['normal', nor, 4, true], ['uv', m.uv, 2, true], ['skinIndex', m.joints, 4], ['skinWeight', m.weights, 4, true], ['_seg', m.seg, 1], ['_cap', m.cap, 1]]) g.setAttribute(name, new BufferAttribute(a, n, !!norm));
  g.setIndex(new BufferAttribute(m.index, 1)); return g;
}

// The meshes of a look, sewn into one geometry. garments: Map file -> { meshes }.
export function sew(garments, look) {
  const { list, mask, closed } = layersOf(look), parts = []; let nv = 0, ni = 0;
  for (const l of list) {
    const m = garments.get(l.file).meshes[l.mesh], keep = []; let k = 0;
    for (const [hidden, count] of m.ranges) { if (!(hidden & mask)) keep.push(m.index.subarray(k, k + count)); k += count; }
    let index = keep.length === 1 ? keep[0] : keep.reduce((o, a) => { const r = new Uint32Array(o.length + a.length); r.set(o); r.set(a, o.length); return r; }, new Uint32Array(0));
    if (l.mesh === 'cuts' && l.file === 'body') {                        // a section of him that a thick sleeve closes by itself
      const out = []; for (let i = 0; i < index.length; i += 3) { const a = m.seg[index[i]], b = m.cap[index[i]] - 1; if (!closed.has(Math.min(a, b) * 12 + Math.max(a, b))) out.push(index[i], index[i + 1], index[i + 2]); }
      index = out;
    }
    parts.push({ m, index, slot: l.slot }); nv += m.count; ni += index.length;
  }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), joints = new Uint8Array(nv * 4), weights = new Uint8Array(nv * 4), seg = new Uint8Array(nv), cap = new Uint8Array(nv), slot = new Uint8Array(nv), index = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let v = 0, i = 0;
  for (const { m, index: from, slot: s } of parts) {
    pos.set(m.pos, v * 3); uv.set(m.uv, v * 2); joints.set(m.joints, v * 4); weights.set(m.weights, v * 4); seg.set(m.seg, v); cap.set(m.cap, v); slot.fill(s, v, v + m.count);
    for (let k = 0; k < m.count; k++) { nor[(v + k) * 4] = m.nor[k * 3]; nor[(v + k) * 4 + 1] = m.nor[k * 3 + 1]; nor[(v + k) * 4 + 2] = m.nor[k * 3 + 2]; }
    for (let k = 0; k < from.length; k++) index[i + k] = from[k] + v;
    v += m.count; i += from.length;
  }
  const g = new BufferGeometry(), at = (name, a, n, norm = false) => g.setAttribute(name, new BufferAttribute(a, n, norm));
  at('position', pos, 3); at('normal', nor, 4, true); at('uv', uv, 2, true); at('skinIndex', joints, 4); at('skinWeight', weights, 4, true); at('_seg', seg, 1); at('_cap', cap, 1); at('_slot', slot, 1);
  g.setIndex(new BufferAttribute(index, 1)); return g;
}

const key = (o) => (o.empty ? `empty ${o.top}` : [o.hair, o.beard, o.top, o.legs, o.cape, o.dyes?.arms ? 'arms' : ''].join());

export class Wardrobe {
  constructor(stage, base = 'assets/') { this.stage = stage; this.base = base + 'wear/'; this.garments = new Map(); this.waiting = new Map(); this.layer = new Map(); this.sheets = null; this.made = new Map(); }

  // The three arrays, once there is something to put in them.
  open() {
    if (this.sheets) return this.sheets; const { renderer: r, packer: p } = this.stage, o = { layers: ROOM, repeat: false, aniso: 1 };
    return (this.sheets = { color: new Sheet(r, p, PAGE, PAGE, o), normal: new Sheet(r, p, PAGE / 2, PAGE / 2, { ...o, srgb: false, pack: false }), orm: new Sheet(r, p, PAGE / 2, PAGE / 2, { ...o, srgb: false, pack: false }) });
  }
  file(id) {
    let p = this.waiting.get(id);
    if (!p) {
      p = Promise.all([this.fetch(id), this.model?.()]).then(async ([g, arms]) => { if (arms) for (const k in g.meshes) g.meshes[k] = sleeves(g.meshes[k], arms); if (this.stage.renderer) await this.paint(id, g.pages); this.garments.set(id, g); return g; });
      this.waiting.set(id, p); p.catch(() => this.waiting.delete(id));
    }
    return p;
  }
  async fetch(id) { const r = await fetch(`${this.base}${id}.glb`); if (!r.ok) throw new Error(`${r.status} ${id}`); return readGarment(await r.arrayBuffer()); }
  async paint(id, pages) {
    if (!this.layer.has(id)) this.layer.set(id, this.layer.size);
    const s = this.open(), l = this.layer.get(id); if (l >= ROOM) throw new Error('no room left for ' + id);
    await Promise.all(Object.keys(s).map(async (k) => s[k].put(await fitted(pages[k], s[k].full[0]), l)));
  }
  // After a lost context: the same pages in the same places.
  async restore() { if (!this.sheets) return; for (const k in this.sheets) this.sheets[k].make(); for (const [id, g] of this.garments) await this.paint(id, g.pages); }

  files(look) { return [...new Set(layersOf(look).list.flatMap((l) => [l.file, l.page]))]; }
  ready(look) { return this.files(look).every((f) => this.garments.has(f)); }
  sewn(look) { return this.ready(look) && this.made.has(key(look)); }
  need(look) { return Promise.all(this.files(look).map((f) => this.file(f))); }

  // The cloth itself, once for everybody who wears the same things.
  cut(look) {
    const id = key(look); let g = this.made.get(id); if (g) this.made.delete(id); else { g = sew(this.garments, look); coarse(g); segmentsAt(g); }
    this.made.set(id, g); return g;
  }
  // The same man in other clothes: everything of `asset` but his skin.
  dress(asset, look) {
    const g = this.cut(look), { list, hang } = layersOf(look), layers = new Float32Array(8), dyes = Array.from({ length: 8 }, () => new Vector3(1, 1, 1));
    for (const l of list) { layers[l.slot] = this.layer.get(l.page) ?? 0; if (l.dye) dyes[l.slot].fromArray(l.dye); }
    const s = this.sheets, out = Object.create(asset); g.userData.pieces ||= new Map();
    return Object.assign(out, { geometry: g, pieces: g.userData.pieces, layers, dyes, look, hang, maps: s ? { map: s.color.texture, normalMap: s.normal.texture, ormMap: s.orm.texture } : {} });
  }
  // Only the last looks are kept, and those that somebody still wears.
  tidy(worn, most = 8) { for (const [id, g] of this.made) { if (this.made.size <= most) return; if (!worn.has(g)) { this.made.delete(id); drop(g); } } }
}

// The cloth, what was cut out of it, its shadow, and the same one on somebody who is too long for it (src/anim/grow.js).
function drop(g) { const u = g.userData; g.dispose(); for (const p of u.pieces?.values() || []) p.dispose(); if (u.coarse && u.coarse !== g) u.coarse.dispose(); for (const l of Object.values(u.long || {})) if (l) drop(l); }

// Hair is painted on smaller pages than cloth: the arrays want one size.
async function fitted(blob, size) {
  const img = await decode(blob); if (img.width === size) return img;
  const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(size, size) : Object.assign(document.createElement('canvas'), { width: size, height: size }), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, size, size); img.close?.(); return c;
}
