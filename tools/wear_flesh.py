"""The same body, for those who have scratched their skin off: dark, drying, pulled along the limbs, with strips that still hold and bone where there was never much flesh.
Only the pages change. The shape, its charts and what was read on them are those of `body` (see wear_build.py)."""
import numpy as np
from chars_glb import norm
from chars_paint import step
from wear_build import fbm, noise

bump = lambda x, m, s: np.exp(-((x - m) / s) ** 2)
# from, to, how many muscles go round it, how much of each end is tendon
LIMBS = [('LeftArm', 'LeftForeArm', 6, .20), ('LeftForeArm', 'LeftHand', 9, .46), ('LeftHand', None, 5, .75), ('LeftUpLeg', 'LeftLeg', 7, .22), ('LeftLeg', 'LeftFoot', 7, .42), ('LeftFoot', 'LeftToeBase', 6, .8), ('neck', 'Head', 9, .16), ('Head', 'head_end', 9, .1), ('Spine02', 'neck', 9, .1)]
ARM, FORE, HAND, THIGH, SHIN, FOOT, NECK, HEAD, CHEST = range(9)


def along(q, at):
    """For every texel the bone it hangs on: how far along (0..1), the angle round it, and which one it is."""
    P = np.stack([np.abs(q.x), q.y, q.z], 2)
    best = np.full(P.shape[:2], 9.)
    u, a, which = np.zeros_like(best), np.zeros_like(best), np.zeros(P.shape[:2], int)
    for i, (n, m, _, _) in enumerate(LIMBS):
        A = at(n)
        B = at(m) if m else A + norm(at('LeftHand') - at('LeftForeArm')) * .19
        d, L = norm(B - A), np.linalg.norm(B - A)
        s = (P - A) @ d
        r = P - A - np.clip(s, 0, L)[..., None] * d
        far = np.linalg.norm(r, axis=2)
        e = norm(np.cross(d, [0, 0, 1.0]) + 1e-9)
        k = far < best
        best[k], u[k], a[k], which[k] = far[k], (s / L)[k], np.arctan2(r @ np.cross(d, e), r @ e)[k], i
    return u, a, which


def painter(body):
    e = body['eyes']['V']
    ex, ey, ez = np.abs(e[:, 0]).mean(), e[:, 1].mean(), e[:, 2].mean()
    names = body['names']
    at = lambda n: body['pos'][names[n]]

    def paint(q, c):
        x, y, z, ax, P = q.x, q.y, q.z, np.abs(q.x), q.P
        u, a, which = along(q, at)
        n = np.array([l[2] for l in LIMBS])[which]
        end = np.array([l[3] for l in LIMBS])[which]
        s = at('LeftArm')
        trunk = np.isin(which, (CHEST, ARM)) & (ax < s[0] + .01)
        fan = np.arctan2(y - s[1] + .02, s[0] - ax + .02)                                          # on the trunk everything is pulled towards the shoulder
        wind = .55 * np.sin(u * 3.2 + which) + .5 * noise(P, 9, 3) + .10 * noise(P, 46, 4)
        turn = np.where(trunk, fan * 15 / (2 * np.pi), a * n / (2 * np.pi)) + wind + .37 * (x < 0)
        f = turn - np.floor(turn)
        groove = np.minimum(f, 1 - f)                                                             # 0 between two muscles, .5 on the back of one
        belly = step(.0, .24, groove)
        strand = noise(np.stack([np.cos(turn * 2.1) * .05, np.sin(turn * 2.1) * .05, u * .02 + P[..., 1] * .05], 2), 430, 5)      # threads, along the muscle
        lump = fbm(P, 17, 21)
        ends = np.where(trunk, step(.35, .15, np.hypot(s[0] - ax, y - s[1])) * 0, np.maximum(step(end, end * .35, 1 - u), step(end * .45, .0, u)))
        cord = ends * step(.20, .36, groove + .10 * strand) * step(-.35, .1, lump + .2)
        wrap = step(.33, .55, noise(P * [1, .8, 1], 38, 8)) * step(.12, .4, groove)               # the white film that holds them
        left = step(.12, .24, fbm(P * [1, .62, 1], 12, 33) + .05 * noise(P, 90, 2) + .06 * (y < 1.1))     # skin that is still there
        head = step(1.49, 1.52, y) * (ax < .14)
        face = step(ez - .070, ez - .035, z) * head
        hand = np.isin(which, (HAND,)) * 1.
        left = left * (1 - .9 * face) * (1 - hand)

        flesh = np.stack([.262 + .050 * lump + .040 * strand + .050 * (belly - .5), .050 + .012 * belly + .005 * strand, .031 + .006 * lump], 2)
        white = np.stack([.50 + .06 * strand + .04 * lump, .020 + 0 * x, .040 + 0 * x], 2)
        hide = np.stack([.425 + .055 * lump - .10 * q.crease, .009 + 0 * x, .026 + 0 * x], 2)
        bone = np.stack([.60 + .06 * lump - .10 * q.crease, .008 + 0 * x, .046 + 0 * x], 2)
        out = flesh + (white - flesh) * np.clip(cord * .80 + wrap * .22, 0, 1)[..., None]
        # bone: shins, elbows, knuckles, the top of the skull, cheeks, jaw
        shin = (which == SHIN) * step(.62, .95, q.N[..., 2]) * step(.06, .2, u) * step(.86, .7, u)
        crown = head * step(ey + .052, ey + .080, y + .010 * noise(P, 26, 6))
        cheek = face * bump(ax, .044, .012) * bump(y, ey - .030, .011)
        jaw = face * bump(ax, .026, .022) * bump(y, ey - .110, .012)
        knuckle = hand * step(.45, .9, q.ridge) * step(.45, .6, u)
        elbow = (which == FORE) * step(.10, .02, u) * step(.3, .8, -q.N[..., 2])
        k = at('LeftLeg')
        knee = np.isin(which, (THIGH, SHIN)) * bump(y, k[1] + .012 + .010 * noise(P, 30, 9), .040)
        cap = knee * step(.35, .8, q.N[..., 2])
        joint = np.maximum(knee * (1 - cap), np.isin(which, (ARM, FORE)) * np.maximum(step(.07, .0, u) * (which == FORE), step(.94, 1.0, u) * (which == ARM)))
        out += (white * [.62, 1.3, .9] - out) * (.85 * np.clip(joint, 0, 1))[..., None]
        hard = np.clip(np.maximum.reduce([shin * step(-.1, .25, lump + .1), crown * step(-.30, .05, fbm(P, 24, 40)), cheek, jaw, knuckle * .8, elbow, cap * 1.2]), 0, 1)
        out += (bone - out) * hard[..., None]
        # strips of skin: dry, grey, with an edge that curls and has bled
        edge = 4 * left * (1 - left)
        out += (hide - out) * (left * .94)[..., None]
        out += (np.array([.17, .055, .028]) - out) * (.75 * edge)[..., None]
        # what has dried: black between the muscles and in every fold, and where the nails have been
        rake = step(.50, .72, noise(np.stack([np.cos(a * 2) * .05, np.sin(a * 2) * .05, u * .02], 2), 120, 12)) * step(-.05, .25, fbm(P, 11, 52))
        dry = np.clip(.70 * (1 - belly) * (1 - left) * (1 - hard) + .75 * step(.35, .9, q.crease) + .55 * step(.50, .95, q.shut) + .65 * rake * (1 - .3 * left) + .45 * step(.05, .35, fbm(P, 7, 77)), 0, 1)
        out *= 1 - .60 * dry[..., None] * [1, .6, .5]
        # the hands are dark to the wrist: what was done, they did
        glove = np.clip(hand + (which == FORE) * step(.66, .95, u + .12 * lump), 0, 1)
        out += (np.array([.150, .045, .022]) - out) * (glove * (1 - knuckle * .5) * .80)[..., None]
        # a face without lips, without lids, without a nose
        L, A, B = out[..., 0], out[..., 1], out[..., 2]
        my = np.abs(y - (ey - .0765))
        gum = face * step(.023, .014, my) * step(.044, .033, ax)
        L -= gum * .13
        mouth = face * step(.0125, .0095, my) * step(.034, .028, ax)
        tooth = (np.abs(((ax + .0035) / .0074) % 1 - .5) < .36) & (my > .0014)
        k = mouth * tooth
        for ch, v in ((L, .66), (A, .006), (B, .060)):
            ch += (v - ch) * k
        L -= mouth * ~tooth * .16
        nose = face * step(.013, .007, ax + .45 * np.abs(y - (ey - .041))) * step(.024, .017, np.abs(y - (ey - .041)))
        L -= nose * .22
        hole = face * np.exp(-(((ax - ex) / .0195) ** 2 + ((y - ey + .001) / .0150) ** 2) ** 1.6)
        L -= hole * .30
        # what is left of the eyes: a wet light, turned up
        w = q.W['eye']
        r = np.hypot(ax - ex, y - ey - .004)
        ball = np.stack([.52 - .34 * step(.0060, .0105, r) - .24 * bump(r, 0, .0020), .012 + 0 * x, .020 + 0 * x], 2)
        out = np.stack([np.clip(L, .05, .85), A, B], 2) * (1 - w[..., None]) + ball * w[..., None]
        q.rough[...] = np.where(w > .5, .3, .46 + .34 * left + .20 * hard + .12 * dry - .06 * belly * (1 - left))
        q.lift += .0014 * left * (1 - .5 * edge) + .0016 * belly * (1 - hard) * (1 - left) - .0008 * rake + .0005 * strand
        return out
    return paint
