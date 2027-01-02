#!/usr/bin/env python3
"""Fonts of the interface: subset to what the game writes, capitals O and V redrawn, saved as woff2.

    npm pack @fontsource/jacquard-24 @fontsource/jacquard-12 @fontsource/im-fell-english @fontsource/google-sans   (then unpack each one)
    and next to them, from github.com/google/fonts: IMFeENrm28P.ttf, IMFeENit28P.ttf (ofl/imfellenglish: the package has lost their kerning) and JimNightshade-Regular.ttf
    python3 tools/ui_fonts.py FOLDER_WITH_THE_UNPACKED_PACKAGES
    python3 tools/ui_fonts.py --scripts FOLDER       only Japanese, Korean and Chinese: to be done each time their texts change (tests/texts.test.js says so)

All of them are under the SIL Open Font License 1.1 (licences saved next to the fonts). The blackletter O of the
Jacquard family reads as a D or a V in French words such as "Ouvrir" and "Oui", and its V as a D or a B ("Veil"): both
are redrawn here with the strokes of its other capitals, on the same pixel grid. The modified fonts carry another name.
"""
import glob, json, os, shutil, sys
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.ttLib import TTFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'fonts')
CHARS = ''.join(chr(c) for c in range(32, 127)) + '\u00a0\u202fàâäçéèêëîïôöùûüœæÀÂÇÉÈÊËÎÏÔÙÛŒÆ’‘“”„‚«»…–—·°ÄÖÜäß'

O12 = """
....#####....
..##..#####..
.##..##..###.
.#..##.#..##.
##.####.#..##
##...##.#..##
##.####.#..##
##...##.#..##
##...##.#..##
.##.##....##.
.###.....##..
...######....
"""
O24 = """
........########.........
.....####..#######.......
....###.....########.....
...###.....###..######...
..####....####....#####..
..###.....####.....####..
.####.....####..##..####.
.###......####..##...###.
####..########..##...####
####..########..##...####
####......####..##...####
####......####..##...####
####..########..##...####
####..########..##...####
####......####..##...####
####......####..##...####
####......####..##...####
####......####..##...####
#####....####.......####.
.####...####........####.
.#####.............####..
..######.........#####...
...#################.....
.....#############.......
.......#########.........
"""
V12 = """
#.###...###..
.#####.#.###.
....##.....##
..####..#..##
....##..#..##
..####..#..##
....##..#..##
....##..#..##
....##....##.
.....##..##..
......####...
.......##....
"""
V24 = """
#...###..........###....
##.#####.......#######..
.########.....#########.
..#######....#...######.
....#####.........#####.
.....####..........####.
.....####..##......####.
..#######..##......####.
..#######..##......####.
.....####..##......####.
.....####..##......####.
..#######..##......####.
..#######..##......####.
.....####..##......####.
.....####..##......####.
.....####..##......###..
.....####..##......###..
.....#####.##.....###...
......#####.......###...
.......#####.....###....
........#####...###.....
.........#####.###......
..........#######.......
............####........
.............##.........
"""


def draw(font, char, rows, unit):
    """Replaces a glyph by a bitmap, one square per pixel run, standing on the base line."""
    rows = [r for r in rows.strip('\n').split('\n')]
    name = font.getBestCmap()[ord(char)]
    width = (len(rows[0]) + 1) * unit
    pen = TTGlyphPen(None) if 'glyf' in font else T2CharStringPen(width, None)
    for y, row in enumerate(rows):
        top, x = (len(rows) - y) * unit, 0
        while x < len(row):
            if row[x] != '#':
                x += 1
                continue
            e = x
            while e < len(row) and row[e] == '#':
                e += 1
            a, b, c, d = x * unit, e * unit, top - unit, top
            pen.moveTo((a, c)); pen.lineTo((a, d)); pen.lineTo((b, d)); pen.lineTo((b, c)); pen.closePath()
            x = e
    if 'glyf' in font:
        font['glyf'][name] = pen.glyph()
        font['hmtx'][name] = (width, 0)
    else:
        top_dict = font['CFF '].cff.topDictIndex[0]
        cs = pen.getCharString(private=top_dict.Private, globalSubrs=font['CFF '].cff.GlobalSubrs)
        top_dict.CharStrings[name] = cs
        font['hmtx'][name] = (width, 0)


def make(src, dst, family, patch=()):
    font = TTFont(src)
    for char, rows, unit in patch:
        draw(font, char, rows, unit)
    o = subset.Options()
    o.layout_features = ['kern', 'liga', 'mark', 'mkmk', 'ccmp', 'locl']
    o.flavor = 'woff2'; o.hinting = False; o.name_IDs = ['*']; o.notdef_outline = True; o.legacy_kern = True          # IM Fell has nothing else
    s = subset.Subsetter(o); s.populate(text=CHARS); s.subset(font)
    for r in font['name'].names:
        if r.nameID in (1, 3, 4, 16):
            r.string = family
        elif r.nameID == 6:
            r.string = family.replace(' ', '')
    font.flavor = 'woff2'
    font.save(dst)
    missing = [c for c in CHARS if ord(c) not in font.getBestCmap()]
    print(os.path.basename(dst), os.path.getsize(dst), 'bytes, missing:', ' '.join(f'U+{ord(c):04X}' for c in missing) or 'none')


def signing(d):
    """The letters of the button of Google (src/ui/gate.js), left as they are: its rules ask for Google Sans Medium."""
    o = subset.Options(); o.flavor = 'woff2'; o.hinting = False; f = subset.load_font(os.path.join(d, 'files', 'google-sans-latin-500-normal.woff2'), o)
    s = subset.Subsetter(o); s.populate(text=CHARS); s.subset(f); subset.save_font(f, os.path.join(OUT, 'google-sans.woff2'), o)
    shutil.copy(os.path.join(d, 'LICENSE'), os.path.join(OUT, 'OFL-Google-Sans.txt'))


# The hand of Malthaus, for his leaves (src/ui/leaf.js): Jim Nightshade, from github.com/google/fonts (ofl/jimnightshade). Its name is reserved, so the piece of it that the game carries has another one.
def hand(src):
    o = subset.Options(); o.flavor = 'woff2'; o.hinting = False; f = subset.load_font(src, o)
    s = subset.Subsetter(o); s.populate(text=CHARS); s.subset(f)
    for n in f['name'].names:
        if n.nameID in (1, 3, 4, 6, 16): n.string = 'VeilHand' if n.nameID == 6 else 'Veil Hand'
    subset.save_font(f, os.path.join(OUT, 'malthaus.woff2'), o)


# Japanese, Korean and Chinese: only the characters that their texts write, or each of these fonts would weigh several megabytes. From github.com/google/fonts, all under the SIL Open Font License 1.1, in one FOLDER:
# YujiSyuku-Regular.ttf, ShipporiMincho-Regular.ttf, SongMyung-Regular.ttf, GowunBatang-Regular.ttf, NanumBrushScript-Regular.ttf, NotoSerifTC[wght].ttf, LXGWWenKaiTC-Regular.ttf, and for each of them OFL-<its name>.txt.
SCRIPTS = {'ja': (('title', 'YujiSyuku-Regular.ttf', None), ('text', 'ShipporiMincho-Regular.ttf', None)),
           'ko': (('title', 'SongMyung-Regular.ttf', None), ('text', 'GowunBatang-Regular.ttf', None), ('hand', 'NanumBrushScript-Regular.ttf', None)),
           'zh': (('title', 'NotoSerifTC[wght].ttf', 700), ('text', 'NotoSerifTC[wght].ttf', 400), ('hand', 'LXGWWenKaiTC-Regular.ttf', None))}
ALWAYS = '\u3000、。，．：；！？・「」『』（）％…—ー0123456789年月日時分秒'


def words(o):
    return ''.join(map(words, o.values() if isinstance(o, dict) else o)) if isinstance(o, (dict, list)) else str(o)


def scripts(root):
    from fontTools.varLib.instancer import instantiateVariableFont

    def cut(src, weight, text, dst):
        font = TTFont(os.path.join(root, src))
        if weight:
            instantiateVariableFont(font, {'wght': weight}, inplace=True)
        o = subset.Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True
        s = subset.Subsetter(o); s.populate(text=text); s.subset(font)
        for r in font['name'].names:
            if r.nameID in (1, 3, 4, 6, 16):
                r.string = 'Veil' + os.path.basename(dst).split('.')[0].replace('-', '')
        if 'NanumBrush' in src:          # drawn very small in its square
            font['head'].unitsPerEm = round(font['head'].unitsPerEm * 0.76)
        font.flavor = 'woff2'; font.save(dst); have = font.getBestCmap()
        print(os.path.basename(dst), os.path.getsize(dst), 'bytes,', len(have), 'characters, missing:', ''.join(c for c in text if ord(c) not in have and ord(c) > 0x2fff) or 'none')
    data = os.path.join(os.path.dirname(__file__), '..', 'src', 'data')
    for tongue, files in SCRIPTS.items():
        t = json.load(open(os.path.join(data, f'texts.{tongue}.json'), encoding='utf8')); more = '0123456789' if tongue == 'ko' else ALWAYS; every, leaves = ''.join(sorted(set(words(t) + more))), ''.join(sorted(set(words(t['LEAVES']) + more)))
        open(os.path.join(OUT, f'{tongue}.txt'), 'w', encoding='utf8').write(every)          # what they have, for the test
        for what, src, weight in files:
            cut(src, weight, leaves if what == 'hand' else every, os.path.join(OUT, f'{tongue}-{what}.woff2'))
    cut('NotoSerifTC[wght].ttf', 700, '日本語繁體中文', os.path.join(OUT, 'names-cjk.woff2')); cut('SongMyung-Regular.ttf', None, '한국어', os.path.join(OUT, 'names-ko.woff2'))
    for f in glob.glob(os.path.join(root, 'OFL-*.txt')):
        shutil.copy(f, OUT)


def main(root):
    os.makedirs(OUT, exist_ok=True)
    pack = lambda n: glob.glob(os.path.join(root, f'*{n}-[0-9]*', '')) [0]
    file = lambda n, style: os.path.join(pack(n), 'files', f'{n}-latin-400-{style}.woff2')
    make(file('jacquard-24', 'normal'), os.path.join(OUT, 'veil-24.woff2'), 'Veil Blackletter 24', (('O', O24, 30), ('V', V24, 30)))
    make(file('jacquard-12', 'normal'), os.path.join(OUT, 'veil-12.woff2'), 'Veil Blackletter 12', (('O', O12, 60), ('V', V12, 60)))
    make(os.path.join(root, 'IMFeENrm28P.ttf'), os.path.join(OUT, 'veil-text.woff2'), 'Veil Text')
    make(os.path.join(root, 'IMFeENit28P.ttf'), os.path.join(OUT, 'veil-text-italic.woff2'), 'Veil Text Italic')
    shutil.copy(os.path.join(pack('jacquard-24'), 'LICENSE'), os.path.join(OUT, 'OFL-Jacquard.txt'))
    shutil.copy(os.path.join(pack('im-fell-english'), 'LICENSE'), os.path.join(OUT, 'OFL-IM-Fell-English.txt'))
    signing(pack('google-sans'))
    hand(os.path.join(root, 'JimNightshade-Regular.ttf'))


if __name__ == '__main__':
    scripts(sys.argv[2]) if sys.argv[1] == '--scripts' else main(sys.argv[1])
