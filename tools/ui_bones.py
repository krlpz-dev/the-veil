"""The black bones, one for each spell that somebody else had in him: modelled by calculation, lit from the upper left like all that can be carried, then scratched in black the way the other prints are.

    python3 tools/ui_bones.py [public/assets/ui]        the large ones, public/assets/ui/large/bone_*.webp
    tools/ui_magic.py                                   takes them small, for things.webp

Nobody sees a bone from far away: each of them has to be known at a glance. A rib with its broken end, the three bones of a finger, a vertebra from above, a jaw with the teeth it has left, a shoulder blade, and the smallest bone there is, a stirrup out of an ear.
Then a shin charred at both ends, a skull without its jaw, a breastbone, a heel, a tooth, half of a pair of hips, a tailbone and a whole hand.
"""
import json, os, sys
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); S = 448
F = np.float32
v3 = lambda *a: np.array(a, F)


# ---- shapes: distances to rounded pieces, melted together. x to the right, y down, z towards whoever looks -----------------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def melt(parts, k):
    d = parts[0]
    for p in parts[1:]: d = smin(d, p, k)
    return d
def rod(P, a, b, ra, rb): a, b = v3(*a), v3(*b); ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def ball(P, c, r): r = v3(*r) if hasattr(r, '__len__') else v3(r, r, r); q = (P - v3(*c)); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1) + 1e-6; return k0 * (k0 - 1) / k1
def box(P, c, h, r): q = np.abs(P - v3(*c)) - v3(*h) + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def chain(P, pts, rs, k): return melt([rod(P, pts[i], pts[i + 1], rs[i], rs[i + 1]) for i in range(len(pts) - 1)], k)
def wave(P, f, s): p = np.random.default_rng(s).uniform(0, 6.28, 3); return (np.sin(P[..., 0] * f + p[0]) * np.sin(P[..., 1] * f * 1.13 + p[1]) * np.sin(P[..., 2] * f * .91 + p[2])).astype(F)
def rough(P, s): return .5 * wave(P, 9, s) + .3 * wave(P[..., [1, 2, 0]], 21, s + 1) + .2 * wave(P[..., [2, 0, 1]], 47, s + 2)
def spin(P, c, axis, a): c = v3(*c); q = P - c; i, j = [(1, 2), (2, 0), (0, 1)][axis]; o = q.copy(); C, Z = np.cos(a), np.sin(a); o[..., i] = q[..., i] * C + q[..., j] * Z; o[..., j] = -q[..., i] * Z + q[..., j] * C; return o + c


def rib(P):
    a = np.linspace(-1.95, 1.34, 25); at = lambda t: (.84 * np.sin(t) + .02, .96 * np.cos(t) - .34, .16 * np.cos(t * 1.2)); n = len(a); Q = P * v3(1, 1, .50)
    pts = [np.array(at(t)) * (1, 1, .50) for t in a]; rs = [.062 + .030 * np.sin(np.clip(i / (n - 1) * 1.15, 0, 1) * 3.14) for i in range(n)]; bar = chain(Q, pts, rs, .02)
    inner = np.hypot((P[..., 0] - .02) / .84, (P[..., 1] + .34) / .96); bar = smax(bar, -(np.hypot((inner - .99) * .88, P[..., 2] - .22) - .040), .02)                              # the groove along its lower edge
    h = np.array(at(a[0])); knob = melt([ball(P, (h[0] + .13, h[1] - .125, .0), (.115, .095, .12)), rod(P, (h[0] + .10, h[1] - .10, .0), (h[0] - .01, h[1] + .04, .02), .056, .070), ball(P, (h[0] - .075, h[1] + .05, .05), (.070, .090, .08))], .045)
    d = smin(bar, knob, .05); e = np.array(at(a[-1])); cut = (P - v3(*e)) @ v3(.30, -.94, .1) + .06 + .055 * np.sin(P[..., 2] * 24 + P[..., 0] * 9) + .035 * np.sin(P[..., 0] * 41 + 1) + .02 * np.sin(P[..., 2] * 60)
    return smax(d, np.where(P[..., 0] > .3, cut, -1), .012)


def phalanx(P, a, b, r, last=False):
    a, b = v3(*a), v3(*b); ab = b - a; L = float(np.linalg.norm(ab)); u = ab / L; side = v3(-u[1], u[0], 0); side /= np.linalg.norm(side); up = np.cross(u, side); q = P - a; t = np.clip((q @ u) / L, 0, 1); x, z = q @ side, q @ up
    along = q @ u; w = r * (.64 + .30 * np.abs(2 * t - .96) ** 2.2); shaft = np.hypot(np.hypot(x, z * 1.18), np.maximum(np.maximum(-along, along - L), 0)) - w
    g = np.stack([along - r * .55, x, z], -1); foot = ball(g, (0, 0, 0), (r * .74, r * 1.06, r * .94)); foot = smax(foot, -(np.linalg.norm(g - v3(-r * 1.75, 0, r * .1), axis=-1) - r * 1.42), .02)
    if last: tuft = np.linalg.norm(np.stack([(along - L) / .80, x / 1.15, z / .55], -1), axis=-1) * .55 - r * .55; return melt([shaft * .9 + .014, foot, tuft], .05)
    e = b - u * r * .40; return melt([shaft, foot, ball(P, e + side * r * .44, r * .58), ball(P, e - side * r * .44, r * .58)], .04)
def finger(P):
    return np.minimum.reduce([phalanx(P, (-.72, .90, .0), (-.17, .10, .14), .150), phalanx(P, (-.115, -.005, .15), (.27, -.50, .10), .122), phalanx(P, (.345, -.585, .085), (.66, -.93, -.06), .100, True)])


def vertebra(P):
    q = P - v3(0, -.40, 0); e = np.hypot(q[..., 0] / .44, q[..., 1] / .33) + .05 * np.cos(2 * np.arctan2(q[..., 1], q[..., 0]) * 1.5 + .6); flat = (e - 1) * .40; z = np.abs(P[..., 2] + .04) - .24; body = np.minimum(np.maximum(flat, z), 0) + np.hypot(np.maximum(flat, 0), np.maximum(z, 0)) - .045
    body = smax(body, -(np.linalg.norm((P - v3(0, -.40, .97)) / v3(1.1, .84, 1), axis=-1) - .735), .05); waist = body + .05 * np.clip(1 - np.abs(P[..., 2] + .04) / .22, 0, 1) ** .6
    r = np.hypot(P[..., 0], (P[..., 1] - .10) * 1.08); ring = np.hypot(np.maximum(np.abs(r - .285) - .045, 0), np.maximum(np.abs(P[..., 2] - .02) - .10, 0)) - .06
    parts = [waist, ring]
    for s in (-1, 1): parts += [rod(P, (s * .27, .14, .06), (s * .72, .33 + s * .03, .12), .125, .080), ball(spin(P, (s * .78, .37, .13), 2, s * .7), (s * .78, .37, .13), (.105, .15, .12)), ball(P, (s * .31, .12, .20), (.15, .085, .055)), rod(P, (s * .22, .32, .06), (s * .10, .46, .10), .10, .10)]
    parts += [rod(P, (0, .40, .10), (0, .88, .20), .105, .052), rod(P, (0, .42, .20), (0, .90, .24), .045, .035), ball(P, (0, .92, .22), (.075, .075, .07))]
    return melt(parts, .055)


def jaw(P):                                             # here y is the height of the bone and z runs from the ears to the chin
    t = np.linspace(-1.32, 1.32, 23); arc = np.stack([.60 * np.sin(t) * (1 + .03 * np.cos(2 * t)), .74 * np.cos(t) - .16], -1).astype(F); X = P[..., [0, 2]]; best = np.full(P.shape[:-1], 9., F); u = np.zeros_like(best)
    for i in range(len(arc) - 1): a, ab = arc[i], arc[i + 1] - arc[i]; k = np.clip(((X - a) @ ab) / (ab @ ab), 0, 1); d = np.linalg.norm(X - a - k[..., None] * ab, axis=-1); m = d < best; best = np.where(m, d, best); u = np.where(m, (i + k) / (len(arc) - 1), u)
    s = np.abs(2 * u - 1); hi = .165 + .03 * (1 - s); y0 = .30 - .05 * s ** 2; body = np.hypot(np.maximum(best - (.045 + .02 * s), 0), np.maximum(np.abs(P[..., 1] - y0) - hi, 0)) - .05; parts = [body, ball(P, (0, .42, .63), (.17, .085, .075))]
    for k in (-1, 1): q = spin(P, (k * .60, .10, -.10), 0, -.22); parts += [box(q, (k * .605, -.03, -.16), (.052, .36, .175), .05), rod(q, (k * .60, -.30, -.02), (k * .575, -.56, .02), .062, .036), rod(q, (k * .605, -.30, -.30), (k * .615, -.50, -.33), .066, .06), ball(q, (k * .60, -.555, -.33), (.115, .065, .065))]
    bone = melt(parts, .05); teeth = []
    for i, a in enumerate(np.linspace(-1.12, 1.12, 14)):
        if i in (3, 8, 12): continue
        f = abs(i - 6.5); c = (.585 * np.sin(a), .085 if f > 3 else .055 if f < 2 else .035, .72 * np.cos(a) - .16); r = .062 if f > 4 else .050 if f > 3 else .042; q = spin(P, c, 1, -a); teeth.append(smax(box(q, c, (r, .10 if f < 3 else .085, r * (.62 if f < 2 else .9)), .024), -(np.abs(q[..., 0] - c[0]) * 8 + 9 * (q[..., 1] - c[1] + .10)) * .08 if f > 3 else np.full_like(best, -9.), .01))
    return np.minimum(bone, np.minimum.reduce(teeth))


def blade(P):
    k = v3(-.62, -.72, .50, -.60, -.30, .96).reshape(3, 2); P = P + v3(0, .07, 0); d = np.full(P.shape[:-1], -9., F); x, y = P[..., 0], P[..., 1]
    for i in range(3): a, b = k[i], k[(i + 1) % 3]; e = b - a; o = ((x - a[0]) * e[1] - (y - a[1]) * e[0]) / np.hypot(*e); d = smax(d, o + [.02, .12, -.05][i] * (1 - ((x - a[0]) * e[0] + (y - a[1]) * e[1]) * 2 / (e @ e) + 0 * x) ** 2 * [1, -1, 1][i], .05)
    d = smax(d, y - .84 + (x + .30) ** 2 * 2, .10)
    bend = .16 * np.cos((x + .2) * 2.1) * np.cos((y - .1) * 1.5) - .10; z = np.abs(P[..., 2] + bend) - .012; plate = np.minimum(np.maximum(d, z), 0) + np.hypot(np.maximum(d, 0), np.maximum(z, 0)) - .026
    out = lambda a, b: -(.16 * np.cos((a + .2) * 2.1) * np.cos((b - .1) * 1.5) - .10); on = lambda a, b, h=0: (a, b, out(a, b) + h); edge = lambda l, r: chain(P, [on(*p) for p in l], [r] * len(l), .03)
    side = edge([(.46, -.44), (.26, -.06), (.02, .38), (-.28, .92)], .052); back = edge([(-.60, -.68), (-.60, -.2), (-.50, .3), (-.32, .90)], .036); top = edge([(-.58, -.70), (-.1, -.70), (.30, -.64)], .030)
    ridge = chain(P, [on(-.58, -.36, .02), on(-.25, -.42, .08), on(.10, -.52, .17), on(.42, -.66, .26), (.66, -.80, .30), (.80, -.78, .27)], [.030, .038, .046, .060, .080, .070], .04); wall = chain(P, [on(-.4, -.39, .02), on(-.1, -.46, .06), on(.24, -.58, .12)], [.03, .045, .06], .04)
    cup = smax(ball(P, (.56, -.44, .05), (.115, .20, .135)), -ball(P, (.72, -.44, .07), (.115, .17, .12)), .02); hook = chain(P, [(.42, -.66, .06), (.50, -.84, .12), (.64, -.90, .20)], [.065, .06, .05], .04)
    return melt([plate, side, back, top, ridge, wall, cup, hook], .05)


def stirrup(P):                                         # y is its height, the plate under it is seen from above
    a = np.linspace(-1, 1, 21); legs = [(.50 * np.sign(t) * abs(t) ** .62, -.42 + 1.02 * abs(t) ** 1.55, .02) for t in a]; bow = chain(P, legs, [.082 + .018 * abs(t) for t in a], .02)
    plate = (np.hypot(P[..., 0] / .72, P[..., 2] / .30) - 1) * .30; h = np.abs(P[..., 1] - .66) - .035; plate = np.minimum(np.maximum(plate, h), 0) + np.hypot(np.maximum(plate, 0), np.maximum(h, 0)) - .045
    head = smax(melt([rod(P, (0, -.44, .02), (.02, -.66, .02), .115, .095), ball(P, (.025, -.80, .02), (.165, .13, .15))], .06), -ball(P, (.03, -.955, .06), (.12, .09, .11)), .02)
    return melt([bow, plate, head], .06)


def shin(P):                                            # charred at both ends: they are eaten away
    b = chain(P, [(-.52, -.80, 0), (-.30, -.34, .05), (.02, .14, .06), (.40, .74, 0)], [.150, .098, .088, .115], .06); head = melt([ball(P, (-.63, -.82, .02), (.19, .15, .18)), ball(P, (-.43, -.90, .0), (.17, .13, .17))], .06); foot = melt([ball(P, (.42, .82, .0), (.16, .13, .15)), ball(P, (.55, .84, .05), (.09, .15, .09))], .05)
    d = melt([b, head, foot], .08); d = smax(d, -(rod(P, (-.40, -.62, .24), (.10, .22, .22), .06, .03)), .05); eat = .05 * np.clip(np.abs(P[..., 1]) - .55, 0, 1) * 3 * (np.sin(P[..., 0] * 31) * np.sin(P[..., 1] * 27 + 1) + .6 * np.sin(P[..., 2] * 33)); return (d + eat) * .85


def skull(P):
    d = melt([ball(P, (0, -.30, -.10), (.54, .50, .60)), ball(P, (0, .18, .22), (.40, .34, .34)), rod(P, (-.42, .10, .20), (-.20, .20, .46), .09, .08), rod(P, (.42, .10, .20), (.20, .20, .46), .09, .08), box(P, (0, .46, .32), (.24, .14, .16), .08)], .09); d = smin(d, chain(P, [(-.42, -.12, .42), (-.20, -.17, .56), (0, -.12, .57), (.20, -.17, .56), (.42, -.12, .42)], [.045, .05, .04, .05, .045], .03), .05)
    for s in (-1, 1): d = smax(d, -ball(P, (s * .205, .06, .58), (.150, .155, .42)), .02)
    d = smax(d, -melt([rod(P, (0, .20, .62), (-.05, .30, .60), .035, .055), rod(P, (0, .20, .62), (.05, .30, .60), .035, .055)], .02), .02); teeth = []
    for i, a in enumerate(np.linspace(-1.0, 1.0, 8)):
        if i in (1, 6): continue
        c = (.235 * np.sin(a), .64, .27 + .22 * np.cos(a)); teeth.append(box(spin(P, c, 1, -a), c, (.034, .085, .03), .02))
    return np.minimum(d, np.minimum.reduce(teeth)) * .9


def sternum(P):
    top = melt([box(P, (0, -.62, 0), (.30, .19, .085), .08), ball(P, (-.30, -.72, 0), (.13, .12, .10)), ball(P, (.30, -.72, 0), (.13, .12, .10))], .08); top = smax(top, -ball(P, (0, -.90, 0), (.15, .12, .3)), .04); body = box(P, (0, .08, .02), (.165, .50, .07), .065); tip = rod(P, (0, .56, .02), (.03, .92, -.03), .085, .035); d = melt([top, body, tip], .05)
    ribs = [rod(P, (s * .15, y, .02), (s * (.44 - .04 * i), y - .09 + .05 * i, -.06), .062, .050 - .004 * i) for s in (-1, 1) for i, y in enumerate((-.34, -.10, .14, .37)) if (s, i) != (1, 2)]; return melt([d] + ribs, .045)


def heel(P):
    d = melt([ball(P, (-.40, .10, 0), (.40, .42, .30)), box(P, (.10, -.02, .0), (.42, .22, .20), .15), ball(P, (.52, .02, .04), (.24, .26, .24)), rod(P, (-.02, -.26, .10), (.22, -.36, .20), .15, .11)], .11); d = smax(d, -ball(P, (.72, .0, .16), (.16, .20, .22)), .03); d = smax(d, -rod(P, (-.05, .36, .30), (.36, .24, .32), .10, .07), .05); d = smax(d, -ball(P, (.02, -.48, .22), (.22, .13, .20)), .03); return d * .9


def tooth(P):
    crown = melt([box(P, (0, -.40, 0), (.36, .24, .30), .15)] + [ball(P, (x, -.66, z), (.19, .10, .17)) for x, z in ((-.18, .14), (.19, .12), (-.17, -.14), (.18, -.14))], .10); crown = smax(crown, -ball(P, (0, -.76, .02), (.09, .10, .14)), .05)
    neck = box(P, (0, -.10, 0), (.27, .12, .21), .13); a = chain(P, [(-.17, .0, .03), (-.27, .42, .05), (-.20, .90, .02)], [.150, .115, .035], .05); b = chain(P, [(.17, .0, .03), (.29, .38, .03), (.33, .78, -.02)], [.150, .110, .035], .05); return melt([crown, neck, a, b], .06)


def hip(P):
    wing = ball(spin(P, (-.10, -.44, 0), 2, .3), (-.10, -.44, 0), (.60, .44, .16)); wing = smax(wing, -ball(P, (-.14, -.46, .34), (.50, .36, .27)), .04); rim = chain(P, [(-.66, -.36, .02), (-.50, -.74, .04), (-.10, -.90, .04), (.30, -.76, .06), (.48, -.46, .10)], [.055, .07, .075, .07, .06], .04)
    ring = np.hypot(np.hypot((P[..., 0] - .12) / .30, (P[..., 1] - .52) / .27) * .285 - .285, P[..., 2] * .8) - .092; cup = smax(ball(P, (.22, .06, .10), (.27, .27, .22)), -ball(P, (.27, .06, .30), (.175, .175, .19)), .03); foot = ball(P, (-.08, .84, .0), (.20, .12, .13)); return melt([wing, rim, ring, cup, foot], .07) * .85


def tail(P):
    at = [(-.24, -.62, 0, .29), (-.12, -.30, .07, .245), (.01, -.01, .10, .20), (.12, .24, .08, .160), (.19, .44, .02, .125), (.20, .61, -.05, .092)]; out = []
    for i, (x, y, z, r) in enumerate(at):
        q = spin(P, (x, y, z), 2, -.46 + .10 * i); out.append(smax(box(q, (x, y, z), (r * 1.02, r * .60, r * .70), r * .40), -ball(q, (x, y, z + r * .95), (r * .55, r * .24, r * .42)), .02))
        if i < 3: out[-1] = smin(out[-1], np.minimum(rod(q, (x - r * .8, y, z), (x - r * 1.55, y - r * .34, z), r * .28, r * .13), rod(q, (x + r * .8, y, z), (x + r * 1.55, y - r * .34, z), r * .28, r * .13)), .04)
    return melt(out, .022)


def hand(P):
    d = []
    for i, (x, ang, l, y) in enumerate(((-.36, -.34, .80, .16), (-.13, -.11, .96, .08), (.10, .10, .90, .10), (.32, .32, .72, .18))):
        u = np.array([np.sin(ang), -np.cos(ang)]); a = np.array([x * .62, .56]); b = np.array([x, y]); r = .066 - .003 * i; d.append(phalanx(P, (*a, .02), (*b, .07), r * 1.12)); c = b + u * .035; z = .08
        for j, (k, last) in enumerate(((.45, False), (.30, False), (.21, True))): e = c + u * l * k; d.append(phalanx(P, (*c, z), (*e, z - .03 - .06 * j), r * (1 - .13 * j), last)); c = e + u * .03; z -= .03 + .06 * j
    d += [phalanx(P, (-.26, .66, .06), (-.52, .38, .14), .076), phalanx(P, (-.545, .345, .14), (-.72, .06, .12), .064), phalanx(P, (-.735, .03, .11), (-.80, -.17, .06), .052, True)]
    d += [ball(P, (x, y, .02), (.095, .085, .085)) for x, y in ((-.20, .74), (-.05, .69), (.10, .70), (.22, .76), (-.10, .87), (.09, .88))]; return np.minimum.reduce(d) * .9


# shape, then how it is turned: round what looks at it, forward, to the side; how large; what is worn off
BONE = {'tear': (rib, .10, -.42, .10, 1.0), 'thread': (finger, .04, -.30, 0, 1.0), 'noon': (vertebra, .20, -.16, .16, 1.0), 'rubbed': (jaw, -.05, -.42, -.70, .98), 'cloth': (blade, -.10, -.20, -.22, .90), 'hush': (stirrup, .16, -.42, -.40, .98),
        'flame': (shin, -.06, -.14, .20, .96), 'pyre': (skull, .10, -.12, .46, 1.08), 'wave': (sternum, .12, -.16, .24, 1.0), 'step': (heel, -.10, -.22, .22, 1.02), 'leech': (tooth, .14, -.30, .34, 1.0), 'double': (hip, -.06, -.10, -.22, .96), 'knot': (tail, 0, -.12, .20, 1.0), 'hands': (hand, .04, -.10, .16, .98)}


def field(n, cells, seed): r = np.random.default_rng(seed).normal(0, 1, (cells + 3, cells + 3)).astype(F); return cv2.resize(r, (n, n), interpolation=cv2.INTER_CUBIC) * .5


def strokes(n, lit, seed, long=15, wide=1.25):
    """Scratches that follow the shape: noise drawn out along the way in which the surface turns least. 0..1, evenly spread, so that a tone can be read off it."""
    N = lit.shape[0]; gx = [cv2.Sobel(n[..., i], cv2.CV_32F, 1, 0, ksize=3) for i in range(3)]; gy = [cv2.Sobel(n[..., i], cv2.CV_32F, 0, 1, ksize=3) for i in range(3)]; B = lambda v: cv2.GaussianBlur(v, (0, 0), 7)
    a, b, c = B(sum(g * g for g in gx)), B(sum(x * y for x, y in zip(gx, gy))), B(sum(g * g for g in gy)); th = .5 * np.arctan2(2 * b, a - c) + np.pi / 2; dx, dy = np.cos(th).astype(F), np.sin(th).astype(F)
    seed_ = cv2.GaussianBlur(np.random.default_rng(seed).normal(0, 1, (N, N)).astype(F), (0, 0), wide); Y, X = np.mgrid[0:N, 0:N].astype(F); total = seed_.copy()
    for way in (1, -1):
        x, y, ux, uy = X.copy(), Y.copy(), dx * way, dy * way
        for _ in range(long):
            x += ux; y += uy; vx, vy = cv2.remap(dx, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), cv2.remap(dy, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); s = np.where(vx * ux + vy * uy < 0, -1, 1); ux, uy = vx * s, vy * s
            total += cv2.remap(seed_, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    o = np.argsort(total.ravel()); r = np.empty(N * N, F); r[o] = np.linspace(0, 1, N * N, dtype=F); return r.reshape(N, N)


def bone(id, seed, N=S):
    """Tone 0..255 and silhouette 0..1, N by N."""
    f, turn, tilt, yaw, size = BONE[id]; c, s, C, Z, k, w = np.cos(turn), np.sin(turn), np.cos(tilt), np.sin(tilt), np.cos(yaw), np.sin(yaw)
    R = (np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, C, Z], [0, -Z, C]]) @ np.array([[k, 0, w], [0, 1, 0], [-w, 0, k]])).astype(F)                   # from the picture to the bone
    y, x = np.mgrid[0:N, 0:N].astype(F) / N * 2.1 - 1.05; x, y = x.ravel() / size, y.ravel() / size; d = np.full(N * N, 1.5, F); live = np.arange(N * N); hit = np.zeros(N * N, bool)
    at = lambda X, Y, D: np.stack([X, Y, D], -1) @ R.T if False else np.stack([X, Y, D], -1).dot(R.T)
    skin = lambda P: f(P) + .0045 * rough(P, seed)
    for _ in range(80):
        e = f(at(x[live], y[live], d[live])); on = e < .003; hit[live[on]] = True; d[live] -= np.where(on, 0, e * .8); live = live[~on & (d[live] > -1.5)]
        if not len(live): break
    i = np.nonzero(hit)[0]; X, Y, D = x[i], y[i], d[i]; h = .0045; g = np.stack([skin(at(X + h, Y, D)) - skin(at(X - h, Y, D)), skin(at(X, Y + h, D)) - skin(at(X, Y - h, D)), skin(at(X, Y, D + h)) - skin(at(X, Y, D - h))], -1); g /= np.linalg.norm(g, axis=-1, keepdims=True) + 1e-6
    P = at(X, Y, D); nw = g.dot(R.T); ao = np.ones(len(i), F)
    for step in (.05, .12, .24): ao -= np.clip(step - f(P + nw * step), 0, 1) / step * .30
    L = v3(-.60, -.62, .50); L /= np.linalg.norm(L); sh = np.ones(len(i), F); lw = L.dot(R.T); t = np.full(len(i), .05, F)
    for _ in range(16): e = f(P + lw * t[:, None]); sh = np.minimum(sh, np.clip(9 * e / t, 0, 1)); t += np.clip(e, .025, .16)
    dif = np.clip(g @ L, 0, 1) * (.25 + .75 * sh); r = 2 * g[:, 2:3] * g - v3(0, 0, 1); soft = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1) ** 1.5
    A = v3(-.55, -.70, .46); A /= np.linalg.norm(A); B = v3(.80, .30, .10); B /= np.linalg.norm(B); shine = soft(r @ A, .74, 1.02) * (.35 + .65 * sh); edge = soft(r @ B, .70, .99); rim = np.clip(1 - g[:, 2], 0, 1) ** 2.2
    tone = (.05 + .30 * dif + .86 * shine + .34 * edge + .16 * rim) * np.clip(ao, .12, 1); full = lambda v, z=0.: (lambda o: (o.__setitem__(i, v), o)[1])(np.full(N * N, z, F)).reshape(N, N)
    T, n = full(tone), np.stack([full(g[:, j]) for j in range(3)], -1); m = full(1.); far = np.where(m > 0, full(D), -1.6); s_ = strokes(n + rng_soft(N, seed) * .02, T, seed)
    q = np.abs(full(wave(P, 5, seed + 5) + .5 * wave(P, 11, seed + 6)) - .16); crack = np.clip(1 - q / .012, 0, 1) * m * (field(N, 7, seed + 8) > .1); pits = np.clip((field(N, 110, seed + 9) - .62) * 5, 0, 1) * np.clip(field(N, 6, seed + 10) * 3, 0, 1)
    T = T * (1 + .28 * field(N, 34, seed + 7)) * (1 - .8 * crack) * (1 - .85 * pits); T = np.where(T > .55, .55 + (T - .55) * .62, T); fine = np.clip((T * 1.22 - s_) * 3.2 + .42, 0, 1); out = 15 + 235 * (.40 * np.clip(T, 0, 1) + .60 * fine * np.clip(.30 + T * 1.1, 0, 1))
    step = np.clip((cv2.dilate(far, np.ones((3, 3), F)) - far) * 9 - .5, 0, 1); inner = cv2.erode(m, np.ones((3, 3), F)); out = out * (1 - .85 * step * inner)                     # what is in front stands clear of what is behind it
    line = np.clip(m - cv2.erode(m, np.ones((3, 3), F)), 0, 1) * np.clip(.35 - (n[..., 0] * .7 + n[..., 1] * .7), .12, 1); out = np.maximum(out, 190 * cv2.GaussianBlur(line, (0, 0), .7))          # a thin line of light round it, or a black thing on black would have no shape
    return np.clip(out, 0, 255).astype(F), np.clip(cv2.GaussianBlur(m, (0, 0), .8), 0, 1)


def rng_soft(N, seed): return np.stack([field(N, 9, seed + j) for j in range(3)], -1)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../public/assets/ui')
    for k, id in enumerate(BONE):
        t, m = bone(id, 300 + k * 11); im = Image.fromarray(np.uint8(t * m)).resize((288, 288), Image.LANCZOS); o = Image.new('RGB', (288, 720)); o.paste(im, (0, 36)); p = f'{out}/large/bone_{id}.webp'; o.save(p, quality=84, method=6); print(p, os.path.getsize(p))


if __name__ == '__main__': main()
