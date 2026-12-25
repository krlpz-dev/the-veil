"""Thirty more arms: what people made with what they had, what smiths made, and seven that have a name of their own.

python3 tools/weapons_hundred.py public/assets/weapons      writes armoury.glb and adds its numbers to weapons.json

Cut like those of weapons_more.py, out of the same page: the fist at the origin, the weapon towards +Y, its edge towards +X."""
import io, json, os, sys
import numpy as np
from PIL import Image
import weapons_more as wm
from chars_glb import Writer
from weapons_more import STEEL, axehead, ball, cross, curl, cut, disc, grip, haft, leafhead, nums, page
from weapons_poor import Thing, line, nib

rnd = np.random.default_rng
def back(t, y, w, thick=.009, x=-.016, lean=None, bevel=.38, row='iron'):
    """a blade with one edge: its back at x, w wide at each height"""
    b = np.column_stack([np.full_like(y, x) if lean is None else lean, y, 0 * y]); t.strip(b, b + w[:, None] * [1, 0, 0], thick, bevel=bevel, row=row)
def rings(t, ys, r, row='iron', h=.010): [t.tube(line((0, y - h), (0, y + h)), [r, r], row, 8) for y in ys]
def block(t, x0, x1, y, r, row='iron', sides=6): t.tube(line((x0, y), (x1, y)), [r, r], row, sides)


# ---- made with what there was
def stake():
    t = Thing(); haft(t, -.50, .86, .0185, bend=.002); y = np.linspace(.84, 1.14, 6); t.tube(np.column_stack([.014 * np.sin(y * 3.3), y, 0 * y]), np.interp(y, [.84, 1.14], [.0185, .0012]), 'black', 7); grip(t, -.05, .06, .0205); return t, nums(1.64, [.82, 1.13], .03, [0, -.32, 0], 'both', [-.506, 1.14])
def femur():
    t = Thing(); y = np.linspace(-.15, .56, 12); t.tube(np.column_stack([.010 * np.sin(y * 4), y, 0 * y]), .019 + .012 * np.clip(np.abs(y - .18) / .38, 0, 1) ** 2, 'bone', 8, wob=.05); grip(t, -.10, .06, .0235)
    for x in (-1, 1): t.tube(line((x * .012, .55), (x * .030, .59), (x * .034, .635), (x * .022, .665)), [.026, .036, .035, .016], 'bone', 8)
    ball(t, -.165, .030, 'bone'); return t, nums(.83, [.42, .65], .055, [0, -.1, 0], 'both', [-.195, .667])
def kitchen():
    t = Thing(); grip(t, -.06, .052, .0135, 'wood'); n = 9; y = np.linspace(.055, .335, n); back(t, y, np.interp(y, [.055, .22, .335], [.044, .034, .001]) - nib(rnd(41), n, .002, 2), .0055, -.012); return t, nums(.4, [.07, .3], .018, None, 'x+', [-.065, .335], x=.012)
def poker():
    t = Thing(); t.tube(line((0, -.08), (0, .85), n=14), .0085, 'iron', 6, wob=.05); t.tube(line((0, .84), (0, .93)), [.0085, .001], 'iron', 5); t.tube(line((0, .77), (.035, .795), (.062, .775), (.066, .735)), [.008, .0075, .006, .001], 'iron', 5); a = np.linspace(0, 2 * np.pi, 11); t.tube(np.column_stack([.024 * np.sin(a), -.103 + .024 * np.cos(a), 0 * a]), .0062, 'iron', 6); grip(t, -.07, .05, .0125); return t, nums(1.06, [.16, .92], .022, [0, -.05, 0], 'both', [-.133, .93])
def mallet():
    t = Thing(); haft(t, -.17, .60, .0165); t.tube(line((-.115, .60), (-.10, .60), (.10, .60), (.115, .60)), [.062, .070, .070, .062], 'wood', 10); [block(t, x - .012, x + .012, .60, .0735, 'iron', 10) for x in (-.08, .08)]; return t, nums(.87, [.54, .655], .06, [0, -.12, 0], 'both', [-.176, .67])
def gaff():
    t = Thing(); haft(t, -.72, .90, .0165); t.tube(line((0, .86), (0, .96)), [.021, .017], 'iron', 7); t.tube(line((0, .95), (0, 1.05), (0, 1.15)), [.014, .012, .001], 'iron', 5); t.tube(line((0, .93), (.045, .945), (.082, .925), (.090, .870), (.080, .835)), [.013, .012, .010, .007, .001], 'iron', 5); return t, nums(1.87, [.88, 1.14], .035, [0, -.42, 0], 'both', [-.726, 1.15])
def pole():
    t = Thing(); haft(t, -.80, .92, .0195, bend=.002); [t.tube(line((0, a), (0, b)), [.0225, .0225], 'iron', 8) for a, b in ((.80, .945), (-.82, -.72), (.60, .625))]; grip(t, -.42, -.28, .0212); grip(t, -.07, .07, .0212); return t, nums(1.77, [.62, .94], .03, [0, -.36, 0], 'both', [-.82, .945])
def cleaver():
    t = Thing(); grip(t, -.07, .07, .0165, 'wood'); t.tube(line((0, .06), (0, .14)), [.011, .012], 'iron', 6); n = 8; y = np.linspace(.13, .43, n); back(t, y, np.interp(y, [.13, .16, .40, .43], [.060, .112, .122, .108]) - nib(rnd(43), n, .004, 3), .0085, -.022, bevel=.25); return t, nums(.51, [.17, .41], .03, None, 'x+', [-.076, .43], x=.075)

# ---- made by a smith
def bastard():
    t = Thing(); grip(t, -.155, .055, .0155); rings(t, (-.045,), .0178, 'iron', .006); disc(t, -.190, .031, .015); cross(t, .066, .122, .0092); y = np.linspace(.078, 1.02, 14); cut(t, y, np.interp(y, [.078, .7, .93, 1.02], [.0275, .023, .017, .001]) - nib(rnd(44), 14, .003, 3), .0110, bevel=.6); return t, nums(1.24, [.1, 1.01], .024, [0, -.11, 0], 'both', [-.222, 1.02])
def dane():
    t = Thing(); haft(t, -.44, .94, .0165, bend=.008); axehead(t, .85, .205, .125, .125, thick=.016); return t, nums(1.45, [.74, .965], .035, [0, -.24, 0], 'x+', [-.446, .985], x=.185)
def beak():
    t = Thing(); haft(t, -.66, .88, .0180); rings(t, (.70,), .0225); t.tube(line((0, .74), (0, .90)), [.025, .025], 'iron', 6); t.tube(line((.02, .84), (.060, .84), (.064, .84), (.100, .84)), [.018, .019, .029, .031], 'iron', 6); t.tube(line((-.018, .84), (-.07, .842), (-.13, .820), (-.165, .775)), [.019, .016, .011, .001], 'iron', 5); y = np.linspace(.89, 1.12, 5); t.tube(np.column_stack([0 * y, y, 0 * y]), np.interp(y, [.89, 1.12], [.013, .001]), 'edge', 4); return t, nums(1.78, [.76, 1.0], .045, [0, -.38, 0], 'both', [-.666, 1.12], x=.03)
def rondel():
    t = Thing(); grip(t, -.05, .045, .0125, 'wood'); disc_ = lambda y, r: t.tube(line((0, y - .005), (0, y + .005)), [r, r], 'iron', 12); disc_(-.058, .030); disc_(.052, .030); y = np.linspace(.056, .385, 6); t.tube(np.column_stack([0 * y, y, 0 * y]), np.interp(y, [.056, .30, .385], [.0125, .0070, .0008]), 'edge', 4, flat=.8); return t, nums(.45, [.065, .37], .018, None, 'both', [-.063, .385])
def messer():
    t = Thing(); grip(t, -.135, .055, .0165, 'wood'); t.tube(line((.022, -.150), (0, -.138)), [.012, .018], 'iron', 6); cross(t, .062, .085, .0090); block(t, .010, .042, .076, .0085); n = 15; y = np.linspace(.07, .90, n); k = (y - .07) / .83; back(t, y, np.interp(k, [0, .5, .8, 1], [.040, .044, .050, .002]) - nib(rnd(46), n, .003, 3), .0100, lean=-.018 - .030 * k ** 2.4); return t, nums(1.06, [.09, .87], .028, [0, -.1, 0], 'x+', [-.16, .90], x=.008)
def billhook():
    t = Thing(); haft(t, -.74, .80, .0175); t.tube(line((0, .70), (0, .83)), [.0215, .0190], 'iron', 8); n = 11; y = np.linspace(.80, 1.08, n); back(t, y, np.interp(y, [.80, .84, 1.0, 1.08], [.030, .052, .046, .036]), .0110); t.tube(line((.010, 1.05), (.050, 1.10), (.100, 1.10), (.128, 1.045), (.118, 1.005)), [.017, .015, .012, .008, .001], 'iron', 5, flat=.6); y = np.linspace(1.05, 1.25, 5); cut(t, y, np.interp(y, [1.05, 1.25], [.016, .001]), .010); t.tube(line((-.014, .92), (-.055, .925), (-.090, .935)), [.011, .008, .001], 'iron', 5); return t, nums(1.99, [.82, 1.1], .04, [0, -.42, 0], 'x+', [-.746, 1.25], x=.035)
def parrying():
    t = Thing(); grip(t, -.055, .05, .0135); ball(t, -.074, .018); curl(t, .062, .100, .030, .0075, flare=1.5); a = np.linspace(-1.2, 1.2, 7); t.tube(np.column_stack([0 * a, .062 + .040 * np.cos(a) - .02, .042 * np.sin(a)]), .0055, 'iron', 6); y = np.linspace(.068, .46, 9); cut(t, y, np.interp(y, [.068, .11, .3, .46], [.017, .021, .0145, .001]), .0095, bevel=.7); return t, nums(.55, [.08, .44], .018, None, 'both', [-.092, .46])
def lansquenet():
    t = Thing(); grip(t, -.06, .05, .0165); t.tube(line((0, -.060), (0, -.080), (0, -.098)), [.014, .027, .024], 'iron', 7, flat=.7); a = np.linspace(-1, 1, 21) * np.pi * .93; t.tube(np.column_stack([.058 * np.sin(a) * np.sign(np.cos(a * .5) + 1), .068 + .024 * np.sin(a * 2), .0 * a + .012 * np.cos(a)]), .0085, 'iron', 6); n = 11; y = np.linspace(.075, .70, n); cut(t, y, np.interp(y, [.075, .60, .66, .70], [.032, .030, .022, .003]) - nib(rnd(48), n, .003, 3), .0105, bevel=.5); return t, nums(.8, [.09, .69], .028, None, 'both', [-.1, .70])

# ---- made to be looked at
def court():
    t = Thing(); grip(t, -.065, .045, .0135, 'black'); ball(t, -.086, .021, 'brass'); cross(t, .058, .085, .0065, .014, 'brass'); a = np.linspace(0, 1, 9); t.tube(np.column_stack([.050 * np.sin(np.pi * a), .055 - .130 * a, 0 * a]), .0050, 'brass', 6); disc(t, .066, .030, .006, 'brass'); y = np.linspace(.070, 1.02, 12); cut(t, y, np.interp(y, [.07, .2, .9, 1.02], [.015, .0140, .0095, .0008]), .0100, 'edge', bevel=.75); return t, nums(1.12, [.09, 1.01], .02, None, 'both', [-.107, 1.02])
def ivory():
    t = Thing(); grip(t, -.055, .045, .0145, 'bone'); ball(t, -.070, .0185, 'bone'); rings(t, (-.050, .047), .0162, 'brass', .005); curl(t, .058, .052, -.016, .0070, 'brass', 1.6); y = np.linspace(.064, .37, 9); cut(t, y, np.interp(y, [.064, .16, .30, .37], [.017, .0195, .012, .0008]), .0085, 'edge', bevel=.75); return t, nums(.46, [.075, .35], .018, None, 'both', [-.089, .37])
def engraved():
    t = Thing(); haft(t, -.24, .74, .0160, bend=.002); rings(t, (-.20, .10, .52, .60), .0190, 'brass', .007); grip(t, -.17, .07, .0178); axehead(t, .665, .150, .085, .105, thick=.019); t.tube(line((-.018, .665), (-.055, .668), (-.090, .665)), [.017, .013, .016], 'brass', 6)
    for z in (-1, 1): a = np.linspace(0, 2 * np.pi, 13); t.tube(np.column_stack([.072 + .022 * np.cos(a), .664 + .022 * np.sin(a), 0 * a + z * .0085]), .0026, 'brass', 4)
    t.tube(line((0, .735), (0, .765)), [.018, .006], 'brass', 7); return t, nums(1.02, [.56, .745], .035, [0, -.14, 0], 'x+', [-.246, .765], x=.135)
def procession():
    t = Thing(); haft(t, -.76, .86, .0165, bend=.002); rings(t, (.60, .70, .84), .0215, 'brass', .012); t.tube(line((0, .62), (0, .68)), [.0195, .0195], 'black', 8); ball(t, .885, .027, 'brass'); leafhead(t, .93, 1.33, .046, 'edge', .012)
    for z in (-1, 1): t.tube(line((0, .95, z * .009), (0, 1.22, z * .006)), [.0035, .0015], 'brass', 5)
    return t, nums(2.1, [.94, 1.32], .035, [0, -.44, 0], 'both', [-.766, 1.33])

# ---- made for whoever could lift them
def maul():
    t = Thing(); haft(t, -.30, .80, .0195, bend=.002); rings(t, (.60, .81), .0245, 'iron', .012); t.tube(line((-.125, .71), (-.110, .71), (.110, .71), (.125, .71)), [.056, .064, .064, .056], 'iron', 4, spin=np.pi / 4); grip(t, -.24, .06, .0212); return t, nums(1.15, [.64, .775], .065, [0, -.2, 0], 'both', [-.306, .822])
def siege():
    t = Thing(); grip(t, -.27, .055, .0180); ball(t, -.303, .034); rings(t, (-.262, -.10), .0205); cross(t, .076, .165, .0135); n = 17; y = np.linspace(.09, 1.22, n); cut(t, y, np.interp(y, [.09, .7, 1.08, 1.18, 1.22], [.046, .043, .040, .026, .003]) - nib(rnd(50), n, .005, 5), .0140, bevel=.45); return t, nums(1.56, [.12, 1.21], .042, [0, -.19, 0], 'both', [-.337, 1.22])
def rider():
    t = Thing(); y = np.linspace(-.72, 1.06, 13); t.tube(np.column_stack([0 * y, y, 0 * y]), np.interp(y, [-.72, -.14, -.10, .10, .14, 1.06], [.026, .029, .0165, .0165, .027, .0175]), 'wood', 9); disc_ = t.tube(line((0, .14), (0, .165), (0, .215)), [.066, .058, .030], 'iron', 12); t.tube(line((0, .96), (0, 1.09)), [.0225, .0190], 'iron', 8); y = np.linspace(1.08, 1.37, 7); t.tube(np.column_stack([0 * y, y, 0 * y]), np.interp(y, [1.08, 1.14, 1.37], [.016, .023, .001]), 'edge', 4); return t, nums(2.1, [1.06, 1.36], .03, [0, -.4, 0], 'both', [-.72, 1.37])

# ---- those that have a name
def furnace():
    """a long sword that has gone back to the fire: the edges are white, the middle has stayed black"""
    t = Thing(); grip(t, -.205, .055, .0160, 'black'); t.tube(line((0, -.285), (0, -.262), (0, -.232), (0, -.210)), [.018, .030, .026, .014], 'iron', 8); cross(t, .070, .140, .0120); n = 19; y = np.linspace(.084, 1.13, n); h = np.interp(y, [.084, .20, .85, 1.04, 1.13], [.030, .031, .026, .019, .001]) - nib(rnd(61), n, .003, 3); cut(t, y, h, .0125, 'black', bevel=.45)
    for z in (-1, 1): t.tube(line((0, .13, z * .0075), (0, .92, z * .0060)), [.0050, .0025], 'shine', 5)
    return t, nums(1.42, [.11, 1.12], .03, [0, -.15, 0], 'both', [-.288, 1.13])
def wyvern():
    """one tooth, as long as a forearm, and a grip tied round its root"""
    t = Thing(); k = np.linspace(0, 1, 13); p = np.column_stack([-.062 * k ** 2 + .006, .02 + .41 * k, 0 * k]); t.tube(p, .0235 * (1 - k ** 1.8) + .0008, 'bone', 7, flat=.62, wob=.03); t.strip((p + [.006, 0, 0])[2:], (p + np.column_stack([.0235 * (1 - k ** 1.8) + .0035, 0 * k, 0 * k]))[2:], .006, row='edge'); grip(t, -.075, .058, .0170, 'black'); rings(t, (.060, -.078), .0195, 'iron', .006); return t, nums(.52, [.075, .39], .022, None, 'both', [-.09, .43], x=-.02)
def drowned():
    t = Thing(); haft(t, -.74, .84, .0175, 'black', .012); rings(t, (.72, .78, .84), .0220, 'leather', .012); leafhead(t, .88, 1.31, .040, 'iron', .014); r = rnd(63)
    for x, y in ((.026, .95), (-.030, 1.02), (.018, 1.10)): t.tube(line((x, y, .004), (x, y, .013)), [.0095, .0050], 'bone', 6); t.tube(line((x * .8, y + .02, -.004), (x * .8, y + .02, -.012)), [.0085, .0045], 'bone', 6)
    return t, nums(2.05, [.9, 1.3], .035, [0, -.44, 0], 'both', [-.746, 1.31])
def winter():
    t = Thing(); haft(t, -.27, .78, .0170, 'bone', bend=.002); grip(t, -.20, .06, .0190, 'black'); axehead(t, .67, .190, .105, .145, ('shine',), .022); t.tube(line((-.018, .67), (-.050, .672)), [.021, .017], 'shine', 6); return t, nums(1.09, [.53, .765], .04, [0, -.17, 0], 'x+', [-.276, .786], x=.17)
def founder():
    """a hammer whose head is the clapper of a bell"""
    t = Thing(); haft(t, -.28, .72, .0175, bend=.002); rings(t, (.55, .60), .0225, 'brass', .008); t.tube(line((-.150, .69), (-.135, .69), (-.05, .69), (.03, .69), (.085, .69), (.135, .69), (.158, .69)), [.026, .032, .030, .034, .058, .060, .036], 'brass', 12); t.tube(line((0, .70), (0, .765)), [.024, .015], 'iron', 7); grip(t, -.22, .06, .0195); return t, nums(1.06, [.625, .755], .06, [0, -.18, 0], 'both', [-.286, .765], x=.05)
def widow():
    t = Thing(); grip(t, -.155, .055, .0140, 'black'); t.tube(line((0, -.215), (0, -.198), (0, -.160)), [.006, .017, .013], 'edge', 8); cross(t, .068, .110, .0065, row='edge'); a = np.linspace(0, 2 * np.pi, 13); t.tube(np.column_stack([.0 * a, .088 + .026 * np.sin(a), .028 * np.cos(a)]), .0040, 'edge', 5); y = np.linspace(.08, 1.16, 11); t.tube(np.column_stack([0 * y, y, 0 * y]), np.interp(y, [.08, .85, 1.16], [.0145, .0085, .0008]), 'edge', 4, spin=np.pi / 4); return t, nums(1.37, [.1, 1.15], .02, [0, -.11, 0], 'both', [-.221, 1.16])
def graveless():
    t = Thing(); grip(t, -.075, .055, .0155, 'bone'); rings(t, (-.072, .054), .0185, 'iron', .007); k = np.linspace(0, 1, 15); a = -.55 + 3.05 * k; c = np.column_stack([.118 - .118 * np.cos(a * .82 + .0), .15 + .155 * np.sin(a * .82), 0 * k]); c = c - c[0] + [0, .062, 0]; g = np.gradient(c, axis=0); g /= np.linalg.norm(g, axis=1)[:, None]; q = np.column_stack([g[:, 1], -g[:, 0], 0 * k]); w = np.interp(k, [0, .2, .7, 1], [.020, .034, .028, .001]); t.strip(c - q * (w * .45)[:, None], c + q * (w * .55)[:, None], .0085, bevel=.55, row='black'); return t, nums(.5, [.10, .345], .035, None, 'x+', [-.08, .40], x=.03)

# ---- what the camp and the park have kept (src/world/camp.js, src/world/domaine.js)
def bonesaw():
    t = Thing(); grip(t, -.075, .055, .0165, 'wood'); t.tube(line((0, .05), (0, .10)), [.012, .012], 'iron', 6); n = 21; y = np.linspace(.09, .66, n); tooth = np.where(np.arange(n) % 2, .010, 0); back(t, y, np.interp(y, [.09, .14, .55, .66], [.050, .066, .044, .012]) - tooth, .0060, -.022); return t, nums(.75, [.13, .64], .03, None, 'x+', [-.08, .66], x=.02)
def captain():
    t = Thing(); grip(t, -.165, .055, .0160, 'black'); ball(t, -.198, .030); rings(t, (-.052,), .0182, 'iron', .006); cross(t, .070, .132, .0105); y = np.linspace(.082, 1.05, 14); cut(t, y, np.interp(y, [.082, .7, .95, 1.05], [.030, .026, .019, .001]), .0120, bevel=.5); return t, nums(1.27, [.11, 1.04], .03, [0, -.11, 0], 'both', [-.228, 1.05])
def hanger():
    t = Thing(); grip(t, -.070, .050, .0140, 'black'); ball(t, -.090, .0200, 'brass'); cross(t, .060, .075, .0070, .010, 'brass'); y = np.linspace(.070, .80, 11); cut(t, y, np.interp(y, [.07, .5, .72, .80], [.0185, .0165, .012, .0008]), .0095, 'edge', bevel=.7); return t, nums(.91, [.09, .79], .022, None, 'both', [-.11, .80])


# ---- what the town, the forges and the abbey have kept (src/world/ville.js, src/world/forges.js)
def headsman():
    t = Thing(); haft(t, -.42, .98, .0205, bend=.003); rings(t, (.70, .92), .0250, 'iron', .012); axehead(t, .82, .290, .190, .230, thick=.024); t.tube(line((-.018, .82), (-.085, .82)), [.024, .020], 'iron', 6); grip(t, -.30, .06, .0225); return t, nums(1.42, [.63, 1.01], .045, [0, -.24, 0], 'x+', [-.426, .985], x=.26)
def sledge():
    """what the apprentice had in his hands: nobody was meant to lift it alone"""
    t = Thing(); haft(t, -.36, .92, .0230, bend=.003); rings(t, (.18, .44, .68), .0275, 'iron', .014); t.tube(line((-.190, .83), (-.165, .83), (-.06, .83), (.06, .83), (.165, .83), (.190, .83)), [.082, .098, .090, .090, .098, .082], 'iron', 4, spin=np.pi / 4); t.tube(line((0, .92), (0, .945)), [.030, .024], 'iron', 7); grip(t, -.30, .06, .0250); return t, nums(1.31, [.735, .925], .09, [0, -.24, 0], 'both', [-.366, .945])
def unfinished():
    t = Thing(); grip(t, -.135, .055, .0155); disc(t, -.170, .032, .017); cross(t, .068, .130, .0105); n = 16; y = np.linspace(.08, .99, n); cut(t, y, np.interp(y, [.08, .6, .88, .99], [.031, .028, .021, .002]) - nib(rnd(71), n, .004, 5), .0125, bevel=.35); return t, nums(1.19, [.1, .98], .028, [0, -.10, 0], 'both', [-.202, .99])
# The ten that the great hearth can put together again. Each of them had been broken in two: one still sees where.
def weld(t, y, w, z=.0085): [t.tube(line((-w, y - .012, s * z), (-w * .3, y + .010, s * z), (w * .3, y - .008, s * z), (w, y + .014, s * z)), [.0035, .0058, .0052, .0035], 'black', 5) for s in (-1, 1)]
def cinder():
    t = Thing(); grip(t, -.195, .055, .0158, 'black'); disc(t, -.232, .033, .016); cross(t, .070, .150, .0100, .018); n = 25; y = np.linspace(.083, 1.12, n); wave = .0050 * np.sin(np.arange(n) * np.pi * .62) * np.clip((1.05 - y) * 4, 0, 1); cut(t, y, np.interp(y, [.083, .8, 1.0, 1.12], [.029, .025, .018, .001]), .0120, 'black', bevel=.5, mid=wave); [t.tube(line((0, .12, z * .0070), (0, .95, z * .0055)), [.0045, .0022], 'shine', 5) for z in (-1, 1)]; weld(t, .50, .024); return t, nums(1.39, [.11, 1.11], .03, [0, -.14, 0], 'both', [-.248, 1.12])
def raised():
    t = Thing(); grip(t, -.165, .055, .0158); ball(t, -.200, .031, 'iron', .7); cross(t, .070, .135, .0105, .040); n = 15; y = np.linspace(.084, 1.02, n); cut(t, y, np.interp(y, [.084, .5, .85, 1.02], [.034, .031, .025, .001]) - nib(rnd(73), n, .003, 3), .0125, bevel=.5); weld(t, .47, .033, .0100); weld(t, .52, .032, .0095); return t, nums(1.25, [.11, 1.01], .032, [0, -.12, 0], 'both', [-.231, 1.02])
def hushed():
    t = Thing(); grip(t, -.062, .050, .0150, 'black'); t.tube(line((0, -.062), (0, -.078)), [.020, .024], 'black', 10); cross(t, .060, .048, .0075, row='black'); n = 11; y = np.linspace(.068, .56, n); cut(t, y, np.interp(y, [.068, .30, .44, .56], [.030, .036, .030, .001]), .0100, 'black', bevel=.72); weld(t, .27, .030, .0075); return t, nums(.64, [.08, .55], .034, None, 'both', [-.08, .56])
def restless():
    t = Thing(); grip(t, -.070, .052, .0140, 'black'); t.tube(line((.020, -.098), (.004, -.090), (0, -.070)), [.007, .017, .014], 'iron', 7); a = np.linspace(0, 1, 9); t.tube(np.column_stack([.054 * np.sin(np.pi * a), .058 - .140 * a, 0 * a]), .0060, 'iron', 6); cross(t, .062, .050, .0070); n = 16; k = np.linspace(0, 1, n); y = .07 + .83 * k; back(t, y, np.interp(k, [0, .6, .85, 1], [.032, .028, .022, .001]), .0090, lean=-.012 - .095 * k ** 2, bevel=.6); return t, nums(1.0, [.09, .88], .024, None, 'x+', [-.10, .90], x=.0)
def mother():
    t = Thing(); grip(t, -.285, .055, .0190); block(t, -.030, .030, -.318, .034, sides=4); rings(t, (-.274, -.12), .0215); t.tube(line((-.175, .078), (-.150, .078), (.150, .078), (.175, .078)), [.020, .016, .016, .020], 'iron', 4, spin=np.pi / 4); n = 17; y = np.linspace(.092, 1.26, n); cut(t, y, np.interp(y, [.092, .9, 1.14, 1.26], [.060, .058, .046, .004]) - nib(rnd(76), n, .004, 5), .0170, bevel=.3); weld(t, .62, .056, .0130); return t, nums(1.61, [.12, 1.25], .05, [0, -.20, 0], 'both', [-.352, 1.26])
def frost():
    t = Thing(); grip(t, -.085, .055, .0155, 'bone'); ball(t, -.108, .0250, 'iron', .7); cross(t, .066, .090, .0085); n = 13; y = np.linspace(.078, .90, n); cut(t, y, np.interp(y, [.078, .5, .76, .90], [.027, .024, .019, .001]), .0105, 'shine', bevel=.62); weld(t, .42, .025, .0080); return t, nums(1.03, [.1, .89], .026, None, 'both', [-.133, .90])
def judge():
    t = Thing(); grip(t, -.185, .055, .0165); t.tube(line((0, -.250), (0, -.232), (0, -.205), (0, -.190)), [.020, .031, .024, .015], 'iron', 9); cross(t, .069, .105, .0110); n = 15; y = np.linspace(.082, 1.00, n); w = np.interp(y, [.082, .6, .985, 1.0], [.038, .041, .044, .036]) - nib(rnd(78), n, .003, 3); cut(t, y, w, .0115, bevel=.7); [t.tube(line((0, .12, z * .0062), (0, .66, z * .0058)), [.0070, .0040], 'black', 5) for z in (-1, 1)]; weld(t, .78, .039, .0070); return t, nums(1.25, [.11, .995], .042, [0, -.13, 0], 'both', [-.262, 1.0])
def hour():
    t = Thing(); grip(t, -.145, .055, .0150, 'black'); a = np.linspace(0, 2 * np.pi, 13); t.tube(np.column_stack([.027 * np.sin(a), -.178 + .027 * np.cos(a), 0 * a]), .0070, 'iron', 6); cross(t, .069, .115, .0085)
    for x in (-1, 1): t.tube(np.column_stack([x * .045 + .021 * np.sin(a), .092 + .021 * np.cos(a), 0 * a]), .0045, 'iron', 6)
    y = np.linspace(.082, 1.01, 13); cut(t, y, np.interp(y, [.082, .7, .92, 1.01], [.026, .022, .016, .001]), .0112, bevel=.6)
    for i in range(12): [t.tube(line((-.009, .16 + i * .045, z * .0072), (.009, .16 + i * .045, z * .0072)), .0030, 'black', 5) for z in (-1, 1)]
    return t, nums(1.22, [.1, 1.0], .026, [0, -.10, 0], 'both', [-.212, 1.01])
def bodkin():
    t = Thing(); grip(t, -.185, .055, .0145, 'black'); ball(t, -.208, .022); cross(t, .067, .078, .0085, .014); y = np.linspace(.078, 1.20, 11); t.tube(np.column_stack([0 * y, y, 0 * y]), np.interp(y, [.078, .8, 1.20], [.0170, .0110, .0006]), 'edge', 4); t.tube(line((0, .30), (0, .33), (0, .36)), [.0160, .0190, .0150], 'iron', 7); return t, nums(1.43, [.1, 1.19], .022, [0, -.13, 0], None, [-.23, 1.20])
def cloven():
    t = Thing(); grip(t, -.062, .050, .0150, 'wood'); disc(t, -.084, .026, .014); cross(t, .061, .078, .0085); n = 9; y = np.linspace(.070, .43, n)
    for x in (-1, 1): m = x * np.interp(y, [.07, .12, .30, .43], [.010, .024, .018, .003]); cut(t, y, np.interp(y, [.07, .12, .34, .43], [.012, .015, .010, .001]), .0095, bevel=.7, mid=m)
    t.tube(line((0, .06), (0, .11)), [.014, .012], 'iron', 6); return t, nums(.54, [.08, .337], .036, None, 'both', [-.112, .43])


# How his hands want them, once they have been tried on him (tests/blade.test.js): the butt a little further from his elbow, the part that cuts a little nearer.
HANDS = dict(pieu=dict(y=[-.54, 1.14]), danoise=dict(y=[-.42, .975]), cavaliere=dict(blade=[.98, 1.3]), couteau=dict(blade=[.07, .335]), misericorde=dict(blade=[.065, .337]), ivoire=dict(blade=[.075, .337]))
MAKE = dict(pieu=stake, massue=femur, couteau=kitchen, tisonnier=poker, maillet=mallet, gaffe=gaff, baton=pole, tranchoir=cleaver, batarde=bastard, danoise=dane, corbin=beak, misericorde=rondel, messer=messer, guisarme=billhook, gauche=parrying, lansquenet=lansquenet,
            rapiere=court, ivoire=ivory, gravee=engraved, procession=procession, mailloche=maul, siege=siege, cavaliere=rider, fournaises=furnace, guivre=wyvern, noyes=drowned, hiver=winter, fondeur=founder, veuve=widow, tombes=graveless, scie=bonesaw, capitaine=captain, chasse=hanger,
            supplice=headsman, masse_apprenti=sledge, inachevee=unfinished, langue=cinder, relevee=raised, silence=hushed, sans_repos=restless, mere=mother, verglas=frost, juge=judge, heure=hour, alene=bodkin, fendu=cloven)
VOID = ('fournaises', 'langue', 'verglas', 'guivre', 'noyes', 'hiver', 'veuve', 'tombes')


def main():
    out = sys.argv[1]; im = page(); S = im.shape[0]; v = np.arange(S) / S; old = (v > .1455) & (v < .1545); im[old] = [.31, .285, .235]; wm.ROWS['bone'] = (.1475, .1525)       # a line of the page nobody used: bone
    s = np.where(im <= .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055); b = io.BytesIO(); Image.fromarray((s * 255 + .5).astype(np.uint8)).save(b, 'WEBP', quality=84)
    w = Writer('the-veil armoury'); j = w.j; j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']; all_ = {}
    for k, f in MAKE.items():
        wm.ROWS['edge'] = wm.ROWS['shine'] if k in VOID and k != 'veuve' else STEEL; t, d = f(); P, N, U, F = t.done(); d['y'] = [round(float(P[:, 1].min()), 3), round(float(P[:, 1].max()), 3)]
        a = dict(POSITION=w.acc(P.astype(np.float32), 'VEC3', 34962, minmax=True), NORMAL=w.acc(np.round(N * 127).astype(np.int8), 'VEC3', 34962, normalized=True), TEXCOORD_0=w.acc(U.astype(np.float32), 'VEC2', 34962))
        j['meshes'].append(dict(name=k, primitives=[dict(attributes=a, indices=w.acc(F.astype(np.uint16).ravel(), 'SCALAR', 34963), material=0)])); j['nodes'].append(dict(name=k, mesh=len(j['meshes']) - 1)); all_[k] = d; print('%-11s %4d faces  y %.2f..%.2f  x %.2f..%.2f' % (k, len(F), P[:, 1].min(), P[:, 1].max(), P[:, 0].min(), P[:, 0].max()))
    wm.ROWS['edge'] = STEEL; j['scenes'] = [dict(nodes=list(range(len(MAKE))))]; i = w.image(b.getvalue(), 'image/webp', 'armoury'); j['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=33071)]; j['textures'] = [dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=i)))]; j['materials'] = [dict(name='armoury', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=.3, roughnessFactor=.6))]
    w.write(os.path.join(out, 'armoury.glb')); f = os.path.join(out, 'weapons.json'); J = json.load(open(f)); [all_[k].update(v) for k, v in HANDS.items()]; J.update(all_); json.dump(J, open(f, 'w'), separators=(',', ':')); print('armoury.glb %.0f KB' % (os.path.getsize(os.path.join(out, 'armoury.glb')) / 1024))


if __name__ == '__main__': main()
