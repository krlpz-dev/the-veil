"""The boar: a heavy male, high in the shoulders, mud dried on his flanks.

    python3 tools/boar.py WORK public/assets [--look]        about a minute; --look only carves him and shows him in WORK/look.png

Where his joints are is in src/data/boar.json, how an animal is made in tools/beast.py."""
import sys

import numpy as np

from beast import Beast, ball, bell, cone, mix, noise, v

DARK = v(.050, .040, .034)                                                # his bristles
TIPS = v(.215, .170, .125)                                                # their ends


class Boar(Beast):
    name = 'boar'
    low, high = (-.26, -.012, -.78), (.26, 1.04, 1.06)
    triangles, hair = 8200, 1000
    lies = {'pelvis': (0, -.5, -1), 'loin': (0, -.45, -1), 'back': (0, -.45, -1), 'chest': (0, -.5, -1), 'neck': (0, -.35, -1), 'nape': (0, .1, -1), 'head': (0, .45, -.9), 'jaw': (0, -.3, -1), 'ear': (.5, .8, -.4),
            'tail0': (0, -1, -.4), 'tail1': (0, -1, -.1), 'tail2': (0, -1, 0), 'tail3': (0, -1, .1), 'blade': (.05, -.7, -.7), 'arm': (0, -.85, -.55), 'fore': (0, -1, -.12), 'wrist': (0, -1, .1), 'paw': (0, -.6, .8),
            'thigh': (.05, -.85, -.55), 'shank': (0, -.8, -.6), 'hock': (0, -1, .1), 'foot': (0, -.6, .8)}
    cuts = {'neck': (v(0, .690, .455), v(0, -.10, .99), .24), 'waist': (v(0, .640, -.150), v(0, 0, -1), .30), 'shoulder': (v(.086, .425, .240), v(.70, -.71, 0), .09),
            'elbow': (v(.146, .400, .222), v(0, -1, .06), .06), 'hip': (v(.100, .465, -.360), v(.40, -.92, 0), .10), 'knee': (v(.122, .395, -.330), v(0, -.94, -.34), .07)}

    def pieces(self):
        t, f, h, tail = self.T, self.F, self.H, self.tail
        yield .001, ('chest',), lambda p: ball(p, v(0, .640, .180), v(.186, .262, .265), 4)                         # a barrel, deepest between his arms
        yield .10, ('chest',), lambda p: ball(p, v(0, .845, .190), v(.092, .098, .200), 4)                          # the hump over his shoulders
        yield .10, ('back',), lambda p: ball(p, v(0, .655, -.060), v(.166, .208, .230), 3)
        yield .10, ('loin',), lambda p: ball(p, v(0, .645, -.240), v(.140, .182, .190), 6)
        yield .08, ('pelvis',), lambda p: ball(p, v(0, .630, -.410), v(.124, .158, .150), -18)
        yield .05, ('back',), lambda p: cone(p, v(0, .885, .10), v(0, .850, -.10), .030, .024)                      # the ridge along his back
        yield .05, ('loin',), lambda p: cone(p, v(0, .850, -.10), v(0, .805, -.30), .024, .022)
        yield .05, ('pelvis',), lambda p: cone(p, v(0, .805, -.30), v(0, .715, -.52), .022, .026)
        yield .06, ('blade_l',), lambda p: ball(p, v(.142, .665, .255), v(.060, .172, .108), 24, -4)
        yield .05, ('arm_l',), lambda p: cone(p, f[1] + v(-.010, .010, -.010), f[2] + v(0, .004, 0), .088, .060, .8)
        yield .03, ('arm_l',), lambda p: ball(p, f[2] + v(.002, .010, -.030), v(.024, .032, .026))
        yield .03, ('fore_l',), lambda p: cone(p, f[2] + v(0, -.012, .004), f[3] + v(0, .060, 0), .0540, .0330, .86)
        yield .006, ('fore_l',), lambda p: cone(p, f[3] + v(0, .060, 0), f[3], .0330, .0285, .88)
        yield .014, ('wrist_l',), lambda p: ball(p, f[3] + v(0, -.004, .004), v(.0300, .038, .0300))
        yield .006, ('wrist_l',), lambda p: cone(p, f[3], f[4], .0265, .0255, .94)
        yield .012, ('wrist_l',), lambda p: ball(p, f[4] + v(.013, .010, -.028), v(.0085, .013, .0095), 20)          # the small toes behind, that do not touch the ground
        yield .010, ('paw_l',), lambda p: np.minimum(ball(p, f[4] + v(.0145, -.040, .020), v(.0150, .034, .034), -24), ball(p, f[4] + v(-.0145, -.040, .020), v(.0150, .034, .034), -24))      # cloven
        yield .07, ('thigh_l',), lambda p: ball(p, v(.100, .560, -.400), v(.062, .176, .128), -14)
        yield .06, ('thigh_l',), lambda p: cone(p, h[0] + v(.004, -.06, .02), h[1] + v(-.004, .014, -.010), .112, .064, .68)
        yield .03, ('shank_l',), lambda p: ball(p, h[1] + v(0, .002, .008), v(.040, .048, .040))
        yield .03, ('shank_l',), lambda p: cone(p, h[1] + v(0, -.014, -.024), h[1] * .42 + h[2] * .58, .062, .0370, .76)
        yield .006, ('shank_l',), lambda p: cone(p, h[1] * .42 + h[2] * .58, h[2] + v(0, .014, .008), .0370, .0270, .78)
        yield .016, ('hock_l',), lambda p: ball(p, h[2] + v(0, .012, -.014), v(.0245, .036, .0265), -20)
        yield .010, ('hock_l',), lambda p: cone(p, h[2] + v(0, 0, -.002), h[3], .0285, .0250, .94)
        yield .012, ('hock_l',), lambda p: ball(p, h[3] + v(.013, .010, -.028), v(.0085, .013, .0095), 20)
        yield .010, ('foot_l',), lambda p: np.minimum(ball(p, h[3] + v(.0140, -.042, .018), v(.0145, .034, .033), -24), ball(p, h[3] + v(-.0140, -.042, .018), v(.0145, .034, .033), -24))
        yield .10, ('neck',), lambda p: cone(p, v(0, .690, .330), v(0, .712, .520), .190, .144, .94)                 # no neck to speak of
        yield .06, ('nape',), lambda p: cone(p, v(0, .712, .520), v(0, .716, .610), .144, .114, .94)
        yield .05, ('head',), lambda p: cone(p, v(0, .706, .620), v(0, .548, .830), .106, .064, .92)                 # a wedge
        yield .03, ('head',), lambda p: cone(p, v(0, .548, .830), v(0, .478, .950), .064, .0445, .90)
        yield .012, ('head',), lambda p: ball(p, v(0, .468, .972), v(.0410, .0425, .0165), -30)                      # his snout, flat at the end
        yield .05, ('head',), lambda p: ball(p, v(.078, .640, .655), v(.046, .086, .082))                            # what he bites with
        yield .026, ('head',), lambda p: ball(p, v(.060, .706, .706), v(.0210, .0155, .0350), -36)                   # brows
        yield .030, ('jaw',), lambda p: cone(p, v(0, .580, .690), v(0, .452, .892), .0520, .0290, .84)
        yield .008, ('head',), lambda p: ball(p, v(.043, .497, .892), v(.0170, .0190, .0240), -30)                   # the lip that his tusk lifts
        yield .003, ('head',), lambda p: cone(p, v(.048, .492, .902), v(.071, .520, .918), .0105, .0088)             # the tusk
        yield .004, ('head',), lambda p: cone(p, v(.071, .520, .918), v(.079, .560, .908), .0088, .0056)
        yield .003, ('head',), lambda p: cone(p, v(.079, .560, .908), v(.074, .588, .888), .0056, .0016)
        yield .020, ('ear_l',), lambda p: ball(p, v(.122, .862, .562), v(.0420, .0680, .0150), 14, 30)
        yield .02, ('tail0',), lambda p: cone(p, tail[0], tail[1], .0190, .0130)
        yield .004, ('tail1',), lambda p: cone(p, tail[1], tail[2], .0130, .0110)
        yield .004, ('tail2',), lambda p: cone(p, tail[2], tail[3], .0110, .0125)
        yield .006, ('tail3',), lambda p: cone(p, tail[3], tail[4], .0170, .0060)

    def relief(self, p):
        """Bristles in clumps, stiff with mud."""
        y, z = p[..., 1], p[..., 2]
        tuft = noise(p / v(.055, .034, .050) + 5.3) * .6 + noise(p / v(.026, .016, .024) + 2.1) * .4 - .5
        return tuft * np.clip((y - .38) / .1, 0, 1) * np.clip((.66 - z) / .08, 0, 1) * .0120

    def wide(self, P):
        w = np.where(P[:, 1] > .46, .055, .022)
        return np.where((P[:, 2] > .62) & (P[:, 1] > .40), .018, w)

    def tufts(self, main, m, a):
        """Thick along the ridge from his head to his tail, thinner on his flanks."""
        at = a.mean(1)
        ridge = bell(at[:, 0], .050) * np.clip(m[:, 1], 0, 1) * np.clip((at[:, 1] - .62) / .06, 0, 1)
        return np.select([np.isin(main, ['neck', 'nape', 'chest', 'back', 'loin', 'pelvis']), main == 'tail3', main == 'tail2', np.isin(main, ['blade', 'thigh', 'arm']), main == 'head', main == 'ear'],
                         [.9 + 15 * ridge + 1.1 * np.clip(-m[:, 1] - .3, 0, 1), 14., 5., .8, 1.2 * (at[:, 2] < .70), 1.2], 0.)

    def lock(self, rng, main):
        long, lift = ((.055, .105), (.55, 1.05)) if main in ('neck', 'nape', 'chest', 'back') else ((.040, .075), (.30, .60)) if main in ('loin', 'pelvis') else ((.040, .070), (.1, .25)) if main.startswith('tail') else ((.026, .048), (.14, .32))
        return rng.uniform(*long), rng.uniform(.0050, .0085), rng.uniform(*lift)

    def eye(self):
        return self.onto(v(.084, .684, .736), v(.86, .30, .40))

    def coat(self, P, n, W, J):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        on = lambda *names: self.on(W, J, *names)
        head, legs, ears = on('head', 'jaw'), on('fore', 'wrist', 'paw', 'hock', 'foot') + on('shank') * .7, on('ear')
        size = np.where(head + legs > .5, .70, 1.5)
        h = self.strands(P, W, J, size, .042, .0030)
        big = noise(P / .080 + 3.1) * .6 + noise(P / .030 + 9.7) * .4
        up = n[:, 1]
        c = np.tile(DARK, (len(P), 1))
        c = mix(c, TIPS, np.clip((h - .55) / .4, 0, 1) * (.35 + .55 * big) * (1 - legs * .8) * np.clip(1.1 - np.clip(up, 0, 1) * .6, 0, 1))
        c = mix(c, v(.150, .112, .080), np.clip((.62 - y) / .2, 0, 1) * (1 - np.clip(legs + head, 0, 1)) * .55)      # browner under him
        c = mix(c, DARK * .55, np.clip(legs, 0, 1) * .85)
        # his head: paler towards the snout, grizzled cheeks
        face = np.clip((z - .600) / .06, 0, 1) * np.clip(head + on('nape'), 0, 1)
        c = mix(c, v(.205, .172, .138), face * np.clip((z - .72) / .16, 0, 1) * (.45 + .5 * big))
        c = mix(c, v(.300, .262, .215), face * bell(x - .072, .030) * bell(y - .600, .060) * (.3 + .8 * big))
        c = mix(c, DARK * .6, ears * .8)
        c *= (.45 + 1.0 * h ** 1.2)[:, None]
        c = mix(c, v(.40, .37, .32), np.clip((self.strands(P, W, J, size, .07, .0020) - .86) * 6, 0, 1) * .35)      # grey bristles among the others
        # old cuts on his shoulder and his flank: he has fought others like him
        cut = np.zeros(len(P))
        for a, b, w in ((v(.198, .74, .25), v(.196, .60, .33), .0060), (v(.200, .70, .20), v(.196, .55, .27), .0045), (v(-.198, .72, .30), v(-.196, .58, .20), .0060), (v(-.164, .72, -.08), v(-.160, .58, -.14), .0050), (v(.074, .640, .800), v(.086, .570, .770), .0036)):
            t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            e = np.linalg.norm((P - a - t[:, None] * (b - a)) / v(3, 1, 1), axis=1) + (big - .5) * .005
            cut = np.maximum(cut, np.clip((w * 1.7 - e) / w, 0, 1))
        c = mix(c, v(.200, .120, .100), cut * .9)
        # he has rolled in the mud, and it has dried: pale and cracked on his flanks, black and wet on his legs
        dry = np.clip((noise(P / v(.16, .11, .16) + 21.4) * .7 + big * .45 - .60 - np.clip((y - .56) / .30, 0, 1) * .30) / .10, 0, 1) * (1 - np.clip(head, 0, 1) * .8) * (1 - np.clip(legs, 0, 1) * .9)
        crack = np.clip(np.abs(noise(P / .016 + 7.7) - .5) / .06, 0, 1)
        c = mix(c, v(.245, .205, .158) * (.55 + .45 * crack)[:, None] * (.80 + .35 * h[:, None]), dry * .72)
        mud = np.clip((.24 - y + (big - .5) * .20) / .10, 0, 1)
        c = mix(c, v(.040, .032, .025) * (.7 + .5 * h[:, None]), mud * .75)
        hoof = on('paw', 'foot') * np.clip((.052 - y) / .006, 0, 1)
        c = mix(c, v(.028, .025, .022), hoof)
        # his snout, his mouth, his tusks, his eyes
        disc = P - v(0, .468, .972)
        d = disc @ (v(0, -.50, .866))
        snout = np.clip((d - .004) / .004, 0, 1) * np.clip((.055 - np.linalg.norm(disc, axis=1)) / .006, 0, 1) * head
        c = mix(c, v(.140, .088, .074) * (.8 + .4 * big[:, None]), snout)
        side = disc @ v(0, .866, .50)
        c = mix(c, v(.006, .004, .004), snout * np.clip((.0105 - np.hypot((x - .0165) * 1.25, side - .004)) / .0030, 0, 1))
        lip = np.linalg.norm(np.stack([y - (.590 + (z - .690) * -.60)], 1), axis=1)
        c = mix(c, v(.006, .005, .005), bell(lip, .0045) * np.clip((z - .735) / .02, 0, 1) * np.clip((.935 - z) / .015, 0, 1) * head * .9)
        tusk = np.zeros(len(P))
        q = np.stack([x, y, z], 1)
        for a, b, r in ((v(.053, .497, .905), v(.071, .520, .918), .0125), (v(.071, .520, .918), v(.079, .560, .908), .0115), (v(.079, .560, .908), v(.074, .590, .887), .0085)):
            t = np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            tusk = np.maximum(tusk, np.clip((r - np.linalg.norm(q - a - t[:, None] * (b - a), axis=1)) / .002, 0, 1))
        c = mix(c, mix(np.tile(v(.560, .500, .370), (len(P), 1)), v(.240, .180, .105), np.clip((.530 - y) / .03, 0, 1) * .8), tusk)
        e = q - self.eye()
        d = np.linalg.norm(e, axis=1)
        c = mix(c, v(.004, .003, .003), np.clip((.0145 - d) / .0040, 0, 1))
        c = mix(c, v(.240, .070, .030), np.clip((.0072 - d) / .0016, 0, 1))
        c = mix(c, v(.95, .93, .88), np.clip((.0030 - np.linalg.norm(e - v(0, .0040, .0025), axis=1)) / .0009, 0, 1))
        wet = np.maximum(np.maximum(snout * .8, tusk * .7), np.clip((.0100 - d) / .0015, 0, 1))
        m = self.combed(P, n, W, J, size, (1 - np.maximum(wet, hoof)) * (1 - dry * .45), .042, .0030)
        rough = .90 - .12 * h + .06 * dry - .22 * mud
        rough = rough + (.26 - rough) * wet
        return c, m, np.clip(rough, .15, 1), wet


if __name__ == '__main__':
    Boar().make(sys.argv)
