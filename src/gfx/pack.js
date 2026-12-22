// Paintings squeezed four to eight times on the graphics card itself (ETC2, which every phone reads directly).
// The picture goes up once, its mip levels are made in linear light as usual, a shader writes the blocks, and only the blocks stay.
// Nothing of it runs on the processor. Where the format is missing, or if the phone does not give back what we wrote, `Packer.on` is false.
const TABLE = [2, 8, 5, 17, 9, 29, 13, 42, 18, 60, 24, 80, 33, 106, 47, 183];
const EAC = [
  -3, -6, -9, -15, 2, 5, 8, 14, -3, -7, -10, -13, 2, 6, 9, 12, -2, -5, -8, -13, 1, 4, 7, 12, -2, -4, -6, -13, 1, 3, 5, 12,
  -3, -6, -8, -12, 2, 5, 7, 11, -3, -7, -9, -11, 2, 6, 8, 10, -4, -7, -8, -11, 3, 6, 7, 10, -3, -5, -8, -11, 2, 4, 7, 10,
  -2, -6, -8, -10, 1, 5, 7, 9, -2, -5, -8, -10, 1, 4, 7, 9, -2, -4, -8, -10, 1, 3, 7, 9, -2, -5, -7, -10, 1, 4, 6, 9,
  -3, -4, -7, -10, 2, 3, 6, 9, -1, -2, -3, -10, 0, 1, 2, 9, -4, -6, -8, -9, 3, 5, 7, 8, -3, -5, -7, -9, 2, 4, 6, 8,
];
const VERT = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uSrc; uniform int uLod, uTop; uniform ivec2 uSize; uniform bool uAlpha;
out uvec4 o;
const int T[16] = int[](${TABLE.join()});
const int E[128] = int[](${EAC.join()});
vec4 px[16];                                                 // column after column, 0..255
const vec3 EYE = vec3(.9, 1.5, .6);
void read(ivec2 b) {
  for (int i = 0; i < 16; i++) {
    vec4 c = texelFetch(uSrc, min(b * 4 + ivec2(i >> 2, i & 3), uSize - 1), uLod);
    c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(.0031308, c.rgb));
    px[i] = c * 255.;
  }
}
int half_(int i, bool flip) { return flip ? (i & 3) >> 1 : i >> 3; }
uvec2 colour() {
  float best = 1e12; bool bf = false, bd = false; ivec3 q0, q1; ivec2 bt = ivec2(0);
  for (int f = 0; f < 2; f++) {
    bool flip = f == 1; vec4 s0 = vec4(0.), s1 = vec4(0.);
    for (int i = 0; i < 16; i++) { float w = uAlpha ? max(px[i].a / 255., .1) : 1.; vec4 v = vec4(px[i].rgb * w, w); if (half_(i, flip) == 0) s0 += v; else s1 += v; }
    vec3 a0 = s0.rgb / s0.w, a1 = s1.rgb / s1.w;
    ivec3 p0 = ivec3(round(a0 * 31. / 255.)), p1 = ivec3(round(a1 * 31. / 255.)), d = p1 - p0;
    bool dif = all(greaterThanEqual(d, ivec3(-4))) && all(lessThanEqual(d, ivec3(3)));
    if (!dif) { p0 = ivec3(round(a0 / 17.)); p1 = ivec3(round(a1 / 17.)); }
    vec3 b0 = dif ? vec3((p0 << 3) | (p0 >> 2)) : vec3(p0 * 17), b1 = dif ? vec3((p1 << 3) | (p1 >> 2)) : vec3(p1 * 17);
    float sum = 0.; ivec2 t = ivec2(0);
    for (int h = 0; h < 2; h++) {
      vec3 b = h == 0 ? b0 : b1; float low = 1e12;
      for (int k = 0; k < 8; k++) {
        float m0 = float(T[k * 2]), m1 = float(T[k * 2 + 1]), e = 0.;
        for (int i = 0; i < 16; i++) {
          if (half_(i, flip) != h) continue;
          vec3 c = px[i].rgb; float g = dot(c - b, vec3(1.)) < 0. ? -1. : 1.;
          vec3 u = (clamp(b + g * m0, 0., 255.) - c) * EYE, v = (clamp(b + g * m1, 0., 255.) - c) * EYE;
          e += min(dot(u, u), dot(v, v)) * (uAlpha ? max(px[i].a / 255., .1) : 1.);
        }
        if (e < low) { low = e; if (h == 0) t.x = k; else t.y = k; }
      }
      sum += low;
    }
    if (sum < best) { best = sum; bf = flip; bd = dif; q0 = p0; q1 = p1; bt = t; }
  }
  vec3 b0 = bd ? vec3((q0 << 3) | (q0 >> 2)) : vec3(q0 * 17), b1 = bd ? vec3((q1 << 3) | (q1 >> 2)) : vec3(q1 * 17);
  uint neg = 0u, big = 0u;
  for (int i = 0; i < 16; i++) {
    int h = half_(i, bf), k = h == 0 ? bt.x : bt.y; vec3 b = h == 0 ? b0 : b1, c = px[i].rgb; float g = dot(c - b, vec3(1.)) < 0. ? -1. : 1.;
    vec3 u = (clamp(b + g * float(T[k * 2]), 0., 255.) - c) * EYE, v = (clamp(b + g * float(T[k * 2 + 1]), 0., 255.) - c) * EYE;
    if (g < 0.) neg |= 1u << i; if (dot(v, v) < dot(u, u)) big |= 1u << i;
  }
  ivec3 r = bd ? (q0 << 3) | ((q1 - q0) & 7) : (q0 << 4) | q1;
  uint last = uint(bt.x << 5 | bt.y << 2 | (bd ? 2 : 0) | (bf ? 1 : 0));
  return uvec2(uint(r.x) | uint(r.y) << 8 | uint(r.z) << 16 | last << 24, neg >> 8 | (neg & 255u) << 8 | (big >> 8) << 16 | (big & 255u) << 24);
}
uvec2 cover() {
  float lo = 255., hi = 0.; for (int i = 0; i < 16; i++) { lo = min(lo, px[i].a); hi = max(hi, px[i].a); }
  int table = 13, mul = 1, base = int(round(lo)); uint a = 0u, b = 0u;
  if (hi - lo > 1.) {
    float best = 1e12;
    for (int t = 0; t < 16; t++) {
      float n = float(E[t * 8 + 3]), p = float(E[t * 8 + 7]); int m = clamp(int(round((hi - lo) / (p - n))), 1, 15), c = clamp(int(round(lo - n * float(m))), 0, 255); float e = 0.;
      for (int i = 0; i < 16; i++) { float d = 1e9; for (int k = 0; k < 8; k++) d = min(d, abs(clamp(float(c + E[t * 8 + k] * m), 0., 255.) - px[i].a)); e += d * d; }
      if (e < best) { best = e; table = t; mul = m; base = c; }
    }
    for (int i = 0; i < 16; i++) {
      float d = 1e9; uint q = 0u; for (int k = 0; k < 8; k++) { float v = abs(clamp(float(base + E[table * 8 + k] * mul), 0., 255.) - px[i].a); if (v < d) { d = v; q = uint(k); } }
      if (i < 8) a |= q << (21 - i * 3); else b |= q << (21 - (i - 8) * 3);
    }
  } else { a = 0x924924u; b = 0x924924u; }                   // one value everywhere: index 4 of table 13 adds nothing
  return uvec2(uint(base) | uint(mul << 4 | table) << 8 | (a >> 16) << 16 | ((a >> 8) & 255u) << 24, (a & 255u) | (b >> 16) << 8 | ((b >> 8) & 255u) << 16 | (b & 255u) << 24);
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) - ivec2(0, uTop);
  if (uAlpha) { read(p); o = uvec4(cover(), colour()); return; }
  read(ivec2(p.x * 2, p.y)); o.xy = colour(); read(ivec2(p.x * 2 + 1, p.y)); o.zw = colour();
}`;

const SOFT = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i, seen = (gl) => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; };
const levelsOf = (w, h) => Math.floor(Math.log2(Math.max(w, h))) + 1, blocks = (n) => Math.max(1, Math.ceil(n / 4));

export class Packer {
  constructor(renderer, force) {
    this.renderer = renderer; this.gl = renderer.getContext(); this.turn = Promise.resolve();
    this.soft = force ? false : SOFT.test(this.gl.getParameter(this.gl.RENDERER) + seen(this.gl));          // no graphics card at all: nothing to save, and a slow shader
    this.start();
  }
  start() {
    const gl = this.gl, ext = gl.getExtension('WEBGL_compressed_texture_etc'); this.program = null; this.on = this.asked = false;
    if (!ext || this.soft || gl.isContextLost()) return;
    try {
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram(), v = make(gl.VERTEX_SHADER, VERT), f = make(gl.FRAGMENT_SHADER, FRAG);
      gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); gl.deleteShader(v); gl.deleteShader(f); this.program = p; this.u = null;
    } catch { this.program = null; }
  }
  // Does this phone really show what we squeeze? Asked once, when the first painting is there (the shader has had time to compile).
  ask() { if (this.asked) return this.on; this.asked = true; try { this.on = this.proof(); } catch { this.on = false; } this.renderer.resetState(); return this.on; }
  // A small known picture goes through the whole way and back.
  proof() {
    const gl = this.gl; if (!this.program) return false;
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) { this.program = null; return false; }
    this.u = Object.fromEntries(['uSrc', 'uLod', 'uTop', 'uSize', 'uAlpha'].map((n) => [n, gl.getUniformLocation(this.program, n)]));
    while (gl.getError()) { /* what others left */ }
    const S = 16, src = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0; src.set([40 + x * 9, 60 + y * 5, 30 + ((x >> 2) ^ (y >> 2)) * 24, y < 8 ? 255 : 0], i * 4); }
    let ok = true;
    for (const alpha of [false, true]) {
      const job = this.encode({ width: S, height: S, data: src }, alpha), t = gl.createTexture(), back = new Uint8Array(S * S * 4);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, job.levels, alpha ? 0x9279 : 0x9275, S, S); this.finish(job, (k, w, h, d) => gl.compressedTexSubImage2D(gl.TEXTURE_2D, k, 0, 0, w, h, alpha ? 0x9279 : 0x9275, d));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const see = this.reader(t, S, back); let e = 0; for (let i = 0; i < back.length; i++) e = Math.max(e, i % 4 === 3 && !alpha ? 0 : Math.abs(back[i] - src[i]));
      ok &&= see && e < 26; gl.deleteTexture(t);
    }
    ok &&= !gl.getError(); this.renderer.resetState(); return ok;
  }
  // Reads a texture through a plain shader, as the game will.
  reader(t, S, out) {
    const gl = this.gl, make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram(), v = make(gl.VERTEX_SHADER, VERT);
    const f = make(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; uniform sampler2D uSrc; out vec4 o; void main() { vec4 c = texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0); o = vec4(mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(.0031308, c.rgb)), c.a); }`);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); gl.deleteShader(v); gl.deleteShader(f);
    const r = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, S, S);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r, 0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.useProgram(p); gl.uniform1i(gl.getUniformLocation(p, 'uSrc'), 0); this.plain(S, S); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, out);
    const ok = !gl.getError(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(r); gl.deleteProgram(p); return ok;
  }
  plain(w, h) { const gl = this.gl; gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.colorMask(true, true, true, true); gl.viewport(0, 0, w, h); }

  // The other way, for what is not squeezed (relief, or a phone without ETC2): the picture goes up, its levels are made, and those from `drop` on are copied
  // where they belong. put(level, width, height) copies from the framebuffer that is bound.
  levels(img, srgb, put, drop = 0, most = 99) {
    const gl = this.gl, w = img.width, h = img.height, n = levelsOf(w, h), t = this.up(img, w, h, n, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (let k = 0; k + drop < n && k < most; k++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, k + drop); put(k, Math.max(1, w >> (k + drop)), Math.max(1, h >> (k + drop))); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t);
  }
  up(img, w, h, levels, format) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texStorage2D(gl.TEXTURE_2D, levels, format, w, h);
    if (img.data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, img.data); else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D); return t;
  }

  // Sends a picture up and has its blocks written, every mip level under the other. The processor does not wait.
  encode(img, alpha) {
    const gl = this.gl, w = img.width, h = img.height, levels = levelsOf(w, h), wide = alpha ? blocks(w) : Math.ceil(blocks(w) / 2), src = this.up(img, w, h, levels, gl.SRGB8_ALPHA8);
    let tall = 0; const at = []; for (let k = 0; k < levels; k++) { at.push(tall); tall += blocks(Math.max(1, h >> k)); }
    const out = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, out); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, wide, tall); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0);
    gl.useProgram(this.program); gl.uniform1i(this.u.uSrc, 0); gl.uniform1i(this.u.uAlpha, alpha ? 1 : 0); this.plain(wide, tall); gl.enable(gl.SCISSOR_TEST);
    for (let k = 0; k < levels; k++) {
      const lw = Math.max(1, w >> k), lh = Math.max(1, h >> k); gl.uniform1i(this.u.uLod, k); gl.uniform1i(this.u.uTop, at[k]); gl.uniform2i(this.u.uSize, lw, lh);
      gl.scissor(0, at[k], alpha ? blocks(lw) : Math.ceil(blocks(lw) / 2), blocks(lh)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    return { w, h, levels, alpha, src, out, fb, at, sync };
  }
  // One picture at a time: a big one needs 35 MB while it is being squeezed, and Safari counts them.
  alone(f) { const p = this.turn.then(f); this.turn = p.catch(() => {}); return p; }
  // Resolves when the card has written them: the page goes on meanwhile.
  async ready(job) {
    const gl = this.gl; for (let n = 0; n < 400; n++) { if (gl.isContextLost()) return; const s = gl.clientWaitSync(job.sync, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) break; await new Promise((r) => setTimeout(r, 4)); }
  }
  // Hands every level over: put(level, width, height, bytes). The big picture goes away.
  finish(job, put) {
    const gl = this.gl, { w, h, levels, alpha, at } = job, take = [];
    gl.bindFramebuffer(gl.FRAMEBUFFER, job.fb); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
    for (let k = 0; k < levels; k++) {
      const lw = Math.max(1, w >> k), lh = Math.max(1, h >> k), bw = blocks(lw), bh = blocks(lh), n = alpha ? bw : Math.ceil(bw / 2), d = new Uint32Array(n * bh * 4);
      gl.readPixels(0, at[k], n, bh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, d); let b = new Uint8Array(d.buffer);
      if (!alpha && n * 2 !== bw) { const t = new Uint8Array(bw * bh * 8); for (let y = 0; y < bh; y++) t.set(b.subarray(y * n * 16, y * n * 16 + bw * 8), y * bw * 8); b = t; }      // an odd row: its last half is nobody's
      take.push([k, lw, lh, b]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(job.fb); gl.deleteTexture(job.src); gl.deleteTexture(job.out); gl.deleteSync(job.sync);
    for (const a of take) put(...a);
  }
}
