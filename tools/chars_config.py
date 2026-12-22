"""Hand-picked data for every character: cutting planes (rest pose, metres), eyes, budgets."""
import numpy as np

# neck, waist: (point, normal towards the head). shoulder: offsets (left, right) from the joint along a normal that points
# outwards and 21 degrees down: the first plane that frees the arm at the armpit. hip: (height between the legs, outward lean).
# elbow, knee: distance below the joint. skull: a head carried in the chest: plane, how far from its point the section may lie, bone. eyes: (middle, half distance, height, bone), the depth is read on the mesh.
# hair: (height above which all that is dark is hair, the same behind the back, middle of the skull). skirt: (how far the cloth hangs from the legs, waist).
CHARS = {
    'hero': dict(
        height=1.80, tris=9000, flesh='red', eyes=None, fists=True,
        neck=((0, 1.497, -0.02), (0, .97, .24)), waist=((0, 1.135, 0), (0, 1, 0)),
        shoulder=(0.055, 0.050), hip=(.785, .36), elbow=.045, knee=.05, skirt=(.20, 1.10)),
    'frais': dict(
        height=1.74, tris=6000, flesh='red', eyes=(0, .0335, 1.606, 'Head'), fists=False,
        neck=((0, 1.500, .04), (0, .895, .447)), waist=((0, 1.135, 0), (0, 1, 0)),
        shoulder=(0.075, 0.065), hip=(.815, .36), elbow=.045, knee=.05, skirt=(.20, 1.12)),
    'ancien': dict(
        height=1.82, tris=8000, flesh='black', eyes=(0, .040, 1.690, 'Head'), fists=True,
        neck=((0, 1.572, .02), (0, .953, .303)), waist=((0, 1.118, 0), (0, 1, 0)),
        shoulder=(0.045, 0.045), hip=(.800, .30), elbow=.04, knee=.05),
    'frais_f': dict(
        height=1.68, tris=6000, flesh='red', eyes=(0, .034, 1.536, 'Head'), fists=False,
        neck=((0, 1.438, .01), (0, .96, .28)), waist=((0, 1.105, 0), (0, 1, 0)),
        shoulder=(0.065, 0.055), hip=(.800, .36), elbow=.04, knee=.05, hair=(1.25, 1.10, (0, 1.53, -.01)), skirt=(.20, 1.09)),
    'abomination': dict(
        height=2.70, tris=9000, flesh='red', eyes=(.030, .044, 1.847, 'Spine02'), fists=False,
        neck=None, skull=((.035, 1.86, .178), (0, 0, 1), .115, 'Spine02'), waist=((0, 1.645, 0), (0, 1, 0)),
        shoulder=(0.100, 0.125), hip=(1.20, .36), elbow=.07, knee=.08),
    'noble': dict(
        height=2.00, tris=10000, flesh='black', eyes=(0, .034, 1.800, 'Head'), fists=True,
        neck=((0, 1.665, -.02), (0, .97, .24)), waist=((0, 1.268, 0), (0, 1, 0)),
        shoulder=(0.045, 0.040), hip=(.870, .36), elbow=.05, knee=.055),
}
