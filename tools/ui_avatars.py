"""The little round pictures one can take for oneself (src/ui/persona.js): each is cut out of a picture of the game, round what one looks at in it.
   python3 tools/ui_avatars.py [name ...]     -> public/assets/ui/avatar/<name>.webp, and src/data/avatars.json: which there are, in the order one sees them
   Nothing is painted for them. A new painting (scene_<name>.webp, book/foe_<name>.webp, cards/<name>.webp) needs one line here."""
import json, os, sys
from PIL import Image, ImageOps
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); UI = os.path.join(HERE, 'public/assets/ui'); OUT = os.path.join(UI, 'avatar'); SIZE = 144
# Where one looks, in parts of the width and of the height, and how far round it, in parts of the width.
SCENES = '''crane .52 .36 .42|loup_oeil .5 .36 .38|oeil .52 .3 .42|pupille .5 .33 .44|garde .4 .3 .3|genou .5 .25 .3|dame_lueur .5 .2 .32|dame_seuil .5 .25 .3|dame_reflet .5 .26 .46|dame_crete .52 .2 .3|dame_geante .48 .2 .32|dame_escalier .58 .22 .3
dame_eau .5 .36 .38|dame_pre .5 .56 .3|dame_dague .62 .4 .4|bandeau .55 .42 .46|epingle .5 .42 .4|pendant .62 .42 .4|medaillon .58 .53 .4|pendentif .5 .42 .42|camee .5 .42 .46|eyering .5 .42 .48|fibule .56 .5 .42|chapelet .5 .3 .48
sceau .5 .4 .48|bracelet .5 .28 .42|perles .5 .55 .48|cage .5 .42 .5|malthaus .5 .3 .46|tranche .5 .3 .42|leve .5 .3 .42|blind .5 .25 .36|flame .5 .24 .34|count .5 .24 .36|roots .5 .3 .36
chalk .55 .32 .3|binder .55 .25 .34|smith .48 .2 .32|surgeon .52 .24 .3|sews .55 .24 .36|cradle .52 .26 .36|bird .55 .22 .32|door .46 .2 .32|coat .42 .22 .32
coal .52 .24 .32|gift .5 .24 .32|graves .52 .2 .32|trims .56 .24 .32|keys .54 .4 .3|bench .5 .2 .34|cups .55 .26 .34|healer .58 .24 .34|hands .48 .22 .34
grille .48 .24 .34|pane .62 .4 .34|pedlar .5 .26 .46|sewn .5 .27 .3|scream .5 .27 .3|captain .54 .16 .28|noble .5 .18 .32|maudit .5 .2 .34|ringed .5 .22 .32|guard .5 .27 .28|weary .5 .24 .32
slump .52 .26 .32|welded .5 .22 .34|wheel .5 .42 .36|assise .5 .26 .46|messenger .4 .62 .38|letter .5 .5 .34|dormeurs .5 .4 .46|hound .5 .5 .3|dog .5 .36 .42|dog_up .55 .3 .4|loup_loin .55 .77 .3
loups .5 .6 .4|sanglier .5 .38 .46|bete .52 .32 .46|bones .5 .36 .46|coach .55 .62 .42|corbeaux .5 .4 .5|mud .52 .4 .4|boue .5 .45 .4|braises .5 .5 .46|scholars_hands .5 .38 .46
fumee .5 .4 .46|water .5 .34 .5|lames .5 .5 .5|blade .5 .42 .5|acier .5 .62 .44|duel .5 .4 .48|crete .5 .66 .46|procession .5 .44 .48|fuite .5 .55 .34|erudit .5 .5 .3
seul .5 .7 .3|nave .5 .55 .36|noble_seuil .5 .42 .34|gone .52 .3 .34|daughter .5 .32 .34|cell .5 .34 .36|five .5 .46 .44|cercle .5 .46 .48|transe .5 .5 .48|office .5 .55 .48|mains .5 .4 .48|scaffold .5 .36 .46
stones .5 .3 .46|banner .5 .3 .46|gisants .5 .55 .46|creuser .5 .45 .46|wake .5 .42 .48|roll .5 .5 .46|veil .5 .36 .4|veil_2 .5 .55 .46|open .5 .42 .34|wall .5 .42 .4
cierge .5 .62 .38|arbre .5 .3 .5|troncs .5 .5 .5|cordes .5 .4 .5|lisiere .5 .55 .46|etang .5 .4 .48|lac .5 .55 .4|lacnoir .5 .5 .48|maree .5 .38 .46|corde .4 .26 .42|pont .5 .5 .48|fente .5 .4 .48
puits .5 .42 .5|pool .5 .4 .48|chateau .5 .3 .48|scholars .5 .3 .46|scholars_near .5 .35 .48|arche .5 .36 .46|abbey .6 .4 .5|voutes .5 .4 .46|marches .5 .4 .48|belfry .5 .3 .46|clocher .5 .36 .46|lodge .5 .42 .48
maze .5 .5 .48|street .5 .45 .46|roofs .5 .45 .48|rue .5 .5 .48|incendie .5 .5 .5|crypte .5 .42 .48|coffre .5 .45 .46|couronne .5 .4 .46|rack .5 .45 .46|forge .5 .5 .48|hearth .5 .45 .48|pour .5 .4 .48|champ .5 .5 .5|aube .5 .4 .5|doigts .5 .3 .44'''
FOES = 'abomination .5 .22 .3|ancien .55 .2 .26|apprenti .5 .2 .26|archer .5 .2 .24|assise .5 .22 .28|bouclier .5 .2 .26|bourreau .5 .42 .4|chevalier .45 .22 .26|chien .3 .4 .28|colosse .5 .18 .26|compagnon .5 .16 .24|courtisan .5 .16 .24|creuseur .5 .22 .28|decharne .52 .62 .32|doyen .42 .24 .28|enchaine .5 .42 .46|erudit .52 .18 .24|etendard .55 .16 .24|fondeur .5 .2 .26|frais .45 .22 .28|frais_f .5 .3 .32|garde .5 .2 .28|gardienne .5 .4 .42|geant .5 .2 .26|gueule .5 .2 .26|gueux .45 .3 .28|longues .5 .16 .24|loup .3 .38 .3|moignon .5 .2 .26|noble .5 .24 .32|planche .5 .2 .24|precedent .5 .24 .32|rabatteur .55 .2 .26|ramasseuse .5 .2 .26|rampant .5 .3 .28|sanglier .35 .5 .34|sauve .5 .38 .34|seigneur .5 .22 .26|soude .52 .2 .28|veilleur .5 .22 .3|vivant .5 .45 .48|voile .5 .26 .36'
GRACES = 'corps froid main morts noir oubli pas plaie relever sort temps voile'
CARDS = 'aftermath ashes bandage bleed blackstep breath candle chair cinder cloche coins coupe croc cry dague dexterity doll embers epee feu flask geste ghost grudge hache harvest headsman herbs hood horse meche nail needle nurse oeil os_noir osselets pact patience plumes remous riposte s_belly s_finger s_heart s_hip s_lid s_lip s_lung s_palm s_ribs s_shoulder scales second serpe smoke spear spectacles stone suture throat tongue tooth trade verdict vial wall whistle'
def cut(im, x, y, r, floor=0):
    """A square round (x, y), slid back inside the picture when it would go over its edge."""
    w, h = im.size; s = min(2 * r * w, w, h); a = min(max(x * w - s / 2, 0), w - s); b = min(max(y * h - s / 2, 0), h - s); g = im.convert('L').crop((round(a), round(b), round(a + s), round(b + s))).resize((SIZE, SIZE), Image.LANCZOS)
    return ImageOps.autocontrast(g, cutoff=(1, 0.6))
def spec(s): return [(p[0], *map(float, p[1:])) for p in (q.split() for q in s.replace('\n', '|').split('|')) if len(p) == 4]
def main(only):
    os.makedirs(OUT, exist_ok=True); all_ = []
    for name, *at in spec(SCENES): all_.append(('scene_' + name, f'scene_{name}.webp', at, None))
    for name, *at in spec(FOES): all_.append(('foe_' + name, f'book/foe_{name}.webp', at, None))
    for name in GRACES.split(): all_.append(('grace_' + name, f'book/grace_{name}.webp', [.5, .48, .5], None))
    for name in CARDS.split(): all_.append(('card_' + name, f'cards/{name}.webp', [.5, .25, .5], 'half'))
    for id, f, at, how in all_:
        if only and id not in only: continue
        im = Image.open(os.path.join(UI, f)).convert('RGBA'); bg = Image.new('RGBA', im.size, (0, 0, 0, 255)); im = Image.alpha_composite(bg, im)
        cut(im, *at).save(os.path.join(OUT, id + '.webp'), quality=72, method=6)
    json.dump([a[0] for a in all_], open(os.path.join(HERE, 'src/data/avatars.json'), 'w'), separators=(',', ':'))
    return [a[0] for a in all_]
if __name__ == '__main__': print(len(main(sys.argv[1:])))
