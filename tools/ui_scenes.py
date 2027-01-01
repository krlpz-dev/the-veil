"""The paintings that move: the merchant, and whoever one meets. Nobody's mouth ever moves: his eyes, his breath and the light do.
python3 tools/ui_scenes.py <folder of the paintings> public/assets/ui [name ...]

Where things are in a painting is written once, in src/data/scenes.json, in parts of its width and of its height. The game reads the same file (src/ui/scene.js).
  lamp     [x, y, size]        the flame that lights it all
  cold                         no flame: the light comes from the sky, and a little mist goes past. night: how much of it is left far from where one looks
  swings   by, of, most, beat  what hangs or grows: from where, its outline, how far it swings (degrees), how long that takes (seconds). Three at most. soft: how gently its outline ends
           shakes              it trembles instead.  taps: it goes down and up again, over and over, a finger that counts.  rocks: it goes to and fro and never misses, somebody who puts a child to sleep. late: so much later than the others, in parts of its beat
           away                somebody who walks: how much smaller he is in the end.  pulls: it leans that far when a hand has it, and not before
           less                with pulls: how much smaller it is then, a hand that comes nearer to its elbow
           looks               a bird's head: it turns at once, and shows one eye or the other. by: the middle of its neck
  eyes     [x, y, rx, ry]      they shut now and then
  breath   by, of, head        what rises when he breathes, and what is only carried by it. still: he does not breathe any more, but his head can still move. beat, most: how long a breath lasts, how deep it is, for what is smaller than a man
  flames   [x, y, tall]        many small ones: where each of them has its foot, and how tall it is. In place of the third that swings
  wick     [x, y]              of a candle that has gone out, and can be lit
  near     [v, outline]        how close things are, 0 far to 1 near, one laid over the other. [x, y, rx, ry] is an outline too. ground: [y0, y1, v0, v1]
  fold     by, of, first, second  something that closes, a hand: along which line, where, how much shorter it is when it has closed, how much longer the closed one is before. Closed: a second painting of the same place
  grips    outline             what is in front of whatever it has closed on
  thing    name, at            what lies there and can be taken, [x, y, rx, ry]: it is cut out, and the place under it is painted over
  tilt     how far his face leans to one side, radians: his eyes with it
  dies     [x, y]              where the wick is of a flame that can go out, or be taken from there
  covers                       somebody who holds his cloak open: it can come over whoever looks
  lies     y                   from there down it gets darker while something is laid in front of it
  throws                       things roll over its ground: small bones, coins (scene.js)
  pool     by, of, flat, wide  black water in place of what swings: its middle, its shore, how flat one sees it, half its width
           fold, drops: true   what closes is a cloth, and it comes down: by: where the ground is
  dust     [x0, y0, x1, y1]    the wall dust runs down when somebody strikes it from behind
  travel   [x, y, near, x, y, near]   the eye goes over it, from there to there: how far it is moved, in parts of its height, and how much nearer one is. Only src/data/views.js
  raised                       it may be carried higher than its own foot, which is lost in the dark: a name is written there (src/ui/named.js)
  face     y, or [y, y]        how high his face is, from where to where while the eye travels: on a phone on its side it stays above his name
  dream    v                   what is white in it moves as if one saw it through water: how far, in parts of its height
  smoulders y                  what lies from there down burns from within: smoke and embers go up from it, and the wind takes them to the right. Only where it is cold
  sews                         a thread goes from one hand to somebody, and a cut can be closed with it: the game draws both (scene.js)

held_hand.webp          his left hand and its sleeve, as he sees them himself: tones above, shape below. It reaches into all of them (hand, on the command line)
held_palm.webp          the same hand open, seen from above: what he gives lies on it. Cut out of view_hands.png, one of the paintings of the scholars (palm, on the command line)
scene_<name>.webp       the painting, in grey: the game prints it in dots (src/ui/scene.js)
scene_<name>_map.webp   two cells. Left, R G B: the three that swing, or R: the black water. B, with grips: what is in front. Right, R: his breath, G: how near, B: what is only carried, or what closes
scene_<name>_2.webp     the same, closed      held_<thing>.webp   what lay there: tones above, shape below
held_bird.webp          a small bird that beats its wings, six pictures side by side      held_feather.webp   what it leaves behind (both: bird, on the command line)      held_third.webp   somebody's shadow (third)"""
import json, sys
from pathlib import Path

import cv2
import numpy as np

W, H, CW, CH = 576, 1024, 162, 288
CRISP = 2.4                                                                    # a little more than one dot of the print, on a phone (BROAD in src/ui/scene.js): what is as small as that has to stand out twice as much, or an eye is lost between the dots
HERE = Path(__file__).resolve().parent.parent
PLACES = json.loads((HERE / 'src/data/scenes.json').read_text())
# What is done to each of them before it is printed. fix: what the painter has put there and nobody had then: a spot to paint over. over: the same for something large, a piece of ground is laid over it: from, to, half its size, in dots of W x H
# moved: a piece of it is laid somewhere else: from, to, half its size, how large it is then, how far it is turned (degrees); 'light': only where it is brighter than what is there.  cap: outline, v: no large part of what is in there is brighter than v
# shifts: outline, [dx, dy]: what is in there is laid somewhere else, and stays where it was as well where nothing covers it.  dims: x, y, near, far, low: it is lit from there, and how much is left of that light beyond far.  gains: outline, how much brighter it is in there, 1 when this is not for the second painting.  keeps: outline: nothing of all this is done to what is in there
# less: the whole of it is made smaller, and stands that far from the top: the night goes on round it. Below zero: what is above goes out of the picture. A third one: where the night begins beside it, in parts of its width from its middle.  lays: another painting of the same place, and the outline of what is taken from it  crop: x, y, wide, tall: only that part of the painting is used  sewn: a mouth with stitches that were painted finer than a dot of the print: the line of it, from one end to the other, with a stitch in every point between them, and how far each goes up and down  tone: gamma, how far the lines stand out, white
GLOW = ([[.27, .66], [.34, .63], [.44, .66], [.47, .74], [.44, .82], [.27, .82]], .74)
CANDLE = [[.322, .722], [.336, .722], [.342, .742], [.340, .756], [.320, .756], [.318, .742]]
CLOTH = ([[.13, .425], [.30, .40], [.42, .39], [.56, .44], [.70, .475], [.55, .525], [.45, .55], [.30, .52]], .74)
ALL, SHIRT = [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, .40], [.14, .39], [.32, .35], [.36, .345], [.40, .42], [.50, .56], [.58, .46], [.64, .345], [.68, .345], [.84, .39], [1, .42], [1, .72], [.80, .70], [.68, .76], [.56, .80], [.40, .78], [.24, .70], [0, .74]]
# The jewels that would not be whole on a narrow screen, or would lie behind their own name.
LESS = {'epingle': (.84, .05, .46), 'camee': (.88, .03, .42), 'fibule': (.86, .06, .46), 'chapelet': (.92, -.045, .42), 'perles': (1, -.07)}
# crypte, scholars, water, calm, eyering: photographs made before there was a game. calm is water without the dagger
RAW = {'nave': dict(src='vues/nave_2.png', cap=[(ALL, .84)], tone=(.80, .9, .88)), 'crypte': dict(src='crypt.jpg', gains=[([[.24, .05], [.74, .05], [.74, .44], [.24, .44]], 1.7, 30)], cap=[(ALL, .66)], tone=(.85, .9, .92)), 'water': dict(src='water.jpg', cap=[(ALL, .62)], tone=(1.0, .9, .90)), 'calm': dict(src='water_b.png', cap=[(ALL, .62)], tone=(1.0, .9, .90)), 'eyering': dict(src='eyering.jpg', cap=[(ALL, .80)], tone=(.9, .9, .90)),
       'burnt': dict(src='burnt.png', tone=(1.1, 1.0, .92)),                          # him, and the cloth of another painting of him under his knees
       'scholars': dict(src='scholars_bare.png', cap=[(ALL, .90)], tone=(1.0, .9, .94)),
       'scholars_near': dict(src='scholars_near.png', cap=[(ALL, .95)], tone=(1.0, .9, .94)),
       'pedlar': dict(src='pedlar_3.png', fix=[(.5525, .4415, .010, .0125)], tone=(.74, 1.15, .92)),
       'pool': dict(src='pool_2.png', over=[((330, 720), (460, 158), (62, 78)), ((300, 900), (440, 782), (74, 66))], tone=(.80, .9, .84)),
       'mud': dict(src='hand_4.png', closed='hand_4b.png', bare=[((286, 409), (295, 349), (42, 38))], hole=(.5165, .3385, .0290, .0135), tone=(.92, .95, .84)),
       'gift': dict(src='gift_1.png', tone=(.74, .9, .84)), 'gone': dict(src='gift_1b.png', tone=(.80, .9, .74)),
       'count': dict(src='count_1.png', fix=[(.4925, .4515, .037, .031)], tone=(.86, .9, .86)), 'door': dict(src='door_2.png', tone=(.90, .9, .88)),
       'blind': dict(src='blind_1.png', tone=(.92, .9, .92)), 'coat': dict(src='coat_2.png', tone=(1.10, .9, .98)),
       'guard': dict(src='guard_2.png', moved=[((.5365, .4665), (.768, .668), (.0195, .0215), 1.55, 9)], cap=[(ALL, .72)], tone=(.96, .9, .92)), 'fallen': dict(src='guard_2b.png', cap=[(ALL, .64)], tone=(.96, .9, .92)),
       'noble': dict(src='noble_2.png', cap=[(ALL, .40)], tone=(.84, .9, .86)),
       'flame': dict(src='flame_1.png', over=[((362, 432), (279, 436), (52, 76))], fix=[(.4885, .518, .042, .034)], moved=[((.4845, .408), (.4865, .4765), (.088, .066), 1, 0, 'light')], tone=(.84, .9, .94)),
       'sewn': dict(src='sewn_2.png', cap=[(SHIRT, .50)], less=(.73, .02), sewn=([(.4375, .2396), (.4444, .2390), (.4661, .2374), (.4878, .2364), (.5095, .2365), (.5312, .2374), (.5521, .2390), (.5590, .2396)], .0117), tone=(.98, .9, .92)), 'scream': dict(src='sewn_2b.png', cap=[(SHIRT, .50)], less=(.73, .02), tone=(.98, .9, .92)),
       'wake': dict(src='wake_3.png', cap=[(ALL, .66)], less=(1, -.12), tone=(1.0, .9, .94)), 'bare': dict(src='wake_3b.png', cap=[(ALL, .66)], less=(1, -.12), tone=(1.0, .9, .94)),
       'bird': dict(src='bird_1.png', closed='bird_1b.png', cap=[(ALL, .62)], tone=(1.0, .95, .90)),
       'bones': dict(src='bones_1.png', lays=[('bones_1b.png', [[0, .505], [.30, .505], [.36, .49], [.42, .50], [.55, .50], [.58, .49], [.65, .53], [1, .55], [1, 1], [0, 1]])], fix=[(.4845, .4510, .012, .0065)], tone=(.86, .9, .84)), 'stare': dict(src='bones_1b.png', tone=(.86, .9, .84)),
       'roots': dict(src='roots_3.png', cap=[(ALL, .72)], less=(1, -.05), tone=(1.0, .95, .84)), 'freed': dict(src='roots_3b.png', cap=[(ALL, .72)], less=(1, -.05), tone=(1.0, .95, .84)),
       'coach': dict(src='coach_4.png', closed='coach_4b.png', gains=[([[.499, .215], [.513, .215], [.526, .35], [.488, .35]], .22, 1)], cap=[(ALL, .62), ([[0, 0], [1, 0], [1, .14], [.7, .082], [.3, .082], [0, .16]], .30)], less=(.86, -.02), tone=(1.0, .95, .84)),
       'veil': dict(src='veil_3.png', closed='veil_3b.png', gains=[([[.46, .24], [.52, .21], [.58, .23], [.60, .30], [.58, .35], [.53, .37], [.47, .33]], 1.6, 1)], cap=[(ALL, .50)], tone=(1.0, .95, .78)),
       'wall': dict(src='wall_3.png', gains=[GLOW], dims=(.33, .72, .04, .47, .05), cap=[(ALL, .72)], keeps=[CANDLE], less=(1, -.14), tone=(1.30, .95, .92)),
       'sews': dict(src='sews_1t.png', cap=[(ALL, .74)], tone=(1.0, .95, .90)),
       'cradle': dict(src='cradle_1.png', bare=[((286, 462), (309, 517), (22, 17))], gains=[CLOTH], cap=[(ALL, .70)], tone=(1.0, .95, .90)),
       'turned': dict(src='cradle_1.png', lays=[('cradle_1b.png', [[.33, .05], [.62, .045], [.71, .11], [.71, .16], [.60, .22], [.45, .25], [.35, .21]])], over=[((286, 462), (309, 517), (22, 17))], gains=[CLOTH], cap=[(ALL, .70)], tone=(1.0, .95, .90)),
       'dog': dict(src='dog_2.png', cap=[(ALL, .66)], tone=(1.0, .95, .90)), 'dog_up': dict(src='dog_2c.png', cap=[(ALL, .66)], tone=(1.0, .95, .90)),
       'open': dict(src='wall_3b.png', gains=[([[.40, .70], [.40, .51], [.44, .485], [.44, .43], [.49, .42], [.54, .43], [.54, .485], [.58, .51], [.58, .70]], 6.0), GLOW], dims=(.33, .72, .04, .47, .05), cap=[(ALL, .72)], keeps=[CANDLE], less=(1, -.14), tone=(1.30, .95, .92))}
# A gravedigger, the one who counts, a dying scholar, a man at the edge of a cliff: each of them before he is answered, and after.
RAW |= {'graves': dict(src='graves_1.png', cap=[(ALL, .72)], tone=(1.0, .95, .90)), 'sized': dict(src='graves_2.png', cap=[(ALL, .72)], tone=(1.0, .95, .90)),
       'chalk': dict(src='chalk_1.png', cap=[(ALL, .80)], tone=(.90, .95, .94)), 'chalked': dict(src='chalk_2.png', cap=[(ALL, .80)], tone=(.90, .95, .94)),
       'ink': dict(src='ink_1.png', cap=[(ALL, .80)], tone=(.92, .95, .92)), 'hands': dict(src='ink_2.png', cap=[(ALL, .80)], tone=(.92, .95, .92)),
       'cups': dict(src='cups_1.png', cap=[(ALL, .66)], tone=(1.15, .95, .88)), 'shared': dict(src='cups_2.png', cap=[(ALL, .66)], tone=(1.15, .95, .88))}
# Paintings without anybody to talk to (src/data/views.js)
RAW |= {
       'troncs': dict(src='vues/troncs_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'lisiere': dict(src='vues/lisiere_1.png', fix=[(.497, .649, .024, .034)], cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'lacnoir': dict(src='vues/cave_2.png', gains=[([[0, .02], [1, .02], [1, .50], [0, .60]], 1.35, 60), ([[.58, .36], [.86, .36], [.86, .72], [.58, .72]], 1.25, 40)], cap=[(ALL, .90)], tone=(1.0, 0.9, 0.92)),
       'rue': dict(src='vues/rue_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'incendie': dict(src='vues/incendie_1.png', crop=[0, .03, .62, .62], cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'clocher': dict(src='vues/clocher_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92), fix=[(0.465, 0.063, 0.045, 0.034)]),
       'arche': dict(src='vues/arche_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'voutes': dict(src='vues/voutes_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'maree': dict(src='vues/beach.png', cap=[(ALL, .88)], tone=(1.0, 0.92, 0.94)),
       'marches': dict(src='vues/marches_1.png', fix=[(.49, .41, .024, .034)], cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'chateau': dict(src='vues/chateau_1.png', fix=[(.445, .797, .026, .032), (.44, .610, .016, .018)], cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'seul': dict(src='vues/seul_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'corbeaux': dict(src='vues/corbeaux_2.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'cordes': dict(src='vues/cordes_2.png', fix=[(.485, .857, .055, .075)], cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'puits': dict(src='vues/puits_3.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'gisants': dict(src='vues/gisants_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'coffre': dict(src='vues/coffre_4.png', cap=[(ALL, 0.88)], tone=(1.0, 0.9, 0.92)),
       'transe': dict(src='vues/transe_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'arbre': dict(src='vues/arbre_1.png', cap=[(ALL, 0.95)], tone=(1.0, 0.95, 0.92)),
       'cage': dict(src='vues/cage_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'corde': dict(src='vues/corde_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'pont': dict(src='vues/pont_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'loups': dict(src='vues/loups_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'creuser': dict(src='vues/creuser_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'couronne': dict(src='vues/couronne_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'procession': dict(src='vues/procession_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'etang': dict(src='vues/etang_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'loup_loin': dict(src='vues/loup_loin_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'loup_oeil': dict(src='vues/loup_oeil_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'sanglier': dict(src='vues/sanglier_2.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'dormeurs': dict(src='vues/dormeurs_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'cierge': dict(src='vues/cierge_1.png', cap=[(ALL, 0.95)], tone=(1.0, 0.95, 0.92)),
       'pupille': dict(src='vues/pupille_3.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'assise': dict(src='vues/assise_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'crane': dict(src='vues/crane_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'garde': dict(src='vues/garde_2.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'bete': dict(src='vues/bete_1.png', fix=[(.455, .885, .075, .10)], cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'doigts': dict(src='vues/doigts_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'maudit': dict(src='vues/maudit_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'noble_seuil': dict(src='vues/noble_seuil_3.png', crop=(.07, 0, .86, .86), cap=[(ALL, .84)], tone=(.76, .9, .88)),
       'oeil': dict(src='vues/oeil_2.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'crete': dict(src='vues/crete_2.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'veille': dict(src='vues/veille_6.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'revenant': dict(src='vues/revenant_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'malthaus': dict(src='vues/malthaus_4.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'ecrit': dict(src='vues/ecrit_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'tranche': dict(src='vues/tranche_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'leve': dict(src='vues/leve_3.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'aube': dict(src='vues/aube_3.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'mains': dict(src='vues/mains_2.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'cercle': dict(src='vues/cercle_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'duel': dict(src='vues/duel_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'fuite': dict(src='vues/fuite_2.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'boue': dict(src='vues/boue_2.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'fumee': dict(src='vues/fumee_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'erudit': dict(src='vues/erudit_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'fente': dict(src='vues/fente_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'acier': dict(src='vues/acier_1.png', cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'lames': dict(src='vues/lames_2.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'genou': dict(src='vues/genou_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'champ': dict(src='vues/champ_1.png', fix=[(.62, .428, .045, .060)], cap=[(ALL, 0.86)], tone=(1.0, 0.9, 0.92)),
       'braises': dict(src='vues/braises_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),
       'dame_pre': dict(src='vues/dame_pre_1.png', cap=[(ALL, 0.86)], tone=(1.22, 0.9, 0.92)),
       'dame_crete': dict(src='vues/dame_crete_1.png', cap=[(ALL, 0.86)], tone=(1.22, 0.9, 0.92)),
       'dame_lueur': dict(src='vues/dame_lueur_3.png', cap=[(ALL, 0.86)], tone=(1.22, 0.9, 0.92)),
       'dame_geante': dict(src='vues/dame_geante_1.png', cap=[(ALL, 0.86)], tone=(1.22, 0.9, 0.92)),
       'dame_reflet': dict(src='vues/dame_reflet_1.png', cap=[(ALL, 0.86)], tone=(1.22, 0.9, 0.92)),
       'scholars_hands': dict(src='erudits/view_hands.png', cap=[(ALL, .9)], tone=(1.0, .9, .94)),
       'dame_eau': dict(src='vues/dame_eau_1.png', cap=[(ALL, 0.86)], tone=(1.22, 0.9, 0.92)),
       'lac': dict(src='vues/lac_1.png', cap=[(ALL, 0.8)], tone=(1.0, 0.9, 0.92)),                 # both made by ui_lake.py
       'dame_dague': dict(src='vues/dague_1.png', cap=[(ALL, 0.86)], tone=(1.1, 0.9, 0.92)),
       'dame_escalier': dict(src='vues/dame_escalier_1.png', cap=[(ALL, 0.86)], tone=(1.22, 0.9, 0.92)),
       'dame_seuil': dict(src='vues/dame_seuil_1.png', cap=[(ALL, 0.86)], tone=(1.22, 0.9, 0.92)),
}
RAW |= {n: dict(src=f, crop=[.19, .115, .66, .66], tone=(.84, .9, .88)) for n, f in (('pane', 'pane_1.png'), ('pane_low', 'pane_low.png'), ('pane_gives', 'pane_gives.png'))}
RAW['gabriel'] = dict(src='gabriel.png', cap=[(ALL, .84)], tone=(.88, .95, .88))
RAW |= {n: dict(src=f'{n}.png', crop=c, cap=[(ALL, .84)], tone=(.88, .95, .84)) for n, c in (('weary', [.064, .03, .86, .86]), ('slump', [.02, .03, .96, .96]), ('slump_read', [.02, .03, .96, .96]))}
RAW |= {n: dict(src=f'{n}.png', cap=[(ALL, .86)], tone=(t, .93, .88)) for n, t in (('messenger', .95), ('captain', .92), ('surgeon', .84), ('banner', .92), ('wheel', .95), ('roll', 1.0), ('ringed', .95), ('five', .95), ('stones', .92), ('bench', .92), ('trims', 1.0), ('hound', .92), ('maze', 1.05), ('rack', .8), ('lodge', .95))}      # the last camp and the domain
# the town, the forges and the abbey
RAW |= {n: dict(src=f'{f}.png', cap=[(ALL, .86)], tone=(.92, .93, .88)) for n, f in (('keys', 'p_logeuse'), ('grille', 'p_preteur'), ('letter', 'p_convoi'), ('daughter', 'p_fille'), ('scaffold', 'p_echafaud'), ('street', 'p_ville'), ('roofs', 'p_toits'), ('smith', 'p_maitre'), ('coal', 'p_porteuse'), ('blade', 'p_epee'), ('pour', 'p_coulee'), ('welded', 'p_fer'), ('hearth', 'p_geante'), ('forge', 'p_forges'), ('healer', 'p_herboriste'), ('binder', 'p_relieur'), ('cell', 'p_cellule'), ('office', 'p_office'), ('belfry', 'p_clocher'), ('abbey', 'p_abbaye'))}
# The corrupted jewels (src/data/jewels.js)
RAW |= {i: dict(src=f'jewel_{i}.png', cap=[(ALL, .78)], tone=(.86, .95, .86), **({'less': LESS[i]} if i in LESS else {})) for i in ('bandeau', 'pendant', 'epingle', 'perles', 'medaillon', 'pendentif', 'camee', 'sceau', 'bracelet', 'fibule', 'chapelet')}
soft = lambda a, s: cv2.GaussianBlur(np.asarray(a, np.float32), (0, 0), s)


def area(outline, blur, w=CW, h=CH, k=4):
    m = np.zeros((h * k, w * k), np.uint8)
    if not outline: return np.ones((h, w), np.float32)
    cv2.fillPoly(m, [np.int32([[x * w * k, y * h * k] for x, y in outline])], 255, cv2.LINE_AA)
    return cv2.resize(soft(m, blur * k), (w, h), interpolation=cv2.INTER_AREA) / 255


ring = lambda x, y, rx, ry: [[x + rx * np.cos(a), y + ry * np.sin(a)] for a in np.linspace(0, 2 * np.pi, 24, False)]


# What is laid somewhere else is taken from the painting as it was before anything was painted over.
def was(o, name, src, i):
    if 'moved' not in o: return []
    p = cv2.imread(str(src / o['src']), cv2.IMREAD_GRAYSCALE); return [(*m, p) for m in o['moved']]


# closed: the second painting of it. bare: without what lies there
def picture(name, src, closed=False, bare=False):
    o = RAW[name]
    i = cv2.imread(str(src / o['closed' if closed else 'src']), cv2.IMREAD_GRAYSCALE); h, w = i.shape
    if 'crop' in o: x, y, a, b = o['crop']; i = cv2.resize(i[int(y * h):int((y + b) * h), int(x * w):int((x + a) * w)], (w, h), interpolation=cv2.INTER_CUBIC)
    if closed: i = cv2.resize(i, (1152, 2048), interpolation=cv2.INTER_CUBIC); h, w = i.shape
    for other, outline in o.get('lays', []):
        m = cv2.resize(area(outline, 1), (w, h), interpolation=cv2.INTER_LINEAR); i = (i * (1 - m) + cv2.resize(cv2.imread(str(src / other), cv2.IMREAD_GRAYSCALE), (w, h), interpolation=cv2.INTER_CUBIC) * m).clip(0, 255).astype(np.uint8)
    for (sx, sy), (dx, dy), (rx, ry) in o.get('over', []) + (o.get('bare', []) if bare else []):
        k = w // W; c = cv2.cvtColor(i, cv2.COLOR_GRAY2BGR); p = c[(sy - ry) * k:(sy + ry) * k, (sx - rx) * k:(sx + rx) * k]; m = np.zeros(p.shape[:2], np.uint8)
        cv2.ellipse(m, (rx * k, ry * k), (int(rx * k * .93), int(ry * k * .93)), 0, 0, 360, 255, -1); i = cv2.seamlessClone(p, c, m, (dx * k, dy * k), cv2.NORMAL_CLONE)[..., 0]
    for x, y, rx, ry in o.get('fix', []):
        m = np.zeros_like(i); cv2.ellipse(m, (int(x * w), int(y * h)), (int(rx * w), int(ry * h)), 0, 0, 360, 255, -1); i = cv2.inpaint(i, m, 7, cv2.INPAINT_TELEA)
    for (sx, sy), (dx, dy), (rx, ry), k, turn, *light in was(o, name, src, i):
        p = light.pop() if light and not isinstance(light[-1], str) else i; M = cv2.getRotationMatrix2D((sx * w, sy * h), -turn, k); M[0, 2] += (dx - sx) * w; M[1, 2] += (dy - sy) * h; m = np.zeros((h, w), np.float32)
        cv2.ellipse(m, (int(sx * w), int(sy * h)), (int(rx * w * .86), int(ry * h * .86)), 0, 0, 360, 1, -1) if light else cv2.rectangle(m, (int((sx - rx) * w), int((sy - ry) * h)), (int((sx + rx) * w), int((sy + ry) * h)), 1, -1)
        m = soft(m, rx * w * .12 if light else 2); p, m = cv2.warpAffine(p, M, (w, h), flags=cv2.INTER_CUBIC).astype(np.float32), cv2.warpAffine(m, M, (w, h)); i = (i + (np.maximum(p - i, 0) if light else p - i) * m).clip(0, 255).astype(np.uint8)
    first = i
    for outline, (dx, dy) in o.get('shifts', []):
        m = cv2.resize(area(outline, .8), (w, h), interpolation=cv2.INTER_LINEAR); M = np.float32([[1, 0, dx * w], [0, 1, dy * h]]); m = cv2.warpAffine(m, M, (w, h)); i = (i * (1 - m) + cv2.warpAffine(i, M, (w, h)) * m).clip(0, 255).astype(np.uint8)
    if 'dims' in o:
        x, y, near, far, low = o['dims']; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); d = np.clip((np.hypot((xx / w - x) * W / H, yy / h - y) - near) / (far - near), 0, 1); i = (i * (1 - (1 - low) * d * d * (3 - 2 * d))).clip(0, 255).astype(np.uint8)
    for outline, k in ((q[0], q[1]) for q in o.get('gains', []) if not (closed and len(q) > 2)): i = (i * (1 + (k - 1) * cv2.resize(area(outline, 3), (w, h), interpolation=cv2.INTER_LINEAR))).clip(0, 255).astype(np.uint8)
    for outline, v in o.get('cap', []):
        m = cv2.resize(area(outline, 1.2), (w, h), interpolation=cv2.INTER_LINEAR); u = i.astype(np.float32) / 255; q = cv2.resize(u, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
        for _ in range(3): q = cv2.bilateralFilter(q, 0, .16, 9)
        q = cv2.resize(q, (w, h), interpolation=cv2.INTER_LINEAR); low = np.where(q > v * .6, v * .6 + v * .4 * np.tanh((q - v * .6) / (v * .4) * .55), q); i = (u * (1 + (low / np.maximum(q, .02) - 1) * m) * 255).clip(0, 255).astype(np.uint8)
    for outline in o.get('keeps', []): m = cv2.resize(area(outline, .7), (w, h), interpolation=cv2.INTER_LINEAR); i = (i * (1 - m) + first * m).astype(np.uint8)
    a = cv2.resize(i, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    if 'less' in o:
        k, top, *side = o['less']; b = cv2.resize(i, (round(W * k), round(H * k)), interpolation=cv2.INTER_AREA).astype(np.float32)[max(0, round(-H * top)):] / 255; bh, bw = b.shape; t, x = max(0, round(H * top)), (W - bw) // 2; a = cv2.copyMakeBorder(b, t, max(0, H - bh - t), x, W - bw - x, cv2.BORDER_REFLECT_101)[:H]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); far = np.hypot(np.maximum(0, np.abs(xx - W / 2) - bw * (side[0] if side else .37)) / (W * .16) * (bw < W), np.maximum(0, yy - t - bh * .80) / (H * .17)); far = np.clip(far, 0, 1); a = a * (1 - far) ** 1.2 + far * .02
    if 'sewn' in o:
        k, m = 4, np.zeros((H * 4, W * 4), np.uint8); at = lambda x, y: (round(x * W * k), round(y * H * k)); line, up = o['sewn']; xs, ys = zip(*line); q = .8 * cv2.resize(area([[min(xs), min(ys) - up], [max(xs), min(ys) - up], [max(xs), max(ys) + up], [min(xs), max(ys) + up]], .4), (W, H), interpolation=cv2.INTER_LINEAR)
        a = a * (1 - q) + cv2.morphologyEx(a, cv2.MORPH_CLOSE, np.ones((5, 5))) * q; cv2.polylines(m, [np.int32([at(x, y) for x, y in line])], False, 255, 12, cv2.LINE_AA)
        for x, y in line[1:-1]: cv2.line(m, at(x + .002, y - up), at(x - .002, y + up), 255, 10, cv2.LINE_AA)
        a = a * (1 - .97 * cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)
    g, lines, white = o['tone']
    a = np.clip(a / white, 0, 1) ** g
    return np.clip(a + (a - soft(a, CRISP)) * lines * 2 + (a - soft(a, 14)) * .18, 0, 1)


# What lies there, cut out as it is painted: the outline of it, without the hole in its middle.
def taken(name, src, d):
    x, y, rx, ry = d['thing']['at']; a = picture(name, src); k = 4; m = np.zeros((H * k, W * k), np.uint8); at = lambda x, y, rx, ry, v: cv2.ellipse(m, (int(x * W * k), int(y * H * k)), (int(rx * W * k), int(ry * H * k)), 0, 0, 360, v, -1, cv2.LINE_AA)
    at(x, y, rx, ry, 255); hole = RAW[name].get('hole')
    if hole: at(*hole, 0)
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; r = np.s_[round((y - ry) * H) - 4:round((y + ry) * H) + 4, round((x - rx) * W) - 4:round((x + rx) * W) + 4]
    return np.vstack([a[r], m[r]])


def parts(d):
    m = np.zeros((CH, CW * 2, 3), np.float32)
    for k, s in enumerate(d.get('swings', [])[:3]): m[:, :CW, k] = area(s['of'], s.get('soft', 1.3))
    if 'grips' in d: m[:, :CW, 2] = area(d['grips'], .5)
    if 'flames' in d:                                                          # nothing at its foot, all of it at its point
        yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32); xx, yy = (xx + .5) / CW, (yy + .5) / CH
        for x, y, tall in d['flames']: up = (y - yy) / tall; m[:, :CW, 2] = np.maximum(m[:, :CW, 2], np.clip(up, 0, 1) * np.clip(1.7 - up, 0, .7) / .7 * np.clip(1.6 - np.abs(xx - x) / (tall * .42), 0, 1))
    if 'fold' in d: m[:, CW:, 2] = area(d['fold']['of'], 2.2)
    if 'pool' in d: m[:, :CW, 0] = area(d['pool']['of'], .7)
    b = d.get('breath')
    if b: m[:, CW:, 0] = area(b['of'], b.get('soft', 7))
    if b and 'head' in b: m[:, CW:, 2] = area(b['head'], 3.2)
    near = np.zeros((CH, CW), np.float32)
    for v, outline in d.get('near', []): a = area(ring(*outline) if outline and not isinstance(outline[0], list) else outline, 3); near = near * (1 - a) + v * a
    if 'ground' in d:
        y0, y1, v0, v1 = d['ground']; y = np.linspace(0, 1, CH)[:, None]; near = np.maximum(near, np.where(y > y0, np.interp(y, [y0, y1], [v0, v1]), 0))
    if 'pool' in d: near = near - .28 * area(d['pool']['of'], 1.5)                # the water lies lower than its shore
    m[:, CW:, 1] = np.clip(soft(near, 2), 0, 1)
    return m


# His left hand, painted on white paper and cut out of it (tools/ui_scenes.py does not do that part). It is turned until its arm hangs straight down, and its sleeve, which the painter has cut off, is engraved here: strokes across the arm, thicker where the light lies on a fold.
ARM, REST = (320, 960), dict(src='lefthand_1_cut.png', turn=-24, size=.335, at=(300, 370))
def arm(src):
    w, h = ARM; a = cv2.imread(str(src / REST['src']), cv2.IMREAD_UNCHANGED)[::-1]; c = a.shape[0] / 2
    M = cv2.getRotationMatrix2D((c, c), REST['turn'], REST['size']); M[0, 2] += REST['at'][0] - c; M[1, 2] += REST['at'][1] - c
    turned = lambda v: cv2.resize(cv2.warpAffine(v.astype(np.float32), M, (w * 2, h * 2), flags=cv2.INTER_AREA), (w, h), interpolation=cv2.INTER_AREA)
    g, m, there = turned(cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2GRAY) / 255), turned(a[..., 3] / 255), turned(np.ones(a.shape[:2]))
    v = np.clip((g - .04) / .80, 0, 1) ** 2.3; v = np.clip(v + (v - soft(v, 1.3)) * 1.7 + (v - soft(v, 9)) * .45, 0, 1)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); k = np.clip((y - 330) / (h - 330), 0, 1); left, right = 57 - 35 * k - 6 * np.sin(y * .021 + 1) * k, 184 + 52 * k + 5 * np.sin(y * .017) * k
    noise = lambda r, c, seed: cv2.resize(np.random.default_rng(seed).random((r, c)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); u = np.clip((x - left) / (right - left), 0, 1) * 2 - 1
    slant, bent = y + u * 34 * np.sin(y * .012 + .7) + 26 * u * u, (noise(26, 6, 1) - .5) * 60; fold = np.sin((slant + bent) * .055) * .5 + np.sin((slant * 1.7 - bent * 1.3) * .047 + 2) * .5; z = np.sqrt(np.clip(1 - u * u, 0, 1))
    tone = (.03 + .62 * np.clip(z * .62 - u * .60 + fold * .34 * z, 0, 1) ** 1.8) * (1 - .45 * k); stroke = .5 + .5 * np.cos((slant + bent * .25 + (noise(240, 40, 3) - .5) * 3) * 2 * np.pi / 5.2)
    cloth = np.maximum(np.clip(tone * .35 + np.clip((stroke - (1 - tone * 1.25)) * 2.6, 0, 1) * (.26 + .56 * tone), 0, 1), np.clip(1 - np.abs(u + .965) / .03, 0, 1) * .5 * (noise(200, 3, 5) > .35))
    under = ((x > left) & (x < right) & (y > 293 + (x - 56) * .33)).astype(np.float32); own = np.clip((soft(m, .8) - .35) / .4, 0, 1) * (there > .97); seam = np.where(under > 0, np.clip((soft(there, 5) - .80) / .18, 0, 1), 1)
    return np.vstack([np.where(own > .5, v * seam + cloth * (1 - seam), cloth * under), np.maximum(own, under)])


# His open hand, palm up. In the painting two of them hold a flame: it is turned round, and the left one is his.
OPEN = [(250, 775), (212, 690), (172, 615), (160, 500), (155, 440), (185, 380), (192, 322), (222, 310), (248, 335), (250, 300), (255, 250), (300, 198), (350, 150), (400, 130), (435, 148), (445, 118), (480, 95), (512, 98), (530, 84), (552, 90), (562, 125), (556, 165), (562, 195), (556, 250), (548, 300), (545, 330), (547, 370), (552, 430), (550, 520), (546, 600), (532, 700), (522, 760), (485, 792), (478, 850), (445, 905), (472, 950), (482, 1000), (468, 1050), (435, 1085), (430, 1130), (442, 1160), (405, 1300), (348, 1448), (-5, 1448), (-5, 1262), (60, 1200), (105, 1150), (72, 1050), (48, 980), (58, 900), (110, 825), (175, 785), (232, 800)]
def palm(src, w=384, h=920):
    a = cv2.imread(str(src / 'view_hands.png'))[::-1, ::-1][600:].copy(); m = np.zeros(a.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(OPEN)], 255); wide = lambda n: np.ones((n, n), np.uint8)
    k = np.full(m.shape, cv2.GC_BGD, np.uint8); k[cv2.dilate(m, wide(13)) > 0] = cv2.GC_PR_BGD; k[m > 0] = cv2.GC_PR_FGD; k[cv2.erode(m, wide(31)) > 0] = cv2.GC_FGD; k[1150:][m[1150:] > 0] = cv2.GC_FGD; cv2.setRNGSeed(1)
    cv2.grabCut(a, k, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); m = cv2.morphologyEx(np.where((k == 1) | (k == 3), 1, 0).astype(np.uint8), cv2.MORPH_OPEN, wide(9)).astype(np.float32); m = np.clip((soft(m, 2.5) - .42) / .3, 0, 1)
    g, m = (cv2.resize(v[60:, :580].astype(np.float32), (w, h), interpolation=cv2.INTER_AREA) for v in (cv2.cvtColor(a, cv2.COLOR_BGR2GRAY) / 255, m)); v = np.clip((g - .05) / .72, 0, 1) ** 1.25; v *= 1 + .7 * np.clip((270 - np.mgrid[0:h, 0:w][0]) / 150, 0, 1); return np.vstack([np.clip(v + (v - soft(v, 1.3)) * 1.2 + (v - soft(v, 9)) * .45, 0, 1), m])


# A small bird, cut out of a sheet of painted ones: its wings are up. What is behind and in front of it is laid flat, turned over its shoulder and laid flat again, and it flies: each picture of it is three, because it is quick.
FAR = [(205, 374), (185, 325), (160, 262), (140, 210), (127, 150), (128, 110), (148, 98), (168, 118), (192, 96), (213, 112), (252, 145), (268, 183), (300, 205), (345, 285), (366, 322), (386, 340), (362, 372), (338, 396), (300, 386), (235, 374)]
NEAR = [(300, 442), (342, 385), (400, 328), (470, 278), (520, 222), (570, 165), (603, 108), (632, 80), (646, 100), (640, 125), (684, 106), (690, 128), (670, 165), (698, 164), (704, 182), (678, 220), (678, 240), (646, 275), (646, 292), (614, 345), (596, 385), (578, 418), (558, 445), (526, 490), (500, 522), (472, 512), (448, 480), (438, 460), (420, 460), (395, 446), (375, 458), (340, 464), (318, 447)]
BACK, BEATS = [(296, 388), (340, 392), (392, 428), (440, 468), (478, 520), (440, 500), (380, 470), (300, 446)], [1, .55, -.12, -.66, -.42, .30]
def bird(src, w=264, h=288):
    a = cv2.imread(str(src / 'bird_fly_1_cut.png'), cv2.IMREAD_UNCHANGED).astype(np.float32); g, m = cv2.cvtColor(a[..., :3].astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255, a[..., 3] / 255; k = 1.25
    def cut(outline): q = np.zeros(m.shape, np.uint8); cv2.fillPoly(q, [np.int32([[x * k, y * k] for x, y in outline])], 255, cv2.LINE_AA); return soft(q, 1) / 255
    far, near, back = cut(FAR), cut(NEAR), cut(BACK); body = m * (1 - cv2.dilate(np.maximum(far, near), np.ones((15, 15)))); under = cv2.inpaint((g * 255).astype(np.uint8), ((np.maximum(near, far) > .02) * 255).astype(np.uint8), 5, cv2.INPAINT_TELEA) / 255. * .8; there = np.maximum(body, back); g_ = np.where(body > back, g, under)
    def laid(wing, at, to, s): (x, y), (X, Y) = np.float32(at) * k, np.float32(to) * k; n = np.float32([-(Y - y), X - x]); n /= np.hypot(*n); A = np.eye(2) + (s - 1) * np.outer(n, n); M = np.column_stack([A, np.float32([x, y]) - A @ np.float32([x, y])]).astype(np.float32); return cv2.warpAffine(np.dstack([g * m * wing, m * wing]), M, m.shape[::-1], flags=cv2.INTER_AREA)
    tones, shapes = [], []
    for i, s in enumerate(BEATS):
        quick = .02 if i == 0 else .10; f = sum(laid(far, (205, 374), (340, 394), s * .92 + d * quick) for d in (-1, 0, 1)) / 3; n = sum(laid(near, (302, 441), (440, 470), s + d * quick) for d in (-1, 0, 1)) / 3
        t, c = f[..., 0] * .72, f[..., 1]; t, c = t * (1 - there) + g_ * there, np.maximum(c, there); t, c = t * (1 - n[..., 1]) + n[..., 0] * (1 if s > 0 else .86), np.maximum(c, n[..., 1])
        t, c = (cv2.resize(v.astype(np.float32), (w - 8, h - 8), interpolation=cv2.INTER_AREA) for v in (t, c)); t = np.clip(t / np.maximum(c, .05) / .86, 0, 1) ** 1.75; t = np.clip(t + (t - soft(t, 1.4)) * 1.1, 0, 1); tones.append(np.pad(t, 4)); shapes.append(np.pad(c, 4))
    return np.vstack([np.hstack(tones), np.hstack(shapes)])
# A quill, and on both sides of it what is combed: broader on one side, open in a few places, down at its foot.
def feather(w=96, h=288):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); t = 1 - y / h; x = x - w / 2 - 15 * np.sin(t * 2.4 - .6); u = np.clip((t - .20) / .77, 0, 1); full = np.clip(np.sin(np.pi * u ** .72), 0, 1) ** .62; wide = np.where(x < 0, 15, 31) * full; rng = np.random.default_rng(4)
    slant = t * h - np.abs(x) * 1.25; comb = .5 + .5 * np.sin(slant * 1.05 + np.sin(slant * .21) * 1.3); torn = np.zeros_like(x)
    for at, side, deep in ((.44, 1, .55), (.63, 1, .7), (.74, -1, .5), (.35, -1, .8)): torn = np.maximum(torn, np.clip(1 - np.abs(slant - at * h) / (1.2 + np.abs(x) * .10), 0, 1) * (np.sign(x) == side) * np.clip((np.abs(x) / 27 - (1 - deep)) * 4, 0, 1))
    vane = np.clip((wide - np.abs(x)) / 1.4, 0, 1) * (t > .20) * (1 - torn); down = np.clip(1 - np.abs(x + 5 * np.sin(y * .7)) / (9 * np.clip((.34 - t) / .14, 0, 1) + .01), 0, 1) * (t > .16) * (t < .34) * (rng.random((h, w)) > .35); quill = np.clip(1.9 - np.abs(x) / (.4 + 1.5 * (1 - t)), 0, 1) * (t > .03) * (t < .95)
    tone = np.clip(.42 + .30 * comb + .16 * (x > 0) - .30 * np.clip((t - .72) / .2, 0, 1) - .012 * np.abs(x), 0, 1); tone = tone * (1 - quill) + .98 * quill; m = np.maximum(np.maximum(vane, down * .8), quill); return np.vstack([soft(np.where(m > .02, tone, .5), .5), soft(m, .5)])


# Somebody of whom there is only the shadow, down to his knees: one of the two who stand behind the White Lady (tools/ui_title.py).
def third(src, h=512):
    m = cv2.imread(str(src / 'third_cut.png'), cv2.IMREAD_UNCHANGED)[..., 3].astype(np.float32) / 255; ys, xs = np.where(m > .2); m = m[ys.min():ys.max(), xs.min():xs.max()]; k = h * .96 / m.shape[0]; m = cv2.resize(m, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)[:, ::-1]; m = np.pad(m, ((round(h * .02), h - m.shape[0] - round(h * .02)), (12, 12))); return np.vstack([m * 0, soft(m, 1.6)])


def main():
    src, out, names = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:]
    if not names or 'hand' in names: a = arm(src); f = out / 'held_hand.webp'; cv2.imwrite(str(f), np.clip(a * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 72]); print('hand', f.stat().st_size)
    if not names or 'palm' in names: a = palm(src); f = out / 'held_palm.webp'; cv2.imwrite(str(f), np.clip(a * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 74]); print('palm', f.stat().st_size)
    if not names or 'bird' in names:
        for n, p in (('bird', bird(src)), ('feather', feather())): f = out / f'held_{n}.webp'; cv2.imwrite(str(f), np.clip(p * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 74]); print(n, p.shape, f.stat().st_size)
    if not names or 'third' in names: p, f = third(src), out / 'held_third.webp'; cv2.imwrite(str(f), np.clip(p * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 70]); print('third', p.shape, f.stat().st_size)
    for name, d in PLACES.items():
        if names and name not in names: continue
        a, m = picture(name, src, bare=True), parts(d); save = lambda f, i, q: cv2.imwrite(str(out / f), np.clip(i * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
        save(f'scene_{name}.webp', a, 54); save(f'scene_{name}_map.webp', m[..., ::-1], 92)
        if 'fold' in d: save(f'scene_{name}_2.webp', picture(name, src, closed=True), 54)
        if 'thing' in d: save(f"held_{d['thing']['name']}.webp", taken(name, src, d), 84)
        print(name, [(out / f).stat().st_size for f in (f'scene_{name}.webp', f'scene_{name}_map.webp', f'scene_{name}_2.webp') if (out / f).exists()], 'median', round(float(np.median(a)), 3))


if __name__ == '__main__': main()
