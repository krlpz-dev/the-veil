"""What he touches, what he walks on and what lives there, from recordings: public/assets/audio/matter.mp3 and matter.json.

    python3 tools/matter.py <folder of the recordings>

The recordings are CC0 (public domain): OpenGameArt, Kenney and FSD50K. Where each of them comes from: tools/matter.sources.tsv.
Each take is cut, turned lower or higher, cleaned under what a phone can say, then brought to the loudness of the sound it replaces
(src/audio/stuff.js, leather.js, stone.js, or the sprite), so that the gains written in the game still hold.
Needs numpy, scipy, ffmpeg and node.
"""
import json, math, os, random, subprocess, sys
import numpy as np
from scipy.ndimage import maximum_filter1d
from scipy.signal import butter, sosfilt, sosfiltfilt

SR, HOME = 32000, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HOME, 'public/assets/audio')

# family: (what it replaces, how long that one lasts, takes). A take is a list of layers: (file, from, to, rate, gain, at). Seconds of the file; rate under 1: lower and longer.
def one(f, a=0, b=None, r=1.0): return [(f, a, b, r, 1.0, 0.0)]
def many(names, r=1.0): return [one(n, r=r) for n in names]
HINGE, FLOOR = 'creaky_door_hinge.wav', ['floor_creak%d.wav' % k for k in (1, 2, 3)]
OPENS, SHUTS = 'sounds_8/door_creak_open.wav', 'sounds_8/door_creak_close.wav'
CRACK = {k: 'wood_impact/crack%02d.mp3.flac' % k for k in range(1, 11)}
LOCK = 'accessory/sfx/keyhole-lockbox-%s-0%d.wav'
# Many small feet, four by four, that come and go by. rnd: random.Random.
def scurry(rnd):
    all_, HARD = [], ((0.08, 0.18), (0.09, 0.19), (0.08, 0.18), (0.12, 0.22))
    for _ in range(4):
        at, rate = rnd.uniform(0, 0.3), rnd.uniform(1.9, 2.7)
        while at < 2.4:
            for late in (0, 0.017, 0.038, 0.054):
                k = rnd.randrange(4); all_.append(('hard-footstep%d.wav' % (k + 1), *HARD[k], rate * rnd.uniform(0.9, 1.1), math.sin(math.pi * (at + 0.1) / 2.6) * rnd.uniform(0.35, 1), at + late))
            at += rnd.uniform(0.12, 0.26)
    return all_


FAMILIES = {
    # wood
    'chest': ('stuff lid', 0.6, [
        [(HINGE, 0.20, 1.15, 0.82, 1.0, 0.06), ('wooded_box_open.ogg', 0, None, 0.8, 0.5, 0.0)],
        [(OPENS, 0.11, 0.72, 0.66, 1.0, 0.05), ('drawer-open-01.wav', 0.10, 0.62, 0.8, 0.45, 0.0)],
        [(HINGE, 1.72, 3.14, 1.12, 1.0, 0.05), ('wooded_box_open.ogg', 0, None, 0.7, 0.5, 0.0)]]),
    'hinge': ('stuff hinge', 0.9, [one(HINGE, 0.20, 1.55, 0.95), one(OPENS, 0.11, 0.78, 0.8), one(FLOOR[1], 0.50, 1.22, 0.85), one('creak1.mp3', r=0.9), one('creak3.mp3', r=0.9)]),
    'rust': ('stuff hinge', 1.3, [
        [(SHUTS, 0.20, 1.05, 0.58, 1.0, 0.0), ('workshop - scrape1.wav', 0.35, 1.6, 0.8, 0.5, 0.0)],
        one('gate-1.mp3', 0.42, 1.95, 0.85), one('gate-1.mp3', 3.32, 4.92, 0.85),
        [('scrape3.wav', 3.50, 4.05, 0.5, 1.0, 0.05), ('workshop - scrape3.wav', 0.2, 1.4, 0.85, 0.55, 0.0)]]),
    'knock': ('stuff knock', 0.2, many(['bfh1_wood_hit_01.ogg', 'bfh1_wood_hit_02.ogg', 'bfh1_wood_hit_03.ogg', 'sfx100v2_wood_hit_01.ogg', 'sfx100v2_wood_hit_02.ogg', '100-CC0-wood-metal-SFX/wood_hit_04.ogg'])),
    'tap': ('stuff knock', 0.09, many(['100-CC0-wood-metal-SFX/wood_hit_01.ogg', '100-CC0-wood-metal-SFX/wood_hit_02.ogg', '100-CC0-wood-metal-SFX/wood_hit_07.ogg', 'wood_hammer_01.ogg'])),
    'thump': ('stuff knock', 0.3, [one('qubodup-DoorClose03.flac', r=0.85), one('qubodup-DoorClose04.flac', r=0.85), one('qubodup-DoorClose07.flac', r=0.8), one('wood_slam_01.ogg', r=0.8), one('wood_slam_03.ogg', r=0.8)]),
    'snap': ('stuff snap', 0.3, [one(CRACK[6], 0.22, 0.75), one(CRACK[6], 0.90, 1.35), one(CRACK[6], 1.58, 2.05), one('bfh1_wood_breaking_01.ogg'), one('bfh1_wood_breaking_03.ogg', r=0.9), one('bfh1_wood_breaking_04.ogg', r=0.9)]),
    'twig': ('stuff snap', 0.16, [one('wood-twigs-break-01.wav', 0.0, 0.40), one('wood-twigs-break-02.wav', 0.40, 0.76), one('wood_cracking_01.ogg'), one('wood_cracking_03.ogg')]),
    'burst': ('stuff split', 0.5, [one('impactcrunch02.mp3.flac'), one('impactcrunch03.mp3.flac'), one(CRACK[5], 0.40, 1.25, 0.85), one(CRACK[10], 0.08, 1.15), one('wood_breaking_01.ogg', r=0.85)]),
    'crack': ('stuff crack', 0.4, [one(CRACK[5], 0.0, 0.52), one(CRACK[1], 0.22, 0.85), one(CRACK[2], 0.62, 1.25), one(FLOOR[0], 0.08, 0.62), one('tree_creak.flac', 1.35, 1.95)]),
    'beam': ('stuff beam', 1.6, [[(CRACK[3], 0.08, 1.9, 0.9, 1.0, 0.0), ('wood_slam_02.ogg', 0, None, 0.6, 0.9, 1.55)], [(CRACK[4], 0.12, 1.5, 0.85, 1.0, 0.0), ('wood_slam_04.ogg', 0, None, 0.6, 0.9, 1.35)]]),
    'strain': ('stuff strain', 0.75, [one(FLOOR[2], 0.12, 0.98, 0.75), one(FLOOR[1], 0.0, 0.95, 0.75), one(FLOOR[2], 1.72, 2.45, 0.75)]),
    'hull': ('stuff hull', 0.8, [[('wood_slam_02.ogg', 0, None, 0.6, 1.0, 0.0), (FLOOR[0], 1.12, 1.5, 0.7, 0.35, 0.18)], [('qubodup-DoorClose04.flac', 0, None, 0.65, 1.0, 0.0), (FLOOR[2], 1.80, 2.2, 0.7, 0.35, 0.15)]]),
    # iron
    'lock': ('stuff tin', 0.2, [one(LOCK % ('turn', 1), 0.33, 0.80, 0.85), one(LOCK % ('turn', 2), 0.05, 0.70, 0.85), one(LOCK % ('unlock', 1), 0.05, 0.60, 0.8), one(LOCK % ('unlock', 2), 0.90, 1.55, 0.85)]),
    'tin': ('stuff tin', 0.35, [one('pot_01.ogg', r=0.85), one('pot_02.ogg', r=0.85), one('metalPot1.mp3', 0.0, 0.62), one('metalPot2.mp3'), one('metalPot3.mp3')]),
    'links': ('stuff links', 0.5, [one('chain_01.ogg', r=0.72), one('chain_02.ogg', r=0.72), one('chain_03.ogg', r=0.72), one('metal_falling_01.ogg', 0.05, 0.95, 0.85)]),
    'winch': ('stuff rope', 1.4, [one('winch - Marker #9.wav', 0.10, 1.45, 0.62), one('winch - Marker #9.wav', 1.40, 2.72, 0.62)]),
    'jaws': ('stuff strike', 0.3, [[('metal_slam_01.ogg', 0, None, 1.0, 1.0, 0.0), ('handcuffs-metal-lock-01.wav', 0.02, 0.4, 0.8, 0.5, 0.03)], [('bfh1_metal_hit_03.ogg', 0, None, 0.9, 1.0, 0.0), ('handcuffs-metal-lock-02.wav', 0.15, 0.6, 0.8, 0.5, 0.03)]]),
    'plate': ('stuff plate', 0.3, [one('bfh1_metal_falling_03.ogg', r=0.7), one('bfh1_metal_falling_04.ogg', r=0.7), one('bfh1_metal_falling_05.ogg', r=0.7), one('metalClick.mp3', r=0.75)]),
    'iron': ('sprite clang_1', 0, [one('sfx100v2_metal_hit_02.ogg', r=0.8), one('belt-buckle-05.wav', r=0.75), one('metal_interaction1.wav', r=0.85), one('metalLatch.mp3', r=0.8)]),
    'drop': ('sprite clang_1', 0, [one('metal_falling_02.ogg', r=0.7), one('bfh1_metal_falling_01.ogg', r=0.9), one('bfh1_metal_falling_02.ogg', r=0.85)]),
    'jewel': ('sprite clang_1', 0, [one('coinflip-02.wav', r=0.9), one('coinflip-03.wav', r=0.9), one('keys_05.ogg')]),
    'glass': ('sprite ui_tick', 0, [one('vial-glass-small-drop-01.wav', r=0.9), one('vial-glass-small-drop-02.wav', r=0.9), one('vials-glass-rattle-02.wav', 0.0, 0.5, 0.9)]),
    'pinch': ('stuff pinch', 0.24, [one('handcuffs-metal-lock-01.wav', 0.02, 0.45), one('handcuffs-metal-lock-02.wav', 0.15, 0.6)]),
    'notch': ('stuff notch', 0.6, [one('workshop - scrape5.wav', 0.25, 1.05), one('workshop - scrape2.wav', 0.55, 1.35)]),
    'strike': ('stuff strike', 0.3, [[('lighter-light-01.wav', 0.0, 0.2, 0.9, 1.0, 0.0), ('tap_stone.wav', 0, 0.3, 1.15, 0.8, 0.0)], [('match-light-01.wav', 0.02, 0.2, 0.9, 1.0, 0.0), ('tap_stone.wav', 0, 0.3, 1.3, 0.8, 0.0)]]),
    # stone and earth
    'stones': ('stuff split', 0.5, many(['stones_01.ogg', 'stones_02.ogg', 'sfx100v2_stones_01.ogg', 'sfx100v2_stones_02.ogg', 'sfx100v2_stones_03.ogg', 'bfh1_rock_falling_03.ogg'], 0.85)),
    'breach': ('stuff breach', 1.5, [[('cave_in_-_starninjas_0.ogg', 0.15, 2.0, 1.0, 1.0, 0.0), ('break_stone.wav', 0, 2.0, 0.8, 0.9, 0.0)], [('break_stone.wav', 0, 2.2, 0.7, 1.0, 0.0), ('bfh1_rock_falling_01.ogg', 0, None, 0.7, 0.8, 0.35)]]),
    'drag': ('stone grind', 0.6, [one('stone_door.ogg', 0.10, 1.48, 0.85), one('stone_door.ogg', 0.40, 1.48, 0.72), one('sounds_8/grind_stone.wav', 0.18, 1.22, 0.72)]),
    'thud': ('stone thud', 0.1, [[('small_rock_impact.wav', 0, 0.12, 0.45, 1.0, 0.0), ('qubodup-DoorClose04.flac', 0, None, 0.6, 0.6, 0.0)], [('rock_break_0.ogg', 0, 0.3, 0.6, 1.0, 0.0), ('wood_slam_02.ogg', 0, None, 0.5, 0.6, 0.0)]]),
    'crumbs': ('stone crumbs', 0.5, many(['bfh1_rock_falling_05.ogg', 'bfh1_rock_falling_07.ogg', 'stones_03.ogg'])),
    'earth': ('stuff earth', 0.6, [one('dig_underground_1.mp3', 0.08, 0.80), one('dig_underground_1.mp3', 0.9, 1.6), one('item_stone_01.ogg', r=0.8), one('soil-steps-01.wav', 0.55, 1.2, 0.8)]),
    'spade': ('stuff spade', 0.2, [one('shovel_0.ogg', 0.0, 0.45), one('shovel_0.ogg', 0.0, 0.45, 0.86)]),
    # cloth, hide, paper
    'cloth': ('stuff cloth', 0.5, [one('Cloth_01.wav', 0.25, 1.05), one('Cloth_04.wav'), one('Cloth_05.wav'), one('Cloth_07.wav', 0.0, 0.75), one('cloth-pouch-shake-01.wav', r=0.85), one('cloth-pouch-shake-02.wav', r=0.85), one('cloth1.mp3'), one('cloth3.mp3'), one('cloth4.mp3')]),
    'hide': ('stuff cloth', 0.4, many(['handleSmallLeather.mp3', 'handleSmallLeather2.mp3', 'beltHandle1.mp3', 'beltHandle2.mp3', 'dropLeather.mp3'], 0.9)),
    'rope': ('stuff rope', 0.7, [one('quiver-leather-squeeze-13.wav', r=0.6), one('quiver-leather-squeeze-07.wav', r=0.5), one('weapons-apparel/sfx/sheath-squeeze-01.wav', r=0.7), one('quiver-leather-squeeze-10.wav', r=0.62)]),
    'linen': ('stuff tear', 0.35, [one('cover-paper-tear-01.wav', 0.30, 0.95, 0.75), one('cover-paper-tear-02.wav', 0.55, 1.20, 0.75)]),
    'nail': ('stuff nail', 0.2, [one('pencil-1.mp3', a, b, 0.8) for a, b in ((0.0, 0.2), (0.22, 0.42), (0.62, 0.8), (0.88, 1.0), (1.0, 1.2))]),
    'page': ('sprite page_touch', 0, [one('bookFlip1.mp3'), one('bookFlip2.mp3'), one('bookFlip3.mp3'), one('Stationery_06.wav', 0.08, 1.05), one('tinysized/sfx-cc0/book-page-02.wav')]),
    'book': ('sprite ui_confirm', 0, many(['bookPlace1.mp3', 'bookPlace2.mp3', 'bookPlace3.mp3', 'bookClose.mp3'], 0.85)),
    'touch': ('sprite ui_tick', 0, [one('Stationery_24.wav', 0.0, 0.25), one('Stationery_18.wav', 0.04, 0.3), one('Stationery_14.wav', 0.12, 0.4)]),
    # what is small and rings, what one swallows, water
    'coins': ('stuff coins', 0.6, [one('coins-shake-02.wav', 0.05, 0.85, 0.9), one('coins-shake-03.wav', 0.0, 0.95, 0.9), one('handleCoins.mp3'), one('handleCoins2.mp3'), one('item_coins_02.ogg')]),
    'coin': ('stuff coin', 0.12, [one('coinflip-01.wav'), one('coinflip-02.wav'), one('Money_08.wav'), one('Money_13.wav'), one('Money_09.wav')]),
    'tooth': ('stuff tooth', 0.35, [one('dice-shake-1.mp3', 0.20, 0.60, 0.85), one('dice-shake-2.mp3', 0.55, 0.98, 0.85), one('dice-shake-3.mp3', 0.36, 0.76, 0.85)]),
    'gulp': ('stuff gulp', 0.42, many(['swallow-01.flac', 'swallow-03.flac', 'swallow-04.flac'])),
    'chew': ('stuff chew', 0.6, [one('crunch.3.ogg', 0.08, 0.6, 0.9), one('crunch.4.ogg', 0.08, 0.5, 0.9), one('crunch.2.ogg', 0.24, 0.75, 0.9)]),
    'drops': ('stuff drops', 0.2, [one('water-drop-01.wav', r=0.8), one('water-drop-02.wav', r=0.8), one('water-drop-03.wav', r=0.8)]),
    'water': ('stuff water', 0.95, [one('splash-1.mp3'), one('splash-2.mp3'), one('waterReentry.wav')]),
    # a blade and its leather
    'in': ('leather in', 0.25, [one('weapons-apparel/sfx/knife-sheathe-02.wav', 0.05, 0.45), one('weapons-apparel/sfx/knife-sheathe-05.wav', 0.06, 0.42), one('weapons-apparel/sfx/knife-sheathe-01.wav', 0.05, 0.45)]),
    'home': ('leather home', 0.2, [one('weapons-apparel/sfx/seax-sheathe-04.wav', 0.56, 0.80), one('weapons-apparel/sfx/seax-sheathe-01.wav', 0.18, 0.42), one('weapons-apparel/sfx/seax-sheathe-05.wav', 0.10, 0.32)]),
    'out': ('leather out', 0.25, many(['drawKnife1.mp3', 'drawKnife2.mp3', 'drawKnife3.mp3'], 0.85)),
    'hang': ('leather hang', 0.2, [one('boots-leather-step-01.wav', 0, 0.3), one('boots-leather-step-03.wav', 0, 0.3), one('boots-leather-jump-03.wav', 0, 0.35)]),
    # what one walks on
    'grass': ('sprite step_grass_1', 0, [one('grass_footsteps.wav', a, b) for a, b in ((0.17, 0.47), (0.71, 1.04), (1.21, 1.54), (1.78, 2.08), (2.31, 2.70), (2.89, 3.18), (3.33, 3.72))]),
    'flags': ('sprite step_stone_1', 0, [one('flac/Fantozzi-Stone%s.flac' % k, a) for k, a in (('L1', 0), ('R1', 0), ('L2', 0), ('R2', 0), ('L3', 0.045), ('R3', 0))]),
    'sand': ('stuff sand', 0.2, [one('flac/Fantozzi-Sand%s.flac' % k, a) for k, a in (('L1', 0), ('R1', 0.045), ('L2', 0), ('R2', 0.025), ('L3', 0), ('R3', 0))]),
    'wade': ('stuff wade', 0.3, [
        [('water_splash-02.flac', 0, None, 0.9, 1.0, 0.0), ('mud-steps-05.wav', 0.15, 0.42, 0.9, 0.7, 0.0)],
        [('water_splash-03.flac', 0.05, 0.6, 0.9, 1.0, 0.0), ('mud-steps-05.wav', 0.77, 1.06, 0.9, 0.7, 0.0)],
        [('water-splash-and-sand-footsteps/splash1_0.wav', 0.53, 1.05, 0.9, 1.0, 0.0), ('mud-steps-04.wav', 0.17, 0.40, 0.9, 0.6, 0.0)],
        [('water_splash-04.flac', 0.05, 0.55, 0.85, 1.0, 0.0), ('mud-steps-04.wav', 0.86, 1.10, 0.9, 0.6, 0.0)],
        [('water-splash-and-sand-footsteps/splash2_0.wav', 0.65, 1.12, 0.9, 1.0, 0.0), ('mud-steps-02.wav', 0.73, 0.98, 0.9, 0.6, 0.0)]]),
    'block': ('sprite step_stone_1', 0, [one('small_rock_impact.wav', r=0.55), one('rock_break_0.ogg', 0, 0.4, 0.6), [('small_rock_impact.wav', 0, None, 0.45, 1.0, 0.0), ('rock_break_0.ogg', 0, 0.3, 0.8, 0.4, 0.02)]]),
    'tread': ('sprite abom_step_1', 0, [
        [('soil-steps-01.wav', 0.14, 0.45, 0.5, 1.0, 0.0), ('small_rock_impact.wav', 0, 0.2, 0.4, 0.7, 0.0)],
        [('soil-steps-01.wav', 0.78, 1.15, 0.5, 1.0, 0.0), ('qubodup-DoorClose04.flac', 0, None, 0.5, 0.5, 0.0)],
        [('mud-steps-05.wav', 0.15, 0.50, 0.5, 1.0, 0.0), ('small_rock_impact.wav', 0, 0.2, 0.36, 0.7, 0.0)]]),
    'palm': ('stuff slap', 0.24, [[('slap-1.mp3', 0, None, 0.75, 0.8, 0.0), ('flac/Fantozzi-StoneL2.flac', 0, None, 0.9, 1.0, 0.0)], [('slap-1.mp3', 0, None, 0.68, 0.8, 0.0), ('flac/Fantozzi-StoneR3.flac', 0, None, 0.85, 1.0, 0.0)]]),
    # dogs and wolves, a boar, rats, crows
    'howl': ('stuff howl', 3.4, [one('wolf_howl-1.mp3', 0.45, 4.95), one('wolf_howl-2.mp3', 0.0, 4.65)]),
    'growl': ('stuff growl', 1.6, [one('dog/dog-growl.flac', r=0.72), one('dog/dog-grumble.flac', r=0.75), one('dog/dog-snarl.flac', r=0.70), one('dog/dog-grumble.flac', r=0.66)]),
    'snarl': ('stuff snarl', 0.62, [one('dog/dog-snarl.flac', r=0.9), one('dog/dog-growl.flac', r=0.98), one('dog/dog-snarl.flac', r=1.02), one('dog/dog-grumble.flac', r=1.0)]),
    'beast': ('stuff snarl', 1.0, [one('gorilla_snarl_03.flac', r=0.85), one('gorilla_snarl_02.flac', r=0.8)]),
    'bark': ('stuff bark', 0.5, [one('dog_barking_mono.wav', a, b, 0.92) for a, b in ((0.0, 0.32), (0.49, 0.80), (1.08, 1.42), (1.65, 2.04))]),
    'whine': ('stuff whine', 0.7, [one('Sad Dog.wav', 0.46, 1.56), one('Sad Dog.wav', 1.75, 2.75), one('Sad Dog.wav', 3.10, 3.80)]),
    'shake': ('stuff shake', 0.9, [[('cat flap ears.wav', 0.05, 0.32, 0.72, 0.8, 0.0), ('cat flap ears.wav', 0.05, 0.32, 0.66, 1.0, 0.30)], [('cat flap ears.wav', 0.05, 0.32, 0.68, 1.0, 0.0), ('cat flap ears.wav', 0.05, 0.32, 0.76, 0.7, 0.33)]]),
    'grunt': ('stuff grunt', 0.6, [one('pig-1.mp3', 1.03, 1.60, 0.82), one('pig-1.mp3', 1.86, 2.36, 0.82), [('pig-1.mp3', 0.0, 0.17, 0.8, 1.0, 0.0), ('pig-1.mp3', 1.86, 2.10, 0.78, 0.8, 0.27)]]),
    'squeal': ('stuff squeal', 0.7, [one('pig-2.mp3', 0.0, 0.85, 0.88), one('pig-3.mp3', 0.0, 1.32, 0.9), one('pig-4.mp3', 0.0, 1.24, 0.88)]),
    'snort': ('stuff snort', 0.3, [one('dog-frieda-grunt-96khz-01.flac', 0.11, None, 0.8), one('pig-1.mp3', 0.0, 0.17, 0.7)]),
    'squeak': ('stuff squeak', 0.5, [one('bat_01.flac', 0.10, 0.42, 0.8), one('bat_01.flac', 0.48, 0.92, 0.8), one('bat_02.flac', 0.35, 0.80, 0.8), one('bat_02.flac', 0.95, 1.30, 0.8), one('bat_03.flac', 0.38, 0.72, 0.8)]),
    'patter': ('stuff patter', 2.6, [scurry(random.Random(k)) for k in (1, 2, 3)]),
    'claws': ('stuff claws', 0.9, [[('pencil-1.mp3', a, a + 0.2, 0.62 + 0.05 * k, 1.0, 0.02 * k) for k, a in enumerate((0.0, 0.22, 0.62))] + [('pencil-1.mp3', a, a + 0.2, 0.6 + 0.05 * k, 0.8, 0.42 + 0.02 * k) for k, a in enumerate(((0.88, 1.0, 0.22), (0.62, 0.0, 1.0))[q])] for q in (0, 1)]),
    'caw': ('stuff caw', 0.34, [one('crow_caw.wav'), one('crow_caw.wav', r=0.9), one('crow_caw.wav', r=1.1), one('crow_caw.wav', 0.0, 0.38, 0.95)]),
    'wings': ('stuff wings', 1.1, [[('wing_flap-2.mp3', 0.085, None, 1.0 + 0.05 * (k % 3), (1.0, 0.9, 0.8, 0.7, 0.55, 0.45, 0.35, 0.25)[k], (0.0, 0.15, 0.29, 0.44, 0.58, 0.74, 0.90, 1.07)[k] * f) for k in range(8)] for f in (1.0, 0.92)]),
}
TRIM = {'clang_1': 1.35, 'ui_tick': 2.4, 'step_grass_1': 0.74, 'step_stone_1': 0.76, 'abom_step_1': 0.78}      # as in src/audio/audio.js: what the game adds to the first two. A step went through a pan that took a quarter of it
LOWS = {'thud': 40, 'thump': 45, 'breach': 45, 'hull': 45, 'drag': 50, 'beam': 45, 'tread': 40, 'block': 45, 'howl': 220, 'whine': 260, 'caw': 260, 'squeak': 1200, 'patter': 300, 'claws': 250, 'wings': 120}      # Hz: under that, nothing. The others stop at 90


def find(root):
    all_ = [os.path.join(d, f) for d, _, fs in os.walk(root, followlinks=True) for f in fs]; all_.sort()
    def get(name):
        hit = [p for p in all_ if p.endswith('/' + name)] or [p for p in all_ if os.path.basename(p).endswith(name)]
        if hit: return hit[0]
        raise SystemExit('missing: ' + name)
    return get


def read(path, sr=SR):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def turned(x, rate):
    return x if rate == 1 else np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)


def trimmed(x, under=-46):
    e = np.sqrt(np.convolve(x ** 2, np.ones(160) / 160, 'same')); on = np.nonzero(e > e.max() * 10 ** (under / 20))[0]
    return x[max(0, on[0] - 80):on[-1] + 320]


def faded(x, a=0.002, b=0.04):
    n, m = min(len(x) // 4, int(a * SR)), min(len(x) // 3, int(b * SR)); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[len(x) - m:] *= np.linspace(1, 0, m) ** 1.5; return x


# As the ear weighs it (A), the loudest tenth of a second.
def loud(x, sr=SR):
    n = max(len(x), sr // 5); f = np.fft.rfftfreq(n, 1 / sr); f2 = f ** 2
    a = 12194 ** 2 * f2 ** 2 / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589
    y = np.fft.irfft(np.fft.rfft(x, n) * a, n); w = sr // 10
    return float(np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'valid').max()))


# Its points are held back, a few thousandths before they come: never cut.
def held(x, most):
    w = int(0.004 * SR); g = np.minimum(1, most / np.maximum(1e-9, maximum_filter1d(np.abs(x), 2 * w + 1))); return x * np.convolve(np.pad(g, w, 'edge'), np.ones(2 * w + 1) / (2 * w + 1), 'valid')


# What the game made until now, a few of each.
def made(kinds):
    js = """import {stuff} from '%s/src/audio/stuff.js';import {leather} from '%s/src/audio/leather.js';import {stone} from '%s/src/audio/stone.js';
    const M={stuff,leather,stone},out=[];for(const [w,dur] of JSON.parse(process.argv[1])){const [m,k]=w.split(' ');for(let i=0;i<4;i++)out.push(M[m](k,dur,32000));}
    process.stdout.write(Buffer.from(new Uint32Array(out.map(x=>x.length)).buffer));for(const x of out)process.stdout.write(Buffer.from(x.buffer,x.byteOffset,x.byteLength));""" % (HOME, HOME, HOME)
    raw = subprocess.run(['node', '--input-type=module', '-e', js, json.dumps(kinds)], capture_output=True, check=True).stdout
    n = len(kinds) * 4; lens = np.frombuffer(raw[:n * 4], np.uint32).astype(int); x = np.frombuffer(raw[n * 4:], np.float32); at = np.concatenate([[0], np.cumsum(lens)])
    return {tuple(k): float(np.mean([loud(x[at[4 * i + j]:at[4 * i + j + 1]].astype(np.float64)) for j in range(4)])) for i, k in enumerate(kinds)}


def main():
    get = find(sys.argv[1]); refs = made(sorted({(w, d) for w, d, _ in FAMILIES.values() if not w.startswith('sprite')}))
    sprite, table = read(os.path.join(OUT, 'sfx.mp3')), json.load(open(os.path.join(OUT, 'sfx.json'))); kept = {}
    for w, d, _ in FAMILIES.values():
        if w.startswith('sprite'): a, n = table[w[7:]]; refs[(w, d)] = loud(sprite[int(a * SR):int((a + n) * SR)]) * TRIM.get(w[7:], 1)
    GAP = int(0.08 * SR); out = [np.zeros(int(0.01 * SR)), np.array([0.9, -0.9, 0.5]), np.zeros(int(0.3 * SR))]; at = sum(map(len, out)); book = {'_sync': [0.01, 0.0]}; used = set()
    for name, (what, dur, takes) in FAMILIES.items():
        book[name] = []; hi = butter(3, LOWS.get(name, 90), 'high', fs=SR, output='sos'); soft = butter(1, 11000, 'low', fs=SR, output='sos')
        for take in takes:
            layers = []
            for f, a, b, rate, gain, when in take:
                p = get(f); used.add(p); x = kept.setdefault(p, None)
                if x is None: x = kept[p] = read(p)
                x = x[int(a * SR):None if b is None else int(b * SR)]; x = faded(trimmed(sosfiltfilt(hi, turned(x, rate))), 0.002 if a == 0 else 0.006)
                layers.append((x / max(1e-6, loud(x)) * gain, int(when * SR)))
            y = np.zeros(max(len(x) + s for x, s in layers))
            for x, s in layers: y[s:s + len(x)] += x
            y = sosfilt(soft, y); y = faded(trimmed(y)); y *= refs[(what, dur)] / loud(y); y = held(y, 2.2); top = float(np.abs(y).max()); y *= 0.9 / top
            book[name].append([round(at / SR, 4), round(len(y) / SR, 4), round(top / 0.9, 3)]); out += [y, np.zeros(GAP)]; at += len(y) + GAP
            print(f'{name:8} {len(y) / SR:5.2f}s peak {top:4.2f} short of it by {20 * np.log10(refs[(what, dur)] / (loud(y) * top / 0.9)):4.1f} dB  {take[0][0]}')
    x = np.concatenate(out).astype(np.float32); print(f'{len(x) / SR:.1f} s')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(OUT, 'matter.mp3')], input=x.tobytes(), check=True)
    json.dump(book, open(os.path.join(OUT, 'matter.json'), 'w'), separators=(',', ':'))
    print("\n".join(sorted(used)))


if __name__ == '__main__': main()
