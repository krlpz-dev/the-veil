# The noble assassin of the title (src/ui/moonlit.js): the painting of her on the steps was made in the light of the day, and here it is lit again for the night. The moon is behind the window at her back, there is nothing at the top of the steps, and only the edges of her iron are lit.
#   python3 tools/ui_moonlit.py <sources-jeu> public/assets/ui      reads survivantes/postures/assassine.png and accueil/noble_shape.png (her shape, white on black)
# Everything is measured in the painting, 1125 wide and 2000 high.
import sys, numpy as np
from PIL import Image, ImageDraw
SRC, OUT = sys.argv[1:3]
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
veil=np.clip(poly((620,640),(760,600),(830,830),(830,1300),(1110,1310),(1000,1560),(700,1450),(690,1100),(640,900),r=40)+poly((370,1050),(420,1050),(470,1440),(370,1400),r=20),0,1)*ss(.2,.8,blur(her,10))
Image.fromarray((np.stack([her,blade,veil],2)*255).astype('uint8')).resize((450,800),3).save(f'{OUT}/title_noble_map.webp',quality=88,method=6)
