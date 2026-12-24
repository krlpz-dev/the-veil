#!/usr/bin/env python3
"""Engraves what was added after the painted sheets: arms, armour, jewels. Nobody painted these: they are the models of the game, or small ones made here, lit from the upper left and cut in lines as the others are.

    python3 tools/ui_more.py render CACHE_DIR [id ...]      needs Blender as a module (bpy); one grey picture for each thing, with its lines
    python3 tools/ui_more.py pack CACHE_DIR                 things.webp, arms.webp, things.json, and one plate or large picture each; dress.webp gets what goes on the man of the tomb

To be run after tools/ui_things.py. Nothing private goes in."""
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(HERE, '..', 'public', 'assets'); OUT = os.path.join(PUB, 'ui')
ARMS = ['courte', 'espadon', 'fauchon', 'estoc', 'masse', 'marteau', 'pic', 'barbue', 'epieu', 'hallebarde', 'vouge', 'stylet', 'coutelas', 'obsidienne', 'echarde', 'aiguillon', 'couperet', 'longue', 'flamberge', 'bourreau', 'bardiche', 'etoile', 'crochue', 'pertuisane', 'epine', 'moisson']
RELICS = ['chapel', 'diademe', 'heaume', 'croc', 'medaille', 'collier', 'torque', 'larme', 'chevaliere', 'cuivre', 'argent', 'jonc', 'brassard', 'boucle', 'ceinture', 'coupe', 'oeil', 'bassinet', 'bois', 'couronne']      # oeil: nothing renders it, it is cut out of a picture of Karl's
WEAR = {'gambeson': [('jerkin', 'jerkin', 'quilt')], 'mail': [('shirt', 'shirt', 'mail')], 'scales': [('jerkin', 'jerkin', 'scales')], 'cuirass': [], 'blackmail': [('shirt', 'shirt', 'mail')],
        'breeches': [('hose', 'hose', 'hose')], 'chausses': [('hose', 'hose', 'mail_legs')], 'greaves': [('gear', 'greave', None)], 'blackboots': [('boots', 'boots', 'boots')], 'fur': [('mantle', 'mantle', 'fur')], 'coif': [('hood', 'hood', 'mail_hood')], 'blackhood': [('hood', 'hood', 'hood')], 'harnois': [], 'epaule': [('jerkin', 'jerkin', 'jerkin')], 'jambieres': [], 'voile': [], 'loup': [('mantle', 'mantle', 'fur')], 'plumes': [('mantle', 'mantle', 'fur')], 'ronces': []}
FINE = {'harnois': ('breast', 'fauld', 'shoulder_l', 'shoulder_r', 'arm_l', 'arm_r'), 'epaule': ('great_l', 'arm_l', 'cross'), 'jambieres': ('thigh_l', 'thigh_r', 'knee_l', 'knee_r'), 'loup': ('wolf', 'ruff'), 'plumes': ('plumage',), 'ronces': ('spine', 'fauld_b', 'thorns_l', 'thorns_r', 'claw_l', 'claw_r'), 'bassinet': ('basinet',), 'bois': ('antlers',), 'couronne': ('crown',)}
VOID = {'obsidienne', 'echarde', 'aiguillon', 'couperet', 'heaume', 'larme', 'jonc', 'coupe', 'oeil', 'blackmail', 'blackboots', 'blackhood', 'epine', 'moisson', 'ronces', 'couronne'}
HIGH = {'courte': 500, 'espadon': 880, 'fauchon': 590, 'estoc': 850, 'masse': 620, 'marteau': 740, 'pic': 580, 'barbue': 780, 'epieu': 880, 'hallebarde': 880, 'vouge': 880, 'stylet': 370, 'coutelas': 400, 'obsidienne': 838, 'echarde': 390, 'aiguillon': 880, 'couperet': 790, 'longue': 860, 'flamberge': 880, 'bourreau': 800, 'bardiche': 860, 'etoile': 720, 'crochue': 620, 'pertuisane': 880, 'epine': 860, 'moisson': 880}   # beside the others, of 975 (ui_things.py)
SMALL, CELL, TALL = .565, 112, 501
# The man of the tomb: dots for a metre, the middle of him, the ground under him. LAID: turned by so many degrees round a point of the model, which goes there, so much larger
PER, MID, SOLE = 359, 281, 668
LAID = {'l': (22, (355, 169), (352, 170), 1.), 'r': (-22, (206, 169), (210, 170), 1.), 'fore_l': (-151, (401, 238), (384, 271), .86), 'fore_r': (-181, (156, 238), (182, 268), .86)}
ARMS_OF_STONE = [((186, 268), (246, 230), 17), ((246, 230), (276, 214), 17), ((382, 274), (300, 262), 17), ((300, 262), (284, 258), 19)]


# ---- in Blender ------------------------------------------------------------------------------------------------------
def render(cache, only):
    import bpy
    from mathutils import Euler, Vector
    sys.path.insert(0, HERE); import wear_over as wo; wo.OUT = os.path.join(PUB, 'wear'); os.makedirs(cache, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 2; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .5, .5, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .10
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; sc.collection.objects.link(cam); sc.camera = cam; cam.location = (0, -30, 0); cam.rotation_euler = (math.pi / 2, 0, 0)
    for at, size, power in (((-14, -9, 11), 2.5, 3000), ((13, 3, 3), 3, 1500), ((2, -20, -8), 9, 160)): d = bpy.data.lights.new('l', 'AREA'); d.size = size; d.energy = power; o = bpy.data.objects.new('l', d); o.location = at; o.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)

    def stuff(tone=.5, rough=.45, bump=.4, scale=30, metal=0., pic=None, gain=2.2):
        m = bpy.data.materials.new('m'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Base Color'].default_value = (tone,) * 3 + (1,)
        at = n.new('ShaderNodeTexCoord'); z = n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = scale; z.inputs['Detail'].default_value = 6; l.new(at.outputs['Object'], z.inputs[0]); u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02; l.new(z.outputs[0], u.inputs['Height']); l.new(u.outputs[0], b.inputs['Normal'])
        if pic:
            t = n.new('ShaderNodeTexImage'); i = bpy.data.images.new('p', pic[0].width, pic[0].height); i.pixels = np.dstack([np.asarray(pic[0].convert('RGB'))[::-1] / 255., np.ones((pic[0].height, pic[0].width))]).astype(np.float32).ravel(); t.image = i; g = n.new('ShaderNodeRGBToBW'); l.new(t.outputs[0], g.inputs[0]); k = n.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = gain; k.use_clamp = True; l.new(g.outputs[0], k.inputs[0]); l.new(k.outputs[0], b.inputs['Base Color']); l.new(k.outputs[0], u.inputs['Height']); u.inputs['Distance'].default_value = .006
        return m
    def put(V, F, m, uv=None, smooth=True):
        me = bpy.data.meshes.new('o'); me.from_pydata([tuple(v) for v in V], [], [tuple(map(int, f)) for f in F]); o = bpy.data.objects.new('o', me); sc.collection.objects.link(o); me.materials.append(m)
        if uv is not None: L = me.uv_layers.new(); idx = np.array([l.vertex_index for l in me.loops]); L.data.foreach_set('uv', np.column_stack([uv[idx, 0], 1 - uv[idx, 1]]).astype(np.float32).ravel())
        for p in me.polygons: p.use_smooth = smooth
        return o
    def lathe(prof, m, n=72, turn=lambda a, r, z: (r * math.cos(a), r * math.sin(a), z), close=False):
        prof = [tuple(p) for p in prof] + ([tuple(prof[0])] if close else []); V = [turn(j / n * 2 * math.pi, r, z) for r, z in prof for j in range(n)]; k = len(prof); return put(V, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)], m)
    def tube(P, r, m, n=12):
        P = np.asarray(P, float); r = np.broadcast_to(r, (len(P),)); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; up = np.array([.3, .9, .2]); a = np.cross(t, up); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(t, a); q = np.arange(n) / n * 2 * np.pi
        V = (P[:, None] + r[:, None, None] * (np.cos(q)[None, :, None] * a[:, None] + np.sin(q)[None, :, None] * b[:, None])).reshape(-1, 3); return put(V, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)] + [tuple(range(n)), tuple(range((len(P) - 1) * n, len(P) * n))], m)
    def blob(at, r, m, squash=(1, 1, 1), rough=0, sub=4): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1, location=at); o = bpy.context.object; o.scale = np.array(squash) * r; o.data.materials.append(m); [setattr(p, 'use_smooth', not rough) for p in o.data.polygons]; return o
    def box(at, size, m, bev=.03, rot=(0, 0, 0)): bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False); b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; o.data.materials.append(m); return o
    def tilt(x=0, y=0, z=0):
        r = Euler((math.radians(x), math.radians(y), math.radians(z))).to_matrix().to_4x4()
        for o in list(sc.collection.objects) + list(bpy.context.collection.objects):
            if o.type == 'MESH' and not o.get('t'): o.matrix_world = r @ (o.matrix_basis if o.parent is None else o.matrix_world); o['t'] = 1
    ring = lambda R, r, n=80, w=1.: [(R + r * math.cos(a), w * r * math.sin(a)) for a in np.linspace(0, 2 * np.pi, 17)[:-1]]
    loop = lambda f, n=90: np.array([f(t) for t in np.linspace(0, 1, n)]); M = lambda **k: stuff(**k)
    cord = lambda y=0, w=.62, h=1.15: tube(loop(lambda t: (w * math.sin(2 * math.pi * t) * (1 - .55 * abs(2 * t - 1) ** 4 if True else 1) * (.35 + .65 * math.sin(math.pi * min(1, max(0, t))) ** .5), y + .04 * math.sin(9 * t), h * (1 - math.cos(2 * math.pi * t)) / 2 + .02)), .026, M(tone=.42, bump=.9, scale=60))

    # ---- the small ones, made here
    def chapel(): m = M(tone=.42, metal=.35, rough=.4, bump=.55, scale=9); lathe([(.001, .74), (.18, .73), (.36, .66), (.49, .52), (.55, .34), (.565, .16), (.57, .10), (.72, .03), (.93, -.10), (.945, -.13), (.90, -.12), (.70, -.02), (.55, .05)], m); lathe(ring(.572, .028), m, close=True); [blob((.60 * math.cos(a), .60 * math.sin(a), .13), .030, m) for a in np.arange(0, 6.28, .52)]; box((0, -.02, .70), (.05, 1.0, .10), m, .02) if False else None; tube(loop(lambda t: (0, .60 * math.cos(math.pi * t), .10 + .66 * math.sin(math.pi * t))), .030, m); tilt(20, -9, 24)
    def diademe():
        m = M(tone=.75, metal=.3, rough=.3, bump=.12); lathe([(.90, -.05), (.925, 0), (.90, .05), (.88, .05), (.88, -.05)], m, turn=lambda a, r, z: (r * math.cos(a), r * .86 * math.sin(a), z * (1 + 1.5 * math.exp(-((a - 4.712) / .5) ** 2)) + .10 * math.exp(-((a - 4.712) / .35) ** 2)), close=True); blob((0, -.80, .10), .10, M(tone=.25, rough=.12, bump=0), (1, .6, 1.35)); [tube(loop(lambda t, s=s: (s * (.13 + .30 * t), -.80 + .10 * t * t, .10 + .10 * math.sin(6 * t)), 30), .022, m) for s in (-1, 1)]; tilt(24, -6, 14)
    def heaume():
        m = M(tone=.10, metal=.5, rough=.34, bump=.5, scale=7); lathe([(.001, .92), (.30, .90), (.50, .80), (.56, .62), (.585, .30), (.60, 0), (.56, -.30), (.50, -.58), (.54, -.66), (.52, -.68)], m, turn=lambda a, r, z: (r * .88 * math.cos(a), r * 1.10 * math.sin(a) * (1 + .10 * math.exp(-((a - 4.712) / .3) ** 2)), z)); tube(loop(lambda t: (0, -.03 - .68 * math.sin(math.pi * t * .5) - .02, .93 - 1.55 * t)), .026, m); lathe(ring(.60, .03), m, turn=lambda a, r, z: (r * .89 * math.cos(a), r * 1.10 * math.sin(a), z + .06), close=True); [blob((s * .47, -.42, .06), .028, m) for s in (-1, 1)]; tilt(8, 0, 30)
    def croc(): cord(.0, .6, 1.2); b = M(tone=.8, rough=.35, bump=.25, scale=14); tube(loop(lambda t: (.17 * math.sin(2.1 * t) - .02, -.02, .10 - 1.0 * t), 40), np.interp(np.linspace(0, 1, 40), [0, .1, .35, .8, 1], [.13, .165, .15, .06, .004]), b, 20); lathe(ring(.165, .032), M(tone=.35, bump=.8, scale=50), turn=lambda a, r, z: (r * math.cos(a) - .02, r * math.sin(a), z + .06), close=True); tilt(0, 8, 0)
    def medaille(): cord(.0, .55, 1.0); m = M(tone=.55, metal=.3, rough=.42, bump=.5, scale=11); t = lambda a, r, z: (r * math.cos(a), z - .02, r * math.sin(a) - .52); lathe([(.001, .05), (.47, .05), (.50, .03), (.50, -.03), (.44, -.065), (.40, -.04), (.001, -.03)], m, turn=t); lathe(ring(.10, .025), m, turn=lambda a, r, z: (r * math.cos(a), z, r * math.sin(a) + .06), close=True); d = M(tone=.16, bump=.4); [tube(loop(lambda t, a=a: (.30 * (2 * t - 1) * math.cos(a), -.055, -.52 + .30 * (2 * t - 1) * math.sin(a)), 12), .028, d) for a in (.5, 2.07)]; tube(loop(lambda t: (.30 * math.cos(6.28 * t), -.055, -.52 + .30 * math.sin(6.28 * t)), 60), .024, d); tilt(0, 5, 14)
    def collier():
        r = np.random.default_rng(3); c = M(tone=.35, bump=.6, scale=60); P = lambda t: (.78 * math.sin(2 * math.pi * t), -.25 * math.cos(2 * math.pi * t), .74 * math.cos(2 * math.pi * t)); tube(loop(P), .014, c)
        for i, t in enumerate(np.linspace(.10, .90, 21)): k = math.exp(-((t - .5) / .2) ** 2); o = blob(P(t), .062 + .085 * k, M(tone=.42 + .3 * r.random(), rough=.12, bump=.3, scale=6), 1 + .22 * r.normal(size=3), 1, 2)
        tilt(-8, 0, 0)
    def torque(): m = M(tone=.5, metal=.35, rough=.36, bump=.25); A = lambda t: (-.5 + t) * 2 * math.pi * .87 + math.pi / 2; P = loop(lambda t: (.74 * math.cos(A(t)), 0, .74 * math.sin(A(t))), 200); [tube(P + .045 * np.column_stack([np.cos(np.linspace(0, 60, 200) + k * 2.09) * P[:, 0] / .74, np.sin(np.linspace(0, 60, 200) + k * 2.09), np.cos(np.linspace(0, 60, 200) + k * 2.09) * P[:, 2] / .74]), .052, m) for k in range(3)]; [blob(P[i], .135, m) for i in (0, -1)]; [lathe(ring(.10, .03), m, turn=lambda a, r, z, i=i: (P[i][0] + (1 if i > 0 else -1) * -0 + r * math.cos(a), r * math.sin(a), P[i][2] + .13 + z), close=True) for i in (0, -1)]; tilt(18, 0, 16)
    def larme(): tube(loop(lambda t: (.50 * math.sin(2 * math.pi * t) * math.sin(math.pi * t) ** .5, .02 * math.sin(20 * t), .30 + .52 * (1 - math.cos(2 * math.pi * t)))), .020, M(tone=.4, metal=.3, bump=.3)); m = M(tone=.03, rough=.07, bump=.12, scale=3); lathe([(.001, .28), (.05, .20), (.14, .02), (.27, -.24), (.335, -.45), (.30, -.65), (.17, -.80), (.001, -.85)], m); s = M(tone=.5, metal=.4, bump=.2); lathe(ring(.09, .03), s, turn=lambda a, r, z: (r * math.cos(a), r * math.sin(a), z + .17), close=True); [tube(loop(lambda t, a=a: ((.10 + .25 * math.sin(math.pi * t * .62)) * math.cos(a), (.10 + .25 * math.sin(math.pi * t * .62)) * math.sin(a), .16 - .62 * t), 30), np.linspace(.026, .004, 30), s) for a in (-.6, -1.6, -2.6)]; tilt(0, 4, 0)
    def band(R, prof, m, turn=None): return lathe([(R + a, b) for a, b in prof], m, 110, close=True, **({'turn': turn} if turn else {}))
    def chevaliere(): m = M(tone=.5, metal=.35, rough=.38, bump=.3, scale=8); band(.62, [(-.06, -.16), (.03, -.17), (.06, 0), (.03, .17), (-.06, .16)], m, lambda a, r, z: (r * math.cos(a), r * math.sin(a), z * (1 + 1.1 * math.exp(-((a - 4.712) / .55) ** 2)))); lathe([(.001, -.17), (.31, -.17), (.36, -.12), (.36, .02), (.30, .10)], m, turn=lambda a, r, z: (r * 1.05 * math.cos(a), -.68 + z, r * math.sin(a))); d = M(tone=.12, bump=.2); [tube(p, .022, d) for p in (loop(lambda t: (0, -.86, -.20 + .4 * t), 8), loop(lambda t: (-.13 + .26 * t, -.86, .07), 8), loop(lambda t: (.15 * math.cos(6.28 * t), -.86, .15 * math.sin(6.28 * t) - .03), 40))]; tilt(38, -16, 30)
    def cuivre(): m = M(tone=.42, metal=.3, rough=.42, bump=.5, scale=10); A = lambda t: -math.pi / 2 + .28 + (2 * math.pi - .56) * t; P = loop(lambda t: (.76 * math.cos(A(t)), .66 * math.sin(A(t)), 0), 120); V = []; prof = [(-.045, -.2), (.03, -.2), (.055, -.1), (.03, 0), (.055, .1), (.03, .2), (-.045, .2)]; n = len(prof); [V.append((p[0] * (1 + a), p[1] * (1 + a), z)) for p in P for a, z in prof]; put(V, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)] + [tuple(range(n)), tuple(range(len(V) - n, len(V)))], m); [blob((.80 * math.cos(a), .695 * math.sin(a), 0), .032, m) for a in np.arange(-1.0, 4.2, .26)]; tilt(30, -8, 12)
    def argent(): m = M(tone=.85, metal=.25, rough=.22, bump=.08); band(.70, [(-.05, -.09), (.03, -.10), (.075, 0), (.03, .10), (-.05, .09)], m); [tube(loop(lambda t, k=k: ((.775) * math.cos(t * 6.2832), (.775) * math.sin(t * 6.2832), .055 * math.sin(t * 6.2832 * 9 + k)), 260), .017, M(tone=.3, bump=.1)) for k in (0, math.pi)]; tilt(42, 14, 0)
    def jonc(): m = M(tone=.05, metal=.3, rough=.16, bump=.5, scale=3.2); R = np.random.default_rng(6); band(.70, [(.17 * math.cos(a) * (1.0 + .12 * (k % 2)), .20 * math.sin(a) * (1.0 + .12 * (k % 2))) for k, a in enumerate(np.linspace(0, 6.2832, 9)[:-1])], m, lambda a, r, z: (r * math.cos(a) * (1 + .035 * math.sin(3 * a) + .02 * math.sin(7 * a)), r * math.sin(a) * (1 + .03 * math.sin(4 * a + 1)), z * (1 + .25 * math.sin(2 * a + 1)) + .06 * math.sin(2 * a))); tilt(36, 14, 0)
    def brassard():
        m = M(tone=.30, rough=.6, bump=.7, scale=16); t = lambda a, r, z: (r * math.cos(a) * (1 + .22 * z), r * math.sin(a) * (1 + .22 * z), z); lathe([(.33, -.82), (.365, -.84), (.375, -.4), (.40, 0), (.42, .4), (.42, .80), (.385, .82), (.38, .4), (.33, -.4)], m, turn=t); e = M(tone=.5, bump=.9, scale=50); [lathe(ring(.385 + .02 * z, .018), e, turn=lambda a, r, q, z=z: (r * math.cos(a) * (1 + .22 * z), r * math.sin(a) * (1 + .22 * z), z + q), close=True) for z in (-.74, .72)]
        R = lambda z: (.40 + .03 * z) * (1 + .22 * z) + .012; [tube(loop(lambda t, z=z, s=s: (R(z + .2 * t) * math.cos(-1.57 + s * (.30 - .6 * t)), R(z + .2 * t) * math.sin(-1.57 + s * (.30 - .6 * t)), z + .2 * t), 14), .020, e) for z in np.arange(-.62, .5, .2) for s in (-1, 1)]; tilt(8, 24, 16)
    def boucle(): m = M(tone=.42, metal=.35, rough=.45, bump=.7, scale=9); [box(p, s, m, .05) for p, s in (((0, 0, .52), (1.3, .16, .20)), ((0, 0, -.52), (1.3, .16, .20)), ((-.56, 0, 0), (.20, .16, 1.1)), ((.56, 0, 0), (.16, .16, 1.1)))]; tube(loop(lambda t: (-.56 + 1.22 * t, -.12 - .10 * math.sin(3.1 * t), .02), 20), np.linspace(.075, .04, 20), m); lathe(ring(.11, .045), m, turn=lambda a, r, z: (-.56 + z, r * math.cos(a), r * math.sin(a)), close=True); tilt(10, -12, 22)
    def ceinture():
        m = M(tone=.26, rough=.55, bump=.6, scale=14); n = 260; A = np.linspace(0, 2 * math.pi * 2.35, n); R = .36 + .40 * (A / A[-1]) ** .9; V = [(R[i] * math.cos(A[i]) + (0), R[i] * math.sin(A[i]), z) for i in range(n) for z in (-.17, .17)]; o = put(V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n - 1)], m); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .055; i = M(tone=.6, metal=.4, rough=.35, bump=.4); a = A[-1]; c = np.array([.76 * math.cos(a), .76 * math.sin(a), 0]); T = np.array([-math.sin(a), math.cos(a), 0]); tube(np.array([c + T * u + np.array([0, 0, z]) for u, z in ((0, .23), (.30, .23), (.30, -.23), (0, -.23), (0, .23))]), .035, i); tube(np.array([c, c + T * .32]), .026, i); [blob((R[k] * 1.055 * math.cos(A[k]), R[k] * 1.055 * math.sin(A[k]), 0), .026, i) for k in range(170, n, 7)]; tilt(34, 0, 20)
    def coupe(): m = M(tone=.05, metal=.3, rough=.14, bump=.3, scale=4); lathe([(.001, -.80), (.40, -.80), (.42, -.75), (.20, -.66), (.075, -.52), (.065, -.34), (.12, -.29), (.065, -.24), (.075, -.12), (.28, 0), (.47, .20), (.54, .50), (.55, .74), (.52, .75), (.50, .50), (.40, .25), (.18, .10), (.001, .07)], m); lathe([(.001, .56), (.50, .56)], M(tone=.0, rough=.03, bump=.25, scale=2)); [tube(loop(lambda t, a=a: ((.10 + .46 * math.sin(1.5 * t)) * math.cos(a + .8 * t), (.10 + .46 * math.sin(1.5 * t)) * math.sin(a + .8 * t), -.10 + .72 * t ** 1.6), 30), np.linspace(.03, .008, 30), m) for a in np.arange(0, 6.28, 1.047)]; tilt(24, 0, 0)

    def cuirass():
        m = M(tone=.46, metal=.35, rough=.42, bump=.5, scale=6); H = [(.62, -.80), (.60, -.72), (.50, -.60), (.52, -.45), (.60, -.20), (.66, .10), (.66, .35), (.60, .55), (.52, .66)]
        def turn(a, r, z): f = math.sin(a) < 0; k = .62 + (.10 * math.exp(-((a - 4.712) / .5) ** 2) if f else 0); up = -.26 * math.exp(-((a - 4.712) / .55) ** 2) * max(0, (z - .30) / .36) - .55 * math.exp(-(abs(math.cos(a)) - 1) ** 2 / .06) * max(0, (z - .12) / .54); return (r * math.cos(a), r * k * math.sin(a), z + up)
        lathe(H, m, 110, turn); s = [o for o in bpy.data.objects if o.type == 'MESH'][-1].modifiers.new('s', 'SOLIDIFY'); s.thickness = .035; q = M(tone=.24, rough=.6, bump=.6)
        [tube(loop(lambda t, z=z, r=r: turn(math.pi + math.pi * t, r + .02, z), 60), .018, m) for z, r in ((-.60, .50), (-.76, .61))]; tube(loop(lambda t: (.10 + .28 * t, -.455 + .05 * t, -.02 + .20 * t), 12), .012, M(tone=.03)); tilt(6, 0, 20)

    # ---- the models of the game
    def arm(id):
        from chars_glb import Glb
        import struct, io as _io
        b = open(os.path.join(PUB, 'weapons', 'arms.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); d = b[28 + n:]
        def acc(i): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = wo.SIZE[a['type']]; T = np.dtype(wo.TYPES[a['componentType']]); st = v.get('byteStride') or k * T.itemsize; at = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.stack([np.ndarray((a['count'],), T, d, at + c * T.itemsize, (st,)) for c in range(k)], 1).copy()
        p = next(m for m in g['meshes'] if m['name'] == id)['primitives'][0]; P = acc(p['attributes']['POSITION']); U = acc(p['attributes']['TEXCOORD_0']); F = acc(p['indices']).reshape(-1, 3); v = g['bufferViews'][g['images'][0]['bufferView']]; im = Image.open(_io.BytesIO(d[v.get('byteOffset', 0):][:v['byteLength']]))
        k = 2 / (P[:, 1].max() - P[:, 1].min()); o = put(np.column_stack([P[:, 0], -P[:, 2], P[:, 1]]) * [-k, -k, -k], F, stuff(pic=(im,), gain=1.05 if id not in VOID else 1.7, rough=.4, bump=.5, scale=60), U); [setattr(q, 'use_smooth', False) for q in o.data.polygons]; tilt(0, 0, {'masse': 12, 'epieu': 0}.get(id, 0) + (25 if id in ('estoc', 'stylet') else 0))
    def cloth(id):
        for file, mesh, pg in WEAR[id]:
            if file == 'gear':
                import struct, io as _io
                b = open(os.path.join(PUB, 'weapons', 'gear.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); d = b[28 + n:]
                def acc(i): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = wo.SIZE[a['type']]; T = np.dtype(wo.TYPES[a['componentType']]); st = v.get('byteStride') or k * T.itemsize; at = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.stack([np.ndarray((a['count'],), T, d, at + c * T.itemsize, (st,)) for c in range(k)], 1).copy()
                p = next(m for m in g['meshes'] if m['name'] == mesh)['primitives'][0]; P = acc(p['attributes']['POSITION']).astype(float); U = acc(p['attributes']['TEXCOORD_0']).astype(float); U = U / 65535 if U.max() > 9 else U; F = acc(p['indices']).reshape(-1, 3); v = g['bufferViews'][g['images'][0]['bufferView']]; im = Image.open(_io.BytesIO(d[v.get('byteOffset', 0):][:v['byteLength']])); two = [(-.115, 1), (.115, -1)] if mesh == 'greave' else [(0, 1)]
                for x, s in two: Q = P - P.mean(0); put(np.column_stack([s * Q[:, 0] + x, -Q[:, 2], Q[:, 1]]) * 3, F[:, ::s], stuff(pic=(im,), gain=2.4, rough=.42, bump=.6, scale=20), U)
                tilt(0, 0, 14 if mesh == 'plate' else 10); continue
            ms, pics = wo.garment(file); m = ms[mesh]; pc = wo.garment(pg)[1]['color'] if pg == file else _page(pg); P = m['P']; Q = P - (P.min(0) + P.max(0)) / 2; put(np.column_stack([Q[:, 0], -Q[:, 2], Q[:, 1]]) * 2, m['F'], stuff(pic=(pc,), gain={'mail': 2.2, 'mail_legs': 2.2, 'mail_hood': 2.2, 'quilt': 1.25, 'fur': 1.7, 'scales': 1.6}.get(pg, 1.6) * (.42 if id in VOID else 1), rough=.6 if id not in VOID else .35, bump=.7, scale=40), m['uv']); tilt(0, 0, 16)
    # What was made to be looked at (gear_fine.py), put together on him as he stands. The cloth under it is there when the picture needs it
    def glb(f):
        import struct, io as _io
        b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); d = b[28 + n:]
        def acc(i): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = wo.SIZE[a['type']]; T = np.dtype(wo.TYPES[a['componentType']]); st = v.get('byteStride') or k * T.itemsize; at = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.stack([np.ndarray((a['count'],), T, d, at + c * T.itemsize, (st,)) for c in range(k)], 1).copy()
        v = g['bufferViews'][g['images'][0]['bufferView']]; return {m['name']: (acc(m['primitives'][0]['attributes']['POSITION']).astype(float), acc(m['primitives'][0]['attributes']['TEXCOORD_0']).astype(float), acc(m['primitives'][0]['indices']).reshape(-1, 3)) for m in g['meshes']}, Image.open(_io.BytesIO(d[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB')
    kept = {}
    def fine(names, k=1., gain=3.2):
        if not kept: from gear import Rest; kept['g'], kept['im'] = glb(os.path.join(PUB, 'weapons', 'fine.glb')); kept['b'] = Rest('hero'); kept['j'] = json.load(open(os.path.join(HERE, '..', 'src', 'data', 'harness.json')))
        for n in names: P, U, F = kept['g'][n]; d = kept['j'][n]; P = P + np.array(d['at']) + kept['b'].joint(d['on']); put(np.column_stack([P[:, 0], -P[:, 2], P[:, 1]]) * k, F, stuff(pic=(kept['im'],), gain=gain, rough=.4, bump=.5, scale=30), U)
    def body(file, mesh, k=1., gain=1.6): ms, pics = wo.garment(file.split(':')[0]); m = ms[mesh]; P = m['P']; put(np.column_stack([P[:, 0], -P[:, 2], P[:, 1]]) * k, m['F'], stuff(pic=(_page(file.split(':')[1]) if ':' in file else pics['color'],), gain=gain, rough=.6, bump=.7, scale=40), m['uv'])
    def drape(k, top, low, w0, w1, tone, torn=.10):
        n, m = 61, 26; a = np.linspace(-1, 1, n); r = np.random.default_rng(4); hem = np.repeat(r.uniform(0, torn, n // 3 + 1), 3)[:n]; V = [((w0 + (w1 - w0) * t ** .8) * x, .16 + .05 * t - .07 * x * x + (.012 + .030 * t) * math.cos(x * 19 + .8 * math.sin(3 * t)), top - (top - low - hem[i]) * t) for t in np.linspace(0, 1, m) for i, x in enumerate(a)]; put(np.array(V) * k, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(m - 1) for i in range(n - 1)], M(tone=tone, rough=.8, bump=.8, scale=70))
    def harnois(): body('shirt:mail', 'shirt', 1, 2.); fine(FINE['harnois']); tilt(0, 0, 18)
    def ronces(): fine(FINE['ronces'], 1, 3.6); tilt(0, 0, 18)
    def epaule(): body('jerkin', 'jerkin'); fine(FINE['epaule']); tilt(0, 0, -16)
    def jambieres(): fine(FINE['jambieres']); tilt(0, 0, 16)
    def voile(): body('hood', 'hood', 1, .75); drape(1, 1.36, .10, .20, .46, .13); tilt(0, 0, 20)
    def loup(): body('mantle:fur', 'mantle', 1, 1.5); fine(FINE['loup'], 1, 3.4); drape(1, 1.34, .52, .20, .36, .30, .16); tilt(0, 0, 24)
    def plumes(): fine(FINE['plumes'], 1, 5.5); drape(1, 1.34, .30, .22, .42, .11, .16); tilt(0, 0, 16)
    def bassinet(): fine(['basinet'], 5); tilt(0, 0, 38)
    def bois(): fine(['antlers'], 4); tilt(0, 0, 24)
    def couronne(): fine(['crown'], 4, 4.); tilt(20, 0, 14)
    def _page(n):
        import struct, io as _io
        b = open(os.path.join(PUB, 'wear', n + '.glb'), 'rb').read(); k = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + k]); d = b[28 + k:]; v = g['bufferViews'][next(i for i in g['images'] if i['name'] == 'color')['bufferView']]; return Image.open(_io.BytesIO(d[v['byteOffset']:][:v['byteLength']])).convert('RGB')

    own = locals()
    for id in [i for i in only if i != 'statue'] or ([] if only else ARMS + RELICS + list(WEAR)):
        for o in [o for o in bpy.data.objects if o.type == 'MESH']: bpy.data.objects.remove(o)
        (arm(id) if id in ARMS else own[id]() if id in own else cloth(id)); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); C = np.concatenate([np.array([o.matrix_world @ v.co for v in o.evaluated_get(dg).data.vertices]) for o in bpy.data.objects if o.type == 'MESH']); lo, hi = C.min(0), C.max(0); W, H = hi[0] - lo[0], hi[2] - lo[2]
        if id in ARMS: ph = round(HIGH[id] * 1.9); pw = max(24, round(ph * W / H)) + 24; ph += 24; sc.render.resolution_x, sc.render.resolution_y = pw, ph; cam.data.ortho_scale = max(W, H) * 1.0 * max(pw, ph) / (max(pw, ph) - 24)
        else: sc.render.resolution_x = sc.render.resolution_y = 720; cam.data.ortho_scale = max(W, H) * 1.06
        cam.location = ((lo[0] + hi[0]) / 2, -30, (lo[2] + hi[2]) / 2); sc.render.filepath = os.path.join(cache, id + '.png'); bpy.ops.render.render(write_still=True)

    # The same pieces as they lie on the man of the tomb, two dots for one: he stands as he does in the game, but for his arms (LAID)
    if not only or 'statue' in only:
        W, H = 560, 690; sc.render.resolution_x, sc.render.resolution_y = W * 2, H * 2; cam.data.ortho_scale = H / PER; cam.location = ((W / 2 - MID) / PER, -30, (SOLE - H / 2) / PER)
        for n in sorted({n for i in WEAR for n in FINE.get(i, ())}):
            f = os.path.join(cache, f'_{n}.png')
            if os.path.exists(f) and os.path.getmtime(f) > os.path.getmtime(os.path.join(PUB, 'weapons', 'fine.glb')): continue
            for o in [o for o in bpy.data.objects if o.type == 'MESH']: bpy.data.objects.remove(o)
            fine([n]); sc.render.filepath = os.path.join(cache, f'_{n}.png'); bpy.ops.render.render(write_still=True)


# ---- the lines -------------------------------------------------------------------------------------------------------
def engrave(id, path):
    """tone (0..1) and shape of one of them: light in lines that follow the form, as a burin does it."""
    a = np.asarray(Image.open(path)).astype(np.float32) / 255; m = a[..., 3]; t = a[..., :3].mean(2); h, w = t.shape; on = m > .5; void = id in VOID; hi = np.percentile(t[on], 97); t = np.clip(t / max(hi, .05), 0, 1.15) ** (1.25 if not void else .95)
    if void: t = t * .72
    s = nd.gaussian_filter(t * m, 3.5) / np.maximum(nd.gaussian_filter(m, 3.5), .05); y, x = np.mgrid[0:h, 0:w].astype(np.float32); rng = np.random.default_rng(len(id)); jit = nd.gaussian_filter(rng.normal(size=(h, w)), 9); jit = jit / jit.std()
    cut = lambda ang, per, k: np.abs(((x * math.cos(ang) + y * math.sin(ang) + s * k + jit * .7) / per) % 1 - .5) * 2      # 1 between two lines, 0 on one
    A = cut(1.05, 5.2, 26); B = cut(-.75, 5.6, -18); fine = np.clip(t + (t - nd.gaussian_filter(t, 2.2)) * 1.5, 0, 1.2)
    lines = np.clip((fine * 1.35 - A) * 3.2 + .1, 0, 1); cross = np.clip((fine * 1.7 - .5 - B) * 3 + .3, 0, 1); o = fine * .46 + .54 * np.maximum(lines * (.35 + .65 * fine), cross * fine * .9); o = np.where(fine > .8, np.maximum(o, fine), o)
    rim = np.clip(m - nd.uniform_filter(nd.minimum_filter(m, 5), 3), 0, 1); o = np.maximum(o, rim * (.50 if not void else .82)); return np.clip(o, .02, 1) * m, m


def shrink(v, w, h): return np.asarray(Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
def crop(t, m): ys, xs = np.nonzero(m > .3); b = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; return t[b], m[b]
def wave(h, w, cx, cy, r, seed):
    """what a thing of the Void does to the air round it: thin rings that do not close"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); n = nd.gaussian_filter(np.random.default_rng(seed).normal(size=(h, w)), 14); n /= n.std(); d = np.hypot(x - cx, (y - cy) * .92) + n * 5; a = np.arctan2(y - cy, x - cx); o = np.zeros((h, w), np.float32)
    for k, q in enumerate((1.0, 1.10, 1.23)): o = np.maximum(o, np.exp(-((d - r * q) / (1.3 - .2 * k)) ** 2) * (.42 - .1 * k) * np.clip(np.sin(a * 2 + k * 2.1 + seed) * 1.5 + .7, 0, 1))
    return o


def pack(cache):
    J = json.load(open(f'{OUT}/things.json')); read = lambda n: np.asarray(Image.open(f'{OUT}/{n}').convert('L')).astype(np.float32) / 255; cols = J['cols']; small = RELICS + list(WEAR); old = read('things.webp'); half = old.shape[0] // 2; had = J['things']; kept = [i for i in had if i not in small]; ids = kept + small; R = -(-len(ids) // cols); T = np.zeros((R * CELL, cols * CELL), np.float32); M = np.zeros_like(T)
    at = lambda i: np.s_[i // cols * CELL:(i // cols + 1) * CELL, i % cols * CELL:(i % cols + 1) * CELL]
    for i, id in enumerate(kept): j = had.index(id); T[at(i)] = old[:half][at(j)]; M[at(i)] = old[half:][at(j)]
    def plate(id, t, m, W=288, H=360, full=246):
        k = min(full / t.shape[1], 316 / t.shape[0]); w, h = max(1, round(t.shape[1] * k)), max(1, round(t.shape[0] * k)); P = np.zeros((H * 2, W), np.float32); x, y = (W - w) // 2, (H - h) // 2
        if id in VOID: P[:H] = wave(H, W, W / 2, H / 2, min(max(w, h) * .56, 138), len(id))
        q = shrink(m, w, h); P[y:y + h, x:x + w] = P[y:y + h, x:x + w] * (1 - q) + np.clip(shrink(t, w, h) * 1.12, 0, 1); f = f'{OUT}/' + (f'large/{id}.webp' if id in WEAR else f'plate_{id}.webp'); Image.fromarray((np.clip(P, 0, 1) * 255).astype(np.uint8)).convert('RGB').save(f, quality=80, method=6)
    for id in small:
        t, m = crop(*engrave(id, f'{cache}/{id}.png')); plate(id, t, m); k = 104 / max(t.shape); w, h = max(1, round(t.shape[1] * k)), max(1, round(t.shape[0] * k)); c = at(ids.index(id)); y, x = (CELL - h) // 2, (CELL - w) // 2; T[c][y:y + h, x:x + w] = np.clip(shrink(t, w, h) * 1.25, 0, 1); M[c][y:y + h, x:x + w] = shrink(m, w, h)
    Image.fromarray((np.vstack([T, M]) * 255 + .5).astype(np.uint8)).convert('RGB').save(f'{OUT}/things.webp', quality=78, method=6); J['things'] = ids
    old = read('arms.webp'); keep = {k: v for k, v in J['arms'].items() if k not in ARMS}; X = max(v['x'] + v['w'] for v in keep.values()); strips = [old[:, :X]]; tomb = json.load(open(f'{OUT}/tomb.json')); steel = json.load(open(f'{PUB}/weapons/weapons.json'))
    for id in ARMS:
        t, m = crop(*engrave(id, f'{cache}/{id}.png')); h = round(HIGH[id] * SMALL); w = max(3, round(t.shape[1] * h / t.shape[0])); S = np.zeros((TALL * 2, w + 4), np.float32); S[2:h + 2, 2:w + 2] = np.clip(shrink(t, w, h) * 1.15, 0, 1); S[TALL + 2:TALL + h + 2, 2:w + 2] = shrink(m, w, h); strips.append(S); keep[id] = dict(x=X, w=w + 4, h=h + 4); X += w + 4
        lo, hi = steel[id]['y']; zero = spans(id); tomb['grips'][id] = [round(2 + w * zero, 1), round(238 - (h * -lo / (hi - lo)))]            # where the fist is: the same height for all of them
        r = np.rot90(t), np.rot90(m); a = nd.rotate(t, 38, order=1), nd.rotate(m, 38, order=1); plate(id, *crop(*a))
    Image.fromarray((np.hstack(strips) * 255 + .5).astype(np.uint8)).convert('RGB').save(f'{OUT}/arms.webp', quality=80, method=6); J['arms'] = keep; json.dump(J, open(f'{OUT}/things.json', 'w'), separators=(',', ':')); json.dump(tomb, open(f'{OUT}/tomb.json', 'w'), separators=(',', ':')); print(len(ids), 'things', T.shape, X, 'wide', os.path.getsize(f'{OUT}/things.webp'), os.path.getsize(f'{OUT}/arms.webp'))


def statue(cache):
    """what was made to be looked at, on the man of the tomb: under the clothes of dress.webp, one more for each"""
    BASE = 649; tomb = json.load(open(f'{OUT}/tomb.json')); old = Image.open(f'{OUT}/dress.webp').convert('RGBA'); old = old.crop((0, 0, old.width, min(BASE, old.height))); W, H = tomb['size']; done = []; Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    away = np.zeros((H, W), bool)
    for (ax, ay), (bx, by), r in ARMS_OF_STONE: k = np.clip(((X - ax) * (bx - ax) + (Y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1); away |= np.hypot(X - ax - k * (bx - ax), Y - ay - k * (by - ay)) < r
    for id in WEAR:
        if id not in FINE: continue
        T, M = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32); names = FINE[id]
        for n in sorted(names, key=lambda n: (n.startswith(('arm', 'claw')), n[:-2] in ('shoulder', 'great', 'thorns'), n.startswith('knee'))):
            t, m = engrave(id, f'{cache}/_{n}.png'); fore = n.startswith(('arm', 'claw')); arm = fore or n.startswith(('shoulder', 'great', 'thorns')); how = LAID[('fore_' if fore else '') + n[-1]] if arm else (0, (0, 0), (0, 0), 1.) if id != 'loup' else (0, (281, 160), (281, 172), .93)
            a, (px, py), (qx, qy), k = how; c, s = math.cos(math.radians(a)) / k, math.sin(math.radians(a)) / k; at = lambda v: nd.map_coordinates(nd.uniform_filter(v, 2), [2 * (py - s * (X - qx) + c * (Y - qy)) + .5, 2 * (px + c * (X - qx) + s * (Y - qy)) + .5], order=1)
            t, m = at(t), at(m); m = m * (~away if not fore else 1); m = m * (1 - np.clip((1.15 - np.hypot((X - 281) / 32, (Y - 92) / 46)) * 5, 0, 1) * np.clip((.16 - nd.gaussian_filter(t, 1.2)) * 12, 0, 1)) if n == 'wolf' else m; T = T * (1 - m) + t * m; M = np.maximum(M, m)
        ys, xs = np.nonzero(M > .2); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; g = np.clip(T / np.maximum(M, .05) * (1.1 if id not in VOID else 1.25), 0, 1); done.append((id, x0, y0, np.dstack([g, g, g, M])[y0:y1, x0:x1]))
    x = y = tall = 0; rows = []
    for id, X0, Y0, a in done:
        if x + a.shape[1] > old.width: x, y, tall = 0, y + tall + 2, 0
        rows.append((id, x, y, X0, Y0, a)); x += a.shape[1] + 2; tall = max(tall, a.shape[0])
    big = Image.new('RGBA', (old.width, BASE + 2 + y + tall)); big.paste(old, (0, 0))
    for id, x, y, X0, Y0, a in rows: big.paste(Image.fromarray((a * 255 + .5).astype(np.uint8)), (x, BASE + 2 + y)); tomb['dress'][id] = [int(v) for v in (x, BASE + 2 + y, a.shape[1], a.shape[0], X0, Y0)]
    big.save(f'{OUT}/dress.webp', quality=82, method=6); json.dump(tomb, open(f'{OUT}/tomb.json', 'w'), separators=(',', ':')); print('dress', big.size, os.path.getsize(f'{OUT}/dress.webp'))


def spans(id):
    """how far from the left edge of its picture the middle of the haft is, 0..1 (the picture shows it point down, its edge to the left)"""
    import struct
    b = open(os.path.join(PUB, 'weapons', 'arms.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); a = g['accessors'][next(m for m in g['meshes'] if m['name'] == id)['primitives'][0]['attributes']['POSITION']]; return a['max'][0] / (a['max'][0] - a['min'][0])


if __name__ == '__main__': render(sys.argv[2], sys.argv[3:]) if sys.argv[1] == 'render' else (pack(sys.argv[2]), statue(sys.argv[2]))
