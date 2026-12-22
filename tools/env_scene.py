#!/usr/bin/env python3
"""Fake pictures of the game made with the kit alone, to judge the paintings under the real light, without a browser.
   python3 -I tools/env_scene.py public/assets/env OUT.png foret|ruines|cour [--gaze x,y,z] [--day] [--flat]
Same camera, same light formulas as src/gfx/light.js."""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np

from env_lib import COS, SIN, blur, load, smooth, to_lin

W, H = 540, 1170
MOON = np.array([-0.52, 0.74, 0.43]) / np.linalg.norm([-0.52, 0.74, 0.43])
VIEW = np.array([0, SIN, COS])


class Kit:
    def __init__(self, path):
        self.path = path
        self.env = json.load(open(os.path.join(path, 'env.json')))
        self.tex = {}

    def get(self, name, mip=0, alpha=False):
        k = (name, mip)
        if k not in self.tex:
            t = load(os.path.join(self.path, name + '.webp'), alpha)
            if name in ('props_n', 'decals_n'):                        # half the size of their colours
                h, w = load(os.path.join(self.path, name[:-2] + '.webp')).shape[:2]
                t = cv2.resize(t, (w, h), interpolation=cv2.INTER_LINEAR)
            for _ in range(mip):
                t = cv2.resize(t, (t.shape[1] // 2, t.shape[0] // 2), interpolation=cv2.INTER_AREA)
            self.tex[k] = t
        return self.tex[k]


def wrap_sample(tex, u, v):
    """Bilinear, repeated. u, v in tiles."""
    h, w = tex.shape[:2]
    x, y = (u % 1) * w, (v % 1) * h
    pad = np.pad(tex, ((0, 1), (0, 1), (0, 0)), 'wrap')
    return cv2.remap(pad, x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR)


class Scene:
    def __init__(self, kit, zoom=1.0, size=(W, H), center=(0, 0), biome=None):
        self.k, (self.w, self.h) = kit, size
        self.S = 540 / 8.4 * zoom
        self.cx, self.cz = center
        sy, sx = np.mgrid[0:self.h, 0:self.w].astype(np.float32)
        self.X = self.cx + (sx + .5 - self.w / 2) / self.S
        self.Z = self.cz + (sy + .5 - self.h / 2) / (self.S * SIN)
        self.col = np.zeros((self.h, self.w, 3), np.float32)
        self.nrm = np.zeros((self.h, self.w, 3), np.float32)
        self.nrm[..., 1] = 1
        self.pos = np.stack([self.X, np.zeros_like(self.X), self.Z], -1)
        self.dep = self.Z * COS
        self.thick = np.zeros((self.h, self.w), np.float32)
        self.rough = np.full((self.h, self.w), .9, np.float32)
        self.ao = np.ones((self.h, self.w), np.float32)
        self.void = np.zeros((self.h, self.w), bool)
        self.fires, self.casters = [], []
        self.biome = biome or dict(sky=[.055, .075, .095], under=[.02, .028, .024], moon=[.1, .14, .2], fog=[.03, .045, .045], mist=.35)
        self.gaze = dict(p=np.array([.7, 1.35, .4]), r=6.5, i=1.0, c=np.array([.36, 1.0, .42]))

    def px(self, x, y, z):
        return (x - self.cx) * self.S + self.w / 2, ((z - self.cz) * SIN - y * COS) * self.S + self.h / 2

    def ground(self, layers, turn=0.0):
        """layers: [(name, weight map or 1)]; the highest texel wins where two layers meet. turn: the courtyard is laid at 45 degrees."""
        cs, ns, hs, rs, ws = [], [], [], [], []
        a, b = math.cos(turn), math.sin(turn)
        for name, w in layers:
            m = self.k.env['ground'][name]['metres']
            u, v = (self.X * a + self.Z * b) / m, (self.Z * a - self.X * b) / m
            c = wrap_sample(self.k.get('ground_' + name, 1), u, v)
            n = wrap_sample(self.k.get('ground_' + name + '_n', 1, True), u, v)
            cs.append(c); ns.append(n[..., :2] * 2 - 1); hs.append(n[..., 2]); rs.append(n[..., 3])
            ws.append(np.broadcast_to(np.asarray(w, np.float32), self.X.shape))
        ws, hs = np.stack(ws), np.stack(hs)
        t = ws + hs * .55 * (ws > .003)
        t = np.where(ws > .003, t, -9)
        k = np.clip(t - t.max(0) + .16, 0, 1)
        k /= k.sum(0)
        self.col = (np.stack(cs) * k[..., None]).sum(0)
        n = (np.stack(ns) * k[..., None]).sum(0)
        n = np.stack([n[..., 0] * a + n[..., 1] * b, n[..., 1] * a - n[..., 0] * b], -1)
        z = np.sqrt(np.clip(1 - (n ** 2).sum(-1), .02, 1))
        self.nrm = np.stack([n[..., 0], z, -n[..., 1]], -1)
        self.rough = (np.stack(rs) * k).sum(0)

    def decal(self, id, x, z, size=None, rot=0, alpha=1):
        d = self.k.env['decals'][id]
        size = size or d['size']
        dx, dz = self.X - x, self.Z - z
        c, s = math.cos(rot), math.sin(rot)
        u, v = (dx * c + dz * s) / size + .5, (-dx * s + dz * c) / size + .5
        m = (u > 0) & (u < 1) & (v > 0) & (v < 1)
        a = self.k.get('decals', 0, True)
        nn = self.k.get('decals_n')
        X, Y = (d['x'] + u * d['w']).astype(np.float32), (d['y'] + v * d['h']).astype(np.float32)
        t = cv2.remap(a, X, Y, cv2.INTER_LINEAR)
        n = cv2.remap(nn, X, Y, cv2.INTER_LINEAR)
        k = (t[..., 3] * m * alpha)[..., None]
        self.col = self.col * (1 - k) + t[..., :3] * k
        q = n[..., :2] * 2 - 1
        q = np.stack([q[..., 0] * c + q[..., 1] * s, -q[..., 0] * s + q[..., 1] * c], -1)
        w = np.stack([q[..., 0], np.sqrt(np.clip(1 - (q ** 2).sum(-1), .02, 1)), -q[..., 1]], -1)
        self.nrm = self.nrm * (1 - k) + w * k
        self.rough = self.rough * (1 - k[..., 0]) + n[..., 2] * k[..., 0]

    def shadow_blob(self, x, z, r, a=.55):
        d = np.hypot(self.X - x, (self.Z - z) * 1.0) / max(r, .05)
        self.ao *= 1 - a * smooth(1.6, .45, d)

    def prop(self, id, x, z, s=1.0, flip=False, y0=0.0):
        p = self.k.env['props'][id]
        a = self.k.get('props', 0, True)[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']]
        n = self.k.get('props_n')[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']]
        k = self.S / self.k.env['ppm'] * s
        ax, ay = p['ax'], p['ay']
        if flip:
            a, n = a[:, ::-1], n[:, ::-1].copy()
            n[..., 0] = 1 - n[..., 0]
            ax = p['w'] - ax
        sx, sy = self.px(x, y0, z)
        ox, oy = int(math.floor(sx - ax * k)), int(math.floor(sy - ay * k))
        nw, nh = int(math.ceil(p['w'] * k)) + 1, int(math.ceil(p['h'] * k)) + 1
        M = np.array([[1 / k, 0, (ox + .5 - (sx - ax * k)) / k - .5], [0, 1 / k, (oy + .5 - (sy - ay * k)) / k - .5]], np.float32)
        f = cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP
        if k < .72:                                                    # what trilinear filtering would give
            a = blur(a, .5 / k * .55)
        A = cv2.warpAffine(a.astype(np.float32), M, (nw, nh), flags=f, borderValue=(0, 0, 0, 0))
        N = cv2.warpAffine(n.astype(np.float32), M, (nw, nh), flags=f, borderMode=cv2.BORDER_REPLICATE)
        y1, y2, x1, x2 = max(oy, 0), min(oy + nh, self.h), max(ox, 0), min(ox + nw, self.w)
        if y1 >= y2 or x1 >= x2:
            return
        A, N = A[y1 - oy:y2 - oy, x1 - ox:x2 - ox], N[y1 - oy:y2 - oy, x1 - ox:x2 - ox]
        yy, xx = np.mgrid[y1:y2, x1:x2].astype(np.float32) + .5
        up = (sy - yy) / self.S
        wy = np.where(up > 0, up / COS, 0) * (not p['flat']) + y0
        wz = z + np.where((up > 0) & (not p['flat']), 0, -up / SIN)
        wx = x + (xx - sx) / self.S
        dep = wz * COS + wy * SIN + (.02 if p['flat'] else .05)
        box = np.s_[y1:y2, x1:x2]
        m = (A[..., 3] > .5) & (dep > self.dep[box]) & ~self.void[box] | ((A[..., 3] > .5) & (dep > self.dep[box]))
        q = N[..., :2] * 2 - 1
        nz = np.sqrt(np.clip(1 - (q ** 2).sum(-1), .02, 1))
        w = np.stack([q[..., 0], q[..., 1] * COS + nz * SIN, -q[..., 1] * SIN + nz * COS], -1)
        self.col[box][m] = A[..., :3][m]
        self.nrm[box][m] = w[m]
        self.pos[box][m] = np.stack([wx, wy, wz], -1)[m]
        self.dep[box][m] = dep[m]
        self.thick[box][m] = N[..., 2][m]
        self.rough[box][m] = .85
        foot = .45 + .55 * smooth(0, .5, wy) if not p['flat'] else np.full_like(wy, .85)
        self.ao[box][m] = foot[m]
        self.void[box][m] = False
        if p['cast'] and not p['flat']:
            self.casters.append((x, z, p['cast'] * s, p['h3'] * s))

    def quad(self, tex, metres, P, U, V, lu, lv, off=(0, 0), aobase=True):
        """Textured rectangle: P corner, U and V unit vectors, lu x lv metres. Normal = U x V."""
        P, U, V = (np.asarray(a, np.float64) for a in (P, U, V))
        Nn = np.cross(U, V)
        if Nn @ VIEW <= 0.01:
            return
        o = np.array(self.px(*P))
        eu, ev = np.array(self.px(*(P + U))) - o, np.array(self.px(*(P + V))) - o
        Mi = np.linalg.inv(np.stack([eu, ev], 1))
        cs = np.array([o, o + eu * lu, o + ev * lv, o + eu * lu + ev * lv])
        x1, y1 = np.floor(cs.min(0)).astype(int); x2, y2 = np.ceil(cs.max(0)).astype(int) + 1
        x1, y1, x2, y2 = max(x1, 0), max(y1, 0), min(x2, self.w), min(y2, self.h)
        if x1 >= x2 or y1 >= y2:
            return
        yy, xx = np.mgrid[y1:y2, x1:x2].astype(np.float32) + .5
        u = Mi[0, 0] * (xx - o[0]) + Mi[0, 1] * (yy - o[1])
        v = Mi[1, 0] * (xx - o[0]) + Mi[1, 1] * (yy - o[1])
        pos = P + u[..., None] * U + v[..., None] * V
        dep = pos @ VIEW
        box = np.s_[y1:y2, x1:x2]
        m = (u >= 0) & (u <= lu) & (v >= 0) & (v <= lv) & (dep > self.dep[box])
        c = wrap_sample(self.k.get(tex, 1), (u + off[0]) / metres, -(v + off[1]) / metres)
        n = wrap_sample(self.k.get(tex + '_n', 1, True), (u + off[0]) / metres, -(v + off[1]) / metres)
        q = n[..., :2] * 2 - 1
        nz = np.sqrt(np.clip(1 - (q ** 2).sum(-1), .02, 1))
        w = q[..., :1] * U + q[..., 1:2] * V + nz[..., None] * Nn
        self.col[box][m] = c[m]
        self.nrm[box][m] = w[m]
        self.pos[box][m] = pos[m]
        self.dep[box][m] = dep[m]
        self.thick[box][m] = 0
        self.rough[box][m] = n[..., 3][m]
        self.ao[box][m] = (.4 + .6 * smooth(0, .8, pos[..., 1]))[m] if aobase else 1
        self.void[box][m] = False

    def hang(self, id, x, z, y, yaw, flip=False):
        """A prop painted from the front, flat on the face that looks towards yaw. (x, y, z): the middle of its bottom edge."""
        p = self.k.env['props'][id]
        ppm = self.k.env['ppm']
        a = self.k.get('props', 0, True)[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']]
        n = self.k.get('props_n')[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']]
        U, V, F = np.array([math.cos(yaw), 0, -math.sin(yaw)]), np.array([0, 1., 0]), np.array([math.sin(yaw), 0, math.cos(yaw)])
        P = np.array([x, y, z]) + F * .035
        o, eu, ev = (np.array(q) for q in (self.px(*P), self.px(*(P + U)), self.px(*(P + V))))
        Mi = np.linalg.inv(np.stack([eu - o, ev - o], 1))
        r = max(p['w'], p['h']) / ppm * self.S * 1.2
        x1, y1, x2, y2 = max(int(o[0] - r), 0), max(int(o[1] - r), 0), min(int(o[0] + r), self.w), min(int(o[1] + r), self.h)
        if x1 >= x2 or y1 >= y2:
            return
        yy, xx = np.mgrid[y1:y2, x1:x2].astype(np.float32) + .5
        u, v = Mi[0, 0] * (xx - o[0]) + Mi[0, 1] * (yy - o[1]), Mi[1, 0] * (xx - o[0]) + Mi[1, 1] * (yy - o[1])
        tx, ty = p['ax'] + u * ppm * (-1 if flip else 1), p['ay'] - v * ppm
        A = cv2.remap(blur(a, .4), (tx - .5).astype(np.float32), (ty - .5).astype(np.float32), cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
        N = cv2.remap(n, (tx - .5).astype(np.float32), (ty - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        pos = P + u[..., None] * U + v[..., None] * V
        dep = pos @ VIEW + .03
        box = np.s_[y1:y2, x1:x2]
        m = (A[..., 3] > .5) & (dep > self.dep[box])
        q = (N[..., :2] * 2 - 1) * np.array([-1 if flip else 1, 1])
        w = q[..., :1] * U + q[..., 1:2] * V + np.sqrt(np.clip(1 - (q ** 2).sum(-1), .02, 1))[..., None] * F
        for dst, src in ((self.col, A[..., :3]), (self.nrm, w), (self.pos, pos), (self.dep, dep), (self.thick, N[..., 2]), (self.rough, np.full(dep.shape, .85)), (self.ao, np.ones(dep.shape))):
            dst[box][m] = src[m]

    def wall(self, a, b, h, t=.8, y0=0.0, crenel=False, off=0):
        """Wall from a to b (x, z), its walkable side towards the camera."""
        a, b = np.array(a, float), np.array(b, float)
        d = b - a
        L = np.linalg.norm(d)
        d /= L
        U = np.array([d[0], 0, d[1]])
        nr = np.array([-d[1], 0, d[0]])                                 # points towards the camera when going right
        if nr[2] < 0:
            a, b, U, nr = b, a, -U, -nr
        P = np.array([a[0], y0, a[1]]) + nr * t / 2
        mw, mt = self.k.env['walls']['wall']['metres'], self.k.env['walls']['walltop']['metres']
        self.quad('wall', mw, P, U, [0, 1, 0], L, h - y0, (off, 0))
        self.quad('walltop', mt, P + np.array([0, h - y0, 0]), U, -nr, L, t, (off, 0), aobase=False)
        self.quad('wall', mw, P + U * L, -nr, [0, 1, 0], t, h - y0, (off + 3, 0))
        self.quad('wall', mw, P - nr * t, nr, [0, 1, 0], t, h - y0, (off + 3, 0))
        if crenel:
            n = max(int(L / 1.1), 1)
            for i in range(n):
                q = P + U * (i + .25) * L / n + np.array([0, h - y0, 0])
                w = L / n * .55
                self.quad('wall', mw, q, U, [0, 1, 0], w, .55, (off + i * 1.7, 1.1), aobase=False)
                self.quad('walltop', mt, q + np.array([0, .55, 0]), U, -nr, w, t, (off + i * .7, .3), aobase=False)
                self.quad('wall', mw, q + U * w, -nr, [0, 1, 0], t, .55, (off + i, 2), aobase=False)
                self.quad('wall', mw, q - nr * t, nr, [0, 1, 0], t, .55, (off + i, 2), aobase=False)
        self.casters.append(('seg', a, b, h))

    def hero(self, x, z):
        """A hooded silhouette, 1.8 m, for the scale."""
        sx, sy = self.px(x, 0, z)
        for yy in range(int(sy - 1.85 * COS * self.S), int(sy + .2 * self.S)):
            up = (sy - yy) / self.S / COS
            if up > 1.8 or yy < 0 or yy >= self.h:
                continue
            r = (.33 - .05 * smooth(0, 1.2, up)) if up < 1.4 else .19 * math.sqrt(max(0, 1 - ((up - 1.55) / .27) ** 2))
            if up < 0:
                r = .3 * math.sqrt(max(0, 1 - (up / .2) ** 2))
            for xx in range(int(sx - r * self.S), int(sx + r * self.S) + 1):
                if 0 <= xx < self.w and z * COS + max(up, 0) * SIN + .1 > self.dep[yy, xx]:
                    t = (xx - sx) / max(r * self.S, 1)
                    self.col[yy, xx] = (.13, .14, .2) if up < 1.3 else (.2, .2, .24)
                    nz = math.sqrt(max(0, 1 - t * t))
                    self.nrm[yy, xx] = (t, .2, nz)
                    self.pos[yy, xx] = (x + t * r, max(up, 0), z + r * nz)
                    self.dep[yy, xx] = z * COS + max(up, 0) * SIN + .1
                    self.ao[yy, xx], self.thick[yy, xx], self.rough[yy, xx] = 1, 0, .8
        self.casters.append((x, z, .28, 1.8))

    def visible(self, l):
        """Share of the light that passes the round occluders and the walls: soft, finite shadows."""
        px, py, pz = self.pos[..., 0], self.pos[..., 1], self.pos[..., 2]
        vis = np.ones(px.shape, np.float32)
        dx, dz = px - l[0], pz - l[2]
        d2 = dx * dx + dz * dz + 1e-5
        d = np.sqrt(d2)
        for c in self.casters:
            if c[0] == 'seg':
                a, b, h = c[1], c[2], c[3]
                e = b - a
                den = dx * e[1] - dz * e[0]
                den = np.where(np.abs(den) < 1e-5, 1e-5, den)
                t = ((a[0] - l[0]) * e[1] - (a[1] - l[2]) * e[0]) / den
                u = ((a[0] - l[0]) * dz - (a[1] - l[2]) * dx) / den
                y = l[1] + (py - l[1]) * t
                hit = (t > .02) & (t < .93) & (u > 0) & (u < 1) & (y < h)
                vis *= 1 - hit * 1.0
                continue
            x, z, r, h = c
            t = ((x - l[0]) * dx + (z - l[2]) * dz) / d2
            near = np.hypot(l[0] + dx * t - x, l[2] + dz * t - z)
            soft = .05 + .12 * np.clip((1 - t) * d, 0, 3)
            k = np.clip((r - near) / soft + .5, 0, 1) * (t > .02) * smooth(0, .1, (1 - t) * d - r * .9)
            y = l[1] + (py - l[1]) * t
            vis *= 1 - k * smooth(h + .15, h - .15, y)
        return vis

    def render(self, day=False, flat=False):
        c = to_lin(self.col)
        n = self.nrm / np.maximum(np.linalg.norm(self.nrm, axis=-1, keepdims=True), 1e-4)
        if flat:
            return np.clip(self.col, 0, 1)
        b = self.biome
        sky, under, moon = (np.array(b[k]) for k in ('sky', 'under', 'moon'))
        if day:
            sky, under, moon = sky * 7, under * 7, moon * 7
        m = np.clip((n @ MOON + .15) / 1.15, 0, 1)[..., None]
        ao = self.ao[..., None]
        out = c * ((under + (sky - under) * (n[..., 1:2] * .5 + .5)) * ao + moon * m * (ao * .6 + .4))
        lights = [(self.gaze['p'], self.gaze['r'], self.gaze['c'] * self.gaze['i'], 3.4, .7)] + \
                 [(np.array(f[0]), f[1], np.array(f[2]), 2.2, .45) for f in self.fires]
        for p, r, col, gain, soft in lights:
            L = p - self.pos
            d2 = (L ** 2).sum(-1)
            w = np.clip(1 - d2 / (r * r), 0, 1)
            a = gain * w * w / (soft + d2) * self.visible(p)
            L = L / np.sqrt(d2 + 1e-4)[..., None]
            nl = (n * L).sum(-1)
            wr = .18 + self.thick * .45
            dif = np.clip((nl + wr) / (1 + wr), 0, 1) + self.thick * .35 * np.clip(-nl, 0, 1)
            hv = L + VIEW
            hv = hv / np.linalg.norm(hv, axis=-1, keepdims=True)
            g = 120 + (10 - 120) * np.sqrt(self.rough)
            sp = np.clip((n * hv).sum(-1), 0, 1) ** g * (1 - self.rough) ** 2 * 2.5 * (nl > 0)
            out += (c * dif[..., None] * (ao * .65 + .35) + .25 * sp[..., None]) * col * a[..., None]
        fog = np.array(b['fog'])
        far = smooth(5, 17, np.hypot(self.pos[..., 0] - self.cx, self.pos[..., 2] - self.cz)) * np.exp(-np.maximum(self.pos[..., 1], 0) * .55) * .42 * b['mist']
        deep = 1 - np.exp(np.minimum(self.pos[..., 1], 0) * .42)
        k = np.maximum(far, deep)[..., None]
        out = out * (1 - k) + fog * np.exp(np.minimum(self.pos[..., 1], 0) * .8)[..., None] * k        # the mist of the abyss ends in black
        out = 1 - np.exp(-np.maximum(out, 0) * 1.9)
        return np.where(out < .0031308, out * 12.92, 1.055 * np.maximum(out, 1e-5) ** .41666 - .055)


def noise(X, Z, f, seed=0):
    """Smooth value noise, 0..1."""
    rng = np.random.default_rng(seed)
    g = rng.random((64, 64)).astype(np.float32)
    return cv2.remap(np.pad(g, ((0, 1), (0, 1)), 'wrap'), ((X * f + 31.7) % 64).astype(np.float32), ((Z * f + 17.3) % 64).astype(np.float32), cv2.INTER_CUBIC)


def foret(kit, rng):
    s = Scene(kit)
    lane = .35 * np.sin(s.Z * .32) + .5 * np.sin(s.Z * .13 + 1)
    n = noise(s.X, s.Z, .9, 1) * .6 + noise(s.X, s.Z, 2.7, 2) * .4
    d = np.abs(s.X - lane) + (n - .5) * 1.5
    dirt = smooth(1.15, .35, d)
    leaves = smooth(.52, .72, noise(s.X, s.Z, .35, 5) + (n - .5) * .5) * (1 - dirt) * .9
    s.ground([('grass', np.clip(1 - dirt - leaves, 0, 1)), ('dirt', dirt), ('leaves', leaves), ('mud', np.zeros_like(n))])
    P = []
    P += [('tree_oak_a', -3.4, -4.6, 1, False), ('tree_oak_b', -4.3, 1.2, 1, True), ('tree_yew', 4.6, -11.5, 1, False), ('tree_red', 3.35, 3.2, 1, False)]
    P += [('boulders_a', 3.1, -4.4, 1, False), ('bush_red', 1.9, -7.2, 1, False), ('bush_dark', 2.4, -5.9, 1, False), ('bush_dark_2', 1.9, -2.9, 1, True),
          ('fern_green', -1.9, -2.2, 1, False), ('fern_green_2', -2.4, -.9, 1, True), ('fern_green', -2.5, 2.6, .8, True), ('bush_red_2', 3.4, -.9, 1, False),
          ('boulders_b', 2.7, 4.9, 1, True), ('grave_a', 1.75, -.7, 1, False), ('fern_bronze', -2.6, 6.2, 1, False), ('fern_bronze_2', -1.9, 7.1, 1, False),
          ('boulders_b_2', -3.3, 5.6, 1, False), ('bush_red', -.2, 9.0, 1, False), ('fern_bronze', -.9, 9.6, 1.1, True), ('fence', 2.6, 10.4, 1, False),
          ('grass_a', -1.6, 4.4, 1, False), ('grass_a_2', 1.7, 1.9, 1, False), ('grass_b', 1.9, 6.7, 1, False), ('grass_a_3', -1.7, .6, .9, False),
          ('mushrooms', -1.75, 3.35, 1, False), ('bones', 1.4, 7.7, 1, False), ('stump', -2.2, -7.2, 1, False), ('log', 2.9, 8.1, 1, False),
          ('corpse_seated', -2.05, 1.55, 1, False), ('campfire', -2.3, 10.2, 1, False), ('bowls', -1.3, 10.7, 1, False), ('roots', 2.6, -9.0, 1, False),
          ('canopy_a', -.4, 13.4, 1.05, False), ('canopy_b', 2.6, 14.3, .9, False), ('canopy_a_2', -4.2, 13.6, 1, True), ('grass_a', 2.1, -3.9, .8, True),
          ('fern_green', 3.6, 6.6, .9, False), ('grass_b_2', -1.4, -5.3, 1, False), ('shoes', -1.5, 8.4, 1, False)]
    for i in range(26):
        x, z = rng.uniform(-4, 4), rng.uniform(-13, 13)
        if abs(x - .35 * math.sin(z * .32) - .5 * math.sin(z * .13 + 1)) > 1.2:
            P.append((rng.choice(['grass_a', 'grass_b', 'grass_a_2', 'grass_b_2', 'grass_a_3']), x, z, rng.uniform(.7, 1.05), bool(rng.integers(0, 2))))
    place(s, P)
    s.hero(-.1, .8)
    s.gaze['p'] = np.array([.35, 1.45, .3])
    s.fires = [((-2.3, .7, 10.2), 6.0, np.array([1.0, .45, .14]) * 1.5)]
    return s


def ruines(kit, rng):
    s = Scene(kit, biome=dict(sky=[.06, .065, .11], under=[.02, .02, .035], moon=[.11, .12, .22], fog=[.075, .075, .1], mist=.5))
    n = noise(s.X, s.Z, .8, 3) * .6 + noise(s.X, s.Z, 2.6, 4) * .4
    grass = smooth(.6, .8, noise(s.X, s.Z, .42, 8) + (n - .5) * .6)
    dirt = smooth(.66, .84, noise(s.X, s.Z, .37, 11) + (n - .5) * .6) * (1 - grass)
    s.ground([('flags', np.clip(1 - grass - dirt, 0, 1)), ('grass', grass), ('dirt', dirt)])
    edge = 6.3 + .55 * np.sin(s.X * 1.1) - np.clip(s.X + .6, -9, 0) * 2.2 - np.clip(-(s.X - 1.5), -9, 0) * 1.3
    gone = s.Z > edge
    s.decal('cracks', -.6, -2.2, rot=.6); s.decal('moss', 1.8, 2.2); s.decal('stain', .6, -5.4, rot=1); s.decal('moss_2', -2.6, 4.4, rot=2)
    # the void under the terrace: cliff face, then mist
    yy = -(s.Z - edge) * SIN / COS
    c = wrap_sample(kit.get('cliff', 1), s.X / kit.env['walls']['cliff']['metres'], -yy / kit.env['walls']['cliff']['metres'])
    nn = wrap_sample(kit.get('cliff_n', 1, True), s.X / kit.env['walls']['cliff']['metres'], -yy / kit.env['walls']['cliff']['metres'])
    q = nn[..., :2] * 2 - 1
    s.col[gone], s.pos[gone] = c[gone], np.stack([s.X, yy, edge], -1)[gone]
    s.nrm[gone] = np.stack([q[..., 0], q[..., 1], np.sqrt(np.clip(1 - (q ** 2).sum(-1), .02, 1))], -1)[gone]
    s.wall((-4.6, -7.5), (-1.2, -9.6), 1.6, .8)
    s.wall((-1.2, -9.6), (2.6, -8.2), 1.2, .8, off=2)
    s.wall((-4.4, 2.6), (-2.6, .2), .9, .7, off=5)
    s.wall((1.3, -1.6), (4.4, .9), 1.3, .7, off=7)
    P = [('column', -2.4, -5.6, 1, False), ('column_broken', 2.6, -5.1, 1, False), ('column_fallen', -.1, -6.9, 1, False), ('statue_veiled', -3.3, -7.0, 1, False),
         ('candles', -2.6, -6.5, 1, False), ('candles', -3.0, -6.2, .8, True), ('ivy', 2.2, -1.2, 1, False), ('ivy', 3.4, .2, .9, True), ('ivy', -3.0, .9, 1, False), ('ivy', 1.0, 2.0, 1.1, True),
         ('ivy_wall', 3.4, -7.2, .8, False), ('rubble_a', 3.1, 2.9, 1, False), ('rubble_b', -1.5, 1.4, 1, False), ('altar', 1.0, -4.0, 1, False),
         ('sarcophagus', -1.6, -2.8, 1, False), ('skulls', 2.4, -3.3, 1, False), ('grass_a', -2.2, 3.4, 1, False), ('grass_b', 2.0, 4.4, 1, False),
         ('bush_dark', -3.6, 4.6, 1, False), ('fern_green', 3.6, -3.0, 1, False), ('corpse_lying_2', -1.0, 3.6, 1, False), ('brazier', 3.6, -10.2, 1, False),
         ('statue_headless', 3.7, 1.9, 1, False), ('bones_2', 1.5, .3, 1, False), ('ruin_corner', -3.0, -11.2, 1, False), ('tree_dead_b', 3.4, 5.6, .8, False), ('slab', -.3, 5.0, 1, False)]
    place(s, P)
    s.hero(.1, .9)
    s.gaze['p'] = np.array([-.3, 1.45, .4])
    s.fires = [((3.6, 1.35, -10.2), 5.5, np.array([1.0, .45, .14]) * 1.3)]
    return s


def on_wall(a, b, k, t=.9):
    """Point at the share k of a wall, on its face towards the camera, and the way it looks."""
    a, b = np.array(a, float), np.array(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    f = np.array([-d[1], d[0]])
    f = f if f[1] > 0 else -f
    p = a + (b - a) * k + f * t / 2
    return p[0], p[1], math.atan2(f[0], f[1])


def cour(kit, rng):
    s = Scene(kit, biome=dict(sky=[.05, .055, .09], under=[.018, .018, .03], moon=[.1, .11, .19], fog=[.05, .055, .075], mist=.4))
    n = noise(s.X, s.Z, .9, 3) * .6 + noise(s.X, s.Z, 2.6, 4) * .4
    grass = smooth(.68, .84, noise(s.X, s.Z, .7, 21) + (n - .5) * .7)
    s.ground([('cobbles', 1 - grass), ('grass', grass)], math.pi / 4)
    s.decal('medallion', 0, 1.2, 5.2)
    s.wall((-6.2, -3.4), (0, -9.6), 3.4, .9, crenel=True)
    s.wall((0, -9.6), (6.4, -3.2), 3.4, .9, crenel=True, off=3)
    s.wall((-5.5, 12.6), (5.2, 6.4), 1.1, .9, crenel=True, off=5)
    left, right = ((-6.2, -3.4), (0, -9.6)), ((0, -9.6), (6.4, -3.2))
    for id, w, k, y in (('banner', left, .66, .8), ('banner_2', right, .3, .8), ('sconce', left, .82, 1.5), ('sconce', right, .52, 1.5), ('window_bars', left, .48, 1.5),
                        ('chains', right, .68, 1.0), ('ivy_hang', left, .93, 1.5), ('plaque_eye', right, .12, 1.6), ('ivy_hang', right, .82, 1.6)):
        if id in kit.env['props']:
            x, z, yaw = on_wall(*w, k)
            s.hang(id, x, z, y, yaw)
            if id == 'sconce':
                s.fires.append(((x + math.sin(yaw) * .3, y + .75, z + math.cos(yaw) * .3), 5, np.array([1.0, .45, .14]) * .9))
    P = [('weapon_rack', -3.4, -4.4, 1, False), ('bench', 3.2, -4.3, 1, False), ('barrel', 3.9, -2.9, 1, False),
         ('crates', 4.0, -1.7, 1, True), ('iron_fence', .4, -7.6, 1, False), ('brazier', -3.4, 3.6, 1, False), ('brazier', 3.4, -.3, 1, False), ('grass_a', -2.6, -2.0, .8, False),
         ('grass_a_2', 2.6, 3.4, .8, False), ('grass_b', -1.1, -4.6, .9, False), ('bones_3', 1.6, -3.0, 1, False), ('corpse_seated_2', -3.7, -1.2, 1, False), ('ivy_wall', -.5, -8.4, 1, False),
         ('ivy_wall', 1.5, -7.6, 1.0, True), ('candles', .9, -6.7, 1, False), ('stele_eye', -.9, -7.3, 1, False), ('skulls', -2.6, 5.4, 1, False), ('canopy_a', -2.4, 14.6, 1, False), ('canopy_a_2', 3.4, 12.4, 1, True)]
    place(s, P)
    s.hero(1.0, 1.6)
    s.gaze['p'] = np.array([.5, 1.45, 1.1])
    s.fires += [((-3.4, 1.35, 3.6), 6, np.array([1.0, .45, .14]) * 1.3), ((3.4, 1.35, -.3), 6, np.array([1.0, .45, .14]) * 1.3)]
    return s


def place(s, P):
    P = [p for p in P if p[0] in s.k.env['props']]
    for id, x, z, k, f in P:
        p = s.k.env['props'][id]
        s.shadow_blob(x, z, max(p['solid'], p['w'] / s.k.env['ppm'] * .3) * k * (.6 if p['flat'] else 1), .35 if p['flat'] else .6)
    for id, x, z, k, f in P:
        s.prop(id, x, z, k, f)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('kit'); ap.add_argument('out'); ap.add_argument('scene')
    ap.add_argument('--gaze'); ap.add_argument('--day', action='store_true'); ap.add_argument('--flat', action='store_true'); ap.add_argument('--seed', type=int, default=4)
    o = ap.parse_args()
    s = dict(foret=foret, ruines=ruines, cour=cour)[o.scene](Kit(o.kit), np.random.default_rng(o.seed))
    if o.gaze:
        s.gaze['p'] = np.array([float(v) for v in o.gaze.split(',')])
    im = s.render(o.day, o.flat)
    cv2.imwrite(o.out, (np.clip(im, 0, 1)[..., ::-1] * 255).round().astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
