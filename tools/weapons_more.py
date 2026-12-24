"""What people made to kill with, and four things that nobody made: the arms that were not there at first.

python3 tools/weapons_more.py OUT_DIR      writes arms.glb and adds its numbers to weapons.json

Same space as weapons.glb: the fist at the origin, the weapon towards +Y, its edge towards +X. Same way of cutting as weapons_poor.py, another page: good iron, oiled wood, leather, brass, and the black."""
import io, json, os, sys
import numpy as np
from PIL import Image
import weapons_poor as wp
from chars_glb import Writer, norm
from weapons_poor import Thing, line, nib
from wear_build import fbm, noise

S = 512
ROWS = dict(wood=(.005, .145), leather=(.155, .245), iron=(.255, .425), edge=(.435, .555), brass=(.565, .635), black=(.645, .815), shine=(.825, .995))
ROWS['rust'] = ROWS['iron']
wp.ROWS = ROWS
lin = lambda *c: np.array(c, float)
STEEL = ROWS['edge']


def page():
    v, u = np.mgrid[0:S, 0:S] / S; a = u * 2 * np.pi; at = lambda r, k, z=0.0: np.stack([np.cos(a) * r, np.sin(a) * r, v * k + z], 2); out = np.zeros((S, S, 3))
    big, small = fbm(at(.8, 6), 3.0, 4), noise(at(9, 60), 6.0, 5); grain = noise(at(.9, 70), 4.0, 1) * .6 + noise(at(2.2, 160, 3), 3.0, 2) * .4; pits = np.clip(noise(at(6, 44), 5.0, 6) * 1.6 - .6, 0, 1); scratch = noise(at(.5, 190), 6.0, 9)
    wood = lin(.150, .098, .058) * (1 + .40 * grain + .25 * big)[..., None]
    turns = np.abs(((u * 34 + (v - .155) * 14) % 1) - .5) * 2; leather = lin(.085, .055, .038) * (.35 + .9 * turns ** .5)[..., None] * (1 + .25 * small + .2 * big)[..., None]
    iron = lin(.115, .113, .108) * (1 + .28 * big + .16 * small + .10 * scratch)[..., None] * (1 - .5 * pits)[..., None]; iron = iron + (lin(.10, .052, .028) - iron) * (.4 * np.clip(fbm(at(2, 9), 4.0, 12) * 1.6 - .2, 0, 1))[..., None]
    edge = lin(.31, .31, .295) * (1 + .12 * small + .20 * scratch)[..., None] * (1 - .25 * pits)[..., None]
    brass = lin(.255, .175, .070) * (1 + .3 * big + .15 * small)[..., None] * (1 - .5 * pits)[..., None]
    vein = np.exp(-(np.abs(fbm(at(1.1, 9), 3.4, 21)) / .035) ** 2); black = lin(.010, .011, .014) * (1 + .5 * big)[..., None] + lin(.045, .05, .058) * vein[..., None]
    shine = lin(.030, .033, .040) * (1 + .4 * scratch)[..., None] + lin(.16, .17, .18) * (np.clip((v - .925) / .07, 0, 1) ** 2)[..., None]
    for n, c in (('wood', wood), ('leather', leather), ('iron', iron), ('edge', edge), ('brass', brass), ('black', black), ('shine', shine)): m = (v >= ROWS[n][0] - .004) & (v < ROWS[n][1] + .004); out[m] = c[m]
    return np.clip(out, .003, 1)


# ---- parts
def grip(t, lo, hi, r=.0155, row='leather'): y = np.linspace(lo, hi, 6); t.tube(line(*[(0, q) for q in y]), r * np.array([.92, 1.02, 1.06, 1.04, .98, .9]), row, 8, wob=.03)
def ball(t, y, r, row='iron', flat=1.0): k = np.linspace(-1, 1, 7); t.tube(line(*[(0, y + r * q) for q in k]), r * np.sqrt(np.maximum(1 - k * k, .04)), row, 9, flat=flat)
def cross(t, y, half, r=.0085, droop=0., row='iron'): x = np.linspace(-1, 1, 7); t.tube(np.column_stack([x * half, y + droop * x * x, 0 * x]), r * np.array([1.35, 1, .95, 1.25, .95, 1, 1.35]), row, 6, flat=.9)
def haft(t, lo, hi, r=.0165, row='wood', bend=.006): y = np.linspace(lo, hi, 11); t.tube(np.column_stack([bend * np.sin(y * 3.3), y, bend * np.sin(y * 2.4 + .7)]) * [1, 1, 1], r + .0008 * np.sin(y * 9), row, 8, wob=.04, seed=3); t.tube(line((bend * np.sin(lo * 3.3), lo - .006), (bend * np.sin(lo * 3.3), lo + .045)), [r * 1.15, r * 1.2], 'iron', 8)
def cut(t, ys, half, thick=.0088, row='iron', side=(1, 1), bevel=.55, mid=None):
    """a straight blade: half its width at each height, on both sides"""
    ys, half = np.asarray(ys, float), np.asarray(half, float); m = np.column_stack([np.zeros_like(ys) if mid is None else mid, ys, 0 * ys])
    for x in (-1, 1): t.strip(m, m + np.column_stack([x * half * side[x > 0], 0 * ys, 0 * ys]), thick, u0=.15 * x, bevel=bevel, row=row, two=True)
def nums(length, blade, radius, second, edge, y, **o): return dict(length=length, blade=blade, radius=radius, second=second, edge=edge, y=y, **o)


def short():
    t = Thing(); grip(t, -.055, .05); ball(t, -.075, .021); cross(t, .062, .062); y = np.linspace(.07, .585, 12); cut(t, y, np.interp(y, [.07, .3, .48, .585], [.026, .0255, .021, .001]) - nib(np.random.default_rng(1), 12, .003, 2)); return t, nums(.68, [.075, .58], .022, None, 'both', [-.095, .585])
def great():
    t = Thing(); grip(t, -.235, .055, .0165); ball(t, -.262, .027); cross(t, .072, .145, .0105, .012); t.tube(line((0, .08), (0, .20)), [.013, .012], 'leather', 8, flat=.6); y = np.linspace(.085, 1.17, 16); cut(t, y, np.interp(y, [.085, .2, .23, .9, 1.08, 1.17], [.017, .017, .031, .027, .021, .001]) - nib(np.random.default_rng(2), 16, .004, 4) * (y > .3), .0105); return t, nums(1.46, [.2, 1.165], .025, [0, -.17, 0], 'both', [-.29, 1.17])
def falchion():
    t = Thing(); grip(t, -.06, .05); t.tube(line((.012, -.088), (0, -.078), (0, -.058)), [.010, .019, .015], 'iron', 7); cross(t, .062, .055, .009, -.01); n = 13; y = np.linspace(.07, .69, n); back = np.column_stack([-.018 - .004 * np.sin(y * 4), y, 0 * y]); w = np.interp(y, [.07, .3, .52, .62, .69], [.036, .043, .062, .052, .004]) - nib(np.random.default_rng(3), n, .005, 3); t.strip(back, back + w[:, None] * [1, 0, 0], .0092, bevel=.35, row='iron'); return t, nums(.78, [.09, .67], .028, None, 'x+', [-.09, .69], x=.018)
def estoc():
    t = Thing(); grip(t, -.145, .055); ball(t, -.168, .023, flat=.8); cross(t, .068, .098, .008); t.tube(line((.0, .068, -.03), (.0, .085, 0), (.0, .068, .03)), .006, 'iron', 6); y = np.linspace(.08, 1.05, 10); t.tube(np.column_stack([0 * y, y, 0 * y]), np.interp(y, [.08, .8, 1.05], [.0155, .0095, .0012]), 'edge', 4, spin=np.pi / 4); return t, nums(1.24, [.1, 1.045], .02, [0, -.11, 0], 'both', [-.19, 1.05])
def mace():
    t = Thing(); haft(t, -.16, .53, .0145); grip(t, -.13, .05, .0175); ball(t, .60, .035)
    for i in range(7):
        a = i / 7 * 2 * np.pi; d = np.array([np.cos(a), 0, np.sin(a)]); y = np.linspace(.525, .69, 6); w = np.array([.026, .052, .066, .062, .046, .024]); p = np.array([0, 1, 0]) * y[:, None] + d * .012; q = np.cross(d, [0, 1, 0]) * .0055
        V = np.concatenate([p + q, p - q, p + d * w[:, None]]); f = [x for j in range(5) for x in ((j, 12 + j, j + 1), (j + 1, 12 + j, 13 + j), (6 + j, 7 + j, 12 + j), (7 + j, 13 + j, 12 + j))]; uv = np.column_stack([np.tile(y, 3), np.r_[np.full(12, .3), np.full(6, .47)]]); t.add(V, uv, f)
    t.tube(line((0, .69), (0, .735)), [.012, .002], 'iron', 6); return t, nums(.9, [.52, .70], .045, [0, -.1, 0], 'both', [-.165, .735])
def hammer():
    t = Thing(); haft(t, -.27, .73, .0165); t.tube(line((0, .62), (0, .75)), [.024, .024], 'iron', 6); t.tube(line((.02, .69), (.075, .69), (.08, .69), (.115, .69)), [.019, .021, .033, .034], 'iron', 6); t.tube(line((.112, .69), (.121, .69)), [.034, .028], 'edge', 6); t.tube(line((-.018, .69), (-.07, .685), (-.135, .655)), [.019, .014, .002], 'iron', 5); t.tube(line((0, .745), (0, .82)), [.011, .0015], 'edge', 5); return t, nums(1.08, [.62, .755], .045, [0, -.18, 0], 'both', [-.276, .82], x=.06)
def pick():
    t = Thing(); haft(t, -.19, .57, .015); t.tube(line((0, .49), (0, .585)), [.021, .022], 'iron', 6); t.tube(line((.0, .54), (.07, .545), (.15, .52), (.205, .462), n=9), np.linspace(.0175, .0015, 9), 'iron', 5); t.tube(line((-.01, .54), (-.055, .54), (-.06, .54)), [.017, .022, .018], 'iron', 6); return t, nums(.78, [.44, .575], .04, [0, -.12, 0], 'x+', [-.196, .59], x=.12)
def axehead(t, y, reach, up, down, rows=('iron',), thick=.02):
    n = 9; k = np.linspace(-1, 1, n); inner = np.column_stack([.012 + 0 * k, y + k * .032, 0 * k]); outer = np.column_stack([reach - .030 * k * k - .012 * np.maximum(-k, 0) ** 2 * (down > .1), y + np.where(k > 0, k * up, k * down), 0 * k]); t.strip(inner, outer, np.full(n, thick), bevel=.32, row=rows[0], two=True); t.tube(line((0, y - .042), (0, y + .042)), [.0235, .0235], rows[0], 8)
def bearded():
    t = Thing(); haft(t, -.27, .75, .0165, bend=.01); axehead(t, .67, .165, .07, .17); return t, nums(1.07, [.51, .74], .035, [0, -.17, 0], 'x+', [-.276, .76], x=.155)
def leafhead(t, y0, y1, w, row='iron', neck=.013): t.tube(line((0, y0 - .13), (0, y0 - .02), (0, y0 + .03)), [.0195, .0165, neck], row, 8); y = np.linspace(y0, y1, 11); s = (y - y0) / (y1 - y0); cut(t, y, w * np.interp(s, [0, .12, .32, .7, 1], [.25, .75, 1, .62, .01]), .015, row)
def boar():
    t = Thing(); haft(t, -.70, .86, .0185); leafhead(t, .90, 1.24, .043); t.tube(line((-.105, .845), (-.05, .83), (0, .828), (.05, .83), (.105, .845)), [.003, .0085, .0095, .0085, .003], 'iron', 6); return t, nums(1.94, [.9, 1.235], .04, [0, -.42, 0], 'both', [-.706, 1.24])
def halberd():
    t = Thing(); haft(t, -.78, .92, .0175); axehead(t, .86, .175, .085, .10); t.tube(line((-.012, .86), (-.08, .865), (-.145, .835)), [.017, .012, .0015], 'iron', 5); y = np.linspace(.90, 1.22, 7); cut(t, y, np.interp(y, [.9, .96, 1.22], [.010, .018, .001]), .012); return t, nums(2.0, [.76, .945], .04, [0, -.44, 0], 'x+', [-.786, 1.22], x=.165)
def glaive():
    t = Thing(); haft(t, -.74, .76, .0175); t.tube(line((0, .66), (0, .78)), [.0215, .0195], 'iron', 8); n = 13; y = np.linspace(.76, 1.26, n); s = (y - .76) / .5; back = np.column_stack([-.014 - .030 * s ** 2.5 + .012 * s, y, 0 * y]); w = np.interp(s, [0, .12, .5, .8, 1], [.028, .046, .058, .050, .002]) - nib(np.random.default_rng(8), n, .005, 3); t.strip(back, back + w[:, None] * [1, 0, 0], .0095, bevel=.38); return t, nums(2.0, [.8, 1.24], .035, [0, -.42, 0], 'x+', [-.746, 1.26], x=.025)
def stiletto():
    t = Thing(); grip(t, -.05, .045, .0125); ball(t, -.066, .0155); cross(t, .054, .034, .006); y = np.linspace(.06, .37, 6); t.tube(np.column_stack([0 * y, y, 0 * y]), np.interp(y, [.06, .37], [.0105, .0008]), 'edge', 3); return t, nums(.45, [.065, .34], .018, None, 'both', [-.082, .37])
def longknife():
    t = Thing(); grip(t, -.065, .055, .0145, 'wood'); t.tube(line((.010, -.072), (0, -.064)), [.012, .0155], 'wood', 7); n = 11; y = np.linspace(.058, .40, n); back = np.column_stack([-.014 + 0 * y, y, 0 * y]); w = np.interp(y, [.058, .28, .40], [.034, .036, .001]) - nib(np.random.default_rng(5), n, .003, 3); t.strip(back, back + w[:, None] * [1, 0, 0], .0065, bevel=.4); return t, nums(.48, [.075, .34], .02, None, 'x+', [-.08, .40], x=.008)

# ---- what the Void has left. Nothing in it is quite straight: it was poured, or it grew
def glass():
    t = Thing(); grip(t, -.10, .055, .0145, 'black'); t.tube(line((.006, -.145), (-.008, -.12), (0, -.098)), [.002, .013, .015], 'black', 5); t.tube(line((-.082, .112), (-.045, .078), (0, .062), (.05, .07), (.098, .045)), [.0015, .008, .013, .008, .0015], 'black', 5); n = 15; y = np.linspace(.066, .94, n); r = np.random.default_rng(14); m = .010 * np.sin(y * 7.5) * np.clip((y - .1) * 3, 0, 1)
    h = np.interp(y, [.066, .2, .55, .8, .94], [.024, .031, .026, .028, .001]); cut(t, y, h * r.uniform(.72, 1.15, n), .013, 'black', mid=m, bevel=.7); return t, nums(1.08, [.09, .93], .023, [0, -.085, 0], 'both', [-.146, .94])
def splinter():
    t = Thing(); grip(t, -.07, .05, .013, 'leather'); y = np.linspace(.04, .40, 9); p = np.column_stack([.014 * np.sin(y * 13), y, 0 * y]); t.tube(p, np.interp(y, [.04, .1, .3, .4], [.012, .019, .011, .0008]), 'shine', 5, wob=.12, seed=5, flat=.62); t.tube(line((.012, .12), (.045, .17), (.052, .215)), [.008, .005, .0008], 'shine', 4); t.tube(line((0, -.066), (.004, -.09)), [.013, .004], 'black', 5); return t, nums(.47, [.07, .34], .018, None, 'both', [-.092, .40])
def hollow():
    t = Thing(); haft(t, -.76, .80, .0165, 'black', .012); t.tube(line((0, .72), (0, .83)), [.021, .015], 'leather', 8)
    for x in (-1, 1): t.tube(line((0, .81, 0), (x * .042, .88, 0), (x * .052, .98, 0), (x * .030, 1.12, 0), (x * .004, 1.27, 0), n=11), np.interp(np.linspace(0, 1, 11), [0, .4, 1], [.013, .0125, .0012]), 'shine', 5, flat=.6)
    return t, nums(2.04, [.86, 1.265], .04, [0, -.44, 0], 'both', [-.766, 1.27])
def blackaxe():
    t = Thing(); haft(t, -.27, .77, .0165, 'black', .014); axehead(t, .66, .205, .13, .115, ('black',), .026); t.tube(line((-.012, .665), (-.06, .70), (-.10, .775)), [.016, .010, .001], 'black', 5); t.tube(line((-.01, .64), (-.05, .60), (-.07, .55)), [.012, .007, .001], 'black', 5); return t, nums(1.09, [.55, .79], .04, [0, -.17, 0], 'x+', [-.276, .79], x=.185)

# ---- what was made to be looked at, by somebody who had the time
def disc(t, y, r, thick, row='iron', x=0.): t.tube(np.array([[x, y, -thick], [x, y, -thick * .55], [x, y, thick * .55], [x, y, thick]]), [r * .72, r, r, r * .72], row, 14)
def curl(t, y, half, drop, r=.0095, row='iron', flare=1.7, k=2): x = np.linspace(-1, 1, 13); t.tube(np.column_stack([x * half, y + drop * np.abs(x) ** k, 0 * x]), r * (1 + (flare - 1) * np.abs(x) ** 5), row, 6, flat=.85)
def knight():
    """the one a man leans on: long, narrow, its guard bent towards the point"""
    t = Thing(); grip(t, -.205, .055, .0155); [t.tube(line((0, y - .006), (0, y + .006)), [.0185, .0185], 'brass', 8) for y in (-.205, -.075, .052)]; disc(t, -.250, .040, .017); disc(t, -.250, .019, .0215, 'brass'); curl(t, .070, .160, .040, .0100, flare=1.9); t.tube(line((0, .058), (0, .070), (0, .088)), [.020, .024, .017], 'iron', 4, spin=np.pi / 4); y = np.linspace(.085, 1.13, 15); cut(t, y, np.interp(y, [.085, .20, .9, 1.05, 1.13], [.029, .0275, .0205, .0165, .001]), .0125, bevel=.62); return t, nums(1.42, [.11, 1.125], .025, [0, -.15, 0], 'both', [-.292, 1.13])
def flame():
    t = Thing(); grip(t, -.270, .055, .0165); [t.tube(line((0, y - .010), (0, y + .010)), [.020, .020], 'brass', 7) for y in (-.265, -.11, .050)]; ball(t, -.300, .030, 'brass'); curl(t, .075, .175, .030, .0115, flare=1.6); [t.tube(line((s * .150, .096, 0), (s * .185, .125, 0), (s * .170, .155, 0)), [.010, .007, .002], 'iron', 6) for s in (-1, 1)]
    for s in (-1, 1): t.strip(np.array([[s * .010, .215, 0], [s * .010, .245, 0], [s * .010, .275, 0]]), np.array([[s * .040, .262, 0], [s * .074, .300, 0], [s * .030, .286, 0]]), .009, bevel=.4, row='iron', two=True)
    y = np.linspace(.085, 1.24, 47); k = np.clip((y - .27) / .1, 0, 1) * np.clip((1.24 - y) / .12, 0, 1); cut(t, y, np.interp(y, [.085, .26, .30, 1.0, 1.15, 1.24], [.020, .020, .034, .030, .024, .001]), .0115, mid=.0135 * k * np.sin((y - .27) * 2 * np.pi / .118), bevel=.6); return t, nums(1.55, [.28, 1.23], .028, [0, -.19, 0], 'both', [-.332, 1.24])
def headsman():
    """it has no point: it was never meant to go through anybody"""
    t = Thing(); grip(t, -.215, .055, .0165); t.tube(line((0, -.262), (0, -.250), (0, -.228), (0, -.214)), [.012, .029, .029, .014], 'iron', 6); cross(t, .068, .118, .0115); y = np.array([.08, .12, .30, .60, .85, .955, .985, .995]); h = np.array([.030, .034, .036, .040, .044, .046, .038, .020]); cut(t, y, h, .0115, bevel=.42)
    for z in (-1, 1): [t.tube(np.array([[x, q, z * .0040], [x, q, z * .0072]]), [.0085, .0085], 'black', 8) for x, q in ((0, .915), (-.018, .880), (.018, .880))]; t.strip(np.array([[0, .13, z * .0045], [0, .50, z * .0045]]), np.array([[.0075, .13, z * .0045], [.0055, .50, z * .0045]]), .0040, row='black', bevel=.5, two=True); t.strip(np.array([[0, .13, z * .0045], [0, .50, z * .0045]]), np.array([[-.0075, .13, z * .0045], [-.0055, .50, z * .0045]]), .0040, row='black', bevel=.5, two=True)
    return t, nums(1.26, [.10, .985], .036, [0, -.15, 0], 'both', [-.264, .995])
def moonaxe():
    """a blade as long as an arm, held to its haft by two rings"""
    t = Thing(); haft(t, -.40, .80, .0175); grip(t, -.22, .06, .0195); n = 19; k = np.linspace(0, 1, n); y = .36 + .72 * k; out = .060 + .135 * np.sin(np.pi * np.clip(k * .93 + .02, 0, 1)) ** .75 - .040 * k ** 6; inner = .030 + .030 * np.sin(np.pi * k) + np.where(k > .72, .10 * (k - .72) / .28, 0); inner = np.minimum(inner, out - .016 * (1 - k) ** .5 - .001); t.strip(np.column_stack([inner, y, 0 * y]), np.column_stack([out, y, 0 * y]), .013, bevel=.30, two=True)
    for q in (.455, .745): t.tube(line((0, q - .030), (0, q + .030)), [.0245, .0245], 'iron', 8); t.tube(np.array([[.012, q, 0], [.066, q, 0]]), [.0155, .011], 'iron', 6)
    t.tube(line((0, .80), (0, .84), (0, .90)), [.020, .016, .002], 'iron', 6); return t, nums(1.5, [.40, 1.03], .04, [0, -.20, 0], 'x+', [-.406, 1.08], x=.165)
def star():
    t = Thing(); haft(t, -.30, .60, .0165); grip(t, -.27, .05, .0185); [t.tube(line((0, y - .012), (0, y + .012)), [.022, .022], 'brass', 8) for y in (.30, .52)]; c = np.array([0, .665, 0]); ball(t, .665, .066)
    for i in range(20): y = 1 - 2 * (i + .5) / 20; a = i * 2.39996; d = np.array([np.cos(a) * np.sqrt(1 - y * y), y, np.sin(a) * np.sqrt(1 - y * y)]); (y < -.85) or t.tube(np.array([c + d * .058, c + d * .118]), [.0155, .0010], 'edge', 4)
    return t, nums(1.08, [.57, .76], .075, [0, -.19, 0], 'both', [-.306, .785])
def hook():
    """a sword that goes round a shield, and comes back"""
    t = Thing(); grip(t, -.070, .05, .0155); t.tube(line((.030, -.108), (.012, -.090), (0, -.066)), [.006, .014, .017], 'brass', 7); disc(t, .060, .034, .010, 'brass'); n = 25; k = np.linspace(0, 1, n); mx = .004 - .165 * np.sin(np.pi * np.clip((k - .12) / .88, 0, 1)) ** 1.15 + .120 * np.clip((k - .55) / .45, 0, 1) ** 1.6; my = .066 + .74 * k - .055 * np.clip((k - .75) / .25, 0, 1) ** 2; m = np.column_stack([mx, my, 0 * k]); g = np.gradient(m, axis=0); g /= np.linalg.norm(g, axis=1)[:, None]; nrm = np.column_stack([g[:, 1], -g[:, 0], 0 * k]); w = np.interp(k, [0, .15, .55, .85, 1], [.030, .036, .042, .030, .002]); t.strip(m - nrm * w[:, None] * .5, m + nrm * w[:, None] * .5, .0100, bevel=.42, two=True); return t, nums(.96, [.10, .74], .035, None, 'both', [-.110, .80], x=-.07)
def partisan():
    t = Thing(); haft(t, -.74, .84, .0180); t.tube(line((0, .70), (0, .86)), [.0225, .0195], 'brass', 8); [t.tube(line((0, y - .010), (0, y + .010)), [.0265, .0265], 'brass', 8) for y in (.71, .80)]; y = np.linspace(.85, 1.33, 15); cut(t, y, np.interp(y, [.85, .90, .96, 1.10, 1.25, 1.33], [.022, .052, .060, .040, .021, .001]), .015, bevel=.55)
    for s in (-1, 1): a = line((s * .020, .862, 0), (s * .075, .872, 0), (s * .118, .925, 0), (s * .122, .995, 0), n=9); b = line((s * .020, .905, 0), (s * .062, .925, 0), (s * .092, .960, 0), (s * .1215, .997, 0), n=9); t.strip(b, a, .012, bevel=.45, two=True)
    for i in range(12): a = i * np.pi / 6; d = np.array([np.cos(a), 0, np.sin(a)]); t.tube(line(tuple(d * .020 + [0, .700, 0]), tuple(d * .038 + [0, .645, 0]), tuple(d * .030 + [0, .575 - .02 * (i % 3), 0])), [.008, .009, .003], 'leather', 4)
    return t, nums(2.08, [.88, 1.32], .045, [0, -.44, 0], 'both', [-.746, 1.33])
def thorn():
    """it grew the way a bramble does"""
    t = Thing(); grip(t, -.205, .055, .0150, 'black'); t.tube(line((.016, -.285), (-.012, -.245), (0, -.200)), [.001, .015, .017], 'shine', 5); r = np.random.default_rng(31)
    for s, a, b in ((-1, .165, .105), (1, .135, .150)): t.tube(line((0, .062, 0), (s * a * .5, .066, 0), (s * a, .066 + b * .5, 0), (s * a * .93, .066 + b, 0), n=9), np.linspace(.015, .0012, 9), 'black', 5, wob=.12, seed=4)
    n = 21; y = np.linspace(.070, 1.14, n); m = .016 * np.sin(y * 6.2 + .5) * np.clip((y - .1) * 3, 0, 1); h = np.interp(y, [.07, .16, .5, .9, 1.14], [.022, .034, .029, .024, .001]) * r.uniform(.8, 1.12, n); cut(t, y, h, .0140, 'black', mid=m, bevel=.66)
    for i, (q, s, l) in enumerate(((.24, -1, .115), (.36, 1, .100), (.47, -1, .085), (.60, 1, .095), (.72, -1, .070), (.84, 1, .060))): x = np.interp(q, y, m); o = np.array([x + s * .016, q, 0]); t.strip(np.array([o - [0, .030, 0], o + [s * l * .30, .018, 0], o + [s * l * .62, l * .75, 0]]), np.array([o + [0, .034, 0], o + [s * l * .22, .052, 0], o + [s * l * .63, l * .77, 0]]), [.012, .009, .002], bevel=.5, row='shine', two=True)
    return t, nums(1.44, [.10, 1.13], .032, [0, -.15, 0], 'both', [-.286, 1.14])
def reaper():
    """the moon when there is almost nothing left of it, at the end of a stick"""
    t = Thing(); q = np.linspace(-.76, .93, 15); t.tube(np.column_stack([.030 * np.sin(q * 2.3), q, .010 * np.sin(q * 4)]), .0165 + .003 * np.sin(q * 21), 'black', 7, wob=.14, seed=6); x0 = .030 * np.sin(.90 * 2.3)
    n = 23; k = np.linspace(0, 1, n); a = np.radians(118 - 128 * k); c = np.array([.115, .560, 0]); R = .385; m = c + np.column_stack([R * np.cos(a) * 1.18, R * np.sin(a), 0 * a]); inn = c + np.array([.0, -.030, 0]) + np.column_stack([(R - np.interp(k, [0, .15, .5, .85, 1], [.060, .098, .090, .050, .002])) * np.cos(a) * 1.18, (R - np.interp(k, [0, .15, .5, .85, 1], [.030, .068, .060, .022, -.030])) * np.sin(a), 0 * a]); inn[-1] = m[-1] + [-.001, .001, 0]; t.strip(m, inn, np.linspace(.020, .006, n), bevel=.45, row='black')
    for i, (j, l) in enumerate(((3, .11), (7, .14), (11, .10), (15, .07))): d = norm(m[j] - c); g = norm(m[j] - m[j + 1]); t.tube(line(tuple(m[j] - d * .01), tuple(m[j] + d * l * .45 + g * l * .15), tuple(m[j] + d * l * .8 + g * l * .6), n=5), [.013, .011, .008, .004, .0008], 'shine', 4, flat=.6)
    t.tube(line((x0, .86), (x0 - .055, .90), (x0 - .10, .99)), [.018, .011, .001], 'shine', 5); return t, nums(1.72, [.86, .92], .045, [0, -.44, 0], 'x+', [-.766, 1.05], x=.04, line=[.035, .90, .48, .855])



MAKE = dict(courte=short, espadon=great, fauchon=falchion, estoc=estoc, masse=mace, marteau=hammer, pic=pick, barbue=bearded, epieu=boar, hallebarde=halberd, vouge=glaive, stylet=stiletto, coutelas=longknife, obsidienne=glass, echarde=splinter, aiguillon=hollow, couperet=blackaxe,
            longue=knight, flamberge=flame, bourreau=headsman, bardiche=moonaxe, etoile=star, crochue=hook, pertuisane=partisan, epine=thorn, moisson=reaper)
VOID = ('obsidienne', 'echarde', 'aiguillon', 'couperet', 'epine', 'moisson')


def main():
    out = sys.argv[1]; im = page(); s = np.where(im <= .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055); b = io.BytesIO(); Image.fromarray((s * 255 + .5).astype(np.uint8)).save(b, 'WEBP', quality=84)
    w = Writer('the-veil arms'); j = w.j; j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']; all_ = {}
    for k, f in MAKE.items():
        ROWS['edge'] = ROWS['shine'] if k in VOID else STEEL; t, d = f(); P, N, U, F = t.done()
        a = dict(POSITION=w.acc(P.astype(np.float32), 'VEC3', 34962, minmax=True), NORMAL=w.acc(np.round(N * 127).astype(np.int8), 'VEC3', 34962, normalized=True), TEXCOORD_0=w.acc(U.astype(np.float32), 'VEC2', 34962))
        j['meshes'].append(dict(name=k, primitives=[dict(attributes=a, indices=w.acc(F.astype(np.uint16).ravel(), 'SCALAR', 34963), material=0)])); j['nodes'].append(dict(name=k, mesh=len(j['meshes']) - 1)); all_[k] = d; print('%-11s %4d faces  y %.2f..%.2f  x %.2f..%.2f' % (k, len(F), P[:, 1].min(), P[:, 1].max(), P[:, 0].min(), P[:, 0].max()))
    ROWS['edge'] = STEEL; j['scenes'] = [dict(nodes=list(range(len(MAKE))))]; i = w.image(b.getvalue(), 'image/webp', 'arms'); j['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=33071)]; j['textures'] = [dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=i)))]; j['materials'] = [dict(name='arms', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=.3, roughnessFactor=.6))]
    w.write(os.path.join(out, 'arms.glb')); f = os.path.join(out, 'weapons.json'); J = json.load(open(f)); J.update(all_); json.dump(J, open(f, 'w'), separators=(',', ':')); print('arms.glb %.0f KB' % (os.path.getsize(os.path.join(out, 'arms.glb')) / 1024))


if __name__ == '__main__': main()
