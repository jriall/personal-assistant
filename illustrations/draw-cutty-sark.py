"""Draws the Cutty Sark as the tea clipper of 1869 to 1880, before her masts were cut down.
shipkit.py explains the units and does the drawing.

Sources:
- Heights of the masts and lengths of the yards: the 1869 figures from Basil Lubbock, The Log of
  the Cutty Sark, tabulated by John Sankey (johnsankey.ca/cuttysark.html).
- Hull 212.5 ft long and 36 ft wide; bulwarks, raised quarterdeck, deckhouses, boats and sails: her
  owner Jock Willis's specification (johnsankey.ca/willis.html).
- Colours: Lubbock's account of her paint, on the same site. White lower masts, bowsprit and
  doublings (where two parts of a mast overlap), black upper masts and yards, and a bottom of
  dull brass-coloured metal, not copper.
- Where the masts stand, the sheer of the hull, stern and carving: photographs of her under sail,
  at Dartmouth and in Sydney (State Library Victoria H91.250-164 and H99.220-1039, and "Cutty Sark -
  waiting in Sydney Harbour" on commons.wikimedia.org), so these are measured less exactly.
- Figurehead: the witch Nannie in her short shift, the "cutty sark", holding the tail of Tam
  o' Shanter's mare. The gilt shirt at the main masthead is her weathervane.
The heights of the yards, the sails' curves and the running rigging are estimates.

Run: python3 draw-cutty-sark.py ../apps/web/src/components/ships/cutty-sark"""
import random, sys
from shipkit import *
setup(view=43,heel=5,dist=690,eye=34,scale=4.6,mid=18,brace=25,frame=(-560,-775,1260,925),wind=(.99,.12),lift=1.2)
HULLC,METAL,TEAK,PANEL='#1d1d1f','#a88f4e','#9a6a38','#f1ede2'
R=random.Random(1869)

# ---------- hull
stem=line((-6,88),(0,91.5),(5,94),(10,97.2),(15,102),(19,107.5))
def stern(z): return -107+max(0,z-13)*-.1 if z>11 else -107+(11-z)*1.75 if z>3 else -93+(3-z)*.4
def half(x,z):
    zz=clamp(z,0,20); b=18-.022*max(0,zz-4)**1.8
    if x>8:
        u=clamp((x-8)/(stem(zz)+.05-8)); return b*max(0,1-u**(1.9+.05*zz))**(1.22-zz*.027)
    if x<-14:
        w=clamp((-14-x)/(-14-stern(z))); q=clamp((z-2)/8); return b*max(0,1-w**(1.75+1.1*q))**(1.05-.58*q)
    return b
H=Hull(half,stern,stem)
RAIL=line((-107,15.8),(-75,13.6),(-35,12.2),(0,12.1),(40,13.3),(75,15.9),(106,19.2))
SHEER=up(RAIL,-4.4)
WET=lambda x:half(x,0)*math.tan(C.heel)-.2-C.lift
fore,main,miz=Mast(49,2.5,8),Mast(-6,3.2,8),Mast(-55,3.8,8)
TOPS={fore:(69.7,81,105.8,122,138),main:(73,84.5,112.7,132,154),miz:(63.8,74,92.3,104,117)}
SIZE={fore:1.32,main:1.36,miz:1.06}
SHROUD={fore:[46.6,43.8,41,38.2,35.4],main:[-8.8,-11.6,-14.4,-17.2,-20],miz:[-57.6,-60,-62.4,-64.8]}
BACK={fore:[32,29.4,27],main:[-23.4,-26,-28.6],miz:[-68,-70.4]}
def chain(x,s=1): return H.side(x,RAIL(x)+.2,s,.3)
def standing(m,s): rigging(m,TOPS[m],[chain(x,s) for x in SHROUD[m]],[chain(x,s) for x in BACK[m]],s,SIZE[m],lower=30)
def masts(m,base):
    k=SIZE[m]; top,cap,tm,tg,truck=TOPS[m]; masting(m,TOPS[m],k,base,WHITE,WHITE,JET,JET)
    m.part(cap-10.5,cap+.4,.62*k,.6*k,WHITE,1.2*k); m.part(tm-7,tm,.5*k,.42*k,WHITE,1.2*k); m.part(tg-2.5,tg+2.5,.36*k,.3*k,WHITE,1.9*k)      # doublings
    r=3*k; L.add([m.at(tm-6.6,.2,-r),m.at(tm-6.6,.2,r)],BLACK,2); L.flush(); dot(m.at(truck,1.9*k),1.8,GOLD)

group('sea'); backdrop('#5f7f90',-170,.6)
waves(R,560,570,['#2f4d62','#3f5f73','#e9ebe4','#5b7888','#f6f4ea'],far=-165,near=265,center=30,height=1.25)
group('far-side')
H.band(up(RAIL,-5),up(RAIL,.2),'#d9d3c4',-1); L.add(H.edge(up(RAIL,.2),s=-1),TEAK,2)
for x in range(-52,96,6): L.add([H.side(x,RAIL(x)-4,-1),H.side(x,RAIL(x),-1)],'#b48a55',1)
L.flush(); H.deck(up(RAIL,-4.6),-60,84,'#c9b48c'); H.deck(up(RAIL,-.4),-999,-60,'#c9b48c'); H.deck(up(RAIL,-.2),84,999,'#c9b48c')
def poop_rail(s):
    c='#f3efe4' if s>0 else '#c9c3b4'; xs=[-105+i*3 for i in range(16)]
    for x in xs: L.add([H.side(x,RAIL(x)+.2,s,-.5),H.side(x,RAIL(x)+3.4,s,-.5)],c,1.3)
    L.flush(); e=[p for p in H.edge(up(RAIL,3.4),-999,-59.6,s,-.5)]; L.add(e,TEAK if s>0 else '#7c5a34',2.2); L.flush()
poop_rail(-1)
group('far-rigging')
for m in(miz,main,fore): standing(m,-1)

group('bowsprit')
BS=lambda t:(98+30*t,0,17.4+10.8*t)
JB=lambda t:lerp((119,0,26.2),(168,0,43.4),t)
DS=(127.4,0,13.4)      # the foot of the dolphin striker, which holds the stays down
for a,b,w in((BS(.98),(96.6,0,8.6),1.3),(DS,(98.4,0,10.6),.9),(DS,JB(.62),.8),(DS,JB(.97),.8)): rope(a,b,w)
for t,x in((BS(.97),88),(JB(.62),86),(JB(.97),84)): L.add([t,H.side(x,RAIL(x)-.6,-1)],'#7c7362',.6)
L.flush(); spar(JB(0),JB(.95),.72,.42,'#a8743a','#6e4720'); spar(JB(.93),JB(1),.44,.3,*WHITE); spar(BS(0),BS(1),1.35,1.05,*WHITE)
spar((127.2,0,27.6),DS,.36,.24,*WHITE); spar(BS(.97),BS(1.02),1.35,1.35,'#4a453f','#1b1918')
for t,x in((BS(.97),88),(JB(.62),86),(JB(.97),84)): L.add([t,H.side(x,RAIL(x)-.6)],INK,.7)
L.flush()

group('deck')
def house(x0,x1,w,z0,z1):
    slab(x0,x1,-w,w,z0,z1,'#cbbd9c',PANEL,'#d2ccbd','stroke="#7d7566" stroke-width=".6"')
    k=int((x1-x0)/4)
    for i in range(k):
        a=x0+.6+(x1-x0)*i/k; b=x0+(x1-x0)*(i+1)/k-.6; poly([(a,w+.05,z0+1),(b,w+.05,z0+1),(b,w+.05,z1-.9),(a,w+.05,z1-.9)],TEAK)
    poly([(x0-.4,-w-.4,z1),(x1+.4,-w-.4,z1),(x1+.4,w+.4,z1),(x0-.4,w+.4,z1)],'#cbbd9c','stroke="#9a6a38" stroke-width="1"')
def boat(x,y,z,l,w):
    g=lambda u,v:(x+l*u,y+w*v*(1-abs(u)**2.5)**.8,z+1.2*u*u)
    a=[g(-1+i/8,1) for i in range(17)]; b=[g(-1+i/8,-1) for i in range(17)]; k=[(x+l*(-.93+.93*i/8),y,z-3+.6*abs(-1+i/8)**5) for i in range(17)]; m_=[lerp(p,q,.3) for p,q in zip(a,k)]
    poly(a+k[::-1],PANEL,'stroke="#4d4940" stroke-width=".6"'); poly(a+m_[::-1],HULLC); poly(a+b[::-1],'#d8d0bd','stroke="#4d4940" stroke-width=".5"')
house(26,42,6.5,8.4,16); house(-32,-13,6.5,8,15.6)
for x in(-29,-16,30,38): L.add([(x,-13,17),(x,13,17)],'#f3efe4',2.4)
L.flush(); boat(-22.5,-8,20.4,12,3.4); boat(34,-7,20.4,11,3.2); boat(-22.5,8,20.4,12,3.4); boat(34,7,20.4,11,3.2)
house(-88,-70,7,14,18.4)
spar((76,-9,18),(76,9,18),.8,.8,TEAK,'#64481f')

group('mizzen-mast')
masts(miz,17); 
sw=rad(13); th=miz.at(56,-1); pk=(th[0]-34*cos(sw),34*sin(sw),78); tk=miz.at(23.5,-1.2); clew=(tk[0]-49*cos(sw),49*sin(sw)*.95,26.5)
quad(th,pk,clew,tk,6,14,9,.35)
spar(th,lerp(th,pk,1.05),.5,.3,*WHITE); boom=miz.at(21.6,-.6); spar(boom,lerp(boom,(clew[0],clew[1],24.6),1.08),.66,.42,*WHITE)
for t in(.5,.97): rope(lerp(th,pk,t),miz.at(TOPS[miz][1]),.8)
rope((clew[0]+6,clew[1],24.6),(-98,5,16),1.1); L.flush(); standing(miz,1)
def crossed(m,ys):
    for z,h,_ in ys:
        for s in(-1,1): L.add([m.arm(z,h*.97,s),m.at(min(z+h*.42,TOPS[m][4]-.8),1.6)],INK,.38)
    L.flush()
    for z,h,r in ys: m.yard(z,h,r,JET,3)
def suit(m,ys,foot,refs=()):
    '''A sail under each yard, spread to the yard below.'''
    for i,(z,h,_) in enumerate(ys):
        zb,hb=(foot,ys[0][1]*.93) if i==0 else (ys[i-1][0]+1.1,ys[i-1][1]*.93); d=z-zb
        square(m,zt=z-.7,ht=h*.9,zb=zb,hb=hb,depth=min(9.5,d*.36+1.5),roach=min(5,d*.17),cols=max(8,int(h*.6)),rows=7 if d>18 else 5,reefs=1 if i==2 else 0,fwd=3.8)
MZ=[(60,30,.68),(74,27,.56),(88.5,24,.5),(102,19.6,.38),(112.6,16.5,.28)]
crossed(miz,MZ); suit(miz,MZ,25)
group('red-ensign'); rope(pk,(-100,8,18),.45); L.flush(); flag((pk[0]-1,pk[1]+.6,pk[2]-.5),27,14.5,ensign('#b5382c'),1.5)

group('main-mast')
for a,b,w in((TOPS[miz][0],(main.at(14,-1.5)),1.1),(TOPS[miz][2]-6,main.at(TOPS[main][0]),.8),(TOPS[miz][3],main.at(TOPS[main][1]),.6),(TOPS[miz][4]-3,main.at(TOPS[main][2]),.5)): rope(miz.at(a),b,w)
MY=[(68.6,39,.86),(85,34,.68),(105.5,32,.6),(124.5,24,.46),(138.6,19,.34),(149.6,15.6,.26)]
for (z,h,_),t in zip(MZ,(main.at(58),main.at(70),main.at(80),main.at(108),main.at(128))): L.add([miz.arm(z,h*.96,1,3),t],INK,.4)
L.flush(); masts(main,16); standing(main,1); crossed(main,MY); suit(main,MY,25.5)
p=P(main.at(154.6,2.6)); seen(p[0],p[1]-16); q=lambda *a:'L'.join(f'{n(p[0]+x)} {n(p[1]+y)}' for x,y in a)
out.append(f'<path d="M{n(p[0])} {n(p[1])}v-15" stroke="{INK}" stroke-width="1"/><path d="M{q((1,-14),(4.5,-14),(6,-12.6),(7.5,-14),(11,-14),(15,-10.6),(12.6,-8.4),(10.8,-9.8),(11.6,-2.6),(.6,-2.6),(1.4,-9.8),(-.4,-8.4),(-2.6,-10.6))}z" fill="{GOLD}" stroke="#6d5230" stroke-width=".7"/>')

group('main-staysails')
def stay(m,z,foot,a,b,clew,depth,w=.8,sheet=None):
    head=m.at(z); rope(head,foot,w); L.flush()
    if clew: triangle(lerp(foot,head,a),lerp(foot,head,b),clew,depth,10); rope(clew,sheet,.8); L.flush()
stay(main,TOPS[main][0],(45,0,14),0,0,None,0,1.3)
stay(main,TOPS[main][2]-5,fore.at(TOPS[fore][0]+1.5,-1),.06,.72,(9,13,64),5,.8,(-8,16.6,14))
stay(main,TOPS[main][3],fore.at(TOPS[fore][2],-.6),0,0,None,0,.6)

group('hull')
H.band(WET,up(RAIL,.3),HULLC,slices=14)
H.band(WET,lambda x:max(WET(x),1.7+.9*clamp((x-40)/50)+.5*clamp((-60-x)/40)),METAL,slices=3)
for z in(1.8,3,4.2,5.4,6.6): L.add(H.edge(lambda x,z=z:WET(x)*(1-z/9)+SHEER(x)*z/9+.4),'#34343a',.5)
L.flush()
H.band(up(SHEER,-.18),up(SHEER,.2),GOLD,off=.1); H.band(up(RAIL,-.75),up(RAIL,-.45),GOLD,off=.1)      # two gilt lines
H.band(up(RAIL,-.2),up(RAIL,.45),TEAK,off=.2,extra='stroke="#4d3417" stroke-width=".6"')
for x in range(-50,80,13): H.box(x,RAIL(x)-3.2,2.6,1.3,'#131315',.05,'stroke="#4b4b50" stroke-width=".6"')      # freeing ports
for m in(fore,main,miz):
    for x in SHROUD[m]+BACK[m]: L.add([chain(x),H.side(x+(x-SHROUD[m][2])*.05,SHEER(x)-.6,1,.15)],'#4b4b50',1)
    L.flush()
    for x in SHROUD[m]: dot(chain(x),1.8,BLACK,'stroke="#6b6b70" stroke-width=".4"')
def scroll(pts,c,w,off=.2): L.add(curve([H.side(x,z,1,off) for x,z in pts]),c,w)
for i in range(6):      # carving round the stern
    x=-104+i*3.4; z=SHEER(x)-1.7; scroll([(x-1.4,z),(x,z+1),(x+1.6,z+.2),(x+.8,z-.8),(x+.1,z-.1)],GOLD,1.1)
scroll([(-106,SHEER(-106)-3),(-97,SHEER(-97)-3),(-86,SHEER(-86)-2.4),(-78,SHEER(-78)-.6)],GOLD,1.2); L.flush()
out.append('<defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="-430" x2="400"><stop offset="0" stop-opacity=".34"/><stop offset=".4" stop-opacity=".04"/><stop offset=".72" stop-color="#cfe0ea" stop-opacity=".1"/><stop offset="1" stop-color="#e6eef3" stop-opacity=".17"/></linearGradient></defs>')
H.band(WET,up(RAIL,-.3),'url(#h)',extra='opacity="1"',slices=14)
poop_rail(1)

group('head')
KNEE=[(stem(z)+d,0,z) for z,d in((6,.2),(9,.9),(12,2.4),(14.4,4.6),(16.6,6.4),(18.6,7))]
poly(KNEE+[(107.6,0,18.9),(104.6,0,18.6)]+[(stem(z)-.3,.3,z) for z in(17,13,9,6)],HULLC,'stroke="#4b4b50" stroke-width=".5"')
for z0,x0,z1,w in((-3.6,80,16.4,1.7),(-5.2,82,13.6,1.3)):      # trailboards
    xs=[x0+i*2 for i in range(int((stem(z1-2)-x0)/2))]; L.add(curve([H.side(x,RAIL(x)+z0+(x-x0)*.01,1,.25) for x in xs]+[(stem(z1)+2.6,.4,z1+.3),(stem(z1)+5,.4,z1+2.4)],4),GOLD,w)
for i in range(7):
    x=82.5+i*2.4; z=RAIL(x)-4.4; k=.45+.07*i; L.add([H.side(min(x+k*1.4*(1-t/14)*cos(t*.8),stem(z)-.1),z+k*(1-t/14)*sin(t*.8),1,.25) for t in range(12)],GOLD,1)
L.flush()
LEAN=rad(24)      # Nannie reaches forward under the bowsprit
def nan(x,z): a,b=(x-108)*.82,(z-17)*.82; return (108.6+a*cos(LEAN)+b*sin(LEAN),.9,14.6+b*cos(LEAN)-a*sin(LEAN)*.5)
SK='stroke="#8f887a" stroke-width=".5"'; f=lambda pts,c,ex=SK,k=2:poly(smooth([nan(x,z) for x,z in pts],k),c,ex)
f([(107.4,17.6),(109,17),(111.6,19.4),(112.8,22.2),(112.6,24.6),(110.8,25),(109.4,23),(107.8,20.4)],CREAM)      # Nannie, in her shift
L.add(curve([nan(108.8,18.2),nan(110.6,20.6),nan(111.6,23.4)]),'#b9b2a2',.7); L.add(curve([nan(110,17.9),nan(111.6,20.2),nan(112.2,22.6)]),'#b9b2a2',.7); L.flush()
f([(107.2,18.4),(108.6,17.2),(105.8,14.6),(103.8,12.8),(103.4,13.6),(105.4,15.8)],CREAM)
f([(111.6,24.2),(113.2,23.8),(116.4,24.6),(119.4,25.8),(119.2,26.4),(115.6,25.8),(112.4,25.4)],CREAM)
L.add(curve([nan(119,26.2),nan(120.4,25),nan(120.2,23.2),nan(121.2,21.6)]),'#6f6a61',2.4); L.add(curve([nan(119.2,26),nan(119.8,24.4),nan(119.4,22.6)]),'#8f887a',1.4); L.flush()      # the mare's tail
f([(111,25),(112.6,25),(113.2,26.6),(112.6,27.8),(111.4,27.8),(110.8,26.4)],CREAM); f([(110.2,24.6),(110.4,27.2),(111.4,28.5),(112.9,28.1),(111.7,27),(111.3,25.4),(110.6,23.4),(109,22)],'#8b6a45','')
hz=H.side(89.5,RAIL(89.5)-6.6,1,.15); q_=P(hz); out.append(f'<ellipse cx="{n(q_[0])}" cy="{n(q_[1])}" rx="3" ry="3.6" fill="#0c0c0d" stroke="#77716a" stroke-width="1.3"/>')
CAT=[(84,half(84,17)-1,17.6),(86.4,half(84,17)+4.4,19)]; spar(*CAT,.55,.5,*WHITE)
ring=(85,half(84,17)+3,15.6); cr=(73.4,half(73,15)+.8,14.8); spar(ring,cr,.38,.46,'#4a4a4e','#222225')
L.add(curve([(75.6,cr[1]+.5,18.4),(73.4,cr[1]+.3,16.8),(72.8,cr[1],14.8),(73.6,cr[1]+.2,12.8),(76,cr[1]+.4,11.2)]),'#4a4a4e',3.6); L.add([(83.4,ring[1],19),(83.8,ring[1]+.4,12.2)],'#4a4a4e',2.8); L.add([CAT[1],ring],INK,1.2); L.flush()

group('fore-mast')
for a,b,w in((TOPS[main][4]-5,fore.at(TOPS[fore][3]),.5),): rope(main.at(a),b,w)
FY=[(65.6,39,.86),(81.2,34,.68),(99.6,32,.6),(117,24,.46),(131,19,.34)]
for (z,h,_),t in zip(MY,((-62,17,17),miz.at(62),miz.at(74),miz.at(92),miz.at(104),miz.at(115))): L.add([main.arm(z,h*.96,1,3),t],INK,.42)
for (z,h,_),t in zip(FY,(main.at(64),main.at(73),main.at(84),main.at(112),main.at(131))):
    for s in(-1,1): L.add([fore.arm(z,h*.96,s,3),t],INK if s>0 else '#7c7362',.42)
rope(main.arm(25.5,36,1,7),(-34,17.2,13),1); rope(main.arm(25.5,36,1,7),(26,18,14),.9)
L.flush(); masts(fore,17); standing(fore,1); crossed(fore,FY); suit(fore,FY,26.5)
rope(fore.arm(26.5,36,1,7),(14,18,13),1); rope(fore.arm(26.5,36,1,7),(84,13.5,18.6),.9); L.flush()

group('headsails')
stay(fore,TOPS[fore][0],BS(.35),0,0,None,0,1.3)
stay(fore,TOPS[fore][2]-7,BS(.97),.05,.74,(90,11,33),6,1.1,(66,16.6,18))
stay(fore,TOPS[fore][2]-1,JB(.62),.05,.7,(110,12,38),6,.9,(72,16,18.4))
stay(fore,TOPS[fore][3],JB(.95),.05,.6,(131,12,47),6,.8,(78,14.8,19))

group('foam')
wash=lambda x:clamp((x-50)/41)**2
foam(H,lambda x:6+2.2*wobble(x*.6)+7*wash(x),lambda x:.3,'#c9d3d1',.75,-93,91); slide()
foam(H,lambda x:2.8+1.6*wobble(x*.9)+5.4*wash(x),lambda x:.6+.6*wobble(x*.8)+2.6*wash(x),CREAM,.95,-93,91); finish()
poly(smooth([(76,8.6,1.2),(83,5.6,2.6),(88.4,2.6,4.2),(92,.5,4.8),(94.6,.6,3.4),(96.4,3.6,2.2),(97,8,1.2),(98,11.6,.5),(93,16,0),(84,21,-.2),(74,22,-.2)]),CREAM,'',cam)
poly(smooth([(72,16,.4),(80,12.4,1.4),(87,8.4,2),(91.6,7,1.2),(88,14,.4)]),'#c9d3d1','opacity=".8"',cam)
poly(smooth([(87,4.4,.6),(91,1.6,1.8),(93.6,-.6,1.4),(94.6,-1.6,.5),(95,2,-.5),(92,7,-.7),(87,10,-.6)]),CREAM,'',cam); spray()
save(sys.argv[1])
