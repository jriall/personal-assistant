"""Draws HMS Beagle as she was on the voyage of 1831 to 1836 with Charles Darwin. shipkit.py
explains the units and does the drawing.

Sources, the pictures all on commons.wikimedia.org:
- Lengths: 90 ft 3 in along the gun deck and 24 ft 6 in wide (Wikipedia, "HMS Beagle").
- Hull's profile, the raised poop and forecastle, the masts' positions and rakes, boats, waterline
  and the small head on the stem: the section drawn of her as in 1832 ("HMS Beagle 1832
  longitudinal section larger.jpg"). 9.2 pixels are a foot.
- Proportions of the masts and yards, the barque's rig, white band and ensign: Owen Stanley's
  watercolour ("HMSBeagle.jpg").
- The bow, its rails and the boats' davits: the engraving of her laid ashore at the Santa Cruz
  ("TheBeagleLaidAshore.png").
- Contemporary pictures disagree on where the white band ran, but show it narrow (Sea History 31, 1984).
The exact lengths of the spars, the sails' curves and the running rigging are estimates.

Run: python3 draw-hms-beagle.py ../apps/web/src/components/ships/hms-beagle"""
import random, sys
from shipkit import *
setup(view=42,heel=3,dist=400,eye=26,scale=7,mid=11,brace=25,frame=(-520,-835,1120,960),wind=(.98,.2))
PITCH,COPPER,BAND,BUFF='#23211f','#9a6748','#efeadd',('#c79a55','#8a6430')
SPAR=('#b07c40','#724d22')
R=random.Random(1831)

# ---------- hull
stem=line((-3,42),(0,43.6),(4,45),(8,46.2),(12,47.4))
def stern(z): return -42.5-z*.1 if z<5.6 else -43.1-(z-5.6)*1.3 if z<7.4 else -45.4-(z-7.4)*.25
def half(x,z):
    zz=clamp(z,0,16); b=12.25-.02*max(0,zz-4)**1.7
    if x>14:
        u=clamp((x-14)/(stem(zz)+.05-14)); return b*max(0,1-u**(2.2+.08*zz))**(.8-.012*zz)
    if x<-10:
        w=clamp((-10-x)/36); q=clamp((7.5-zz)/7.5); return b*(1-(.3+.62*q)*w**(2.1+q))
    return b
H=Hull(half,stern,stem)
RAIL=line((-46,10.6),(-20,9.4),(5,9.2),(28,10),(47,11.8))
POOP,CASTLE=up(RAIL,2.4),up(RAIL,2)
LINE=line((-46,6.7),(-20,5.6),(5,5.4),(28,6.1),(47,7.7))      # the middle of the white band
POOPEND,FORE=-34,28.5
TOPS_=((POOP,-999,POOPEND),(RAIL,POOPEND,FORE),(CASTLE,FORE,999))
fore,main,miz=Mast(29,1,8),Mast(-5.6,2.2,8),Mast(-34.5,5,10)
TOPS={fore:(41,49,76,92,103),main:(46,55,86,103,115),miz:(33,39,58,58,67)}
SIZE={fore:.92,main:1,miz:.62}
SHROUD={fore:[27.4,25.4,23.4,21.4,19.4],main:[-7.4,-9.6,-11.8,-14,-16.2,-18.4],miz:[-36.6,-38.4,-40.2]}
BACK={fore:[17.2,15.4,13.6],main:[-20.8,-22.8,-24.6],miz:[-42]}
def chain(x,s=1): return H.side(x,RAIL(x)-1.2,s,1.6)
def standing(m,s): rigging(m,TOPS[m],[chain(x,s) for x in SHROUD[m]],[chain(x,s) for x in BACK[m]],s,SIZE[m],rungs=0 if m is miz else 20,lower=16 if m is miz else 22)
def masts(m,base): masting(m,TOPS[m],SIZE[m],base,BUFF,JET,SPAR,SPAR); dot(m.at(TOPS[m][4],1.9*SIZE[m] if m is not miz else .7),1.6,GOLD)

group('sea'); backdrop('#5f7d8c',-140,.58)
waves(R,600,510,['#2f4d5f','#446072','#e9ebe4','#5b7785','#f6f4ea'],far=-135,near=235,height=1.1)
group('far-side')
for f,a,b in TOPS_: H.band(up(RAIL,-4),f,'#7e3126',-1,a,b)
for x in range(-30,26,5): L.add([H.side(x,RAIL(x)-3.4,-1,-.05),H.side(x,RAIL(x),-1,-.05)],'#5e221a',1.4)
L.flush(); H.deck(up(RAIL,-3.4),POOPEND,FORE,'#c0a473')
def bulkhead(x,f,g):
    z0,z1=f(x),g(x); poly([(x,-half(x,z0),z0),(x,half(x,z0),z0),(x,half(x,z1),z1),(x,-half(x,z1),z1)],BAND,'stroke="#8f897b" stroke-width=".6"')
    for y in(-6,-2,2,6): poly([(x+.05,y-1.2,z0+.2),(x+.05,y+1.2,z0+.2),(x+.05,y+1.2,z1-.8),(x+.05,y-1.2,z1-.8)],'#8d6a3c')
bulkhead(POOPEND,up(RAIL,-3.4),POOP); H.deck(POOP,-999,POOPEND,'#c0a473'); H.deck(CASTLE,FORE,999,'#b89c6b')
for f,a,b in TOPS_: L.add(H.edge(up(f,.1),a,b,-1),'#3a342e',2.2)
L.flush()
def rail(f,a,b,s,h=2.6,step=3.4):      # an open rail round the poop
    c='#4a433b' if s>0 else '#7c7362'; k=int((b-a)/step); xs=[a+(b-a)*i/k for i in range(k+1)]
    for x in xs: L.add([H.side(x,f(x),s,-.4),H.side(x,f(x)+h,s,-.4)],c,1.3)
    L.add([H.side(x,f(x)+h,s,-.4) for x in xs],c,2); L.flush()
rail(POOP,-45.6,POOPEND,-1)
def whaleboat(x,y,z,l=12.4,w=2.8,c='#ece6d6',rim='#2a2725'):      # sharp at both ends
    g=lambda u,v:(x+l*u,y+w*v*(1-abs(u)**2.1)**.9,z+1.5*u*u)
    a=[g(-1+i/8,1) for i in range(17)]; b=[g(-1+i/8,-1) for i in range(17)]; k=[(x+l*(-.95+.95*i/8),y+.1,z-2.3+1.1*abs(-1+i/8)**4) for i in range(17)]
    poly(a+k[::-1],c,'stroke="#4d4940" stroke-width=".7"')
    for v in(.3,.6): L.add([lerp(p,q,v) for p,q in zip(a,k)],'#aaa28f',.5)
    L.flush(); poly(a+b[::-1],'#6b543a')
    for u in(-.6,-.3,0,.3,.6): L.add([g(u,.9),g(u,-.9)],'#c9a878',1.6)
    L.add(a,rim,1.9); L.flush()
def davits(x,s,f):
    for u in(-7,7):
        z=f(x+u); y=half(x+u,z); p=curve([(x+u,s*(y-.2),z-1),(x+u,s*(y+.2),z+3),(x+u,s*(y+1.4),z+5.6),(x+u,s*(y+3.6),z+6.2)])
        L.add(p,'#2a2725',3); L.flush(); L.add([p[-1],(x+u,s*(y+3.6),z+1.9)],INK,1.1)
    L.flush()
QB=(-25,16.4)      # the boats on the quarters
whaleboat(QB[0],-QB[1],RAIL(QB[0])+3.4); davits(QB[0],-1,RAIL)
group('far-rigging')
for m in(miz,main,fore): standing(m,-1)

group('bowsprit')
BS=lambda t:(43+20*t,0,12.2+7.6*t)
JB=lambda t:lerp((56,0,18),(82,0,28.4),t)
DS=(63.4,0,9.6)      # the dolphin striker, which holds the jibboom down
for a,b,w in((BS(.97),(46.6,0,5),1.2),(DS,(46.8,0,7),.8),(DS,JB(.96),.8),(DS,JB(.6),.7)): rope(a,b,w)
for t in(BS(.96),JB(.95)): L.add([t,H.side(40,13,-1)],'#7c7362',.55)
L.flush(); spar(JB(0),JB(1),.44,.24,*SPAR); spar(BS(-.05),BS(1),.9,.7,*JET); spar((62.6,0,19.4),DS,.28,.18,*JET); spar(BS(.96),BS(1.03),.95,.95,*JET)
for t in(BS(.96),JB(.95)): L.add([t,H.side(41,13)],INK,.6)
L.flush()

group('deck')
slab(-27,-21,-2.4,2.4,6,9.2,'#a5763f','#8d6a3c','#64481f')      # skylights
for x in(-31.4,-22,-12.6): L.add([(x,-8.6,RAIL(x)),(x,-8.6,12.4),(x,8.6,12.4),(x,8.6,RAIL(x))],'#a67c48',2.6)
L.flush(); whaleboat(-21,-4,14.8); whaleboat(-21,3.6,14.8)      # two whaleboats on skids, above the quarterdeck
for x in(4,18): L.add([(x,-4,6),(x,-4,11),(x,4,11),(x,4,6)],'#a67c48',2.4)
L.flush(); whaleboat(11,0,13.2,9.8,3.6,'#a8743a','#efeadd')      # the yawl amidships
slab(-31.5,-30.5,-.6,.6,6,12.6,'#8d6a3c','#75562f','#64481f')      # the binnacle

group('mizzen-mast')
masts(miz,13); standing(miz,1)
sw=rad(14); th=miz.at(33.5,-.8); pk=(th[0]-19.5*cos(sw),19.5*sin(sw),47); tk=miz.at(18.4,-.9); clew=(tk[0]-27.5*cos(sw),27.5*sin(sw)*.9,20.6)
quad(th,pk,clew,tk,3.4,11,8,.35)
spar(th,lerp(th,pk,1.06),.3,.18,*SPAR); boom=miz.at(17,-.5); spar(boom,lerp(boom,(clew[0],clew[1],19.4),1.07),.42,.26,*SPAR)
for t in(.5,.97): rope(lerp(th,pk,t),miz.at(TOPS[miz][1]+2),.7)
rope((clew[0]+3,clew[1],19.2),(-46,3,14),.9); L.flush()
group('red-ensign'); rope(pk,(-48,5,16),.45); flag((pk[0]-.7,pk[1]+.4,pk[2]-.5),16,8.8,ensign('#b5382c'),.9)

group('main-mast')
rope(miz.at(TOPS[miz][0]),main.at(13,-1),.9); rope(miz.at(TOPS[miz][2]),main.at(TOPS[main][0]),.6); L.flush()
MY=[(43.4,25,.56),(77.5,19.4,.44),(97,13.2,.3),(109.6,9,.2)]
FY=[(38.6,23,.52),(68.6,18,.4),(86.8,12.2,.28),(98,8.4,.19)]
def crossed(m,ys):
    for z,h,_ in ys:
        for s in(-1,1): L.add([m.arm(z,h*.97,s),m.at(min(z+h*.44,TOPS[m][4]-.8),1.4)],INK,.4)
    L.flush()
    for z,h,r in ys: m.yard(z,h,r,JET)
masts(main,11); standing(main,1); crossed(main,MY)
square(main,zt=42.8,ht=22,zb=20,hb=22.4,depth=6,roach=3.6,cols=17,reefs=1)
square(main,zt=76.9,ht=17.4,zb=45.6,hb=23.2,depth=6.8,roach=4.8,cols=16,rows=8,reefs=3)
square(main,zt=96.5,ht=11.8,zb=79,hb=17.8,depth=4,roach=2.4,cols=12,rows=6)
square(main,zt=109.2,ht=7.8,zb=98.2,hb=12.2,depth=2.6,roach=1.4,cols=8,rows=5)
rope(main.arm(20,22.4,1,5),(-28,12,10),.8); L.flush()
group('pendant')      # the long flag of a ship in commission
def pendant(patch,stripe): patch(.16,1,0,.34,'#b5382c',18); patch(.16,1,.33,.67,CREAM,18); patch(.16,1,.66,1,NAVY,18); patch(0,.17,0,1,CREAM); patch(.065,.105,0,1,RED); patch(0,.17,.38,.62,RED)
flag(main.at(114.6,1.9),24,1.8,pendant,1.3,droop=1.6,time=3)

group('main-staysails')
def stay(m,z,foot,a,b,clew,depth,w=.8,sheet=None):
    head=m.at(z); rope(head,foot,w); L.flush()
    if clew: triangle(lerp(foot,head,a),lerp(foot,head,b),clew,depth); rope(clew,sheet,.8); L.flush()
stay(main,TOPS[main][0],(34,0,12.6),0,0,None,0,1.2)
stay(main,TOPS[main][2],fore.at(TOPS[fore][0]+1.5,-.8),.06,.78,(3,8.6,38),3.4,.7,(-6,12.4,10))
stay(main,TOPS[main][3],fore.at(TOPS[fore][2],-.6),0,0,None,0,.5)

group('hull')
WET=lambda x:half(x,0)*math.tan(C.heel)-.15
H.band(WET,RAIL,PITCH,slices=10)
for f,a,b in(TOPS_[0],TOPS_[2]): H.band(RAIL,f,PITCH,1,a,b)
H.band(WET,lambda x:WET(x)+1.5,COPPER,slices=2)
for t in(.3,.5): L.add(H.edge(lambda x,t=t:1.6+(LINE(x)-2.4)*t),'#413d39',.55)
for d in(2.1,3): L.add(H.edge(up(LINE,d)),'#413d39',.55)
L.flush(); H.band(up(LINE,-.75),up(LINE,.75),BAND,off=.06,extra='stroke="#8f897b" stroke-width=".5"')
def port(x,z,w=2.1,h=2):
    H.box(x,z,w+.5,h+.5,'#4b4742',.09); H.box(x,z,w,h,'#100f0e',.12)
for x in(-30.6,-22,-13.4,-4.6,4,12.6,21.2): port(x,LINE(x)+.1)
for x in(-13.4,4,21.2):      # six guns, three a side
    z=LINE(x); a,b=(x,half(x,z)-.4,z-.1),(x,half(x,z)+2.6,z+.2); spar(a,b,.44,.34,*JET); spar(lerp(a,b,.92),b,.46,.46,'#5a5650','#2c2a28'); dot(b,1.7,'#000')
for f,a,b in TOPS_: L.add(H.edge(f,a,b,off=.2),'#5b5046',2.4)
L.flush()
H.band(up(RAIL,.1),up(RAIL,1.3),'#ddd1b3',1,-19,FORE-.6,-.3,'stroke="#7d6b48" stroke-width=".6"')      # hammocks, stowed along the rail
for i in range(17): x=-18.4+i*2.85; L.add([H.side(x,RAIL(x)+.1,1,-.2),H.side(x,RAIL(x)+1.4,1,-.2)],INK,.6)
for i in range(9):      # steps up the side
    z=2.4+i*.78; x=-8.8; o=half(x,z); poly([(x-1,o,z+.14),(x+1,o,z+.14),(x+1,o+.6,z),(x-1,o+.6,z)],'#4b4742' if abs(z-LINE(x))>.8 else '#d9d2c0'); L.add([(x-1,o+.6,z-.1),(x+1,o+.6,z-.1)],'#0f0e0d',.8)
L.flush(); L.add([H.side(-44.4,z,1,.1) for z in(8,10,12.6)],'#c9a24a',1.6); L.flush()
for x in(-43,-39.6): H.box(x,RAIL(x)-.5,1.9,1.9,'#c9a24a',.2); H.box(x,RAIL(x)-.5,1.4,1.4,'#4d5d68',.24); L.add([H.side(x,RAIL(x)-1.2,1,.28),H.side(x,RAIL(x)+.2,1,.28)],CREAM,.7); L.add([H.side(x-.7,RAIL(x)-.5,1,.28),H.side(x+.7,RAIL(x)-.5,1,.28)],CREAM,.7)
L.flush()      # the windows of the poop cabin
out.append('<defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="-310" x2="240"><stop offset="0" stop-opacity=".34"/><stop offset=".4" stop-opacity=".04"/><stop offset=".72" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity=".13"/></linearGradient></defs>')
H.band(WET,RAIL,'url(#h)',extra='opacity="1"',slices=10)
for f,a,b in(TOPS_[0],TOPS_[2]): H.band(RAIL,f,'url(#h)',1,a,b,.1)
rail(POOP,-45.6,POOPEND,1); rail(CASTLE,FORE,41,1,2,3.1)

group('head')
poly([(stem(z)-.3,.5,z) for z in(2,5,8,11)]+curve([(47.4,.3,11.6),(49.6,.2,11.9),(51.4,.1,12.9)],4)+curve([(52.4,0,12.6),(50.8,0,10),(48.4,0,6.6),(46,0,2)],4),PITCH,'stroke="#4b4742" stroke-width=".6"')
for z0,z1 in((9.6,12.2),(7.4,10.4)):      # rails of the head
    p=curve([H.side(39.5,z0+1.4,1,.2),(44.6,half(44.6,z0)+.7,z0+.6),(48,1.4,z0+.9),(51,.4,z1)]); L.add(p,'#5d5045',3.2); L.flush(); L.add(p,BAND,1.9); L.flush()
D=lambda pts:[(51.6+a*.95,-.2-a*.3,12.6+z*.95) for a,z in pts]; EDGE='stroke="#7a7264" stroke-width=".7"'
poly(smooth(D([(-.8,-1.4),(1,-.9),(1.3,.6),(2.7,.7),(3.1,1.2),(2.8,1.8),(1.7,2.2),(.9,2.9),(-.2,2.8),(-.8,1.6)]),2),BAND,EDGE)      # the small carved head
poly(smooth(D([(-.1,2.6),(.5,2.4),(.5,.9),(.1,.1),(-.5,.5),(-.6,1.8)]),2),'#a8743a',EDGE); dot(D([(1.5,1.75)])[0],1.2,BLACK); dot(D([(2.95,1.4)])[0],1.4,BLACK)
for x in(40.4,42.4): q=P(H.side(x,LINE(x)-1.7,1,.15)); out.append(f'<ellipse cx="{n(q[0])}" cy="{n(q[1])}" rx="2.6" ry="3.2" fill="#0c0b0b" stroke="#6b645a" stroke-width="1.1"/>')      # hawse holes
CAT=(H.side(38.4,12.6,1,-2),H.side(39.6,13.8,1,3.6)); spar(*CAT,.5,.45,*JET)
ring=(39.2,CAT[1][1]-.4,10.6); cr=H.side(30.6,9.6,1,1.6); L.add([CAT[1],ring],INK,1.2)
L.add(curve([(cr[0]+2.8,cr[1]+.4,cr[2]+3.2),(cr[0]+.6,cr[1]+.2,cr[2]+1.7),cr,(cr[0]+.7,cr[1]+.1,cr[2]-1.7),(cr[0]+3,cr[1]+.2,cr[2]-2.8)]),'#4a453f',4.2); L.flush(); spar(ring,cr,.3,.4,'#4a453f','#201d1b')
c=lerp(ring,cr,.1); spar((c[0]-.6,c[1]-1.4,c[2]-3.4),(c[0]+.6,c[1]+1.4,c[2]+3.4),.42,.42,'#8a6233','#5e3f1c')
group('channels')
for m in(fore,main,miz):
    xs=SHROUD[m]+BACK[m]; a,b=min(xs)-1,max(xs)+1; e=lambda x,o,dz=0:H.side(x,RAIL(x)-1.4+dz,1,o)
    for x in xs: L.add([e(x,1.6),H.side(x+(x-(a+b)/2)*.06,LINE(x)-1.6,1,.15)],'#55504a',1.2)
    L.flush(); ks=[a+(b-a)*i/8 for i in range(9)]; poly([e(x,0) for x in ks]+[e(x,1.7) for x in ks[::-1]],'#4b4742'); poly([e(x,1.7) for x in ks]+[e(x,1.7,-.4) for x in ks[::-1]],'#191716')
    for x in SHROUD[m]:
        p=chain(x); q=lerp(p,m.at(TOPS[m][0]),.08 if m is not miz else .12); L.add([p,q],'#b7a47c',1.3); L.flush()
        for r_ in(p,q): dot(r_,2.2,BLACK,'stroke="#6b6055" stroke-width=".5"')
whaleboat(QB[0],QB[1],RAIL(QB[0])+3.4); davits(QB[0],1,RAIL)

group('fore-mast')
rope(main.at(TOPS[main][4]-5),fore.at(TOPS[fore][3]),.45)
for (z,h,_),t in zip(MY,((-44,10,14),miz.at(38),miz.at(56),miz.at(65))): L.add([main.arm(z,h*.96,1),t],INK,.42)
for (z,h,_),t in zip(FY,(main.at(40),main.at(53),main.at(84),main.at(101))):
    for s in(-1,1): L.add([fore.arm(z,h*.96,s),t],INK if s>0 else '#7c7362',.42)
L.flush(); masts(fore,13); standing(fore,1); crossed(fore,FY)
square(fore,zt=38,ht=20.2,zb=19.4,hb=20.4,depth=5.2,roach=3,cols=15,reefs=1)
square(fore,zt=68,ht=16.2,zb=40.8,hb=21.4,depth=6.2,roach=4.4,cols=15,rows=8,reefs=3)
square(fore,zt=86.3,ht=11,zb=70.2,hb=16.6,depth=3.7,roach=2.2,cols=11,rows=6)
square(fore,zt=97.6,ht=7.2,zb=88,hb=11.2,depth=2.4,roach=1.3,cols=8,rows=5)
rope(fore.arm(19.4,20.4,1,5),(4,12.6,10),.8); rope(fore.arm(19.4,20.4,1,5),(44,7,13),.7); L.flush()
group('headsails')
stay(fore,TOPS[fore][0],BS(.4),0,0,None,0,1.2)
stay(fore,TOPS[fore][2]-1,BS(.97),.05,.7,(41.4,8.6,24),3.6,1,(27,12.6,12.4))
stay(fore,TOPS[fore][2]+6,JB(.6),.05,.7,(52,8.6,28),3.8,.8,(31,12,13))
stay(fore,TOPS[fore][3],JB(.96),.05,.6,(63.4,8.6,35),3.6,.7,(34,11.4,13.4))

group('foam'); finish()
rush=lambda x:clamp((x-15)/28)**2
foam(H,lambda x:3.4+1.3*wobble(x*.8)+4*rush(x),lambda x:.3,'#c9d3d1',.75,-42,43); slide()
foam(H,lambda x:1.6+.9*wobble(x*1.2)+3*rush(x),lambda x:.45+.35*wobble(x*1.1)+1.2*rush(x),CREAM,.95,-42,43); finish()
poly(smooth([(35,9.8,.7),(39.6,6.8,1.9),(43.2,2.6,2.9),(45.2,0,3),(46.6,-.9,1.8),(48.2,1.6,1),(47.6,5.4,.4),(43.4,10.6,0),(36.6,14.6,-.2),(28.6,15.6,-.2)]),CREAM,'',cam); spray()
save(sys.argv[1])
