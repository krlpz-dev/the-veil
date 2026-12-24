"""The dog: a thin one, black, grey at the muzzle.

    python3 tools/dog.py WORK public/assets [--look]        about a minute; --look only carves him and shows him in WORK/look.png

Where his joints are is in src/data/dog.json, how an animal is made in tools/beast.py."""
import sys

import numpy as np

from beast import Beast, ball, cone, mix, noise, v


class Dog(Beast):
    name = 'dog'
    lies = {'pelvis': (0, -.25, -1), 'loin': (0, -.18, -1), 'back': (0, -.22, -1), 'chest': (0, -.42, -1), 'neck': (0, -.8, -.7), 'nape': (0, -.75, -.7), 'head': (0, .12, -1), 'jaw': (0, 0, -1), 'ear': (.7, -.35, .4),
            'tail0': (0, -.8, -.6), 'tail1': (0, -.95, -.35), 'tail2': (0, -1, 0), 'tail3': (0, -1, .2), 'blade': (.05, -.8, -.5), 'arm': (0, -.8, -.6), 'fore': (0, -1, -.12), 'wrist': (0, -1, .1), 'paw': (0, -.3, 1),
            'thigh': (.08, -.9, -.45), 'shank': (0, -.75, -.65), 'hock': (0, -1, .1), 'foot': (0, -.3, 1)}

    def pieces(self):
        t, f, h, tail = self.T, self.F, self.H, self.tail
        yield .001, ('chest',), lambda p: ball(p, v(0, .543, .105), v(.078, .130, .190), 6)                         # a deep and narrow cage
        yield .06, ('chest',), lambda p: ball(p, v(0, .470, .190), v(.048, .070, .085), -14)                        # the keel between his arms
        yield .07, ('back',), lambda p: ball(p, v(0, .588, -.035), v(.060, .082, .130), 5)
        yield .07, ('loin',), lambda p: ball(p, v(0, .609, -.150), v(.047, .058, .120), 8)                          # nothing in his belly
        yield .05, ('pelvis',), lambda p: ball(p, v(0, .600, -.270), v(.058, .061, .092), -16)
        yield .022, ('back',), lambda p: cone(p, v(0, .658, .10), v(0, .673, -.06), .010, .011)                     # his spine
        yield .022, ('loin',), lambda p: cone(p, v(0, .673, -.06), v(0, .665, -.20), .011, .012)
        yield .024, ('pelvis',), lambda p: cone(p, v(0, .665, -.20), v(0, .630, -.35), .012, .017)
        yield .024, ('pelvis',), lambda p: ball(p, v(.041, .646, -.212), v(.015, .013, .028), -10)                  # the two points of his hips
        yield .025, ('pelvis',), lambda p: ball(p, v(.032, .600, -.355), v(.015, .017, .017))
        yield .026, ('chest',), lambda p: ball(p, v(0, .664, .165), v(.024, .017, .055), 8)                         # withers
        yield .034, ('blade_l',), lambda p: ball(p, v(.052, .585, .205), v(.021, .092, .043), 28, -8)
        yield .034, ('arm_l',), lambda p: cone(p, f[1] + v(-.004, 0, -.006), f[2] + v(0, .004, 0), .040, .030, .8)
        yield .020, ('arm_l',), lambda p: ball(p, f[2] + v(.002, .006, -.016), v(.012, .016, .013))                 # the point of the elbow
        yield .020, ('fore_l',), lambda p: cone(p, f[2] + v(0, -.008, .006), f[3] + v(0, .07, -.001), .0270, .0160, .86)
        yield .003, ('fore_l',), lambda p: cone(p, f[3] + v(0, .07, -.001), f[3], .0160, .0138, .86)
        yield .010, ('wrist_l',), lambda p: ball(p, f[3] + v(0, -.002, .003), v(.0148, .024, .0150))
        yield .003, ('wrist_l',), lambda p: cone(p, f[3], f[4], .0134, .0146, .92)
        yield .016, ('paw_l',), lambda p: ball(p, f[4] + v(.001, -.020, .022), v(.0255, .0205, .038), -6)
        yield .045, ('thigh_l',), lambda p: ball(p, v(.052, .515, -.250), v(.031, .118, .070), -20)
        yield .040, ('thigh_l',), lambda p: cone(p, h[0] + v(.004, -.05, .02), h[1] + v(-.004, .012, -.008), .058, .034, .62)
        yield .018, ('shank_l',), lambda p: ball(p, h[1] + v(0, .002, .006), v(.020, .027, .020))                    # knee
        yield .020, ('shank_l',), lambda p: cone(p, h[1] + v(0, -.012, -.016), h[1] * .42 + h[2] * .58, .033, .0175, .72)
        yield .003, ('shank_l',), lambda p: cone(p, h[1] * .42 + h[2] * .58, h[2] + v(0, .012, .006), .0175, .0126, .72)
        yield .014, ('shank_l',), lambda p: cone(p, h[1] * .7 + h[2] * .3 + v(0, 0, -.030), h[2] + v(0, .020, -.014), .009, .0068)      # the tendon behind it
        yield .012, ('hock_l',), lambda p: ball(p, h[2] + v(0, .010, -.012), v(.0122, .019, .013), -20)
        yield .006, ('hock_l',), lambda p: cone(p, h[2] + v(0, 0, -.002), h[3], .0146, .0136, .92)
        yield .016, ('foot_l',), lambda p: ball(p, h[3] + v(.001, -.0195, .022), v(.0232, .0190, .036), -6)
        yield .05, ('neck',), lambda p: cone(p, t['neck'] + v(0, -.035, -.02), t['nape'] + v(0, -.010, 0), .068, .049, .74)
        yield .012, ('nape',), lambda p: cone(p, t['nape'] + v(0, -.010, 0), t['head'] + v(0, .004, -.004), .049, .043, .8)
        yield .025, ('head',), lambda p: ball(p, v(0, .822, .428), v(.0435, .038, .058), -8)                         # skull
        yield .018, ('head',), lambda p: ball(p, v(.028, .804, .432), v(.018, .026, .036))                           # what he bites with
        yield .026, ('head',), lambda p: cone(p, v(0, .810, .470), v(0, .788, .590), .0325, .0205, .86)
        yield .011, ('head',), lambda p: ball(p, v(.0215, .831, .474), v(.0115, .0090, .018), -10)                   # brows
        yield .010, ('head',), lambda p: ball(p, v(0, .795, .609), v(.0118, .0108, .0110))                           # nose
        yield .012, ('jaw',), lambda p: cone(p, v(0, .782, .468), v(0, .764, .578), .0225, .0130, .88)
        yield .016, ('ear_l',), lambda p: ball(p, v(.047, .860, .404), v(.0085, .024, .025), 10, 34)                 # his ears stand up, then fall over
        yield .012, ('ear_l',), lambda p: ball(p, v(.066, .862, .423), v(.022, .0068, .027), -26, 30)
        yield .024, ('tail0',), lambda p: cone(p, tail[0], tail[1], .0210, .0140)
        yield .002, ('tail1',), lambda p: cone(p, tail[1], tail[2], .0140, .0118)
        yield .002, ('tail2',), lambda p: cone(p, tail[2], tail[3], .0118, .0090)
        yield .002, ('tail3',), lambda p: cone(p, tail[3], tail[4], .0090, .0045)


    def relief(self, p):
        """What can be counted on him: his ribs, the knots of his spine, the hollow behind them. Metres, outwards."""
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
        s = z + (y - .60) * .42                                             # they lean back as they go down
        on = np.exp(-((z + .005 - .04) / .115) ** 4) * np.exp(-((y - .555) / .075) ** 4) * np.clip((x - .025) / .03, 0, 1)
        ribs = (np.cos(s * 2 * np.pi / .0285) * .5 + .5) ** 1.6 - .45
        knots = (np.cos(z * 2 * np.pi / .034) * .5 + .5) ** 2 * np.exp(-(x / .012) ** 2) * np.clip((y - .635) / .02, 0, 1) * (z < .16) * (z > -.33)
        return ribs * on * .0052 + knots * .0040


    def wide(self, P):
        w = np.where(P[:, 1] > .45, .034, .016)
        return np.where((P[:, 2] > .40) & (P[:, 1] > .72), .011, w)

    def tufts(self, main, m, a):
        """Along his neck and his back, behind his thighs, under his tail."""
        return np.select([np.isin(main, ['neck', 'nape']), np.isin(main, ['tail0', 'tail1', 'tail2', 'tail3']), main == 'thigh', np.isin(main, ['chest', 'back', 'loin', 'pelvis', 'blade']), main == 'arm'],
                         [2.2 + 2 * np.clip(m[:, 1], 0, 1), 2.6 * (m[:, 2] < .2), 2.4 * (m[:, 2] < -.3), 1.8 * np.clip(m[:, 1] - .55, 0, 1) + .9 * np.clip(-m[:, 1] - .4, 0, 1), 1.2 * (m[:, 2] < -.2)], 0.)

    def eye(self):
        """The middle of his left eye, on his skin."""
        return self.onto(v(.024, .8185, .4870), v(.80, .34, .50))

    def coat(self, P, n, W, J):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        on = lambda *names: self.on(W, J, *names)
        head, legs, ears = on('head', 'jaw'), on('fore', 'wrist', 'paw', 'hock', 'foot') + on('shank') * .5, on('ear')
        size = np.where(head + legs > .5, .55, 1.)
        h = self.strands(P, W, J, size)
        big = noise(P / .055 + 3.1) * .6 + noise(P / .021 + 9.7) * .4
        up = np.clip(n[:, 1], 0, 1)
        c = np.tile(v(.062, .057, .054), (len(P), 1))
        c = mix(c, v(.112, .107, .106), up ** 1.5 * .8)                                                             # the moon has lain on his back for years
        c = mix(c, v(.120, .084, .056), np.clip((.50 - y) / .14, 0, 1) * (1 - np.clip(legs, 0, 1)) * .75)           # rust under him
        tan = np.clip(legs, 0, 1) * np.clip((.40 - y) / .16, 0, 1)
        c = mix(c, v(.180, .122, .076), tan * (.55 + .45 * big))
        c = mix(c, v(.150, .125, .098), np.exp(-((y - .515) / .055) ** 2) * np.clip((z - .235) / .03, 0, 1) * np.clip((.035 - x) / .02, 0, 1) * .8)    # a patch between his arms
        old = np.clip((z - .475) / .10, 0, 1) * head
        c = mix(c, v(.330, .318, .300), old * (.45 + .75 * big) * np.where(y > .812, .75, 1))                       # his muzzle is grey
        c = mix(c, v(.250, .240, .225), head * np.exp(-(((x - .020) / .008) ** 2 + ((y - .842) / .007) ** 2 + ((z - .480) / .012) ** 2)) * .9)
        c = mix(c, v(.060, .040, .034), ears * np.clip(-n[:, 1] * 1.5, 0, 1))
        c *= (.42 + 1.05 * h ** 1.25)[:, None]
        c = mix(c, v(.150, .148, .145), np.clip((self.strands(P, W, J, size, .05, .0021) - .86) * 6, 0, 1) * .45)       # white hairs among the others
        # what has happened to him: two old cuts on his right side, a bare place on his left hip
        for a, b, w in ((v(-.075, .60, .02), v(-.07, .515, .075), .0040), (v(-.074, .585, .055), v(-.072, .53, .095), .0030), (v(-.06, .56, -.235), v(-.072, .50, -.215), .0032)):
            t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            e = np.linalg.norm(P - a - t[:, None] * (b - a), axis=1) + (big - .5) * .004
            c = mix(c, v(.155, .108, .092), np.clip((w * 1.6 - e) / w, 0, 1) * .85)
        e = np.linalg.norm((P - v(.055, .625, -.235)) / v(1, 1, 1.4), axis=1) + (big - .5) * .016
        bald = np.clip((.021 - e) / .007, 0, 1)
        c = mix(c, v(.120, .088, .076), bald * .8)
        # mud
        mud = np.clip((.17 - y + (big - .5) * .16) / .10, 0, 1)
        c = mix(c, v(.062, .049, .036) * (.7 + .5 * h[:, None]), mud * .62)
        # his feet, his mouth, his nose, his eyes
        side = np.where(y < .4, x - .066, 0)
        toes = np.clip(1 - np.abs(np.abs(side) - .0095 * (side != 0)) / .0022, 0, 1) + np.clip(1 - np.abs(side) / .0020, 0, 1)
        foot = on('paw', 'foot')
        c = mix(c, v(.010, .009, .008), toes * foot * np.clip(((y < .035) & (np.abs(n[:, 1]) < .95)) * 1., 0, 1) * .8)
        c = mix(c, v(.012, .011, .010), foot * np.clip((-n[:, 1] - .6) * 4, 0, 1))
        lip = .7715 + (z - .50) * -.10
        mouth = np.exp(-((y - lip) / .0024) ** 2) * np.clip((z - .485) / .015, 0, 1) * np.clip((.603 - z) / .01, 0, 1) * head
        c = mix(c, v(.006, .005, .005), mouth)
        nose = np.clip((.0145 - np.linalg.norm((P - v(0, .797, .612)) * v(1, 1, .9), axis=1)) / .003, 0, 1)
        c = mix(c, v(.009, .009, .010), nose)
        E = self.eye()
        d = np.linalg.norm(np.stack([x, y, z], 1) - E, axis=1)
        c = mix(c, v(.004, .004, .004), np.clip((.0112 - d) / .0025, 0, 1))
        ball_ = np.clip((.0072 - d) / .0012, 0, 1)
        c = mix(c, v(.130, .078, .030), ball_)
        c = mix(c, v(.003, .003, .003), np.clip((.0036 - d) / .0010, 0, 1))
        c = mix(c, v(.95, .95, .92), np.clip((.0019 - np.linalg.norm(np.stack([x, y, z], 1) - E - v(-.001, .0030, .0020), axis=1)) / .0006, 0, 1))
        wet = np.maximum(nose, np.clip((.0085 - d) / .001, 0, 1))
        # how it faces
        m = self.combed(P, n, W, J, size, (1 - wet) * (1 - bald * .8))
        rough = .88 - .12 * h + .10 * mud
        rough = rough + (.22 - rough) * wet
        return c, m, np.clip(rough, .15, 1), wet


if __name__ == '__main__':
    Dog().make(sys.argv)
