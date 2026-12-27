"""Draws HMS Endeavour, James Cook's ship on his voyage of 1768 to 1771. shipkit.py
explains the units and does the drawing.

Sources, all in the National Maritime Museum and on commons.wikimedia.org:
- The hull, rails, window, channels, deadeyes and steps: "The Draught of his Majestys Bark
  Endeavour as fitted out at this Port", Deptford, July 1768 (RMG J2056). 23.5 pixels of
  the 3840 pixel scan are a foot. Like the draught, she has no figurehead.
- Lengths of the masts and yards: the table on the deck plans that Woolwich dockyard drew
  when she came home in October 1771 (RMG J2055). It also places the masts, and the two
  long timbers over the bow that carry the anchors.
- Colours: the replica built from these plans, in Sydney. The white bottom is the mixture
  that protected hulls before copper.
- The Red Ensign is that of 1707 to 1801, without St Patrick's cross.
She floats at about 11 ft, as the replica does. The heights of the masts depend on where they stood in the hold, which is an estimate, like
the sails' curves and the running rigging.

Run: python3 draw-endeavour.py ../apps/web/src/components/ships/endeavour"""
import random, sys
from shipkit import *
setup(view=43,heel=2,dist=390,eye=27,scale=7.5,mid=4,brace=25,frame=(-505,-900,1120,1050),wind=(.98,.2),lift=1.5)
OAK,OAKD,WALE,BOTTOM,BLUE,YELLOW='#b9763c','#8a5327','#24211f','#ece7d6','#33557a','#dca640'
R=random.Random(1768)

# ---------- hull
def stem(z): return 42.7-max(0,3-z)**1.5*.25
def stern(z): return -60-(z-9.6)*.42 if z>9.6 else -57.4-(z-7.7)*1.37 if z>7.7 else -57.4+(7.7-z)*.18
def half(x,z):
    zz=clamp(z,-2,20); b=14.6-.028*max(0,zz-2)**1.75
    if x>17:
        u=clamp((x-17)/(stem(zz)+.05-17)); return b*max(0,1-u**(2.7+.04*zz))**.56      # a collier's round bow
    if x<-6:
        w=clamp((-6-x)/52); q=clamp((9-zz)/10)**1.2; return b*(1-(.36+.6*q)*w**(2.1+1.6*q))
    return b
H=Hull(half,stern,stem)
at=lambda y:(555-y)/23.5
LOW=line((-54,at(485)),(-40,at(530)),(-15,at(570)),(0,at(580)),(15,at(580)),(30,at(550)),(42,at(505)))      # the wale, a belt of thick planks
UPP=line((-56,at(405)),(-40,at(468)),(-15,at(512)),(0,at(521)),(15,at(515)),(30,at(488)),(42,at(450)))
MOULD=line((-61,at(215)),(-47.6,at(275)),(-35,at(322)),(-24,at(345)),(-14,at(355)),(1.6,at(362)),(14.3,at(352)),(29.7,at(322)),(42.4,at(265)))
QTOP=line((-61.6,at(130)),(-41.4,at(205)),(-24,at(245)),(-7.4,at(278)))
WTOP=line((-7,at(338)),(8.4,at(335)),(18.6,at(323)),(29.2,at(295)),(42.4,at(230)))
QRAIL=line((-64,at(75)),(-41.4,at(135)),(-24,at(180)),(-7.4,at(213))); WRAIL=line((-7,at(288)),(17.3,at(266)))
STEP=-7.2
fore,main,miz=Mast(28.2,0,8),Mast(-14.4,1.6,10),Mast(-38.2,3.2,14)
TOPS={fore:(47.5,56,85.8,98,106.3),main:(50.5,59.5,91,104.8,114),miz:(42,49.5,67.8,67.8,79)}
SHROUD={fore:[27.4,25.3,23.2,21.2,19.2,17.2],main:[-16.6,-18.7,-20.8,-23.3,-26.1,-28.8],miz:[-42,-43.8,-45.7,-47.6]}
BACK={fore:[15.2,14.2],main:[-30.6,-31.7],miz:[]}
def chain(x,s=1): return H.side(x,MOULD(x)+1.1,s,1.7)
def standing(m,s): rigging(m,TOPS[m],[chain(x,s) for x in SHROUD[m]],[chain(x,s) for x in BACK[m]],s,.78 if m is miz else 1.1,rungs=16 if m is miz else 24)
SPAR=('#a8743a','#6e4720')
def masts(m,k,base):
    masting(m,TOPS[m],k,base,SPAR,JET,SPAR,SPAR)
    if m is not miz:
        for z in range(int(base)+5,int(TOPS[m][0])-5,5): L.add([m.at(z,-.9*k),m.at(z,.9*k)],'#2c2824',2.6)      # wooldings: rope that binds the mast
    L.flush()

group('sea'); backdrop()
waves(random.Random(1771),620,500,['#33485a','#46586b','#e9ebe4','#5d6f7c','#f6f4ea'])
group('far-side')
H.band(MOULD,QTOP,'#7e2f22',-1,-999,STEP); H.band(up(MOULD,-3),WTOP,'#7e2f22',-1,STEP,None)
H.deck(up(MOULD,-1.6),STEP,None,'#b99a68')
poly([(STEP,-half(STEP,8),6.4),(STEP,half(STEP,8),6.4),(STEP,half(STEP,11)-.3,at(278)),(STEP,-half(STEP,11)+.3,at(278))],OAKD)      # the front of the quarterdeck; H.deck(up(QTOP,-1.2),-999,STEP,'#c2a372')
for f,g,c in((lambda x:-1.4,UPP,'#c9c2ae'),(LOW,UPP,'#171412'),(UPP,MOULD,'#8f5729'),(MOULD,WTOP,'#24405f')): H.band(f,g,c,-1,None,999,extra=f'stroke="{c}" stroke-width=".6"')      # the far bow shows beyond the stem
for i in range(1,11): L.add(H.edge(lambda x,t=i/11:UPP(x)+(MOULD(x)-UPP(x))*t,None,999,-1),'#6b3f1d',.6)
L.flush()
for f in(MOULD,up(MOULD,1.05),WTOP): L.add(H.edge(f,None,999,-1,.12),'#a87c30',1.7)
L.flush()
def rails(s):
    c='#7a4a22' if s>0 else '#6b5236'
    for f,top_,xs in((QRAIL,QTOP,[-61.5,-55.4,-49.6,-44,-39.8,-33.4,-31,-24.4,-22.4,-15,-11.4,-7.7]),(WRAIL,WTOP,[-6.8,-3.8,-1.4,3.4,6.6,11.2,14.2,16.8])):
        for x in xs: poly([H.side(x-.32,top_(x),s),H.side(x+.32,top_(x),s),H.side(x+.32,f(x),s),H.side(x-.32,f(x),s)],c)
        a=[H.side(x,f(x),s) for x in[xs[0]-(2.4 if f is QRAIL else .3)+(xs[-1]+.6-xs[0]+(2.4 if f is QRAIL else .3))*i/20 for i in range(21)]]
        L.add(a,'#3a2614',3.6 if s>0 else 2.4); L.flush(); L.add(a,OAK if s>0 else '#8a6a44',2.2 if s>0 else 1.4); L.flush()
rails(-1)
def anchor_beam(s): a,b=(31,s*6.2,12.6),(44.6,s*9.2,17.4); spar(a,b,.62,.55,*JET); return b
group('far-rigging')
for m in(miz,main,fore): standing(m,-1)
anchor_beam(-1)

group('bowsprit')
BS=lambda t:(38.5+23.5*t,0,14.6+8.6*t)
JB=lambda t:lerp((51.6,0,20.5),(84,0,33),t)
rope(BS(.95),(43.6,0,5),1.1); rope(BS(.7),(43.4,0,3),1.1)
for a in(BS(.95),JB(.97)): L.add([a,H.side(37,13,-1)],'#7c7362',.6)
L.flush(); spar(JB(0),JB(1),.42,.26,*SPAR); spar(BS(-.1),BS(1),.84,.62,*JET); spar(BS(.96),BS(1.02),.95,.95,*JET)
def across(c,h,r,furled):      # the yards below the bowsprit, with their sails furled
    e=lambda t:(c[0]-t*sin(C.brace)*h,c[1]+t*cos(C.brace)*h,c[2])
    for t in(-1,1): L.add([e(t*.95),BS(.98)],INK,.45)
    L.flush()
    for t in(-1,1): spar(e(0),e(t),r,r*.45,*SPAR)
    if furled:
        for t in(-1,1): spar((lambda p:(p[0],p[1],p[2]+.5))(e(0)),(lambda p:(p[0],p[1],p[2]+.4))(e(.84*t)),.75,.35,'#e9dcbc','#bda980')
        for i in range(-8,9): p=e(i*.1); L.add([(p[0],p[1],p[2]-.4),(p[0],p[1],p[2]+1.2-abs(i)*.05)],'#8a7650',.8)
    L.flush()

group('deck')
slab(12.6,17.4,-3.2,3.2,8.2,9.6,'#8d6a3c','#75562f','#64481f')
for y in(-4.6,-3.4,3.4,4.6): spar((-5,y,11),(26,y,11.8),.34,.3,*SPAR)      # spare spars, which carry the boats
def boat(x,y,z,l,w,c,rim):
    g=lambda u,v:(x+l*u,y+w*v*(1-abs(u)**2.8)**.75,z+1.1*u*u)
    a=[g(-1+i/8,1) for i in range(17)]; b=[g(-1+i/8,-1) for i in range(17)]; k=[(x+l*(-.94+.94*i/8),y+.1,z-2.7+.5*abs(-1+i/8)**5) for i in range(17)]
    poly(a+k[::-1],c,'stroke="#4d4030" stroke-width=".7"')
    for v in(.3,.6): L.add([lerp(p,q,v) for p,q in zip(a,k)],'#a59a80',.5)
    L.flush(); poly(a+b[::-1],'#5b4128')
    for u in(-.6,-.2,.2,.6): L.add([g(u,.9),g(u,-.9)],'#c9a878',1.8)
    L.add(a,rim,1.8); L.flush()
boat(8,-2.6,14.4,10.5,2.7,'#cfc6b0','#7e2f22'); boat(6.6,3.1,14.2,8.6,2.5,'#ece5d3','#a23b2b')
for y in(-3,3): L.add([(-7.4,y,8),(-7.4,y,15.6)],'#6b4a26',2.4)
L.add([(-7.4,-3,15.6),(-7.4,3,15.6)],'#8a6233',3); L.flush(); spar((-7.4,0,15.6),(-7.4,0,17.4),.3,.3,*SPAR); dot((-7.4,0,16.5),5,GOLD,'stroke="#6d5230" stroke-width=".8"')      # the bell
slab(-34,-26.6,-1.9,1.9,12,14.2,'#a5763f','#8d6a3c','#64481f')      # companion

group('mizzen-mast')
masts(miz,.74,15); standing(miz,1)
sw=rad(16); th=miz.at(38,-.7); pk=(th[0]-19.2*cos(sw),19.2*sin(sw),54); tk=miz.at(18.6,-.8); clew=(-59.6,6.6,24)
quad(th,pk,clew,tk,3.4,11,8,.4); spar(th,lerp(th,pk,1.05),.3,.18,*SPAR)
for t in(.45,.98): rope(lerp(th,pk,t),miz.at(TOPS[miz][1]),.7)
rope(clew,(-61,6.4,17.6),.9); L.flush()
for i in range(9): z=20+2*i; L.add([miz.at(z,-.7,.5),miz.at(z+.1,.7,.4)],INK,.9)
for s in(-1,1): L.add([miz.arm(65,15,s),miz.at(74,.9)],INK,.4)
L.flush(); miz.yard(41.4,20,.34,SPAR); miz.yard(65,16,.26,SPAR)
square(miz,zt=64.4,ht=13.6,zb=43.6,hb=17.6,depth=4.6,roach=2.8,cols=11,reefs=2)
group('red-ensign'); rope(pk,(-63,5,18),.4); L.flush(); flag((pk[0]-.7,pk[1]+.4,pk[2]-.4),17,9.6,ensign('#b5382c',False),.95)

group('main-mast')
rope(miz.at(TOPS[miz][0]),main.at(16,-1),1); rope(miz.at(TOPS[miz][2]),main.at(TOPS[main][0]),.6); L.flush()
masts(main,1.02,14.5); standing(main,1)
MY=[(47.4,23.9,.54),(82.5,20.1,.42),(102.6,15.8,.25)]
FY=[(44.6,22.1,.49),(77.6,18,.38),(96,14.4,.23)]
def crossed(m,ys):
    for z,h,_ in ys:
        for s in(-1,1): L.add([m.arm(z,h*.97,s),m.at(min(z+9.5,TOPS[m][4]-1),1.4)],INK,.42)
    L.flush()
    for z,h,r in ys: m.yard(z,h,r,SPAR)
crossed(main,MY)
square(main,zt=46.7,ht=21,zb=22,hb=21.4,depth=5.8,roach=3.4,cols=17,reefs=1)
square(main,zt=81.8,ht=17,zb=49.4,hb=22,depth=6.6,roach=4.8,cols=16,rows=8,reefs=3)
square(main,zt=102.2,ht=12.8,zb=84,hb=18.4,depth=4,roach=2.4,cols=12,rows=6)
rope(main.arm(22,21,1,5),(-34,13.6,14),.8); L.flush()
group('pendant')      # the long flag of a ship in the king's service
def pendant(patch,stripe): patch(.16,1,0,.34,'#b5382c',24); patch(.16,1,.33,.67,CREAM,24); patch(.16,1,.66,1,NAVY,24); patch(0,.17,0,1,CREAM); patch(.065,.105,0,1,RED); patch(0,.17,.38,.62,RED)
flag(main.at(113.6,1.9),20,1.9,pendant,1.3,droop=1.4,time=3)

group('hull')
WET=lambda x:half(x,0)*math.tan(C.heel)-.15-C.lift
H.band(WET,UPP,BOTTOM,slices=6); H.band(lambda x:max(LOW(x),WET(x)),UPP,WALE,slices=3)
H.band(UPP,MOULD,OAK,slices=10)
for i in range(1,11):
    f=lambda x,t=i/11:UPP(x)+(MOULD(x)-UPP(x))*t; L.add(H.edge(f),'#935a2b' if i%3 else '#7a4822',.6)
for i in range(26):      # the ends of the planks
    x=R.uniform(-54,38); t=R.randint(0,10)/11; z=UPP(x)+(MOULD(x)-UPP(x))*t; L.add([H.side(x,z),H.side(x,z+(MOULD(x)-UPP(x))/11)],'#7a4822',.6)
for t in(.33,.66): L.add(H.edge(lambda x:LOW(x)+(UPP(x)-LOW(x))*t),'#4b4541',.55)
L.flush(); H.band(MOULD,QTOP,BLUE,1,-999,STEP); H.band(MOULD,WTOP,BLUE,1,STEP,999)
for f,a,b in((up(MOULD,1.05),-999,999),(MOULD,-999,999)): L.add(H.edge(f,a,b,off=.12),'#6b4a1f',2.9); L.flush(); L.add(H.edge(f,a,b,off=.12),YELLOW,1.7); L.flush()
H.band(up(MOULD,.15),up(MOULD,.9),OAKD,off=.1)
for f,a,b in((QTOP,-999,STEP),(WTOP,STEP,999)): L.add(H.edge(f,a,b,off=.15),'#3a2614',4.2); L.flush(); L.add(H.edge(f,a,b,off=.15),YELLOW,2.4); L.flush()
poly([H.side(STEP-.5,WTOP(STEP)),H.side(STEP+.5,WTOP(STEP)),H.side(STEP+.5,QTOP(STEP)+.2),H.side(STEP-.5,QTOP(STEP)+.2)],OAKD)
def port(x,z,w,h,lid=True):
    H.box(x,z,w+.5,h+.5,OAKD,.04); H.box(x,z,w,h,'#17120e' if not lid else '#a2662f',.06,'stroke="#5e3a1c" stroke-width=".7"')
for x,z,w,h in((-49.9,at(400),1,.6),(-45.2,at(408),1,.6),(-39.9,at(415),1.5,.8),(-31.4,at(427),1,.6),(-24,at(442),1.4,.7),(0,at(381),.9,.5),(18.6,at(372),.9,.6),(26.4,at(441),1.3,.9)): port(x,z,w,h)
port(-34.3,at(338),1.8,1.6); port(29.4,at(357),1.8,1.6)
for i in range(13):      # steps up the side
    z=2.6+i*.72; x=-9.7; o=half(x,z); poly([(x-1.2,o,z+.12),(x+1.2,o,z+.12),(x+1.2,o+.5,z),(x-1.2,o+.5,z)],'#8a5327'); L.add([(x-1.2,o+.5,z-.08),(x+1.2,o+.5,z-.08)],'#3a2614',1)
for x in(-5.4,-3.6,5.4): L.add([H.side(x,WTOP(x)-.3,1,.25),H.side(x,at(415) if x>0 else UPP(x),1,.25)],OAKD,3.2)      # fenders
L.flush()
def oval(cx,cz,w,h,n_=22): return [H.side(cx+w*cos(2*math.pi*i/n_),cz+h*sin(2*math.pi*i/n_),1,.35) for i in range(n_)]
qx,qz=-53,at(255)      # the cabin window
poly(smooth([H.side(qx+x,qz+z,1,.35) for x,z in((-1.9,-1.6),(-2,1.2),(-1.2,2),(-.6,2.9),(0,3.1),(.6,2.9),(1.2,2),(2,1.2),(1.9,-1.5),(1.8,-2.8),(1.4,-3.1),(.6,-2.6),(-.8,-2.1))],2),YELLOW,'stroke="#6d5230" stroke-width=".8"')
H.box(qx,qz-.1,2.3,2.7,'#465a66',.42,'stroke="#f3efe4" stroke-width="1.3"'); L.add([H.side(qx,qz-1.4,1,.45),H.side(qx,qz+1.2,1,.45)],CREAM,1); L.add([H.side(qx-1.1,qz-.1,1,.45),H.side(qx+1.1,qz-.1,1,.45)],CREAM,1); L.flush()
out.append('<defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="-330" x2="270"><stop offset="0" stop-opacity=".36"/><stop offset=".4" stop-opacity=".05"/><stop offset=".72" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".03"/></linearGradient></defs>')
H.band(WET,QTOP,'url(#h)',1,-999,STEP,extra='opacity="1"',slices=14); H.band(WET,WTOP,'url(#h)',1,STEP,999)
poly([(stem(z)+1.35,0,z) for z in(-1.6,0,1,2,3,6,9,12,15,16.6)]+[(stem(z)-.15,.62,z) for z in(16.6,15,12,9,6,3,2,1,0,-1.6)],'#2b2724','stroke="#5a5048" stroke-width=".5"')      # the stem
for y,z in((3.6,10.4),(6.4,10.4)):      # hawse holes, for the anchor cables
    x=max((x_ for x_ in[36+i*.05 for i in range(134)] if half(x_,z)>=y),default=40); q=P((x+.1,y,z)); out.append(f'<ellipse cx="{n(q[0])}" cy="{n(q[1])}" rx="4" ry="4.6" fill="#0f0c0a" stroke="#6b6055" stroke-width="1.8"/>')
rails(1)
for x in(-58,-46.5,-42.4,-28,-25,-18.6,-15.6,0,2.2,7.7,9.5,19,21.8,24.2,26.7,28.7,32,36):      # posts, some with a swivel gun
    f=QTOP if x<STEP else WTOP; z=f(x); poly([H.side(x-.3,z),H.side(x+.3,z),H.side(x+.42,z+1.2),H.side(x-.42,z+1.2)],'#6b4a26','stroke="#3a2614" stroke-width=".5"')
    if x in(-58,-42.4,-25,2.2,9.5,32): a=H.side(x-1.2,z+1.45,1,-1.3); b=H.side(x+.7,z+1.35,1,1.5); spar(a,b,.24,.17,*JET)
for x in(-52,-44.4,-37.6): spar(H.side(x,QTOP(x)-1.4,1,.4),H.side(x,QRAIL(x)+1.1,1,.4),.34,.34,SPAR[0],SPAR[1])
for x,f in((-21.6,QTOP),(1.4,WTOP),(12.8,WTOP)):      # 4-pounders, through the open rail
    a=H.side(x,f(x)+1,1,-3.4); b=H.side(x,f(x)+.9,1,1.7); spar(a,b,.46,.32,*JET); spar(lerp(a,b,.94),b,.42,.42,*JET); dot(b,1.6,'#000')

group('channels')
for m in(fore,main,miz):
    xs=SHROUD[m]+BACK[m]; a,b=min(xs)-1,max(xs)+1; e=lambda x,o,dz=0:H.side(x,MOULD(x)+.75+dz,1,o)
    for x in xs: L.add([e(x,1.7),H.side(x+(x-(a+b)/2)*.1,MOULD(x)-2.8,1,.15)],'#26221f',1.5)
    L.flush(); ks=[a+(b-a)*i/8 for i in range(9)]
    poly([e(x,0) for x in ks]+[e(x,1.8) for x in ks[::-1]],'#5e3a1c'); poly([e(x,1.8) for x in ks]+[e(x,1.8,-.4) for x in ks[::-1]],'#33200f')
    for x in SHROUD[m]:
        p=chain(x); q=lerp(p,m.at(TOPS[m][0]),.085 if m is not miz else .1); L.add([p,q],'#b7a47c',1.4); L.flush()
        for r_ in(p,q): dot(r_,2.5,BLACK,'stroke="#6b6055" stroke-width=".5"')
group('anchors')
b=anchor_beam(1); ring=(b[0]-1,b[1]+.6,b[2]-3.4); cr=(27.6,half(27.6,11)+2,10.8)
L.add([lerp((31,6.2,12.6),b,.93),ring],INK,1.6); L.add(curve([ring,(43.6,7.6,11.4),(41.7,6.4,10.4)]),'#8a7650',2.6); L.flush()
arm=[(cr[0]+dx,cr[1]+dy,cr[2]+dz) for dx,dy,dz in((3.2,.5,4.9),(1,.3,3),(0,0,0),(1.6,-.1,-2.8),(4,0,-4.3))]; L.add(curve(arm),'#3f3b37',5.2); L.flush(); spar(ring,cr,.38,.5,'#4a453f','#201d1b')
for i,j in((0,1),(4,3)): p,q=arm[i],lerp(arm[i],arm[j],.7); m_=lerp(p,q,.6); poly([p,(m_[0]-.9,m_[1]+.5,m_[2]),q,(m_[0]+1.1,m_[1]-.3,m_[2])],'#4a453f','stroke="#6b6055" stroke-width=".5"')
c=lerp(ring,cr,.1); spar((c[0]-.8,c[1]-2.6,c[2]-5.6),(c[0]+.8,c[1]+2.6,c[2]+5.6),.5,.5,'#8a6233','#5e3f1c')

group('main-staysails')
def stay(m,z,foot,a,b_,clew,depth,w=.8,sail=True,sheet=None):
    head=m.at(z); rope(head,foot,w); L.flush()
    if sail: triangle(lerp(foot,head,a),lerp(foot,head,b_),clew,depth); rope(clew,sheet,.8); L.flush()
stay(main,TOPS[main][0],(33,0,13.4),0,0,None,0,1.3,False)
stay(main,TOPS[main][2],fore.at(TOPS[fore][0]+1.5,-.8),.06,.8,(-2.4,9,42),3.4,.7,True,(-11,13,13.4))

group('fore-mast')
rope(main.at(TOPS[main][3]),fore.at(TOPS[fore][2]),.5)
for (z,h,_),b_ in zip(FY,(main.at(45),main.at(58),main.at(90))):
    for s in(-1,1): L.add([fore.arm(z,h*.96,s),b_],INK if s>0 else '#7c7362',.45)
for (z,h,_),b_ in zip(MY,((-60,8.4,at(75)),miz.at(49),miz.at(67))): L.add([main.arm(z,h*.96,1),b_],INK,.45)
L.flush(); masts(fore,1,11.2); standing(fore,1); crossed(fore,FY)
square(fore,zt=43.9,ht=19.4,zb=20.4,hb=19.6,depth=5.2,roach=3,cols=15,reefs=1)
square(fore,zt=76.9,ht=15.2,zb=46.6,hb=20.4,depth=6,roach=4.4,cols=15,rows=8,reefs=3)
square(fore,zt=95.6,ht=11.6,zb=79,hb=16.4,depth=3.6,roach=2.2,cols=11,rows=6)
rope(fore.arm(20.4,19.4,1,5),(3,14,11),.8); rope(fore.arm(20.4,19.4,1,5),(45,9.4,17),.7); L.flush()

group('headsails')
stay(fore,TOPS[fore][0],BS(.72),0,0,None,0,1.2,False)
across((BS(.72)[0]+.8,0,BS(.72)[2]-1.6),19.4,.36,True); across((JB(.72)[0],0,JB(.72)[2]-1),15.8,.24,False)
stay(fore,TOPS[fore][2]-1,BS(.98),.05,.68,(41.5,8.6,24.5),3.6,1,True,(27,14,12))
stay(fore,TOPS[fore][3]-1,JB(.95),.05,.6,(56,8.6,33.5),3.8,.8,True,(33,12.6,14))

group('foam')
wash=lambda x:clamp((x-14)/28)**2
foam(H,lambda x:3.6+1.3*wobble(x*.9)+4.6*wash(x),lambda x:.25,'#c9d3d1',.75,-57,42.4); slide()
foam(H,lambda x:1.6+.9*wobble(x*1.3)+3.4*wash(x),lambda x:.4+.35*wobble(x*1.2)+1.1*wash(x),CREAM,.95,-57,42.4); finish()
poly(smooth([(35,11.6,.7),(39.6,8.4,1.9),(42.9,3.4,2.9),(44.6,.2,3.1),(46.2,-1,1.9),(48,1.6,1),(47.4,6,.4),(43,12,0),(36,17,-.2),(28,18.4,-.2)]),CREAM,'',cam); spray()
save(sys.argv[1])
