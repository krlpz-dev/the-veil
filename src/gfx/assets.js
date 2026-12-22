import {
  Texture, DataArrayTexture, DataTexture, Vector3, SRGBColorSpace, NoColorSpace, RepeatWrapping, ClampToEdgeWrapping,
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
  if (typeof createImageBitmap === 'function' && !oldSafari) {
    try { return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* next way */ }
  }
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode();
  URL.revokeObjectURL(img.src);
  return img;
}

export function picture(img, { srgb = true, repeat = false, aniso = 1, mips = true } = {}) {
  const t = new Texture(img);
  t.flipY = false;
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.wrapS = t.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  t.generateMipmaps = mips;
  t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// Once a picture is on the graphics card its decoded copy goes: a phone has better things to do with 100 MB.
export function letGo(img) { if (img.close) img.close(); else if (img.getContext) img.width = img.height = 0; }

// Pictures of the same size stacked in one array texture: one sampler for all the grounds, one for all the masonry.
export class Stack {
  constructor(size, layers, { srgb = true, aniso = 4 } = {}) {
    const t = this.texture = new DataArrayTexture(null, size, size, layers);
    t.source.dataReady = false;                      // only reserve the room
    t.format = RGBAFormat; t.type = UnsignedByteType;
    t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
    t.generateMipmaps = true; t.anisotropy = aniso;
    t.needsUpdate = true;
    this.size = size;
    this.at = new Vector3();
  }
  put(renderer, layer, img) {
    const im = fit(img, this.size), src = new Texture(im);
    renderer.initTexture(this.texture);
    renderer.copyTextureToTexture(src, this.texture, null, this.at.set(0, 0, layer));
    src.dispose(); letGo(im); letGo(img);
  }
}

// Resizes a picture on a 2D canvas (only for opaque ones: a canvas premultiplies).
export function fit(img, size) {
  if (img.width === size && img.height === size) return img;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, size, size);
  return c;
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
  const d = g.getImageData(0, 0, 64, 64).data;
  let s = 0;
  for (let i = 0; i < d.length; i += 4) s += 0.2126 * (d[i] / 255) ** 2.2 + 0.7152 * (d[i + 1] / 255) ** 2.2 + 0.0722 * (d[i + 2] / 255) ** 2.2;
  return Math.max(0.004, s / 4096);
}
