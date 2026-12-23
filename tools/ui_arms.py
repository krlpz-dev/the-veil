#!/usr/bin/env python3
"""Draws what nobody painted: the tools and the old arms of the dead, from the very models the game uses, as if somebody had engraved them.

    python3 tools/ui_arms.py OUT.png [--fast]

The sheet has the same layout as the painted one (tools/ui_things.py reads both): 975 high, every weapon point down, black round them,
the light from the upper left. Needs Blender as a module (bpy). Nothing private goes in: only public/assets/weapons."""
import math, os, sys
import bpy, numpy as np
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); GLB = os.path.join(HERE, '..', 'public', 'assets', 'weapons')
WIDE, HIGH, TOP, Z = 1733, 975, 50, 2                                            # the sheet, where every weapon begins, and how many dots for one of its units
# where each stands on the sheet, how tall it is there, how far it is turned round itself (degrees), so that one reads what it is
COLS = {'fourche': (90, 870, 0), 'serpe': (345, 520, 0), 'gourdin': (560, 760, 25), 'troncon': (765, 640, 0), 'beche': (960, 870, 0), 'epee_rouillee': (1135, 800, 0), 'hachette': (1385, 560, 0), 'faux': (1640, 870, 0)}


def stuff(src, worn):
    """The colours of the page, taken as tones, with more relief than a game can pay for."""
    m = src.copy(); t = m.node_tree; n, l = t.nodes, t.links; b = next(q for q in n if q.type == 'BSDF_PRINCIPLED'); tex = next(q for q in n if q.type == 'TEX_IMAGE'); tex.interpolation = 'Cubic'
    grey = n.new('ShaderNodeRGBToBW'); l.new(tex.outputs[0], grey.inputs[0]); lift = n.new('ShaderNodeMapRange'); lift.inputs[1].default_value = 0; lift.inputs[2].default_value = .30 if worn else .42; lift.inputs[3].default_value = .02; lift.inputs[4].default_value = .7
    l.new(grey.outputs[0], lift.inputs[0]); l.new(lift.outputs[0], b.inputs['Base Color']); b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .52
    for s in list(b.inputs['Metallic'].links) + list(b.inputs['Roughness'].links): l.remove(s)
    at = n.new('ShaderNodeTexCoord'); far = n.new('ShaderNodeMapping'); far.inputs['Scale'].default_value = (150, 150, 9); l.new(at.outputs['Object'], far.inputs[0])      # the grain runs along the haft
    fine = n.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 1; fine.inputs['Detail'].default_value = 4; l.new(far.outputs[0], fine.inputs[0])
    pit = n.new('ShaderNodeTexNoise'); pit.inputs['Scale'].default_value = 85; pit.inputs['Detail'].default_value = 5; l.new(at.outputs['Object'], pit.inputs[0])
    add = n.new('ShaderNodeMath'); add.operation = 'ADD'; l.new(fine.outputs[0], add.inputs[0]); l.new(pit.outputs[0], add.inputs[1]); more = n.new('ShaderNodeMath'); more.operation = 'MULTIPLY_ADD'; more.inputs[1].default_value = 5; l.new(grey.outputs[0], more.inputs[0]); l.new(add.outputs[0], more.inputs[2])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .75; bump.inputs['Distance'].default_value = .006; l.new(more.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal']); return m


def lamp(at, size, power):
    d = bpy.data.lights.new('l', 'AREA'); d.size = size; d.energy = power; o = bpy.data.objects.new('l', d); o.location = at; bpy.context.collection.objects.link(o)
    o.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o


def main(out, fast=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    for f in ('weapons.glb', 'tools.glb'): bpy.ops.import_scene.gltf(filepath=os.path.join(GLB, f))
    mats, things = {}, {o.name: o for o in bpy.data.objects if o.type == 'MESH'}; u = 1 / 100                          # a unit of the sheet is a centimetre here
    for id, o in things.items():
        if id not in COLS: o.hide_render = True; continue
        x, tall, turn = COLS[id]; o.parent = None; m = o.data.materials[0]; o.data.materials[0] = mats.setdefault(m.name, stuff(m, m.name == 'tools')); v = np.array([q.co for q in o.data.vertices]); lo, hi = v[:, 2].min(), v[:, 2].max(); k = tall * u / (hi - lo)      # glTF y is z here
        o.rotation_mode = 'XYZ'; o.rotation_euler = Euler((0, math.pi, math.radians(turn))); o.scale = (k, k, k); o.location = ((x - WIDE / 2) * u, 0, (HIGH / 2 - TOP) * u + lo * k)
        b = o.modifiers.new('b', 'BEVEL'); b.width = .0016 * (1 if id != 'gourdin' else 1.5); b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(38)
        for p in o.data.polygons: p.use_smooth = True
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = WIDE * u; co = bpy.data.objects.new('c', c); co.location = (0, -30, 0); co.rotation_euler = (math.pi / 2, 0, 0); bpy.context.collection.objects.link(co); sc.camera = co
    lamp((-14, -7, 8), 2, 2300); lamp((14, 1, 2), 2, 900); lamp((0, -20, -6), 9, 90)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24 if fast else 96; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 2; sc.render.film_transparent = False
    z = 1 if fast else Z; sc.render.resolution_x, sc.render.resolution_y = WIDE * z, HIGH * z; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'BW'; sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)


if __name__ == '__main__': main(sys.argv[1], '--fast' in sys.argv)
