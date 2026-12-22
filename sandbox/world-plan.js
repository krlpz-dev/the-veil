// Draws a ZoneBuild on a 2D canvas: as a plan (view: 'plan') or squashed like the game camera (view: 'view').
import { shape } from '../src/world/shapes.js';

const S42 = Math.sin((42 * Math.PI) / 180), C42 = Math.cos((42 * Math.PI) / 180);
const LAYER = { foret: [[44, 58, 34], [74, 58, 42], [70, 52, 30], [48, 46, 40]], ruines: [[70, 74, 84], [52, 66, 40], [74, 62, 48], [80, 58, 36]], cour: [[66, 68, 74], [56, 72, 38], [72, 62, 50], [84, 86, 92]] };
const tint = (id) => (/red/.test(id) ? '#8e2f33' : /oak|yew/.test(id) ? '#2c4a44' : /canopy/.test(id) ? '#0b1412' : /dead|thorn|log|stump|fence|stakes|cart|roots/.test(id) ? '#6b5742' : /fern_g|grass|ivy|bush_d/.test(id) ? '#3e6a3a' : /bronze|mush/.test(id) ? '#9a7440' : /corpse|bones|skull|lady/.test(id) ? '#d9cfae' : /camp|braz|candle|lantern/.test(id) ? '#ffb347' : /banner/.test(id) ? '#a32a2a' : '#9aa0a8');

export function drawPlan(c, z, width, { view = 'view' } = {}) {
  const b = z.bounds, W = b.maxX - b.minX, L = b.maxZ - b.minZ, k = width / W, sz = view === 'view' ? S42 : 1, hy = view === 'view' ? C42 : 0, g = c.getContext('2d');
  c.width = width; c.height = Math.round(L * sz * k); c.style.width = width + 'px';
  const X = (x) => (x - b.minX) * k, Y = (zz, y = 0) => ((zz - b.minZ) * sz - y * hy) * k;
  g.fillStyle = z.floor.abyss ? '#14141b' : '#0a0e0c'; g.fillRect(0, 0, c.width, c.height);
  // floor with its layers
  const s = z.splat, im = new ImageData(s.w, s.h), pal = LAYER[z.biome];
  for (let i = 0; i < s.w * s.h; i++) for (let q = 0; q < 3; q++) { let v = 0; for (let l = 0; l < 4; l++) v += (s.data[i * 4 + l] / 255) * pal[l][q]; im.data[i * 4 + q] = v * 1.25; im.data[i * 4 + 3] = 255; }
  const t = document.createElement('canvas'); t.width = s.w; t.height = s.h; t.getContext('2d').putImageData(im, 0, 0);
  const floor = new Path2D(); for (const p of z.floor.polys) { p.forEach((q, i) => floor[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); floor.closePath(); }
  if (!z.floor.abyss) { g.globalAlpha = 0.38; g.drawImage(t, 0, 0, c.width, c.height); g.globalAlpha = 1; }
  g.save(); g.clip(floor); g.drawImage(t, 0, 0, c.width, c.height); g.restore();
  g.strokeStyle = z.floor.abyss ? '#05060a' : '#ffffff30'; g.lineWidth = 1.5; g.stroke(floor);
  for (const d of z.decals) { g.strokeStyle = d.id === 'medallion' ? '#e8e2c8' : /stain|drag/.test(d.id) ? '#7a2020' : /puddle/.test(d.id) ? '#5b7f8f' : '#ffffff22'; g.lineWidth = d.id === 'medallion' ? 2 : 1; g.beginPath(); g.ellipse(X(d.x), Y(d.z), (d.size / 2) * k, (d.size / 2) * k * sz, 0, 0, 7); g.stroke(); }
  for (const l of z.lights) { const r = l.radius * k, a = g.createRadialGradient(X(l.x), Y(l.z), 0, X(l.x), Y(l.z), r); a.addColorStop(0, 'rgba(255,150,60,.5)'); a.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = a; g.beginPath(); g.ellipse(X(l.x), Y(l.z), r, r * sz, 0, 0, 7); g.fill(); }
  // everything that stands, far to near
  const list = [];
  for (const p of z.props) list.push([p.z, () => prop(p)]);
  for (const w of z.walls) for (let i = 0, n = w.closed ? w.path.length : w.path.length - 1; i < n; i++) { const a = w.path[i], q = w.path[(i + 1) % w.path.length]; list.push([(a[1] + q[1]) / 2, () => wall(w, a, q, i)]); }
  for (const a of z.arches) list.push([a.z, () => arch(a)]);
  for (const e of z.spawns) list.push([e.z + 0.01, () => foe(e)]);
  list.sort((p, q) => p[0] - q[0]).forEach((q) => q[1]());
  function prop(p) {
    const S = shape(p.id), d = S, col = tint(p.id), x = X(p.x), y = Y(p.z, p.y || 0), h = d.h * p.s * hy * k, w = S.w * p.s * k;
    if (S.crown && /tree|canopy/.test(p.id)) {
      const cr = S.crown, cx = x + (cr[3] || 0) * p.s * k * (p.flip ? -1 : 1), cy = Y(p.z, ((cr[1] + cr[2]) / 2) * p.s), ch = (((cr[2] - cr[1]) / 2) * p.s) * (hy || 0.4) * k;
      g.strokeStyle = '#4a3c30'; g.lineWidth = Math.max(2, d.solid * p.s * 1.3 * k); if (!/canopy/.test(p.id)) { g.beginPath(); g.moveTo(x, y); g.lineTo((x + cx) / 2, cy); g.stroke(); g.beginPath(); g.ellipse(x, y, d.solid * 2.2 * p.s * k, d.solid * 1.4 * p.s * k * sz, 0, 0, 7); g.fillStyle = '#3d3228'; g.fill(); }
      g.globalAlpha = /dead/.test(p.id) ? 0.25 : 0.88; g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, cr[0] * p.s * k, ch, 0, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#00000055'; g.lineWidth = 1; g.stroke();
    } else if (view === 'view') { g.fillStyle = col; g.strokeStyle = '#000a'; g.lineWidth = 1; g.beginPath(); g.roundRect(x - w * 0.42, y - Math.max(h, 2), w * 0.84, Math.max(h, 2) + w * 0.12, Math.min(w, h) * 0.3); g.fill(); g.stroke(); }
    else { g.fillStyle = col; g.beginPath(); g.arc(x, y, Math.max(2, S.foot * p.s * k * 0.8), 0, 7); g.fill(); }
    if (width > 330 && !/grass|fern|canopy|bush/.test(p.id)) { g.fillStyle = '#fff9'; g.font = '8px monospace'; g.fillText(p.id.slice(0, 6), x - 10, y + 8); }
  }
  function wall(w, a, q, i) {
    const h = w.h * (1 - w.ruin * 0.35 * (0.6 + 0.4 * Math.sin(i * 1.7))), t2 = w.t / 2, dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * t2, nz = (dx / l) * t2;
    const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1], p[2]))); g.closePath(); g.fill(); };
    const f = nz > 0 ? 1 : -1; poly([[a[0] + nx * f, a[1] + nz * f, 0], [q[0] + nx * f, q[1] + nz * f, 0], [q[0] + nx * f, q[1] + nz * f, h], [a[0] + nx * f, a[1] + nz * f, h]], '#3a3c46');
    poly([[a[0] + nx, a[1] + nz, h], [q[0] + nx, q[1] + nz, h], [q[0] - nx, q[1] - nz, h], [a[0] - nx, a[1] - nz, h]], w.crenel ? '#9a93a0' : '#7d808c');
  }
  function arch(a) { const c0 = Math.cos(a.rot), s0 = -Math.sin(a.rot); g.lineWidth = Math.max(2, a.t * 0.5 * k); g.strokeStyle = '#a7a2ad'; g.beginPath(); for (const [u, y] of [[-1, 0], [-1, 2], [-0.6, 2.8], [0, 3.1], [0.6, 2.8], [1, 2], [1, 0]]) { const x = a.x + c0 * u * (a.w / 2 + 0.2), zz = a.z + s0 * u * (a.w / 2 + 0.2); g[u === -1 && y === 0 ? 'moveTo' : 'lineTo'](X(x), Y(zz, y)); } g.stroke(); }
  function foe(e) {
    const x = X(e.x), y = Y(e.z), col = { sight: '#ff5548', near: '#ff9b3d', wake: '#c061ff', later: '#6b8cff' }[e.trigger], big = e.type === 'abomination' ? 1.6 : 1; g.fillStyle = col;
    if (view === 'view' && e.pose !== 'lie') { g.fillRect(x - 0.22 * k * big, Y(e.z, 1.75 * big), 0.44 * k * big, 1.75 * big * hy * k); } else { g.beginPath(); g.ellipse(x, y, 0.8 * k, 0.3 * k, 0.3, 0, 7); g.fill(); }
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(X(e.x + Math.sin(e.yaw) * 1.1), Y(e.z + Math.cos(e.yaw) * 1.1)); g.stroke(); if (width > 200) { g.fillStyle = '#fff'; g.font = '9px monospace'; g.fillText(e.type.slice(0, 4), x - 9, y + 9); }
  }
  // ways, entry, exits, marks
  g.setLineDash([3, 4]); g.strokeStyle = '#ffffff44'; g.lineWidth = 1; for (const l of z.lanes) { g.beginPath(); l.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); g.stroke(); } g.setLineDash([]);
  g.fillStyle = '#58ff8a'; g.beginPath(); g.arc(X(z.entry.x), Y(z.entry.z), 4, 0, 7); g.fill(); g.fillRect(X(z.entry.x) - 0.2 * k, Y(z.entry.z, 1.8), 0.4 * k, 1.8 * hy * k);
  g.strokeStyle = '#7df'; g.lineWidth = 2; for (const e of z.exits) { g.beginPath(); g.ellipse(X(e.x), Y(e.z), e.r * k, e.r * k * sz, 0, 0, 7); g.stroke(); g.fillStyle = '#7df'; g.font = '10px monospace'; g.fillText(e.next, X(e.x) - 14, Y(e.z) + 3); }
  for (const [n, m] of Object.entries(z.marks)) { g.fillStyle = '#ffe14d'; g.font = 'bold 10px monospace'; g.fillText('+' + n, X(m.x) - 5, Y(m.z) + 4); }
}
