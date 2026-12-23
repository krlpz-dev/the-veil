#!/usr/bin/env python3
"""The country before, and what went through it: a short film in plain tones, printed by the game (src/ui/tale.js).

    python3 -I tools/ui_land.py WORK --fall                                      works out how everything falls (moves.npy)
    python3 -I tools/ui_land.py WORK --part 0 4 --threads 1                      draws one picture out of four, and so on for the others
    python3 -I tools/ui_land.py WORK --people PEOPLE.npz --part 0 4 --threads 1  what is left when it has gone: dust, and those who stayed (after_000.png and so on)
    python3 -I tools/ui_land.py WORK --pack                                      public/assets/ui/land.webp and src/data/land.json

A village on a hill is built here piece by piece, against a white sky. Something goes through it from the south to the north, and every piece it breaks
loose falls by itself (rigid bodies). The sky stays white: the game paints it, with what hangs in it, and multiplies one by the other.
WORK receives land_000.png and so on, and scene.json: where the windows are, when each picture was taken. PEOPLE: bodies of the game in thirty moments
of their gestures (v0, f0, v1, f1 and so on, in metres, feet at the origin). Those are not in the repository.
"""
import argparse
import json
import math
import os
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

W, H, FOCAL, HORIZON = 360, 350, 469, 262          # the picture, in dots: its size, its lens, how far down the horizon lies
EYE = 2.0                                           # how high somebody looks from, in metres
START, SPEED = 0.3, 52                              # when it goes by the one who looks, in seconds, and how fast, in metres a second
SIM, FILM = 60, 15                                  # pictures a second: worked out, kept
rnd = random.Random(7)
R = lambda a, b: a + (b - a) * rnd.random()
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (v - a) / (b - a))))


def ground(x, y):
    """North is +y. A road goes up to the church."""
    hill = 8.6 * smooth(20, 74, y) * math.exp(-((x + 2) / 36) ** 2) * (1 - 0.75 * smooth(88, 130, y))
    dale = 1.5 * smooth(30, 80, abs(x)) * smooth(10, 60, y)
    return hill + dale + 0.22 * math.sin(x * .31 + y * .17) + 0.35 * math.sin(y * .11 + 1.3) + 0.12 * math.sin(x * 1.1) * math.sin(y * .7) - 0.1 * math.exp(-((x - road(y)) / 1.3) ** 2)


def road(y):
    return 0.9 * math.sin(y / 13) + 2.6 * math.sin(y / 31) * smooth(18, 50, y) - 2.2 * smooth(50, 72, y)


class Scene:
    def __init__(self):
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        self.sc = bpy.context.scene
        self.stay, self.fall, self.show, self.lamps = [], [], [], []
        self.mats = {}
        self.air = (118, 3.4)                       # how far one sees through it, how high it lies

    # ---- matter ------------------------------------------------------------------------------------------------------
    def mat(self, name, tone, rough=1.0, gloss=0.0):
        """Everything fades into the air with the distance: the further, the paler."""
        if name in self.mats:
            return self.mats[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        t, L = m.node_tree, m.node_tree.links
        t.nodes.clear()
        out, mix, air, cam = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeMixShader'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeCameraData')
        body = t.nodes.new('ShaderNodeBsdfPrincipled')
        body.inputs['Base Color'].default_value = (tone, tone, tone, 1)
        body.inputs['Roughness'].default_value = rough
        body.inputs['Specular IOR Level'].default_value = gloss
        air.inputs[0].default_value = (.72, .72, .72, 1)

        def math_(op, a, b=None):
            n = t.nodes.new('ShaderNodeMath')
            n.operation = op
            for i, v in enumerate((a, b)):
                if v is not None:
                    n.inputs[i].default_value = v if isinstance(v, (int, float)) else 0
                    if not isinstance(v, (int, float)):
                        L.new(v, n.inputs[i])
            return n.outputs[0]
        # and it lies low: between two houses there is more of it than over a roof
        pos, sep, rise = t.nodes.new('ShaderNodeNewGeometry'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeMapRange')
        L.new(pos.outputs['Position'], sep.inputs[0])
        rise.interpolation_type = 'SMOOTHSTEP'
        for k, v in (('From Min', 20), ('From Max', 74), ('To Min', 0), ('To Max', 8.6)):
            rise.inputs[k].default_value = v
        L.new(sep.outputs['Y'], rise.inputs['Value'])
        above = math_('MAXIMUM', math_('SUBTRACT', sep.outputs['Z'], rise.outputs[0]), 0.0)
        low = math_('EXPONENT', math_('MULTIPLY', above, -1 / self.air[1]))
        run = math_('MAXIMUM', math_('SUBTRACT', cam.outputs['View Distance'], 14.0), 0.0)
        much = math_('MULTIPLY', math_('MULTIPLY', run, -1 / self.air[0]), math_('ADD', math_('MULTIPLY', low, .74), .26))
        L.new(math_('SUBTRACT', 1.0, math_('EXPONENT', much)), mix.inputs[0]); L.new(body.outputs[0], mix.inputs[1]); L.new(air.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], out.inputs[0])
        self.mats[name] = m
        return m

    def mesh(self, verts, faces, mat, at=None, name='o', smooth_=False):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in verts], [], faces)
        me.update()
        me.materials.append(mat)
        if smooth_:
            for p in me.polygons:
                p.use_smooth = True
        o = bpy.data.objects.new(name, me)
        self.sc.collection.objects.link(o)
        if at is not None:
            o.matrix_world = at
        return o

    # One piece: a box with corners that are not quite right. loose: how much it weighs in the wind, None when it stays.
    def box(self, at, size, mat, loose=None, rough=.06, late=0, shape='BOX'):
        sx, sy, sz = (s / 2 for s in size)
        q = min(size) * rough
        v = [(x * sx + R(-q, q), y * sy + R(-q, q), z * sz + R(-q, q)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        o = self.mesh(v, f, mat, at)
        (self.stay.append((o, shape)) if loose is None else self.fall.append((o, loose, late, shape)))
        return o

    # ---- what they had built -------------------------------------------------------------------------------------------
    def house(self, x, y, w, d, h, yaw, seed, pitch=50, lit=True, spare=.35):
        """w: the gable, d: along the ridge. spare: how much of the walls stays up."""
        rnd.seed(seed)
        g = min(ground(x + a, y + b) for a in (-w / 2, w / 2) for b in (-d / 2, d / 2)) - .2
        base = Matrix.Translation((x, y, g)) @ Euler((0, 0, math.radians(yaw))).to_matrix().to_4x4()
        wall, wood, thatch = self.mat('wall', .34), self.mat('wood', .1), self.mat('thatch', .2)
        rise, th = w / 2 * math.tan(math.radians(pitch)), .32
        cut = [R(0, 1) for _ in range(12)]
        stands = lambda u, z: z < h * (spare + .55 * (cut[int(u * 5.99)] ** 2)) + R(-.4, .3)
        for side in range(4):
            long = side % 2
            run, off = (d if long else w), (w / 2 if long else d / 2)
            n = max(3, round(run / 1.05))
            for i in range(n):
                u = (i + .5) / n
                top = h + (rise * (1 - abs(u * 2 - 1)) if not long else 0)
                rows = max(1, round(top / .95))
                for k in range(rows):
                    z = (k + .5) * top / rows
                    hole = (not long and k == 1 and i in (1, n - 2)) or (long and k == 1 and i % 3 == 1)
                    turn = Euler((0, 0, math.pi / 2 * side)).to_matrix().to_4x4()
                    m = base @ turn @ Matrix.Translation(((u - .5) * run, -off, z))
                    if hole:
                        if lit and rnd.random() < .5:
                            self.lamps.append(list(m.translation))
                        self.box(m @ Matrix.Translation((0, .5, 0)), (run / n, .1, top / rows), wood, .6)
                        continue
                    self.box(m, (run / n * 1.02, th, top / rows * 1.02), wall, None if stands(u, z) else .62, late=R(0, .12))
        # the frame of the roof, then what covers it
        n = max(3, round(d / 1.7))
        slope = math.hypot(w / 2 + .55, (w / 2 + .55) * math.tan(math.radians(pitch)))
        for s in (-1, 1):
            tilt = Euler((0, s * math.radians(pitch), 0)).to_matrix().to_4x4()
            mid = Matrix.Translation((s * (w / 4 + .2), 0, h + rise / 2 - .2))
            for i in range(n + 1):
                self.box(base @ mid @ Matrix.Translation((0, (i / n - .5) * d * .96, -.16)) @ tilt, (slope, .17, .2), wood, None if rnd.random() < .34 else .5, late=R(.02, .16))
            for i in range(n):
                for k in range(3):
                    p = Matrix.Translation(((k - 1) * slope / 3, ((i + .5) / n - .5) * (d + .9), .06))
                    self.box(base @ mid @ tilt @ p, (slope / 3 * 1.06 + (R(0, .3) if k != 1 else 0), (d + .9) / n * 1.05, .3), thatch, 1.15, rough=.35, late=R(0, .08))
        self.box(base @ Matrix.Translation((0, 0, h + rise - .12)), (.24, d + .7, .24), wood, .7)
        c = base @ Matrix.Translation((R(-.2, .2) * w, R(-.35, .35) * d, 0))
        up = rnd.random() < .55
        for k in range(int((h + rise + 1.2) / 1.1)):
            self.box(c @ Matrix.Translation((0, 0, (k + .5) * 1.1)), (1.0, .85, 1.12), wall, None if up and k * 1.1 < h + rise * R(.2, 1) else .5, late=.1)

    def church(self, x, y, seed=4):
        rnd.seed(seed)
        g = ground(x, y) - .4
        stone, wood, lead = self.mat('stone', .3), self.mat('wood', .1), self.mat('lead', .16)
        at = lambda a, b, c: Matrix.Translation((x + a, y + b, g + c))
        # the front, with a window as tall as three men, that will be all there is left
        wide, eaves, apex, s = 10.2, 7.6, 14.6, .68
        n, rows = round(wide / s), round(apex / s)
        arch = lambda u, z, r, z0, z1: abs(u) < r and z0 < z and (z < z1 or (abs(u) + r) ** 2 + (z - z1) ** 2 < (2 * r) ** 2)
        for i in range(n):
            u = (i + .5) * wide / n - wide / 2
            for k in range(rows):
                z = (k + .5) * apex / rows
                if z > eaves + (apex - eaves) * (1 - abs(u) / (wide / 2)) + .3:
                    continue
                if arch(u, z, 1.75, 3.1, 7.4):
                    if abs(u) < .2:
                        self.box(at(u, 0, z), (.2, .3, s), stone, None if z < 6.3 else .7)
                    continue
                if arch(u, z, .8, -1, 1.6):
                    self.box(at(u, .5, z), (s, .2, s), wood, .7)
                    continue
                edge = 1 - abs(u) / (wide / 2)
                keep = z < 10.8 - 2.2 * max(0, u) * .55 + R(-1, .9) + 2.2 * edge and not (u > 3 and z > 5.4 + R(-.6, .6))
                self.box(at(u, 0, z), (wide / n * 1.03, .95, s * 1.03), stone, None if keep else .5, rough=.05, late=R(0, .1))
        for i in range(8):
            u = (i + .5) * wide / 8 - wide / 2
            for k in range(8):
                z = (k + .5) * apex / 8
                if z < eaves + (apex - eaves) * (1 - abs(u) / (wide / 2)) + .6:
                    self.box(at(u, 16.6, z), (wide / 8 * 1.03, .8, apex / 8 * 1.03), stone, .5 if z > 2 else None, late=R(0, .1))
        for sx in (-1, 1):
            tip = math.atan2(apex - eaves, wide / 2)
            for i in range(8):
                q = (i + .5) / 8
                self.box(at(sx * wide / 2 * (1 - q) * 1.05, -.05, eaves + (apex - eaves) * q + .28) @ Euler((0, sx * tip, 0)).to_matrix().to_4x4(), (1.12, 1.1, .5), stone, None if i < 3 and sx < 0 else .5, late=.03)
            for k in range(8):
                self.box(at(sx * (wide / 2 + .35), -.1, (k + .5) * .95), (1.0 - k * .06, 1.5 - k * .1, .97), stone, None if k < 6 or sx < 0 else .5)
            for i in range(9):                      # the long sides
                for k in range(6):
                    if i % 3 == 1 and 1 < k < 5:
                        continue
                    self.box(at(sx * wide / 2, 1.6 + i * 1.75, (k + .5) * 1.27), (.8, 1.78, 1.29), stone, None if k < 1.5 + 2.5 * rnd.random() else .55, late=R(0, .12))
            pitch = math.atan2(apex - eaves, wide / 2)
            slope = math.hypot(apex - eaves, wide / 2) + .5
            mid = at(sx * wide / 4, 8.6, (eaves + apex) / 2 + .1) @ Euler((0, sx * pitch, 0)).to_matrix().to_4x4()
            for i in range(9):
                self.box(mid @ Matrix.Translation((0, (i - 4) * 1.8, -.2)), (slope, .26, .28), wood, None if i in (2, 3) else .5, late=.06)
                for k in range(4):
                    self.box(mid @ Matrix.Translation(((k - 1.5) * slope / 4, (i - 4) * 1.8, .05)), (slope / 4 * 1.04, 1.86, .2), lead, 1.0, late=R(0, .1))
        # the tower: its belfry is open on four sides, and one bell hangs there
        tx, ty, a, tall = -8.6, 5.5, 5.6, 19
        for side in range(4):
            turn = Euler((0, 0, math.pi / 2 * side)).to_matrix().to_4x4()
            for i in range(6):
                u = (i + .5) * a / 6 - a / 2
                for k in range(19):
                    z = (k + .5) * tall / 19
                    if arch(u, z, 1.0, 13.6, 16) or (k == 8 and i in (2, 3)):
                        continue
                    top = 8.2 + 3.8 * (u / a + .5 if side in (0, 1) else .5 - u / a) + (3.6 if side == 0 and i > 3 else 0)
                    self.box(at(tx, ty, z) @ turn @ Matrix.Translation((u, -a / 2 + .4, 0)), (a / 6 * 1.03, .85, tall / 19 * 1.03), stone, None if z < top + R(-.9, .9) else .5, rough=.05, late=R(0, .1) + (z / tall) * .05)
        self.box(at(tx, ty, 14.7), (1.3, 1.3, 1.5), wood, .5, late=.15)
        self.box(at(tx, ty, tall + .1), (a + .7, a + .7, .4), stone, .5)
        high = 12.5
        for k in range(6):                          # the spire
            r0, r1, z0 = (a / 2 + .2) * (1 - k / 6), (a / 2 + .2) * (1 - (k + 1) / 6), tall + .3 + k * high / 6
            for s_ in range(8):
                q0, q1 = (s_ - .5) * math.pi / 4, (s_ + .5) * math.pi / 4
                p = [Vector((r0 * math.cos(q0), r0 * math.sin(q0), 0)), Vector((r0 * math.cos(q1), r0 * math.sin(q1), 0)), Vector((r1 * math.cos(q1), r1 * math.sin(q1), high / 6)), Vector((r1 * math.cos(q0), r1 * math.sin(q0), high / 6))]
                c = sum(p, Vector()) / 4
                inn = Vector((-math.cos((q0 + q1) / 2), -math.sin((q0 + q1) / 2), 0)) * .16
                v = [q - c for q in p] + [q - c + inn for q in p]
                o = self.mesh(v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], lead, at(tx, ty, z0) @ Matrix.Translation(c))
                self.fall.append((o, .85, R(0, .06) + .02 * k, 'CONVEX_HULL'))
        for z, w_ in ((high + 1.0, .16), (high + 1.35, 1.0)):
            self.box(at(tx, ty, tall + z), (w_, .16, 2.0 if w_ < .5 else .16), wood, .8)

    def bough(self, p, d, length, r, depth, verts, faces, bend=.22):
        """A branch, and what grows on it, in one skin."""
        n = 4 if depth > 1 else 3
        ring = None
        for i in range(n + 1):
            k = i / n
            q = d.orthogonal().normalized()
            b = d.cross(q)
            here = [p + (q * math.cos(a) + b * math.sin(a)) * r * (1 - .5 * k) for a in (0, 1.257, 2.513, 3.77, 5.027)]
            s = len(verts)
            verts.extend(here)
            if ring is not None:
                faces.extend((ring + j, ring + (j + 1) % 5, s + (j + 1) % 5, s + j) for j in range(5))
            ring = s
            if i == n:
                break
            if depth and i:
                for _ in range(1 if depth > 2 else 2):
                    side = (d + Vector((R(-1, 1), R(-1, 1), R(-.25, .75))).normalized() * R(.7, 1.25)).normalized()
                    self.bough(p, side, length * R(.42, .68), r * (1 - .5 * k) * R(.45, .62), depth - 1, verts, faces, bend * 1.15)
            p = p + d * length / n
            d = (d + Vector((R(-bend, bend), R(-bend, bend), R(-bend * .6, bend)))).normalized()
        if depth:
            for _ in range(2):
                side = (d + Vector((R(-1, 1), R(-1, 1), R(-.2, .7))).normalized() * R(.4, .9)).normalized()
                self.bough(p, side, length * R(.5, .75), r * .45, depth - 1, verts, faces, bend * 1.15)

    def tree(self, x, y, tall, seed, breaks=None, lean=(0, 0)):
        """breaks: at which height it gives way."""
        rnd.seed(seed)
        bark = self.mat('bark', .07)
        g, stem = ground(x, y) - .3, tall * .036
        if breaks:
            v, f = [], []
            self.bough(Vector((0, 0, 0)), Vector((lean[0], lean[1], 1)).normalized(), breaks, stem, 0, v, f, .05)
            foot = self.mesh(v, f, bark, Matrix.Translation((x, y, g)), smooth_=True)
            self.show.append(foot)
            top = sum((Vector(q) for q in v[-5:]), Vector()) / 5
            for k in range(6):                      # splinters
                self.box(Matrix.Translation(Vector((x, y, g)) + top + Vector((R(-.7, .7) * stem, R(-.7, .7) * stem, R(-.1, .4)))) @ Euler((R(-.2, .2), R(-.2, .2), 0)).to_matrix().to_4x4(), (stem * .3, stem * .3, R(.6, 1.7)), bark, rough=.3)
            v, f = [], []
            self.bough(Vector((0, 0, 0)), Vector((lean[0], lean[1], 1)).normalized(), tall * .5, stem * .6, 4, v, f)
            c = sum((Vector(q) for q in v), Vector()) / len(v)
            o = self.mesh([Vector(q) - c for q in v], f, bark, Matrix.Translation(Vector((x, y, g)) + top + c), smooth_=True)
            self.fall.append((o, .55, 0, 'CONVEX_HULL'))
        else:
            v, f = [], []
            self.bough(Vector((0, 0, 0)), Vector((lean[0], lean[1], 1)).normalized(), tall * .58, stem, 4, v, f)
            self.show.append(self.mesh(v, f, bark, Matrix.Translation((x, y, g)), smooth_=True))

    def cross(self, x, y):
        rnd.seed(3)
        stone, g = self.mat('stone', .3), ground(x, y) - .1
        at = lambda c, tip=0: Matrix.Translation((x, y, g + c)) @ Euler((0, tip, 0)).to_matrix().to_4x4()
        for k, w in enumerate((1.7, 1.25, .85)):
            self.box(at(.15 + k * .3), (w, w, .32), stone)
        self.box(at(1.55, .03), (.3, .28, 1.5), stone)
        self.box(at(2.95, .03), (.26, .25, 1.45), stone, .42)
        m = at(3.0, .03)
        v, f = [], []
        for size, c in (((1.5, .24, .26), (0, 0, 0)), ((.26, .24, .9), (0, 0, .4))):
            s = len(v)
            v += [(c[0] + a * size[0] / 2, c[1] + b * size[1] / 2, c[2] + e * size[2] / 2) for a in (-1, 1) for b in (-1, 1) for e in (-1, 1)]
            f += [tuple(s + i for i in q) for q in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]]
        self.fall.append((self.mesh(v, f, stone, m), .42, 0, 'CONVEX_HULL'))

    def fence(self, pts, seed):
        rnd.seed(seed)
        wood = self.mat('wood', .1)
        P = [Vector((x, y, ground(x, y))) for x, y in pts]
        for i, p in enumerate(P):
            go = None if rnd.random() < .55 else .6
            self.box(Matrix.Translation(p + Vector((0, 0, .55))) @ Euler((R(-.09, .09), R(-.09, .09), 0)).to_matrix().to_4x4(), (.13, .13, 1.35), wood, go, rough=.2)
            if i + 1 < len(P):
                a, b = p, P[i + 1]
                for z in (.45, .95):
                    d = (b - a)
                    q = d.to_track_quat('X', 'Z').to_matrix().to_4x4()
                    self.box(Matrix.Translation((a + b) / 2 + Vector((0, 0, z + R(-.06, .06)))) @ q, (d.length * 1.04, .06, .12), wood, .8, rough=.3)

    def cart(self, x, y, yaw):
        rnd.seed(6)
        wood, g = self.mat('wood', .1), ground(x, y)
        v, f = [], []

        def add(m, size):
            s = len(v)
            v.extend(m @ Vector((a * size[0] / 2, b * size[1] / 2, e * size[2] / 2)) for a in (-1, 1) for b in (-1, 1) for e in (-1, 1))
            f.extend(tuple(s + i for i in q) for q in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        add(Matrix.Translation((0, 0, .2)), (2.4, 1.3, .12))
        for s in (-1, 1):
            add(Matrix.Translation((0, s * .65, .5)), (2.4, .08, .5))
            add(Matrix.Translation((2.1, s * .4, .1)) @ Euler((0, .12, 0)).to_matrix().to_4x4(), (2.2, .1, .1))
            for k in range(14):
                a = k * math.tau / 14
                add(Matrix.Translation((-.2 + .72 * math.cos(a), s * .85, -.05 + .72 * math.sin(a))) @ Euler((0, -a - math.pi / 2, 0)).to_matrix().to_4x4(), (.34, .1, .1))
                if k % 2 == 0:
                    add(Matrix.Translation((-.2 + .36 * math.cos(a), s * .85, -.05 + .36 * math.sin(a))) @ Euler((0, -a, 0)).to_matrix().to_4x4(), (.7, .06, .06))
        self.fall.append((self.mesh(v, f, wood, Matrix.Translation((x, y, g + .8)) @ Euler((0, .1, math.radians(yaw))).to_matrix().to_4x4()), .6, 0, 'CONVEX_HULL'))

    def land(self):
        earth = self.mat('earth', .13)
        xs = np.concatenate([np.linspace(-120, -26, 14), np.linspace(-24, 24, 81), np.linspace(26, 120, 14)])
        ys = np.concatenate([np.linspace(1, 40, 118), np.linspace(41, 130, 60)])
        v = [(x, y, ground(x, y) + (R(-.05, .05) if y < 40 else R(-.12, .12))) for y in ys for x in xs]
        n = len(xs)
        f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(ys) - 1) for i in range(n - 1)]
        self.floor = self.mesh(v, f, earth, name='land')
        # the ruts hold water, and the water holds the sky
        wet = self.mat('wet', .03, rough=.16, gloss=1.0)
        v, f = [], []
        for side in (-.62, .55):
            s0 = len(v)
            ys = np.linspace(7, 66, 150)
            for y in ys:
                w = max(0.0, .15 + .05 * math.sin(y * .9 + side * 5) + .05 * math.sin(y * 2.3) - .22 * max(0, math.sin(y * .37 + side * 2)) ** 6)
                c = road(y) + side + .1 * math.sin(y * 1.7)
                z = ground(c, y) + .035
                v += [(c - w, y, z), (c + w, y, z)]
            f += [(s0 + 2 * i, s0 + 2 * i + 1, s0 + 2 * i + 3, s0 + 2 * i + 2) for i in range(len(ys) - 1)]
        self.show.append(self.mesh(v, f, wet, name='wet'))
        # weeds along the way
        rnd.seed(12)
        weed = self.mat('weed', .06)
        v, f = [], []
        for _ in range(900):
            y = R(8, 34)
            x = road(y) + rnd.choice((-1, 1)) * R(1.4, 9)
            z, t, a, l = ground(x, y) - .02, R(.12, .5), R(-.4, .4), R(.01, .022)
            s = len(v)
            v += [(x - l, y, z), (x + l, y, z), (x + a * t, y, z + t)]
            f.append((s, s + 1, s + 2))
        self.show.append(self.mesh(v, f, weed, name='weeds'))

    # ---- the light, and the one who looks ------------------------------------------------------------------------------
    def light(self):
        w = bpy.data.worlds.new('sky')
        self.sc.world = w
        w.use_nodes = True
        t, L = w.node_tree, w.node_tree.links
        bg = t.nodes['Background']
        co, sep, ramp, side, mul = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeValToRGB'), t.nodes.new('ShaderNodeMapRange'), t.nodes.new('ShaderNodeMath')
        L.new(co.outputs['Generated'], sep.inputs[0])
        L.new(sep.outputs['Z'], ramp.inputs[0])
        r = ramp.color_ramp
        r.elements[0].position, r.elements[0].color = 0, (1, 1, 1, 1)
        r.elements[1].position, r.elements[1].color = 1, (.1, .1, .1, 1)
        e = r.elements.new(.22); e.color = (.52, .52, .52, 1)
        e = r.elements.new(.5); e.color = (.2, .2, .2, 1)
        side.inputs['From Min'].default_value, side.inputs['From Max'].default_value = -.6, 1
        side.inputs['To Min'].default_value, side.inputs['To Max'].default_value = .03, 1
        L.new(sep.outputs['Y'], side.inputs['Value'])
        mul.operation = 'MULTIPLY'
        L.new(ramp.outputs[0], mul.inputs[0]); L.new(side.outputs[0], mul.inputs[1]); L.new(mul.outputs[0], bg.inputs['Strength'])
        bg.inputs['Color'].default_value = (1, 1, 1, 1)
        cam = bpy.data.cameras.new('eye')
        cam.sensor_width, cam.lens, cam.shift_y, cam.clip_end = 36, 36 * FOCAL / W, (HORIZON - H / 2) / W, 900
        o = bpy.data.objects.new('eye', cam)
        self.sc.collection.objects.link(o)
        o.location, o.rotation_euler = (0, 0, EYE), (math.pi / 2, 0, 0)
        self.sc.camera = o
        s = self.sc
        s.render.engine = 'CYCLES'
        s.cycles.use_denoising, s.cycles.max_bounces, s.cycles.seed = False, 3, 1
        s.render.film_transparent = True
        s.render.resolution_x, s.render.resolution_y = W, H
        s.view_settings.view_transform, s.view_settings.look = 'Raw', 'None'
        s.render.image_settings.file_format, s.render.image_settings.color_mode, s.render.image_settings.color_depth = 'PNG', 'RGBA', '16'

    # ---- it goes by ----------------------------------------------------------------------------------------------------
    def physics(self, seconds):
        s = self.sc
        s.render.fps, s.frame_start, s.frame_end = SIM, 1, int(seconds * SIM)
        bpy.ops.rigidbody.world_add()
        rb = s.rigidbody_world
        rb.substeps_per_frame, rb.solver_iterations = 4, 12
        rb.point_cache.frame_start, rb.point_cache.frame_end = 1, s.frame_end

        def give(objs, kind):
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            bpy.ops.rigidbody.objects_add(type=kind)
        give([o for o, _ in self.stay] + [self.floor], 'PASSIVE')
        for o, shape in self.stay + [(self.floor, 'MESH')]:
            o.rigid_body.collision_collections = [j < 12 for j in range(20)]
            o.rigid_body.collision_shape, o.rigid_body.friction, o.rigid_body.collision_margin = shape, .85, .02
        cores = []
        for o, *_ in self.fall:
            c = bpy.data.objects.new('core', o.data.copy())
            c.data.transform(Matrix.Scale(.76, 4))
            c.hide_render = True
            s.collection.objects.link(c)
            c.matrix_world = o.matrix_world
            cores.append(c)
        give(cores, 'ACTIVE')
        rnd.seed(21)
        for i_, ((seen, k, late, shape), o) in enumerate(zip(self.fall, cores)):
            b = o.rigid_body
            b.collision_collections = [j == i_ % 12 for j in range(20)]
            b.collision_shape, b.friction, b.restitution, b.collision_margin = shape, .8, .06, .02
            b.linear_damping, b.angular_damping = .06, .16
            d = o.dimensions
            b.mass = max(.4, d.x * d.y * d.z * 10)
            y = o.matrix_world.translation.y
            f = 2 + round((START + max(0, y - 6) / SPEED + late) * SIM)
            v = Vector((R(-1.8, 1.8) * k, R(7, 13) * k, R(1, 6.5) * k * k + .3))
            turn = Vector((R(-4, 1), R(-2, 2), R(-1.5, 1.5))) * (.35 + .7 * k)
            if shape == 'CONVEX_HULL' and k == .55:          # a tree goes over, it does not fly
                v, turn = Vector((.4, 3.4, .1)), Vector((-1.1, .12, 0))
            # a push: two pictures of the movement, then the world has it
            b.kinematic = True
            b.keyframe_insert('kinematic', frame=1)
            p0, q0 = o.location.copy(), o.rotation_euler.to_quaternion()
            for i in range(3):
                o.location = p0 + v * i / SIM
                q = Quaternion(turn.normalized(), turn.length * i / SIM) @ q0
                o.rotation_euler = q.to_euler('XYZ', o.rotation_euler)
                o.keyframe_insert('location', frame=f + i)
                o.keyframe_insert('rotation_euler', frame=f + i)
            b.keyframe_insert('kinematic', frame=f + 1)
            b.kinematic = False
            b.keyframe_insert('kinematic', frame=f + 2)
            o.location, o.rotation_euler = p0, q0.to_euler()
        self.cores = cores

    def run(self, frames):
        """Where every loose piece is in each picture."""
        out = []
        for f in range(1, max(frames) + 1):
            self.sc.frame_set(f)
            if f in frames:
                dg = bpy.context.evaluated_depsgraph_get()
                out.append(np.array([np.array(c.evaluated_get(dg).matrix_world) for c in self.cores], np.float32))
        return np.array(out)


# Those who stayed: which body, where (east, north), which way it looks (0: at us, degrees), how it goes on the ground (metres a second, that way).
STAYED = [(0, -2.5, 17.5, 28, 0), (1, 2.95, 14.6, -14, 0), (2, 3.5, 33, 168, 0), (3, -1.7, 29, 171, .85), (4, -.75, 13.4, 14, .5), (5, 14.2, 74, 150, 0), (6, 8.6, 75, 92, .9), (7, -5.6, 25, -20, 0), (5, -3.1, 72.4, 0, 0)]


def people(s, path):
    kept, skin, out = np.load(path), s.mat('skin', .045, rough=.34, gloss=.7), []
    for who, x, y, yaw, goes in STAYED:
        v, f = kept[f'v{who}'], kept[f'f{who}']
        o = s.mesh(v[0], [tuple(int(i) for i in q) for q in f], skin, name='body')
        out.append((o, v[..., [0, 2, 1]] * (1, -1, 1), x, y, math.radians(yaw), goes))
    return out


def moment(bodies, k, rate=8):
    for o, v, x, y, yaw, goes in bodies:
        far = goes * (k / rate - 1.6)
        c, n = math.cos(yaw), math.sin(yaw)
        px, py = x + n * far, y - c * far
        p = v[min(k, len(v) - 1)]
        q = np.stack([px + c * p[:, 0] - n * p[:, 1], py + n * p[:, 0] + c * p[:, 1], p[:, 2] + ground(px, py)], 1).astype(np.float32)
        o.data.vertices.foreach_set('co', q.ravel())
        o.data.update()


def build(air=None):
    s = Scene()
    s.air = air or s.air
    s.land()
    s.church(-3.2, 73)
    s.house(9.5, 60, 6.6, 9.5, 3.4, 78, 31)
    s.house(-15.5, 57, 6.8, 9, 3.4, 20, 32)
    s.house(17.5, 66, 6.4, 8, 3.2, 12, 33)
    s.house(-23, 69, 6.4, 9, 3.2, 84, 34, lit=False)
    s.house(12.5, 42, 6.6, 8.5, 3.1, 8, 35)
    s.house(-10.8, 43, 6.2, 8, 3.0, 74, 36)
    s.house(4.6, 71, 5.6, 7, 3.0, 30, 37)
    s.tree(6.4, 20, 9.4, 41, breaks=2.6, lean=(-.1, .02))
    s.tree(-19, 47, 9, 42, lean=(.06, 0))
    s.tree(20.5, 54, 10, 43, breaks=3.2)
    s.tree(-8.5, 62, 8, 44, breaks=2.4)
    s.tree(27, 72, 10, 45)
    s.cross(-4.5, 15.5)
    s.fence([(road(y) - 2.2 - .3 * math.sin(y), y) for y in np.arange(18.5, 41, 2.3)], 51)
    s.fence([(road(y) + 2.7 + .2 * math.sin(y * 1.3), y) for y in np.arange(25, 40, 2.4)], 52)
    s.cart(3.9, 25.5, 118)
    s.light()
    return s


OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
WIDE, COLS, QUIET, LIFT = 336, 8, 6, .72            # how wide a picture is kept, how many in a row, how many pictures at the start show nothing yet, how much light the shadows are given


def pack(work):
    """One sheet for all of it: the film, the place when it has gone, then those who stayed, thirty moments of each. Where there is nothing but sky it is transparent."""
    import cv2
    from PIL import Image
    tall = round(H * WIDE / W)

    def grey(name, lift=LIFT):
        a = cv2.imread(os.path.join(work, name), cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535
        v = cv2.bilateralFilter(np.clip(a[..., 0], 0, 1) ** lift, 5, .045, 1.1)
        p = np.stack([v * a[..., 3], a[..., 3]], -1)                                # tone times how much of it there is, and how much of it there is
        return cv2.resize(p, (WIDE, tall), interpolation=cv2.INTER_AREA)
    scene = json.load(open(os.path.join(work, 'scene.json')))
    film = [grey(f'land_{i:03d}.png') for i in range(QUIET, len(scene['times']))]
    after = np.array([grey(f'after_{k:03d}.png', .6) for k in range(30)])
    still = np.median(after, 0)
    lab, boxes = cv2.dilate((np.abs(after - still).max((0, 3)) > .028).astype(np.uint8), np.ones((5, 5), np.uint8)), []
    n, lab, stats, _ = cv2.connectedComponentsWithStats(lab)
    for x, y, w, h, area in stats[1:]:
        if area > 26:
            boxes.append([int(max(0, x - 1)), int(max(0, y - 1)), int(min(WIDE, x + w + 1) - max(0, x - 1)), int(min(tall, y + h + 1) - max(0, y - 1))])
    boxes.sort(key=lambda b: -b[3])
    cells = film + [still]
    rows = -(-len(cells) // COLS)
    wide = COLS * WIDE
    sheet, at, y0 = np.zeros((rows * tall + 2400, wide, 2), np.float32), [], rows * tall
    for i, c in enumerate(cells):
        sheet[i // COLS * tall:][:tall, i % COLS * WIDE:][:, :WIDE] = c
    for x, y, w, h in boxes:                        # each of them on as many lines as it takes
        per = wide // w
        at.append([x, y, w, h, y0, per])
        for k in range(30):
            sheet[y0 + k // per * h:][:h, k % per * w:][:, :w] = after[k, y:y + h, x:x + w]
        y0 += -(-30 // per) * h
    sheet = sheet[:y0]
    path = os.path.join(OUT, 'public', 'assets', 'ui', 'land.webp')
    tone = np.where(sheet[..., 1] > .004, sheet[..., 0] / np.maximum(sheet[..., 1], .004), 0)
    rgba = (np.stack([tone] * 3 + [sheet[..., 1]], -1).clip(0, 1) * 255).round().astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(path, quality=70, alpha_quality=70, method=6)
    k = WIDE / W
    data = {'w': WIDE, 'h': tall, 'cols': COLS, 'horizon': round(HORIZON * k, 1), 'focal': round(FOCAL * k, 1), 'n': len(film), 'times': [round(t - scene['times'][QUIET], 3) for t in scene['times'][QUIET:]],
            'lamps': [[round(x * k), round(y * k), z] for x, y, z in scene['lamps'] if 2 < x * k < WIDE - 2], 'still': len(film), 'rate': 8, 'moments': 30, 'who': at}
    with open(os.path.join(OUT, 'src', 'data', 'land.js'), 'w') as f:
        f.write('// Made by tools/ui_land.py --pack: what is where in assets/ui/land.webp, in dots.\nexport const LAND = ' + json.dumps(data) + ';\n')
    print('sheet', sheet.shape, os.path.getsize(path), 'boxes', at)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('work'); ap.add_argument('--people'); ap.add_argument('--draft', action='store_true'); ap.add_argument('--at', type=int, nargs='*'); ap.add_argument('--fall', action='store_true'); ap.add_argument('--part', type=int, nargs=2, default=(0, 1)); ap.add_argument('--threads', type=int, default=4); ap.add_argument('--dur', type=float, default=4.6); ap.add_argument('--pack', action='store_true')
    a = ap.parse_args()
    os.makedirs(a.work, exist_ok=True)
    if a.pack:
        return pack(a.work)
    s = build((46, 5.5) if a.people else None)
    print('pieces', len(s.fall), 'stay', len(s.stay), flush=True)
    times = [i / FILM for i in range(int(3.2 * FILM))] + [3.2 + i * 2 / FILM for i in range(int((a.dur - 3.2) * FILM / 2) + 1)]      # what still falls at the end falls slowly
    kept = os.path.join(a.work, 'moves.npy')
    if a.fall or not os.path.exists(kept):
        s.physics(a.dur + 5)
        all_ = s.run([1 + round(t * SIM) for t in times] + [int((a.dur + 5) * SIM)])
        np.save(kept, all_[:-1])
        np.save(os.path.join(a.work, 'rest.npy'), all_[-1])           # when everything lies still
        if a.fall:
            return
    moves = np.load(kept)
    s.sc.cycles.samples = 10 if a.draft else 22
    s.sc.render.threads_mode, s.sc.render.threads = 'FIXED', a.threads
    if a.people:
        for (o, *_), m in zip(s.fall, np.load(os.path.join(a.work, 'rest.npy'))):
            o.matrix_world = Matrix(m.tolist())
        bodies = people(s, a.people)
        s.sc.render.use_persistent_data = True
        for k in a.at if a.at is not None else range(a.part[0], 30, a.part[1]):
            moment(bodies, k)
            s.sc.render.filepath = os.path.join(a.work, f'after_{k:03d}.png')
            bpy.ops.render.render(write_still=True)
        return
    for i in a.at if a.at is not None else range(a.part[0], len(times), a.part[1]):
        for (o, *_), m in zip(s.fall, moves[i]):
            o.matrix_world = Matrix(m.tolist())
        s.sc.render.filepath = os.path.join(a.work, f'land_{i:03d}.png')
        bpy.ops.render.render(write_still=True)
    cam = lambda p: [round(W / 2 + p[0] / p[1] * FOCAL, 1), round(HORIZON - (p[2] - EYE) / p[1] * FOCAL, 1)]
    json.dump({'size': [W, H], 'horizon': HORIZON, 'times': times, 'lamps': [cam(p) + [round(p[1], 1)] for p in s.lamps]}, open(os.path.join(a.work, 'scene.json'), 'w'))


if __name__ == '__main__':
    main()
