#!/usr/bin/env python3
"""The pictures of the grimoire (public/assets/ui/book/<art>.webp, 320x400, one grey tone per point): places, people, foes.
Usage: book.py <plates> <captures> <paintings> [name ...]
  plates     the private folder of engravings: scene_<place>.webp in colour, plate_v_*, plate_r_* and plate_<foe>.webp
  captures   <place>.jpg, pictures of the game itself, for the places that have no scene_ there yet
  paintings  <foe>.png, painted for the book"""
import os, re, sys
import numpy as np
from PIL import Image, ImageFilter
PLATES, SHOTS, FOES = sys.argv[1:4]; only = set(sys.argv[4:]); ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = ROOT + '/public/assets/ui/book/'; os.makedirs(OUT, exist_ok=True)
W, H = 320, 400
y, x = np.mgrid[0:H, 0:W]; far = np.hypot((x / W - .5) * 2, (y / H - .5) * 2)
# Scenes that are spread out: kept whole. The others are looked at from nearer.
WIDE = {'foret_puits', 'foret_steles', 'foret_coupe', 'foret_bord', 'foret_pupitre', 'foret_absents', 'cour_plis', 'cour_trone', 'foret_genoux', 'foret_gibet', 'ruines_rebord', 'ruines_colonnade', 'ruines_gibets', 'cour_audience', 'cour_releve', 'cour_supplice', 'cour_garde', 'cour_citerne', 'cour_metier', 'cour_cercueils', 'cour_chantier', 'cour_forge', 'falaises_sentier'}
# How much of the capture is kept, and round which point of it, when the subject is small, or not in the middle
NEAR = {'camp_bannieres': (.66, .42, .43), 'camp_charrette': (.92, .52, .46), 'camp_chevet': (.72, .5, .43), 'camp_etendard': (.62, .52, .46), 'camp_fleches': (.6, .48, .42), 'camp_fosse': (.62, .46, .46), 'camp_infirmerie': (.7, .4, .56), 'camp_machine': (.72, .46, .32), 'camp_machines': (.8, .46, .36), 'camp_ordres': (.74, .44, .52), 'camp_palissade': (.62, .44, .52), 'camp_pieux': (.72, .38, .36), 'camp_pont': (.8, .5, .46), 'camp_rangs': (.6, .46, .47), 'camp_tambour': (.62, .44, .52), 'camp_tentes': (.62, .5, .42), 'camp_tranchee': (.7, .42, .5),
        'domaine_allee': (.8, .42, .4), 'domaine_armoire': (.72, .58, .36), 'domaine_banc': (.72, .46, .44), 'domaine_bassin': (.76, .44, .42), 'domaine_billet': (.78, .46, .44), 'domaine_chasse': (.72, .4, .38), 'domaine_chasseur': (.84, .44, .44), 'domaine_chenil': (.68, .36, .44), 'domaine_curee': (.7, .4, .48), 'domaine_grille': (.8, .42, .42), 'domaine_jardinier': (.76, .44, .46), 'domaine_labyrinthe': (.96, .5, .46), 'domaine_manoir': (.78, .5, .4), 'domaine_pavillon': (.74, .56, .38), 'domaine_rond': (.66, .42, .46), 'domaine_statues': (.84, .42, .46), 'domaine_terrasse': (.8, .44, .42), 'domaine_topiaires': (.8, .46, .5),
        'foret_pendus': (.88, .47, .44), 'foret_cage': (.58, .60, .5), 'foret_affut': (.7, .49, .39), 'foret_ecorces': (.52, .43, .42), 'foret_piege': (.38, .46, .46), 'foret_echelles': (.78, .5, .41), 'foret_arrache': (.68, .54, .46), 'cour_bete': (.7, .64, .36), 'cour_ecuries': (.8, .5, .45), 'cour_chapelle': (.94, .47, .5), 'ruines_derriere': (.35, .5, .48), 'ruines_bras': (.44, .455, .40), 'falaises_treuil': (.62, .36, .5), 'falaises_dents': (.46, .5, .465), 'ruines_pont': (.66, .5, .44), 'ruines_ronde': (.56, .44, .40), 'erudits_salle': (.66, .55, .36), 'erudits_chateau': (.72, .5, .37), 'erudits_montee': (.76, .5, .5), 'erudits_neige': (.7, .5, .6), 'foret_lac': (.72, .56, .36), 'falaises_chapelle': (.58, .47, .4), 'falaises_manteaux': (.46, .44, .47), 'falaises_vigie': (.54, .47, .47), 'falaises_corde': (.56, .47, .52), 'falaises_abri': (.82, .47, .47), 'falaises_marches': (.74, .5, .46), 'falaises_bergerie': (.74, .5, .5), 'feu_abri': (.82, .44, .45), 'feu_vigie': (.76, .5, .48),
        'crypte_gisants': (.62, .444, .36), 'crypte_cierges': (.64, .516, .53), 'crypte_ossuaire': (.7, .43, .48), 'crypte_dalle': (.58, .45, .46), 'crypte_bieres': (.62, .45, .36), 'crypte_linceuls': (.64, .46, .37), 'crypte_urnes': (.62, .41, .52), 'crypte_racines': (.66, .56, .43), 'crypte_grille': (.62, .55, .42), 'crypte_pelle': (.56, .44, .46), 'crypte_refuge': (.64, .54, .45), 'crypte_muree': (.56, .5, .42), 'crypte_chapelle': (.62, .45, .5), 'crypte_eboulis': (.58, .45, .47), 'crypte_fosse': (.68, .5, .47), 'crypte_pupitre': (.58, .5, .47), 'feu_planches': (.66, .5, .47), 'feu_tombes': (.66, .47, .44),
        'greve_rames': (.56, .7, .56), 'greve_poissons': (.6, .42, .42), 'greve_lanternes': (.52, .54, .43), 'greve_amarres': (.66, .61, .42), 'greve_jetee': (.62, .58, .38), 'greve_casiers': (.52, .57, .42), 'greve_rochers': (.76, .56, .45), 'greve_mat': (.62, .5, .47), 'greve_cargaison': (.56, .52, .45), 'greve_pupitre': (.5, .5, .43), 'greve_barque': (.6, .52, .47), 'feu_coque': (.66, .53, .42), 'feu_epaves': (.62, .5, .42),
        'crypte_cellier': (.64, .55, .47), 'crypte_souterrain': (.66, .5, .48), 'crypte_tombeau': (.64, .56, .46), 'cavernes_gouffre': (.72, .54, .46), 'cavernes_lac': (.72, .42, .5), 'cavernes_noye': (.5, .49, .47), 'cavernes_fond': (.86, .52, .43), 'cavernes_pioches': (.56, .55, .46), 'cavernes_percee': (.6, .54, .47), 'cavernes_pierre': (.5, .47, .47), 'cavernes_wagonnet': (.58, .5, .44), 'cavernes_vasques': (.56, .42, .48), 'cavernes_seau': (.56, .47, .46), 'cavernes_champignons': (.6, .47, .48), 'cavernes_jour': (.8, .5, .48), 'cavernes_eboulement': (.58, .43, .47), 'cavernes_pupitre': (.5, .48, .47), 'feu_boiseries': (.8, .52, .45)}
def save(t, name): Image.fromarray((np.clip(t, 0, 1) * 255).astype('uint8')).convert('RGB').save(f'{OUT}{name}.webp', quality=62, method=6)
def cut(im, box): w, h = im.size; return im.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
# Grey tones, stretched, the small contrasts brought out, and it comes out of the dark. lo, hi: percentiles. edge: how far the dark reaches in
def grave(im, lo=12, hi=99.3, near=.55, rim=(1.28, .75), blur=24, power=1.05):
    a = np.asarray(im.convert('RGB').resize((W * 2, H * 2), Image.LANCZOS)).astype('float32') @ np.array([.5, .3, .2], 'float32')
    l = Image.fromarray(a.clip(0, 255).astype('uint8')).filter(ImageFilter.MedianFilter(3)).resize((W, H), Image.LANCZOS); t = np.asarray(l).astype('float32'); n = np.asarray(l.filter(ImageFilter.GaussianBlur(blur))).astype('float32')
    a, b = np.percentile(t, lo), np.percentile(t, hi); t, n = (np.clip((v - a) / (b - a), 0, 1) for v in (t, n)); return np.clip(t + (t - n) * near, 0, 1) ** power * np.clip((rim[0] - far) / rim[1], 0, 1) ** .8
def want(n): return not only or n in only

src = open(ROOT + '/src/data/texts.en.json').read(); import json; B = json.loads(src)['BOOK']
for k in B['places']:
    if not want('place_' + k): continue
    f = next((p for p in (f'{SHOTS}/{k}.jpg', f'{PLATES}/scene_{k}.webp') if os.path.exists(p)), None)
    if not f: print('no picture of', k); continue
    im = Image.open(f); z, u, v = NEAR.get(k) or (.97 if k in WIDE else .84 if k.startswith('village') else .68 if k.startswith('falaises') else .8, .5, .5); save(grave(cut(im, (u - z / 2, v - z / 2, u + z / 2, v + z / 2)), power=.95), 'place_' + k)
# People: the engraving there is of each of them, or a part of what the game shows
MEETS = dict(re.findall(r"^  (\w+): \{[^\n]*?art: '(\w+)'", open(ROOT + '/src/data/meets.js').read(), re.M))
for k in [*MEETS, 'marchand']:
    f = next((p for p in (f'{PLATES}/plate_{c}_{k}.webp' for c in 'vr') if os.path.exists(p)), None)
    if not f: continue                                        # it is made from its painting, below
    if want('person_' + k): im = Image.open(f).convert('L'); save(np.asarray(im.crop((0, 0, im.width, im.height // 2)).resize((W, H), Image.LANCZOS)) / 255., 'person_' + k)
UI = ROOT + '/public/assets/ui/'
for k, f, box, how in [('camp_garde', UI + 'scene_wheel.webp', (.06, .19, .9, .78), dict(lo=8)), ('chirurgienne', UI + 'scene_surgeon.webp', (.2, .04, .92, .547), dict(lo=14)), ('dame_banc', UI + 'scene_bench.webp', (.1, .1, .96, .705), dict(lo=8)), ('jardinier', UI + 'scene_trims.webp', (.02, .13, .98, .805), dict(lo=8)), ('dame', UI + 'title.webp', (.22, .13, .88, .594), dict(lo=1, rim=(1.7, .5), near=.2)), ('chien', UI + 'scene_dog.webp', (.02, .2, .98, .875), dict(lo=8)), ('dernier_fossoyeur', UI + 'scene_graves.webp', (.06, .07, .96, .703), dict(lo=14)), ('compte_vivants', UI + 'scene_chalk.webp', (.02, .04, .98, .715), dict(lo=14)), ('erudit_mourant', UI + 'scene_ink.webp', (0, .04, .94, .701), dict(lo=14)), ('deux_tasses', UI + 'scene_cups.webp', (0, .06, 1, .763), dict(lo=14)), ('femme_fenetre', UI + 'scene_pane.webp', (.11, .137, .85, .657), dict(lo=14)), ('garde_adosse', UI + 'scene_weary.webp', (.13, .025, .87, .545), dict(lo=24, rim=(1.12, .7), power=1.2)), ('garde_affale', UI + 'scene_slump.webp', (0, .09, .92, .737), dict(lo=24, rim=(1.12, .7), power=1.2)), ('passant', SHOTS + '/_passant.jpg', (.24, .085, .446, .291), dict(lo=8)), ('malthaus', SHOTS + '/_malthaus.jpg', (0, 0, 1, 1), dict(lo=4, near=.3)), ('fresque', SHOTS + '/_fresque.jpg', (.32, .13, .76, .57), dict(lo=8))]:
    if want('person_' + k): save(grave(cut(Image.open(f), box), **how), 'person_' + k)
# Foes: painted for the book, or engraved already
DARK = {}
for k in B['foes']:
    if not want('foe_' + k): continue
    p, q = f'{FOES}/{k}.png', f'{PLATES}/plate_{k}.webp'
    if os.path.exists(p): im = Image.open(p); w, h = im.size; t = (h - w * 1.25) / 2 / h; save(grave(cut(im, (0, max(0, t * .6), 1, max(0, t * .6) + w * 1.25 / h)), lo=22, near=.25, rim=(1.42, .55)), 'foe_' + k)
    elif os.path.exists(q): im = Image.open(q).convert('L'); save(np.asarray(im.crop((0, 0, im.width, im.height // 2)).resize((W, H), Image.LANCZOS)) / 255., 'foe_' + k)
    else: print('no picture of', k)
