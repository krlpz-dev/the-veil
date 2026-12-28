# Who takes the place of the Lady on the first screen (src/ui/moonlit.js).
# The noble assassin: the painting of her on the steps was made in the light of the day, and here it is lit again for the night. The moon is behind the window at her back, there is nothing at the top of the steps, and only the edges of her iron are lit.
#   python3 tools/ui_moonlit.py <sources-jeu> public/assets/ui      reads survivantes/postures/assassine.png, vues/garde_2.png and accueil/noble_shape.png (her shape, white on black)
# Everything is measured in the painting, 1125 wide and 2000 high.
import sys, numpy as np
from PIL import Image, ImageDraw
SRC, OUT = sys.argv[1:3]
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

# ---- the dead guard: the painting has its night already. What it needs is the moon: iron as white as paper on the side of the light, a blade that shines, and nothing left of the wall behind him
im=Image.open(f'{SRC}/vues/garde_2.png').convert('L').resize((W_,H_),3);g=np.asarray(im,np.float32)/255;L=g**2.2
K=W_/731;P=lambda *a,r=0:poly(*[(x*K,y*K) for x,y in a],r=r)
him=P((0,1300),(0,1030),(20,840),(60,740),(170,662),(215,622),(262,590),(255,400),(290,312),(340,262),(380,247),(428,276),(480,322),(510,400),(505,560),(515,600),(572,690),(620,668),(700,745),(731,780),(731,1300),r=3)
blade=P((380,112),(402,20),(427,112),(436,822),(379,822),r=1);him=np.maximum(him,blade);cross=P((264,815),(546,815),(548,868),(264,866),r=6)
side=np.clip(1.30-xx/W_*.95,.35,1.1);skull=P((288,440),(505,440),(500,600),(400,645),(300,560),r=12)
keen=ss(.20,.42,g-.35*blur(g,26))*np.clip(1.35-xx/W_*.95,.40,1.1)*(1-.5*ss(1500,1950,yy))
fig=L**1.22*(1.0*side+.06+.9*skull*side)+keen*(.12+1.7*L**.55)*.62*(1+.35*skull);fig+=.20*blur(keen*np.clip(fig,0,1),12)
# his iron has been through everything: eaten by rust, dented, cut open, and torn away in places. All of it is lit from up there on the left, as he is
rng=np.random.default_rng(35)
def torn(pts,rough=.16,deep=4):
    pts=[np.array(p,float) for p in pts]
    for _ in range(deep):
        out=[]
        for a,b in zip(pts,pts[1:]+pts[:1]):
            d=b-a;out+=[a,(a+b)/2+np.array([-d[1],d[0]])*rng.uniform(-rough,rough)]
        pts=out
    return [tuple(p) for p in pts]
def cut(*pts,w=5):                                                            # a blow: thin at both ends, never quite straight
    c=[np.array(p,float) for p in pts]
    for _ in range(4):
        out=[c[0]]
        for a,b in zip(c,c[1:]):
            d=b-a;out+=[(a+b)/2+np.array([-d[1],d[0]])*rng.uniform(-.09,.09),b]
        c=out
    n=len(c);l=[];r=[]
    for k,q in enumerate(c):
        d=c[min(n-1,k+1)]-c[max(0,k-1)];d=np.array([-d[1],d[0]])/(np.hypot(*d)+1e-6)*w*np.sin(np.pi*(k+.15)/(n-.7))**.6*rng.uniform(.6,1.25);l.append(q+d);r.append(q-d)
    return poly(*[tuple(q) for q in l+r[::-1]],r=1)
away=lambda a,x,y:np.roll(np.roll(a,y,0),x,1)
def wound(fig,m,deep=1.,lip=.55,w=4):                                         # dark inside; the far edge of the metal takes the moon, and so does what was pushed out of it on the near side
    far=np.clip(m-away(m,-w,-w),0,1);near=np.clip(away(m,-2,-2)-m,0,1);return fig*(1-m*deep)+(far*lip+near*lip*.55)*np.clip(side,.45,1)
iron=np.clip(him-blade-P((284,425),(512,425),(505,620),(400,660),(296,570),r=4),0,1)
cloth=P((262,590),(330,600),(380,690),(380,790),(250,740),(200,650),r=10)+P((436,690),(510,585),(580,690),(560,770),(436,790),r=10);iron=np.clip(iron-cloth,0,1)
r0=rng.random((H_,W_)).astype(np.float32);nz=lambda k:(lambda b:(b-b.mean())/b.std())(blur(r0,k))
rust=ss(-.2,1.1,nz(22)*.75+nz(7)*.55+nz(3)*.30);pit=ss(1.0,1.7,nz(3)+.45*nz(14))
fig*=1-iron*(.80*rust+.0);fig=fig*(1-iron*pit*.9)+iron*np.clip(away(pit,2,2)-pit,0,1)*.30*side
for x,y,a in [(455,470,52),(120,1250,60),(290,1120,46),(960,1130,55),(520,1330,70),(700,440,40)]:      # dents
    e=np.exp(-(((xx-x)/a)**2+((yy-y)/(a*.8))**2));tilt=((xx-x)+(yy-y))/a*e;fig=fig*(1-iron*np.clip(-tilt,0,1)*.85)+iron*np.clip(tilt,0,1)*.22*side
CUTS=[((408,560),(470,520),(560,505),8),((430,470),(520,415),6),((545,400),(560,470),(540,560),5),((690,430),(735,520),(770,600),6),((405,655),(470,640),(560,650),6),((670,640),(740,655),(785,640),5),((420,760),(440,860),(480,930),5),((730,760),(755,860),5),
 ((60,1210),(170,1150),(300,1140),10),((110,1090),(210,1180),(330,1290),9),((60,1330),(150,1290),(230,1330),8),((200,1030),(250,1110),(260,1200),6),((890,1130),(980,1190),(1110,1200),9),((940,1060),(960,1180),(1010,1310),7),((390,1200),(470,1290),(560,1330),9),((680,1330),(780,1260),(880,1290),8),((330,1420),(440,1350),(540,1420),8),((230,1660),(360,1600),(470,1500),9),((280,1720),(330,1590),7),((700,1450),(800,1390),(880,1460),8)]
for *c,w in CUTS: fig=wound(fig,cut(*c,w=w)*(1-blade),lip=.75)
# torn right through: there is nothing under the iron but the dark, and under the helmet the bone
HOLES=[[(440,520),(470,455),(530,440),(566,470),(560,530),(505,560),(462,565)],[(95,1180),(150,1130),(215,1150),(205,1220),(150,1250),(105,1235)],[(255,1190),(310,1180),(330,1240),(285,1275)],[(930,1200),(1000,1170),(1050,1230),(1000,1290),(945,1270)],[(400,1330),(470,1300),(540,1360),(500,1450),(420,1430)],[(720,1360),(800,1330),(850,1400),(790,1480),(730,1440)],[(300,1600),(370,1570),(400,1630),(340,1680)],[(690,520),(735,505),(752,560),(715,590),(684,570)]]
for k,h in enumerate(HOLES):
    c=np.mean(h,0);m=poly(*torn(h,.20),r=1)*(1-blade)
    for a in rng.uniform(0,6.28,5): d=np.array([np.cos(a),np.sin(a)]);R=max(np.ptp([q[0] for q in h]),np.ptp([q[1] for q in h]))/2;fig=wound(fig,cut(tuple(c+d*R*.75),tuple(c+d*R*rng.uniform(1.3,2.0)),w=4)*(1-blade),lip=.6)
    fig=wound(fig,m,lip=.95,w=7)
    if k==0: fig+=np.clip(m-.0,0,1)*poly(*torn([(462,560),(480,490),(530,464),(560,480),(556,530),(505,552)],.06),r=7)*(.10+.34*ss(560,470,yy+.4*(xx-480)))*(1-.8*cut((500,470),(515,505),(505,550),w=3))
# and what is missing of its edges
for h in [[(395,560),(436,570),(428,640),(445,690),(385,700)],[(640,395),(705,418),(730,470),(700,480),(660,450)],[(765,560),(800,560),(800,700),(752,690),(768,630)],[(190,1010),(262,1010),(300,1080),(250,1075),(225,1050)],[(20,1230),(80,1225),(62,1290),(80,1330),(15,1330)],[(325,1130),(375,1150),(375,1230),(338,1215)],[(20,1400),(75,1395),(60,1440),(100,1480),(10,1480)],[(905,1010),(985,1010),(950,1075),(925,1090),(900,1070)],[(1075,1160),(1125,1150),(1125,1250),(1090,1235)],[(860,1160),(905,1190),(895,1250),(855,1240)]]:
    m=poly(*torn(h,.22),r=1)*(1-blade);fig=wound(fig,m,lip=.9,w=5);him=him*(1-m)
fig=fig*(1-blade)+blade*np.clip(.36+L*1.5,0,1);fig*=1+.7*cross*(1-blade)
Image.fromarray((np.clip(fig*him,0,1)**(1/2.2)*255).astype('uint8')).resize((900,1600),3).convert('RGB').save(f'{OUT}/title_guard.webp',quality=88,method=6)
Image.fromarray((np.stack([him,blade,him*0],2)*255).astype('uint8')).resize((450,800),3).save(f'{OUT}/title_guard_map.webp',quality=88,method=6)
