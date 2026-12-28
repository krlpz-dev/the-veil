# Who takes the place of the Lady on the first screen (src/ui/moonlit.js).
# The noble assassin: the painting of her on the steps was made in the light of the day, and here it is lit again for the night. The moon is behind the window at her back, there is nothing at the top of the steps, and only the edges of her iron are lit.
#   python3 tools/ui_moonlit.py <sources-jeu> public/assets/ui      reads survivantes/postures/assassine.png, accueil/jeune-mort-3.png, accueil/jeune-mort-haut-1.png, accueil/erudit-1.png, and their shapes, white on black: accueil/noble_shape.png, accueil/jeune_mort_shape.png, accueil/jeune_mort_haut_shape.png, accueil/erudit_shape.png
# Everything is measured in the painting, 1125 wide and 2000 high.
import sys, numpy as np
from PIL import Image, ImageDraw
SRC, OUT = sys.argv[1:3]
EYES = (521, 719), (668, 717)                                                # his: they are in moonlit.js too
LURK = 0.26                                                                   # how much one sees of what stands in the dark
W_,H_=1125,2000
im=Image.open(f'{SRC}/survivantes/postures/assassine.png').convert('L').resize((W_,H_),3);L=(np.asarray(im,np.float32)/255)**2.2
her=np.asarray(Image.open(f'{SRC}/accueil/noble_shape.png').resize((W_,H_),3),np.float32)/255
yy,xx=np.mgrid[0:H_,0:W_].astype(np.float32)
def blur(a,r):
    k=max(1,int(r//4));s=Image.fromarray(a.astype(np.float32),'F').resize((W_//k,H_//k),4)
    b=np.asarray(s);r2=max(1,int(round(r/k*1.0)))
    for ax in (0,1):
        for _ in range(3):
            p=np.pad(b,[(r2+1,r2) if i==ax else (0,0) for i in (0,1)],mode='edge').cumsum(ax,dtype=np.float64)
            n=2*r2+1;b=((p[n:]-p[:-n]) if ax==0 else (p[:,n:]-p[:,:-n])).astype(np.float32)/n
    return np.asarray(Image.fromarray(b,'F').resize((W_,H_),2))
def poly(*pts,r=0):
    m=Image.new('L',(W_,H_));ImageDraw.Draw(m).polygon(pts,fill=255);a=np.asarray(m,np.float32)/255
    return blur(a,r) if r else a
def spot(x,y,a,b):return np.exp(-(((xx-x)/a)**2+((yy-y)/b)**2))
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
# the window: what is glass, what is stone
hole=poly((338,640),(338,200),(360,150),(405,120),(450,150),(474,220),(474,560),(400,640),r=2)*(1-her)
g=np.asarray(im,np.float32)/255;glass=hole*ss(.40,.62,g)
mx,my=437,408;d=np.hypot(xx-mx,yy-my);n=np.random.default_rng(11).random((H_,W_)).astype(np.float32);n1=blur(n,6);n2=blur(n,2);seas=ss(.0,1.2,(n1-.5)/n1.std()*.55+(n2-.5)/n2.std()*.2+.35);moon=ss(35,33,d)*(.78-.42*seas)
sky=.020+.10*np.exp(-d/60)+.055*np.exp(-d/200);sky=np.maximum(sky,moon*.95)
# what light falls where. It comes from the glass, down and to the right, towards us
reveal=poly((470,150),(560,150),(560,400),(520,640),(470,640),r=16)
near=spot(450,330,240,330)
pool=poly((250,1330),(700,1240),(1010,1660),(560,1900),r=26)*(1-.55*poly((455,1270),(500,1262),(770,1800),(700,1830),r=12))
pool2=poly((250,1330),(700,1240),(1010,1660),(560,1900),r=110)
bg=L*(.045+1.0*reveal*spot(500,380,160,330)+.42*near+.62*pool*spot(600,1480,420,330)+.16*pool2)
black=poly((735,330),(850,130),(1000,130),(1050,300),(1050,1000),(780,1000),(735,800),r=22);down=ss(1330,900,yy)*ss(640,800,xx)*(1-ss(1040,1130,xx)*.6)
bg*=(1-black)*(1-.97*down)
bg*=1-.75*ss(300,60,yy)*(1-near)
# somebody stands up there in the dark, and is not quite made like us: a head that is too long and leans, one shoulder higher than the other, arms down to the knees and past them. It has no face and no eyes. One guesses the edge of it, hardly that
def limb(*pts):                                                              # x, y, how thick: a tapered line through them
    m=np.zeros((H_,W_),np.float32)
    for (x0,y0,r0),(x1,y1,r1) in zip(pts,pts[1:]):
        dx,dy=x1-x0,y1-y0;k=np.clip(((xx-x0)*dx+(yy-y0)*dy)/(dx*dx+dy*dy),0,1);m=np.maximum(m,1-np.hypot(xx-x0-k*dx,yy-y0-k*dy)/(r0+(r1-r0)*k))
    return m
grain=np.random.default_rng(9).random((H_,W_)).astype(np.float32);rough=lambda r:(lambda b:(b-b.mean())/b.std())(blur(grain,r))
ox,oy=890+(xx-856)/.76+rough(16)*3.2+rough(6)*1.1,880-(880-yy)/.86+rough(19)*3.2;xs,ys=xx,yy;xx,yy=ox,oy
parts=[limb((862,372,27),(868,398,29),(874,424,17)),limb((874,424,16),(884,462,17)),                                                 # a head that is too long and leans, a neck
    limb((826,492,25),(886,470,32),(946,452,31)),limb((888,492,56),(892,600,43),(890,690,36),(892,750,42)),                       # shoulders, one higher than the other; a chest, a waist
    limb((824,494,25),(804,620,16),(818,752,12),(822,838,11)),limb((822,838,9),(812,880,4),(808,912,2)),limb((824,840,8),(828,890,4),(824,922,2)),
    limb((950,456,29),(976,600,17),(962,748,12),(966,836,11)),limb((966,836,9),(958,884,4),(954,918,2)),limb((968,838,8),(974,886,4),(972,918,2)),
    limb((874,750,34),(864,860,19),(870,970,14)),limb((912,750,34),(922,860,19),(916,970,14))]
xx,yy=xs,ys;up=np.zeros((H_,W_),np.float32)
for a in parts:up=np.maximum(up,np.sqrt(np.clip(1-(1-np.clip(a,0,1))**2,0,1))*np.clip(a.max(),0,1)*(.5+.5*(a>0)))
it=blur((np.maximum.reduce(parts)>0).astype(np.float32),2);up=blur(up,4)+.05*rough(5)*it
nx,ny=np.gradient(up,axis=1),np.gradient(up,axis=0);lamp=np.clip((nx*.80+ny*.60)*17,0,1)**1.3*it;ribs=.75+.25*np.sin(yy*.21+xx*.05)*spot(890,560,70,110)
bg+=LURK*(lamp*ribs*.040+it*.0002)*ss(900,520,yy)*(1-her)
bg=bg*(1-glass)+sky*glass
# her: the moon is behind her left shoulder; the iron keeps its lights, and an edge of it burns
side=np.clip(1.15-(xx-380)/520,.30,1.1)
m=blur(her,3);gx=np.gradient(blur(her,5),axis=1);gy=np.gradient(blur(her,5),axis=0);rim=np.clip(gx*.85+gy*.55,0,1);rim=np.clip(rim*16,0,1)*ss(1900,300,yy)*np.clip(1.25-(xx-300)/600,0,1)
face=spot(565,490,95,140);keen=np.clip(blur(her,8)*2-1,0,1)*ss(.23,.44,g-.35*blur(g,26))*np.clip(1.35-(xx-300)/900,.5,1)*(1-.35*ss(1300,1900,yy))      # where the iron looks at the moon: as white as paper, and dark right beside it
fig=L**1.22*(.90*side+.10+1.05*face)+keen*(.16+1.9*L**.55)*.80;fig+=.22*blur(keen*np.clip(fig,0,1),12)*(1-.45*ss(1250,1900,yy))+rim*(.05+.9*L**.6)*.55
blade=poly((312,1140),(338,1152),(140,1534),(134,1530),r=1)*ss(.3,.7,her)
hilt=poly((265,1100),(375,1155),(365,1180),(262,1122),r=2)
fig=fig*(1-blade)+blade*np.clip(.42+L*1.3,0,1);fig*=1+.8*hilt
out=bg*(1-her)+fig*her
halo=blur(glass*sky,60)*.62+blur(glass*sky,16)*.16
out=np.clip(out+halo*(1-.75*her)*(1-black),0,1)
a=(out**(1/2.2)*255).astype('uint8');Image.fromarray(a).resize((900,1600),3).convert('RGB').save(f'{OUT}/title_noble.webp',quality=88,method=6)
veil=np.clip(poly((620,640),(760,600),(830,830),(830,1300),(1110,1310),(1000,1560),(700,1450),(690,1100),(640,900),r=40)+poly((370,1050),(420,1050),(470,1440),(370,1400),r=20),0,1)*ss(.2,.8,blur(her,10))*ss(900,1120,yy)*(1-poly((560,600),(700,600),(830,860),(800,960),(680,900),(560,780),r=16));      # her hands and her iron never move: only what hangs under them
veil=np.maximum(veil,.55*np.clip(blur(it,20)*2,0,1)*(1-her))
Image.fromarray((np.stack([her,blade,veil],2)*255).astype('uint8')).resize((450,800),3).save(f'{OUT}/title_noble_map.webp',quality=88,method=6)

# ---- the dead guard: a young man the Void keeps on his feet. The painting has its night already. What it needs is the moon: a face as pale as paper, eyes with a light in them, the torn edges of his iron white on the side of the light, and nothing left of the wall behind him
im=Image.open(f'{SRC}/accueil/jeune-mort-3.png').convert('L').resize((W_,H_),3);g=np.asarray(im,np.float32)/255;L=g**2.2
him=np.asarray(Image.open(f'{SRC}/accueil/jeune_mort_shape.png').convert('L').resize((W_,H_),3),np.float32)/255
blade=poly((820,-4),(890,-4),(812,640),(735,1268),(642,1256),(722,690),r=1);him=np.maximum(him,blade)
side=np.clip(1.30-xx/W_*.80,.45,1.15);face=poly((470,600),(530,545),(660,545),(722,620),(716,760),(690,930),(600,985),(520,940),(455,810),r=14)*(1-blade)
keen=ss(.16,.38,g-.35*blur(g,26))*np.clip(1.35-xx/W_*.75,.55,1.1)*(1-.5*ss(1500,1950,yy))
fig=L**1.15*(1.15*side+.10)+keen*(.14+1.9*L**.55)*.70*(1-face);fig+=.18*blur(keen*np.clip(fig,0,1)*(1-face),12)
fig=fig*(1-face)+face*(ss(.13,.76,g)**1.55*.97*np.clip(1.16-(xx-470)/250*.24,.86,1.06))
for x,y in EYES: d=((xx-x)/31)**2+((yy-y)/14.5)**2;fig*=1-.90*np.exp(-(((xx-x)/56)**2+((yy-y+4)/30)**2)**2);fig=np.maximum(fig,ss(1.5,.8,d)*ss(.33,.52,blur(g,1)+.10*(yy>y-4))*1.2)      # dark all round, and then nothing but white, in the shape his lids leave
fig+=.22*blur(face*np.clip(fig,0,1),46)*(1-face)*(1-blade)                       # so pale that what is near it takes some of its light: his hair, his neck, the steel
fig=fig*(1-blade)+blade*np.clip(.36+L*1.5,0,1)
Image.fromarray((np.clip(fig*him,0,1)**(1/2.2)*255).astype('uint8')).resize((900,1600),3).convert('RGB').save(f'{OUT}/title_guard.webp',quality=88,method=6)
Image.fromarray((np.stack([him,blade,him*0],2)*255).astype('uint8')).resize((450,800),3).save(f'{OUT}/title_guard_map.webp',quality=88,method=6)

# ---- the same young man in another painting: he throws his head back and looks up, the way they do in old paintings of gods and martyrs. His blade is on the side of the moon, and what is left of his cloak flies behind him
im=Image.open(f'{SRC}/accueil/jeune-mort-haut-1.png').convert('L').resize((W_,H_),3);g=np.asarray(im,np.float32)/255;L=g**2.2
him=np.asarray(Image.open(f'{SRC}/accueil/jeune_mort_haut_shape.png').convert('L').resize((W_,H_),3),np.float32)/255
blade=poly((262,-4),(292,-4),(277,160),(240,560),(206,860),(188,984),(131,984),(152,790),(180,590),(214,300),(240,110),r=1)*ss(.3,.7,him)
side=np.clip(1.30-xx/W_*.70,.55,1.15);face=poly((520,640),(545,585),(590,555),(650,562),(652,620),(655,690),(668,735),(655,790),(610,845),(560,900),(520,880),(516,800),(486,770),(500,690),r=9)
keen=ss(.15,.36,g-.35*blur(g,26))*np.clip(1.35-xx/W_*.65,.6,1.1)*(1-.5*ss(1500,1950,yy))
fig=L**1.10*(1.25*side+.12)+keen*(.16+1.9*L**.55)*.78*(1-face);fig+=.18*blur(keen*np.clip(fig,0,1)*(1-face),12)
fig=fig*(1-face)+face*(ss(.14,.70,g)**1.35*.99*(1-.45*ss(790,880,yy)))
for x,y,a,b,z in ((536,638,13,8.5,.12),(609,653,18,9.5,.36)):                        # his eyes, turned up with the rest of him: the painted white of them, whiter, and the lids darker
    c,k=np.cos(z),np.sin(z);u,v=(xx-x)*c+(yy-y)*k,(yy-y)*c-(xx-x)*k;fig*=1-.86*np.exp(-((u/(a*1.9))**2+((v+1)/(b*2.5))**2)**2);fig=np.maximum(fig,ss(1.5,.9,(u/a)**2+(v/b)**2)*ss(.34,.48,blur(g,1))*1.3)
fig+=.12*blur(face*np.clip(fig,0,1),46)*(1-face)*(1-blade)
fig=fig*(1-blade)+blade*np.clip(.36+L*1.4,0,1)
cape=poly((900,1010),(1010,1060),(1130,1040),(1130,1560),(1060,1500),(1035,1330),(960,1260),(930,1120),r=24)*ss(890,1010,xx)
Image.fromarray((np.clip(fig*him,0,1)**(1/2.2)*255).astype('uint8')).resize((900,1600),3).convert('RGB').save(f'{OUT}/title_martyr.webp',quality=88,method=6)
Image.fromarray((np.stack([him,blade,cape],2)*255).astype('uint8')).resize((450,800),3).save(f'{OUT}/title_martyr_map.webp',quality=88,method=6)

# ---- the scholar: painted dark on a pale wall. The wall goes, the wool of his cloak takes the moon along its folds, and there is nothing where his eyes should be
im=Image.open(f'{SRC}/accueil/erudit-1.png').convert('L').resize((W_,H_),3);g=np.asarray(im,np.float32)/255
him=ss(.35,.75,np.asarray(Image.open(f'{SRC}/accueil/erudit_shape.png').convert('L').resize((W_,H_),3),np.float32)/255);inner=ss(.90,1.,blur(him,5))
side=np.clip(1.32-xx/W_*.85,.42,1.15)*(1-.45*ss(1100,1900,yy));old=poly((480,560),(530,470),(610,470),(650,560),(672,700),(620,840),(540,850),(470,720),r=16)
keen=ss(.018,.085,g-blur(g,30))*inner;moonlit=np.clip(.42+.75*ss(980,420,yy)*ss(640,300,xx),0,1.1)      # his shoulder and the side of his hood have all of it; the rest of him stays black
wool=(ss(.12,.46,g)**1.5*.62+keen*ss(.10,.30,g)*.62)*moonlit
fig=wool*side*(1-old)+old*(ss(.10,.72,g)**1.35*1.05+.35*ss(.02,.12,g-blur(g,8)))
fig*=1-poly((492,500),(560,470),(562,520),(540,545),(492,548),r=9)*.9-poly((584,470),(648,500),(650,548),(608,545),(586,520),r=9)*.9
Image.fromarray((np.clip(fig*him,0,1)**(1/2.2)*255).astype('uint8')).resize((900,1600),3).convert('RGB').save(f'{OUT}/title_scholar.webp',quality=88,method=6)
Image.fromarray((np.stack([him,him*0,him*0],2)*255).astype('uint8')).resize((450,800),3).save(f'{OUT}/title_scholar_map.webp',quality=88,method=6)
