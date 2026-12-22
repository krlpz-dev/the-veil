import {
  DataTexture, ExternalTexture, RepeatWrapping, ClampToEdgeWrapping,
  LinearFilter, LinearMipmapLinearFilter, NearestFilter, RGBAFormat, UnsignedByteType,
} from 'three';

// Pictures. Row 0 of the image is v = 0 everywhere in the game (no flip), alpha is never premultiplied.

const oldSafari = (() => {
  const m = typeof navigator !== 'undefined' && !/Chrome|Chromium|Android/.test(navigator.userAgent) && navigator.userAgent.match(/Version\/(\d+).*Safari/);
  return !!m && +m[1] < 17;
})();

export async function fetchImage(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const blob = await r.blob();
  if (blob.type && !blob.type.startsWith('image')) throw new Error(`not a picture: ${url}`);
  return decode(blob);
}
// Off the main thread wherever the browser knows how.
export async function decode(blob) {
  if (typeof createImageBitmap === 'function' && !oldSafari) {
    try { return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* next way */ }
  }
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode();
  URL.revokeObjectURL(img.src);
  return img;
}

// Once a picture is on the graphics card its decoded copy goes: a phone has better things to do with 100 MB.
export function letGo(img) { if (img?.close) img.close(); else if (img?.getContext) img.width = img.height = 0; }

// Phones that cannot read squeezed pictures get smaller ones: the page must live.
const phone = () => typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 0 || /Mobi|Android|iP(hone|ad)/.test(navigator.userAgent));

// A painting, or several of the same size in one array (one sampler for all the grounds, one for all the masonry), owned by us and not by three:
// the picture goes up, the blocks (or the levels that will be seen) stay, everything else leaves. three only binds `texture`.
//   pack: squeezed (colour only). drop: how many of the largest levels are thrown away, for what nobody can see at 65 pixels per metre.
export class Sheet {
  constructor(renderer, packer, w, h, o = {}) {
    this.renderer = renderer; this.packer = packer; this.full = [w, h]; this.o = o; this.layers = o.layers || 0; this.alpha = !!o.alpha; this.srgb = o.srgb ?? true;
    this.texture = new ExternalTexture(null); this.texture.name = 'sheet'; this.handle = null; this.make();
  }
  get format() { const g = this.renderer.getContext(); return this.packed ? (this.alpha ? 0x9279 : 0x9275) : this.srgb ? g.SRGB8_ALPHA8 : g.RGBA8; }
  get target() { const g = this.renderer.getContext(); return this.layers ? g.TEXTURE_2D_ARRAY : g.TEXTURE_2D; }
  // Reserves the room. Again after a lost context.
  make() {
    const { pack = true, drop = 0, repeat = true, aniso = 2 } = this.o, [w, h] = this.full; this.packed = pack && this.srgb && this.packer.ask(); const less = pack && !this.packed && !this.packer.soft && phone() ? Math.max(drop, 1) : drop;
    this.w = w >> less; this.h = h >> less; this.levels = Math.floor(Math.log2(Math.max(this.w, this.h))) + 1;
    const g = this.renderer.getContext(), t = g.createTexture(), at = this.target, wrap = repeat ? g.REPEAT : g.CLAMP_TO_EDGE; this.handle = this.texture.sourceTexture = t;
    g.activeTexture(g.TEXTURE0); g.bindTexture(at, t);
    if (this.layers) g.texStorage3D(at, this.levels, this.format, this.w, this.h, this.layers); else g.texStorage2D(at, this.levels, this.format, this.w, this.h);
    g.texParameteri(at, g.TEXTURE_WRAP_S, wrap); g.texParameteri(at, g.TEXTURE_WRAP_T, wrap); g.texParameteri(at, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(at, g.TEXTURE_MAG_FILTER, g.LINEAR);
    const e = aniso > 1 && g.getExtension('EXT_texture_filter_anisotropic'); if (e) g.texParameterf(at, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, g.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    this.renderer.resetState();
  }
  // Resolves when the picture is there. The page goes on meanwhile; img is let go.
  put(img, layer = 0) { return this.packed ? this.packer.alone(() => this.send(img, layer)) : this.send(img, layer); }
  async send(img, layer) {
    const g = this.renderer.getContext(), at = this.target;
    if (!this.packed) {
      this.packer.levels(img, this.srgb, (k, w, h) => { g.bindTexture(at, this.handle); if (this.layers) g.copyTexSubImage3D(at, k, 0, 0, layer, 0, 0, w, h); else g.copyTexSubImage2D(at, k, 0, 0, 0, 0, w, h); }, Math.round(Math.log2(img.width / this.w)), this.levels);
      letGo(img); this.renderer.resetState(); return;
    }
    const job = this.packer.encode(img, this.alpha), handle = this.handle; letGo(img); this.renderer.resetState();
    await this.packer.ready(job); if (g.isContextLost() || handle !== this.handle) return;
    this.packer.finish(job, (k, w, h, d) => { g.bindTexture(at, handle); if (this.layers) g.compressedTexSubImage3D(at, k, 0, 0, layer, w, h, 1, this.format, d); else g.compressedTexSubImage2D(at, k, 0, 0, w, h, this.format, d); });
    this.renderer.resetState();
  }
  dispose() { if (this.handle) this.renderer.getContext().deleteTexture(this.handle); this.handle = this.texture.sourceTexture = null; this.texture.dispose(); }
}

// The pictures inside a .glb, by name. Needed again after a lost context: the first ones were let go.
export async function glbPictures(url) {
  const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), out = {};
  await Promise.all((g.images || []).map(async (im) => { const v = g.bufferViews[im.bufferView]; out[im.name] = await decode(new Blob([new Uint8Array(b, 28 + n + (v.byteOffset || 0), v.byteLength)], { type: im.mimeType })); }));
  return out;
}

export function dataTexture(data, w, h, { type = UnsignedByteType, format = RGBAFormat, linear = true, repeat = false, mips = false } = {}) {
  const t = new DataTexture(data, w, h, format, type);
  t.minFilter = linear ? (mips ? LinearMipmapLinearFilter : LinearFilter) : NearestFilter;
  t.magFilter = linear ? LinearFilter : NearestFilter;
  t.generateMipmaps = mips;
  t.wrapS = t.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

// Tileable smooth noise, four independent channels, used for macro variation, clouds, stains, dissolves.
export function noiseTexture(size = 256, seed = 7) {
  let a = seed >>> 0;
  const rnd = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  const out = new Uint8Array(size * size * 4);
  const acc = new Float32Array(size * size);
  const first = [4, 8, 16, 32], octaves = [5, 4, 3, 3];
  for (let c = 0; c < 4; c++) {
    acc.fill(0);
    let amp = 1, sum = 0;
    for (let o = 0, cells = first[c]; o < octaves[c] && cells <= size / 2; o++, cells *= 2, amp *= 0.55) {
      const grid = new Float32Array(cells * cells);
      for (let i = 0; i < grid.length; i++) grid[i] = rnd();
      const k = cells / size;
      for (let y = 0; y < size; y++) {
        const fy = y * k, iy = Math.floor(fy); let ty = fy - iy; ty = ty * ty * (3 - 2 * ty);
        const y0 = (iy % cells) * cells, y1 = ((iy + 1) % cells) * cells;
        for (let x = 0; x < size; x++) {
          const fx = x * k, ix = Math.floor(fx); let tx = fx - ix; tx = tx * tx * (3 - 2 * tx);
          const x0 = ix % cells, x1 = (ix + 1) % cells;
          const u = grid[y0 + x0] + (grid[y0 + x1] - grid[y0 + x0]) * tx, v = grid[y1 + x0] + (grid[y1 + x1] - grid[y1 + x0]) * tx;
          acc[y * size + x] += (u + (v - u) * ty) * amp;
        }
      }
      sum += amp;
    }
    let lo = Infinity, hi = -Infinity;
    for (const v of acc) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < acc.length; i++) out[i * 4 + c] = Math.round(((acc[i] - lo) / (hi - lo)) * 255);
  }
  return dataTexture(out, size, size, { repeat: true, mips: true });
}

// Mean linear luminance of an opaque picture.
export function luminance(img) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data; letGo(c);
  let s = 0;
  for (let i = 0; i < d.length; i += 4) s += 0.2126 * (d[i] / 255) ** 2.2 + 0.7152 * (d[i + 1] / 255) ** 2.2 + 0.0722 * (d[i + 2] / 255) ** 2.2;
  return Math.max(0.004, s / 4096);
}
