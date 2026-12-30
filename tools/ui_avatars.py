"""The little round pictures one can take for oneself (src/ui/persona.js): each is cut out of a picture of the game, round what one looks at in it.
   python3 tools/ui_avatars.py [--src <sources-jeu>] [name ...]     -> public/assets/ui/avatar/<name>.webp, and src/data/avatars.json: which there are, in the order one sees them
   Nothing is painted for them. A new painting (scene_<name>.webp, book/foe_<name>.webp, cards/<name>.webp) needs one line here.
   --src: the folder of the private paintings, for the pictures cut out of them (statue_, pose_). Without it those keep the file they have."""
import json, os, sys
import numpy as np
from PIL import Image, ImageOps
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); UI = os.path.join(HERE, 'public/assets/ui'); OUT = os.path.join(UI, 'avatar'); SIZE = 144
# What one looks at, in parts of the width and of the height: it stands in the middle of the circle. And how far round it, in parts of the width. After a change, look at all of them in their circle.
# Whoever has a face is set a very little higher than the middle (Karl, 29/12).
HOMES = '''title .475 .290 .215|title_guard .510 .394 .330 .80|title_noble .492 .260 .155 .72|title_scholar .503 .299 .280 .80'''
STATUES = '''nonne .480 .131 .205|guerisseuse .485 .127 .205|assassine .483 .131 .205'''          # the three women on their lid, dressed
POSES = '''nonne-2 .510 .217 .190|guerisseuse-3 .524 .255 .190|assassine .503 .263 .155 .78'''          # and as they were painted standing. The paintings of both are not in the repository
SCENES = '''crane .537 .344 .414|loup_oeil .500 .374 .365|oeil .526 .309 .392|pupille .523 .363 .381|garde .516 .329 .248|genou .488 .212 .240|dame_lueur .500 .168 .235|dame_seuil .504 .176 .192|dame_reflet .500 .212 .395|dame_crete .488 .157 .192
dame_geante .480 .160 .197|dame_escalier .472 .186 .180|dame_eau .500 .243 .213|dame_pre .500 .553 .168|dame_dague .627 .361 .373|bandeau .540 .420 .460|epingle .500 .390 .352|pendant .477 .420 .373|medaillon .500 .503 .363|pendentif .500 .420 .420
camee .500 .420 .460|eyering .500 .467 .397|fibule .521 .541 .347|chapelet .500 .300 .480|sceau .500 .400 .480|bracelet .511 .327 .370|perles .481 .586 .397|cage .520 .383 .467|malthaus .531 .207 .319|tranche .539 .237 .308
leve .494 .246 .308|blind .500 .242 .317|flame .500 .217 .272|count .495 .205 .250|roots .500 .211 .230|chalk .530 .268 .200|binder .573 .181 .218|smith .557 .152 .213|surgeon .540 .150 .168|sews .536 .172 .230
cradle .544 .179 .221|bird .465 .172 .213|door .405 .152 .205|coat .493 .148 .213|coal .652 .240 .196|gift .491 .180 .213|graves .524 .217 .196|trims .505 .247 .196|keys .500 .400 .180|bench .514 .218 .204
cups .527 .209 .204|healer .498 .258 .209|hands .412 .182 .218|grille .534 .253 .209|pane .516 .382 .218|pedlar .525 .339 .282|sewn .500 .214 .220|scream .500 .214 .220|captain .514 .129 .187|noble .534 .163 .213
maudit .536 .131 .227|ringed .496 .184 .247|guard .511 .291 .179|weary .491 .151 .192|gabriel .480 .195 .210|slump .443 .188 .192|welded .545 .136 .218|wheel .490 .312 .182|assise .506 .139 .276|messenger .324 .577 .481|letter .468 .482 .190
dormeurs .512 .355 .380|hound .496 .433 .192|dog .480 .450 .231|dog_up .577 .189 .224|loup_loin .554 .792 .208|loups .505 .609 .363|sanglier .500 .390 .429|bete .489 .320 .460|bones .500 .360 .460|coach .427 .573 .269
corbeaux .500 .400 .500|mud .493 .355 .309|boue .511 .411 .331|braises .500 .500 .460|scholars_hands .494 .404 .417|fumee .482 .417 .417|water .500 .340 .500|lames .413 .474 .453|blade .520 .431 .493|acier .477 .653 .381
duel .506 .317 .384|crete .506 .684 .442|procession .558 .393 .352|fuite .495 .512 .249|erudit .504 .493 .220|seul .472 .707 .180|nave .490 .515 .250|noble_seuil .497 .585 .215|gone .636 .232 .197|daughter .486 .236 .190
cell .500 .332 .230|five .494 .411 .323|cercle .481 .435 .384|transe .506 .536 .397|office .481 .478 .352|scaffold .531 .256 .276|stones .702 .248 .337|banner .445 .231 .356|gisants .500 .550 .460|creuser .445 .391 .337
wake .500 .420 .480|roll .623 .569 .337|veil .516 .285 .267|veil_2 .567 .567 .307|open .500 .385 .218|wall .500 .420 .400|cierge .485 .648 .304|arbre .513 .319 .453|lisiere .488 .602 .337|etang .481 .483 .320
lac .559 .583 .320|lacnoir .666 .453 .307|maree .377 .342 .294|corde .308 .219 .269|pont .506 .489 .448|fente .500 .400 .480|puits .460 .454 .440|pool .500 .400 .480|chateau .494 .282 .448|scholars .359 .231 .319
scholars_near .468 .350 .448|arche .500 .360 .460|abbey .447 .400 .400|voutes .482 .424 .405|marches .500 .400 .480|belfry .486 .311 .254|clocher .500 .394 .307|lodge .474 .456 .397|maze .481 .662 .269|street .623 .543 .276
incendie .533 .639 .333|crypte .506 .330 .288|coffre .488 .426 .356|couronne .488 .486 .294|rack .518 .440 .380|forge .391 .464 .371|hearth .494 .439 .410|pour .494 .368 .371|doigts .553 .277 .352'''
FOES = '''abomination .352 .176 .180|ancien .574 .183 .201|apprenti .507 .180 .159|archer .542 .141 .147|assise .549 .185 .179|bouclier .500 .161 .173|bourreau .559 .518 .267|chevalier .557 .184 .180|chien .204 .349 .156|colosse .531 .116 .159
compagnon .508 .164 .134|courtisan .503 .133 .154|creuseur .519 .155 .172|decharne .516 .688 .256|doyen .420 .240 .187|enchaine .500 .454 .460|erudit .517 .159 .160|etendard .540 .177 .129|fondeur .573 .155 .159|frais .559 .231 .215
frais_f .453 .300 .265|garde .500 .203 .205|gardienne .500 .400 .420|geant .524 .116 .156|gueule .528 .116 .156|gueux .450 .240 .179|longues .510 .097 .134|loup .232 .370 .208|moignon .493 .139 .159|noble .504 .222 .256
planche .484 .141 .154|precedent .504 .239 .247|rabatteur .508 .125 .159|ramasseuse .372 .161 .166|rampant .631 .321 .179|sanglier .350 .500 .340|sauve .491 .369 .227|seigneur .497 .220 .166|soude .520 .134 .179|veilleur .500 .198 .208
vivant .500 .450 .480|voile .490 .230 .269'''
GRACES = '''corps .500 .480 .500|froid .500 .480 .500|main .500 .480 .500|morts .413 .443 .387|noir .500 .480 .500|oubli .513 .464 .453|pas .500 .480 .500|plaie .533 .464 .467|relever .520 .496 .467|sort .500 .480 .500
temps .500 .443 .480|voile .480 .453 .480'''
CARDS = '''aftermath .500 .250 .500|ashes .507 .242 .467|bandage .500 .250 .500|bleed .500 .250 .500|blackstep .520 .242 .467|breath .720 .303 .300|candle .487 .223 .453|chair .500 .250 .500|cinder .507 .242 .467|cloche .533 .237 .467
coins .500 .250 .500|coupe .500 .250 .500|croc .473 .290 .400|cry .480 .215 .373|dague .500 .250 .500|dexterity .520 .274 .440|doll .500 .250 .500|embers .500 .250 .500|epee .500 .250 .500|feu .500 .242 .373
flask .500 .250 .500|geste .500 .250 .500|ghost .500 .250 .500|grudge .500 .250 .500|hache .500 .250 .500|harvest .500 .250 .500|headsman .500 .250 .500|herbs .500 .250 .500|hood .507 .242 .467|horse .500 .250 .500
meche .493 .210 .413|nail .500 .250 .500|needle .500 .250 .500|nurse .500 .250 .500|oeil .500 .250 .500|os_noir .500 .250 .500|osselets .500 .250 .500|pact .500 .250 .500|patience .520 .143 .280|plumes .500 .250 .500
remous .500 .250 .500|riposte .500 .250 .500|s_belly .500 .250 .500|s_finger .500 .250 .500|s_heart .500 .250 .500|s_hip .500 .250 .500|s_lid .500 .269 .453|s_lip .500 .269 .440|s_lung .500 .250 .500|s_palm .500 .250 .500
s_ribs .500 .250 .500|s_shoulder .500 .250 .500|scales .500 .250 .500|second .500 .250 .500|serpe .627 .250 .493|smoke .427 .237 .453|spear .387 .250 .400|spectacles .500 .250 .500|stone .387 .178 .333|suture .413 .250 .427
throat .520 .183 .360|tongue .500 .250 .500|tooth .500 .245 .347|trade .500 .250 .500|verdict .500 .250 .500|vial .500 .250 .500|wall .500 .250 .500|whistle .500 .250 .500'''
def cut(im, x, y, r, lift=1):
    """A square round (x, y). Where it goes over the edge of the picture, the picture goes on as in a mirror: what one looks at never leaves the middle. lift: under 1, its shadows come up; a face in the dark has to be read when it is small too."""
    w, h = im.size; s = round(2 * r * w); a, b = round(x * w - s / 2), round(y * h - s / 2); g = np.asarray(im.convert('L')); m = max(0, -a, -b, a + s - w, b + s - h)
    if m: g = np.pad(g, m, mode='reflect')
    out = ImageOps.autocontrast(Image.fromarray(g[b + m:b + m + s, a + m:a + m + s]).resize((SIZE, SIZE), Image.LANCZOS), cutoff=(1, 0.6)); return out if lift == 1 else out.point([round(255 * (i / 255) ** lift) for i in range(256)])
def spec(s): return [(p[0], *map(float, p[1:])) for p in (q.split() for q in s.replace('\n', '|').split('|')) if len(p) in (4, 5)]
def main(only, src=None):
    os.makedirs(OUT, exist_ok=True); all_ = []
    for name, *at in spec(HOMES): all_.append(('home_' + (name[6:] or 'dame'), f'{name}.webp', at))
    for kind, where, l in (('statue', 'en-tenue', STATUES), ('pose', 'postures', POSES)):
        for name, *at in spec(l): all_.append((f"{kind}_{name.split('-')[0]}", src and os.path.join(os.path.abspath(src), 'survivantes', where, name + '.png'), at))
    for kind, where, l in (('scene', 'scene_', SCENES), ('foe', 'book/foe_', FOES), ('grace', 'book/grace_', GRACES), ('card', 'cards/', CARDS)):
        for name, *at in spec(l): all_.append((f'{kind}_{name}', f'{where}{name}.webp', at))
    for id, f, at in all_:
        if only and id not in only or not f: continue
        im = Image.open(os.path.join(UI, f)).convert('RGBA'); bg = Image.new('RGBA', im.size, (0, 0, 0, 255)); im = Image.alpha_composite(bg, im)
        cut(im, *at).save(os.path.join(OUT, id + '.webp'), quality=72, method=6)
    json.dump([a[0] for a in all_], open(os.path.join(HERE, 'src/data/avatars.json'), 'w'), separators=(',', ':'))
    return [a[0] for a in all_]
if __name__ == '__main__':
    a = sys.argv[1:]; src = a.pop(a.index('--src') + 1) if '--src' in a else None; print(len(main([x for x in a if x != '--src'], src)))
