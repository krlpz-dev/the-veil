"""The wolf: an old one, alone, his winter coat coming away, one eye gone white.

    python3 tools/wolf.py WORK public/assets [--look]        about a minute; --look only carves him and shows him in WORK/look.png

Where his joints are is in src/data/wolf.json, how an animal is made in tools/beast.py."""
import sys

import numpy as np

from beast import Beast, ball, bell, cone, mix, noise, v

BACK = v(.043, .045, .050)                                                # the dark cape along his spine
SIDE = v(.210, .190, .162)                                                # his flanks
PALE = v(.430, .405, .360)                                                # his throat, his belly, the inside of his legs


class Wolf(Beast):
    name = 'wolf'
    low, high = (-.17, -.012, -.70), (.17, 1.06, .84)
    triangles, hair = 8200, 900
    lies = {'pelvis': (0, -.25, -1), 'loin': (0, -.2, -1), 'back': (0, -.28, -1), 'chest': (0, -.5, -1), 'neck': (0, -.9, -.75), 'nape': (.15, -.7, -.8), 'head': (.05, .10, -1), 'jaw': (0, -.2, -1), 'ear': (.25, .9, -.3),
            'tail0': (0, -.8, -.6), 'tail1': (0, -.95, -.35), 'tail2': (0, -1, 0), 'tail3': (0, -1, .1), 'blade': (.05, -.85, -.5), 'arm': (0, -.85, -.55), 'fore': (0, -1, -.12), 'wrist': (0, -1, .1), 'paw': (0, -.3, 1),
            'thigh': (.08, -.9, -.5), 'shank': (0, -.75, -.65), 'hock': (0, -1, .1), 'foot': (0, -.3, 1)}
    cuts = {'neck': (v(0, .770, .352), v(0, .42, .90), .16), 'waist': (v(0, .715, -.120), v(0, 0, -1), .18), 'shoulder': (v(.054, .500, .240), v(.75, -.66, 0), .06),
            'elbow': (v(.092, .455, .207), v(0, -1, .10), .05), 'hip': (v(.078, .590, -.285), v(.34, -.93, .10), .09), 'knee': (v(.091, .452, -.226), v(0, -.986, -.164), .06)}

    def pieces(self):
        t, f, h, tail = self.T, self.F, self.H, self.tail
        yield .001, ('chest',), lambda p: ball(p, v(0, .652, .125), v(.098, .158, .228), 6)                         # a deep cage, his coat over it
        yield .06, ('chest',), lambda p: ball(p, v(0, .560, .225), v(.062, .088, .100), -14)                        # the keel between his arms
        yield .08, ('back',), lambda p: ball(p, v(0, .698, -.045), v(.080, .108, .160), 5)
        yield .08, ('loin',), lambda p: ball(p, v(0, .722, -.185), v(.066, .082, .145), 8)
        yield .06, ('pelvis',), lambda p: ball(p, v(0, .712, -.325), v(.073, .080, .110), -16)
        yield .05, ('chest',), lambda p: ball(p, v(0, .800, .170), v(.046, .038, .125), 6)                          # the mane begins on his withers
        yield .028, ('back',), lambda p: cone(p, v(0, .795, .10), v(0, .796, -.08), .018, .015)                     # his spine under it
        yield .026, ('loin',), lambda p: cone(p, v(0, .796, -.08), v(0, .787, -.24), .015, .015)
        yield .028, ('pelvis',), lambda p: cone(p, v(0, .787, -.24), v(0, .745, -.42), .015, .021)
        yield .028, ('pelvis',), lambda p: ball(p, v(.050, .762, -.255), v(.019, .016, .034), -10)                  # the two points of his hips
        yield .044, ('blade_l',), lambda p: ball(p, v(.066, .690, .235), v(.030, .118, .060), 28, -8)
        yield .044, ('arm_l',), lambda p: cone(p, f[1] + v(-.006, .010, -.010), f[2] + v(0, .006, 0), .054, .041, .8)
        yield .024, ('arm_l',), lambda p: ball(p, f[2] + v(.002, .008, -.022), v(.016, .021, .018))                 # the point of the elbow
        yield .026, ('fore_l',), lambda p: cone(p, f[2] + v(0, -.010, .006), f[3] + v(0, .085, -.001), .0370, .0235, .86)
        yield .004, ('fore_l',), lambda p: cone(p, f[3] + v(0, .085, -.001), f[3], .0235, .0205, .86)
        yield .012, ('wrist_l',), lambda p: ball(p, f[3] + v(0, -.002, .004), v(.0215, .032, .0220))
        yield .004, ('wrist_l',), lambda p: cone(p, f[3], f[4], .0195, .0210, .92)
        yield .020, ('paw_l',), lambda p: ball(p, f[4] + v(.002, -.026, .030), v(.0365, .0265, .054), -6)
        yield .055, ('thigh_l',), lambda p: ball(p, v(.066, .620, -.300), v(.039, .142, .088), -20)
        yield .048, ('thigh_l',), lambda p: cone(p, h[0] + v(.004, -.06, .02), h[1] + v(-.004, .014, -.010), .075, .045, .62)
        yield .022, ('shank_l',), lambda p: ball(p, h[1] + v(0, .002, .008), v(.026, .034, .026))                   # knee
        yield .026, ('shank_l',), lambda p: cone(p, h[1] + v(0, -.014, -.020), h[1] * .42 + h[2] * .58, .045, .0250, .72)
        yield .004, ('shank_l',), lambda p: cone(p, h[1] * .42 + h[2] * .58, h[2] + v(0, .014, .008), .0250, .0178, .74)
        yield .016, ('shank_l',), lambda p: cone(p, h[1] * .7 + h[2] * .3 + v(0, 0, -.040), h[2] + v(0, .026, -.018), .013, .0090)      # the tendon behind it
        yield .014, ('hock_l',), lambda p: ball(p, h[2] + v(0, .012, -.014), v(.0170, .025, .0175), -20)
        yield .008, ('hock_l',), lambda p: cone(p, h[2] + v(0, 0, -.002), h[3], .0205, .0190, .92)
        yield .019, ('foot_l',), lambda p: ball(p, h[3] + v(.002, -.0245, .028), v(.0330, .0245, .050), -6)
        yield .07, ('neck',), lambda p: cone(p, t['neck'] + v(0, -.030, -.03), t['nape'] + v(0, -.004, 0), .108, .083, .80)
        yield .06, ('neck',), lambda p: ball(p, v(0, .660, .325), v(.090, .132, .086), -24)                         # what hangs under his throat
        yield .030, ('nape',), lambda p: cone(p, t['nape'] + v(0, .000, 0), t['head'] + v(0, .010, .010), .083, .072, .84)
        yield .034, ('nape',), lambda p: ball(p, v(.070, .838, .474), v(.030, .074, .052), 8, 12)                   # the ruff behind his cheeks
        yield .034, ('head',), lambda p: ball(p, v(0, .902, .555), v(.0640, .0530, .0790), -8)                      # skull
        yield .024, ('head',), lambda p: ball(p, v(.040, .868, .560), v(.0245, .0360, .0480))                       # what he bites with
        yield .034, ('head',), lambda p: cone(p, v(0, .874, .620), v(0, .848, .748), .0465, .0325, .84)
        yield .014, ('head',), lambda p: ball(p, v(.0300, .919, .618), v(.0165, .0125, .0260), -12)                 # brows
        yield .012, ('head',), lambda p: ball(p, v(0, .862, .776), v(.0160, .0145, .0150))                          # nose
        yield .016, ('jaw',), lambda p: cone(p, v(0, .842, .610), v(0, .820, .735), .0290, .0170, .88)
        yield .014, ('ear_l',), lambda p: ball(p, v(.054, .955, .513), v(.0285, .0500, .0135), 6, 12)               # his ears stand
        yield .010, ('ear_l',), lambda p: cone(p, v(.058, .975, .512), v(.0660, 1.014, .510), .0170, .0065)
        yield .034, ('tail0',), lambda p: cone(p, tail[0] + v(0, .004, .02), tail[1], .0340, .0490)
        yield .010, ('tail1',), lambda p: cone(p, tail[1], tail[2], .0490, .0570)
        yield .010, ('tail2',), lambda p: cone(p, tail[2], tail[3], .0570, .0450)
        yield .010, ('tail3',), lambda p: cone(p, tail[3], tail[4], .0450, .0100)

    def relief(self, p):
        """He is old: his ribs show where the coat is thin, and the coat itself hangs in tufts."""
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
        s = z + (y - .70) * .42
        on = bell(z + .02, .13) * bell(y - .660, .070) * np.clip((x - .04) / .03, 0, 1)
        ribs = (np.cos(s * 2 * np.pi / .036) * .5 + .5) ** 1.6 - .45
        tuft = noise(p / v(.050, .030, .034) + 5.3) * .6 + noise(p / v(.024, .016, .018) + 2.1) * .4 - .5
        thick = np.clip((y - .42) / .12, 0, 1) * np.clip((.60 - z) / .08, 0, 1)
        return ribs * on * .0036 + tuft * thick * .0110

    def wide(self, P):
        w = np.where(P[:, 1] > .54, .044, .020)
        return np.where((P[:, 2] > .52) & (P[:, 1] > .78), .014, w)

    def tufts(self, main, m, a):
        """All along his neck, his back, his tail, behind his thighs, under his belly."""
        return np.select([np.isin(main, ['neck', 'nape']), np.isin(main, ['tail0', 'tail1', 'tail2', 'tail3']), main == 'thigh', np.isin(main, ['chest', 'back', 'loin', 'pelvis', 'blade']), main == 'arm', main == 'shank'],
                         [3.2, 3.4, 1.4 + 2.2 * (m[:, 2] < -.3), 1.3 + 1.6 * np.clip(m[:, 1] - .35, 0, 1) + 2.4 * np.clip(-m[:, 1] - .3, 0, 1), 1.4, .7 * (m[:, 2] < -.2)], 0.)

    def lock(self, rng, main):
        long = {'neck': (.040, .074), 'nape': (.034, .060), 'chest': (.034, .062), 'back': (.030, .055), 'loin': (.028, .050), 'pelvis': (.028, .050), 'blade': (.030, .052)}.get(main, (.040, .072) if main.startswith('tail') else (.024, .044))
        return rng.uniform(*long), rng.uniform(.0050, .0085), rng.uniform(.16, .42)

    def eyes(self):
        """The middle of each of his eyes, on his skin: the left one, then where the right one is on the mirror of it."""
        return self.onto(v(.036, .8985, .6420), v(.78, .36, .52))

    def coat(self, P, n, W, J):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        on = lambda *names: self.on(W, J, *names)
        head, legs, ears, tail = on('head', 'jaw'), on('fore', 'wrist', 'paw', 'hock', 'foot') + on('shank') * .6, on('ear'), on('tail0', 'tail1', 'tail2', 'tail3')
        size = np.where(head + legs > .5, .60, 1.35)
        h = self.strands(P, W, J, size)
        big = noise(P / .070 + 3.1) * .6 + noise(P / .027 + 9.7) * .4
        up = n[:, 1]
        # from the cape on his back to his belly, in ragged tongues
        k = np.clip((up + .10 + (big - .5) * .9) / .75, 0, 1)
        c = np.tile(SIDE, (len(P), 1))
        c = mix(c, v(.255, .205, .150), bell(up - .05, .30) * .55 * (1 - legs))                                     # a little rust between the two
        c = mix(c, PALE, np.clip((-up + .12 + (big - .5) * .7) / .55, 0, 1) * .92)
        c = mix(c, BACK, k ** .8 * .95)
        c = mix(c, BACK * .8, on('blade') * bell(z - .165, .040) * np.clip((y - .60) / .1, 0, 1) * .75)              # the dark bar behind his shoulder
        c = mix(c, v(.300, .268, .222), np.clip(legs, 0, 1) * (.55 + .45 * big))
        c = mix(c, v(.110, .102, .094), np.clip(legs, 0, 1) * bell(x - .084, .012) * np.clip(n[:, 2], 0, 1) * np.clip((.45 - y) / .1, 0, 1) * .8)      # a dark line down his forelegs
        c = mix(c, v(.045, .047, .050), tail * np.clip((.34 - y) / .06, 0, 1) * .95)                                 # the end of his tail
        c = mix(c, BACK * .9, tail * bell(y - .66, .040) * np.clip(-n[:, 2], 0, 1) * .8)
        # his face: pale cheeks and lips, a dark mask down to the nose, grey with age
        face = np.clip((z - .505) / .04, 0, 1) * np.clip(head + on('nape'), 0, 1)
        c = mix(c, v(.165, .150, .135), face * np.clip((y - .872) / .02, 0, 1))
        c = mix(c, v(.500, .478, .440), face * np.clip((.874 - y + (big - .5) * .03) / .022, 0, 1) * .95)
        c = mix(c, v(.500, .480, .445), face * np.clip((z - .640) / .05, 0, 1) * (.35 + .5 * big))
        c = mix(c, v(.460, .440, .405), face * bell(x - .030, .011) * bell(y - .925, .009) * bell(z - .620, .018) * .85)       # two pale marks above his eyes
        c = mix(c, v(.500, .470, .420), on('nape') * np.clip((x - .055) / .02, 0, 1) * np.clip((.875 - y) / .05, 0, 1) * .8)      # the ends of his ruff
        inner = ears * np.clip((n[:, 2] - .15) / .4, 0, 1)
        c = mix(c, BACK * .75, ears * (1 - inner))
        c = mix(c, v(.250, .200, .165), inner * np.clip(1 - np.abs(x - .056) / .016, 0, 1))
        c *= (.40 + 1.10 * h ** 1.2)[:, None]
        c = mix(c, v(.55, .54, .52), np.clip((self.strands(P, W, J, size, .06, .0022) - .84) * 5, 0, 1) * (.40 - .22 * k) * (1 - face * .5))   # white hairs among the others
        # what has happened to him: his old coat has come away in places, a long scar goes through his dead eye, others on his flank
        bare = np.zeros(len(P))
        for at, r, s in ((v(.080, .690, -.10), .040, 1), (v(-.088, .640, .060), .034, 1), (v(.060, .600, -.33), .030, 1), (v(-.062, .735, -.29), .028, 1)):
            bare = np.maximum(bare, np.clip((r - np.linalg.norm((P - at) / v(1, 1, 1.35), axis=1) - (big - .5) * .034) / .008, 0, 1))
        c = mix(c, v(.150, .115, .100) * (.8 + .4 * h[:, None]), bare * .85)
        cut = np.zeros(len(P))
        for a, b, w in ((v(-.030, .940, .600), v(-.036, .858, .668), .0032), (v(-.095, .73, .02), v(-.092, .60, .085), .0050), (v(-.095, .71, .055), v(-.090, .615, .115), .0038), (v(.086, .74, .115), v(.094, .64, .06), .0042)):
            t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            e = np.linalg.norm(P - a - t[:, None] * (b - a), axis=1) + (big - .5) * .004
            cut = np.maximum(cut, np.clip((w * 1.7 - e) / w, 0, 1))
        c = mix(c, v(.215, .130, .112), cut * .9)
        mud = np.clip((.17 - y + (big - .5) * .16) / .10, 0, 1)
        c = mix(c, v(.062, .049, .036) * (.7 + .5 * h[:, None]), mud * .60)
        # his feet, his mouth, his nose, his eyes
        side = np.where(y < .5, x - .084, 0)
        toes = np.clip(1 - np.abs(np.abs(side) - .0130 * (side != 0)) / .0030, 0, 1) + np.clip(1 - np.abs(side) / .0026, 0, 1)
        foot = on('paw', 'foot')
        c = mix(c, v(.010, .009, .008), toes * foot * np.clip(((y < .046) & (np.abs(up) < .95)) * 1., 0, 1) * .8)
        c = mix(c, v(.012, .011, .010), foot * np.clip((-up - .6) * 4, 0, 1))
        lip = .8330 + (z - .650) * -.14
        mouth = bell(y - lip, .0034) * np.clip((z - .615) / .02, 0, 1) * np.clip((.770 - z) / .012, 0, 1) * head
        c = mix(c, v(.006, .005, .005), mouth)
        nose = np.clip((.0195 - np.linalg.norm((P - v(0, .8640, .7800)) * v(1, 1, .9), axis=1)) / .004, 0, 1)
        c = mix(c, v(.009, .009, .010), nose)
        q = np.stack([x, y, z], 1) - self.eyes()
        d = np.linalg.norm(q, axis=1)
        dead = P[:, 0] < 0                                                                                           # the right one sees nothing any more
        c = mix(c, v(.005, .005, .005), np.clip((.0145 - d) / .0040, 0, 1))
        ring = np.clip((.0084 - d) / .0016, 0, 1)
        c = np.where(dead[:, None], mix(c, v(.40, .42, .42), ring * .9), mix(mix(c, v(.62, .38, .070), ring), v(.003, .003, .003), np.clip((.0034 - d) / .0012, 0, 1)))
        c = mix(c, v(.95, .95, .92), np.clip((.0030 - np.linalg.norm(q - v(-.001, .0045, .0030), axis=1)) / .0009, 0, 1) * ~dead)
        wet = np.maximum(nose, np.clip((.0120 - d) / .0015, 0, 1))
        m = self.combed(P, n, W, J, size, (1 - wet) * (1 - bare * .8))
        rough = .90 - .10 * h + .06 * mud
        rough = rough + (.22 - rough) * wet
        return c, m, np.clip(rough, .15, 1), wet


if __name__ == '__main__':
    Wolf().make(sys.argv)
