"""Draws the Golden Hind, in which Francis Drake sailed round the world from 1577 to 1580.
shipkit.py explains the units and does the drawing.

No plan or picture of her made from life survives, so this is the replica launched at
Appledore in 1973, which was designed from what is known of ships of her time.

Sources:
- Lengths: 120 ft over all, 75 ft on the waterline and 21 ft wide (National Historic Ships
  register, number 2589, and Wikipedia, "Golden Hinde (1973)").
- Hull's profile, masts, tops, yards, gunports and gallery: a broadside photograph by the
  Tower of London ("Golden Hind replica.jpg" on commons.wikimedia.org). 4.5 pixels are a foot.
- Colours, windows, mouldings and the quarter gallery: "Francis-drake-galleon-southwark-london-uk.jpg";
  beakhead, chevrons and figurehead: "Golden Hind replica, London 1.jpg", both also there. The
  figurehead is gold here, for her name.
She is drawn with her sails set, which the photographs do not show, so their shapes and the
running rigging are estimates.

Run: python3 draw-golden-hind.py ../apps/web/src/components/ships/golden-hind"""
import random, sys
from shipkit import *
setup(view=42,heel=2,dist=360,eye=24,scale=8.6,mid=9,brace=24,frame=(-520,-880,1120,1015),wind=(.98,.2))
PITCH,TIMBER,SCARLET,YELLOW,TALLOW='#2b2422','#171312','#b23a2e','#e5b93c','#d8cfb8'
SPAR,OAK=('#b97f3d','#7a5023'),'#b98d55'
R=random.Random(1577)

# ---------- hull
stem=line((-3,36),(0,37.2),(4,39.4),(8,42),(11,44.4))
FRONT=36.5      # above the beakhead, the forecastle ends in a flat bulkhead
def bow(z): return stem(z) if z<11.6 else FRONT
def stern(z): return -37-z*.28 if z<9 else -39.5-(z-9)*1.1 if z<12 else -42.8-(z-12)*.09
def half(x,z):
    zz=clamp(z,0,34); b=10.6-.0125*max(0,zz-4)**1.95      # the sides lean in towards the top
    if zz>18: b=10.6-.0125*14**1.95-(zz-18)*.13
    if x>10:
        u=clamp((x-10)/(stem(min(zz,11))+.05-10)); return b*max(0,1-u**(2.1+.07*min(zz,12)))**.72
    if x<-8:
        w=clamp((-8-x)/34); q=clamp((10-zz)/10); return b*(1-(.3+.62*q)*w**(2+q))
    return b
H=Hull(half,stern,bow)
WALE=line((-42,10.8),(-30,8.6),(-10,7.2),(10,7.2),(28,8.6),(44,11.6))      # the lower striped moulding
DECK=line((-43,16.6),(-30,14.2),(-10,12.2),(10,11.8),(28,12.6),(38,13.6))      # the upper one
WAIST=up(DECK,2.6)
HALF=line((-24,20.6),(-6,18.4)); QUARTER=line((-37,28),(-22,24.6)); POOP=line((-43.6,32.6),(-34,30))
CASTLE=line((16,19.6),(37,21.6))
TOPS_=((POOP,-999,-34.5),(QUARTER,-34.5,-22),(HALF,-22,-6),(WAIST,-6,16),(CASTLE,16,999))
def stripes(f,x0=-999,x1=999,w=.75,s=1,off=.14,step=1.5,lean=.35):
    '''A moulding painted red and yellow by turns.'''
    dull=s<0; H.band(up(f,-w/2),up(f,w/2),'#a88a3a' if dull else YELLOW,s,x0,x1,off,'stroke="#4d2a1c" stroke-width=".7"')
    e=H.edge(f,x0,x1,s,off); a,b=e[0][0],e[-1][0]; x=a+.2
    while x<b-step*.6:
        t=min(b-lean,x+step/2); poly([H.side(x,f(x)-w/2,s,off),H.side(t,f(t)-w/2,s,off),H.side(t+lean,f(t+lean)+w/2,s,off),H.side(x+lean,f(x+lean)+w/2,s,off)],'#7e2f22' if dull else SCARLET); x+=step

fore,main,miz=Mast(33.4,0,12),Mast(-1.6,.8,12),Mast(-25,2,20)
TOPS={fore:(48.5,52.5,80,80,88),main:(55,59.5,89,89,98)}
def chain(x,s=1): return H.side(x,DECK(x)+.3,s,1.5)
SHROUD={fore:[31.6,29.6,27.6,25.6,23.6],main:[-3.6,-5.8,-8,-10.2,-12.4,-14.6]}; BACK={fore:[21.4],main:[-16.8]}
def standing(m,s): rigging(m,TOPS[m],[chain(x,s) for x in SHROUD[m]],[chain(x,s) for x in BACK[m]],s,.72,rungs=16,lower=20)

group('sea'); backdrop('#64808c',-140,.55)
waves(R,600,500,['#33505c','#48636f','#e9ebe4','#5f7c88','#f6f4ea'],far=-130,near=225)
group('far-side')
for f,a,b in TOPS_: H.band(up(DECK,-1),f,'#8a5f38',-1,a,b)
H.deck(up(DECK,-.6),-6,16,OAK); H.deck(up(HALF,-3),-22,-6,OAK); H.deck(up(QUARTER,-3),-34.5,-22,OAK); H.deck(up(POOP,-2.6),-999,-34.5,OAK); H.deck(up(CASTLE,-3.4),16,FRONT,OAK)
def bulkhead(x,f,g,c='#a3713f'):
    z0,z1=f(x),g(x); poly([(x,-half(x,z0),z0),(x,half(x,z0),z0),(x,half(x,z1),z1),(x,-half(x,z1),z1)],c,'stroke="#5a3a1c" stroke-width=".6"')
def chevrons(a,b):      # zigzags on red, between two corners at the bottom and two at the top
    (p,q),(r,t)=a,b; poly([p,q,t,r],SCARLET); k=5
    L.add([lerp(lerp(p,q,i/(2*k)),lerp(r,t,i/(2*k)),.2 if i%2 else .85) for i in range(2*k+1)],YELLOW,3.4); L.flush()
for x,f,g in((-34.5,up(QUARTER,-3),up(POOP,-.2)),(-22,up(HALF,-3),up(QUARTER,-.2)),(-6,up(DECK,-.6),up(HALF,-.2))):
    bulkhead(x,f,g); z=g(x); chevrons([(x+.1,-half(x,z),z-1.7),(x+.1,half(x,z),z-1.7)],[(x+.1,-half(x,z),z),(x+.1,half(x,z),z)])
for f,a,b in TOPS_: stripes(up(f,-.2),a,b,.6,-1,.05,2)
group('far-rigging')
for m in(main,fore): standing(m,-1)

group('bowsprit')
BS=lambda t:(35.5+38*t,0,15+17*t)
for t in(.55,.95): L.add([BS(t),(48,0,11.2)],INK,.9)
L.flush(); spar(BS(-.05),BS(1),.95,.5,*SPAR)
c=BS(.72); e=lambda t:(c[0]-t*sin(C.brace)*13,c[1]+t*cos(C.brace)*13,c[2]-1.5)      # the spritsail, furled to its yard
for t in(-1,1): L.add([e(t*.95),BS(.98)],INK,.5)
L.flush()
for t in(-1,1): spar(e(0),e(t),.36,.18,*SPAR); spar(*[(p[0],p[1],p[2]-.6) for p in(e(0),e(.86*t))],.8,.35,'#e9dcbc','#bda980')
for i in range(-8,9): p=e(i*.105); L.add([(p[0],p[1],p[2]+.4),(p[0],p[1],p[2]-1.4+abs(i)*.06)],'#8a7650',.8)
L.flush()

group('mizzen-mast')
spar(miz.at(20),miz.at(64),.62,.3,*SPAR); dot(miz.at(64),2,GOLD)
for s in(-1,1): shrouds([H.side(x,QUARTER(x)-.4,s,.2) for x in(-26.6,-28.8,-31,-33)],miz.at(57,-.2),INK if s>0 else '#7c7362',.8 if s>0 else .5,14 if s>0 else 0,.12)
L.flush()
low,high=(-10.5,5.6,29.5),(-43,5.8,66)      # the long yard of the lateen, a triangular sail
clew=(-47,8.4,34)
def lateen(u,v):
    a=lerp(high,low,v); b=lerp(high,clew,v); p=lerp(a,b,u); w=3.6*4*u*(1-u)*v*(1-.35*v)
    return p[0]+.25*w,p[1]+w,p[2]+1.6*4*u*(1-u)*v**4
sway(low,high,outline(lateen),lambda:surface(lateen,11,9,extra=lambda u,v:.12*u-.3),.02,.008)
spar(lerp(low,high,.42),lerp(low,high,-.04),.44,.24,*SPAR); spar(lerp(low,high,.42),lerp(low,high,1.05),.44,.18,*SPAR)
for i in range(1,24): p=lerp(low,high,i/24); L.add([(p[0]-.2,p[1],p[2]+.6),(p[0]-.1,p[1],p[2]-.8)],'#8a7650',.7)
rope(clew,(-52,3,29),.8); rope(miz.at(60),lerp(low,high,.72),.6); L.flush()
spar((-42,3,29.4),(-54,3,29),.38,.24,*SPAR)      # the outrigger that holds its sheet

def top(m):      # a round top, like a basket
    z=TOPS[m][0]; c=lambda r,h,i:m.at(z+h,.3+r*cos(math.pi*i/12),r*sin(math.pi*i/12))
    for a,b in((12,24),(0,12)):      # the far half, then the near half
        poly([c(2.3,-1.6,i) for i in range(a,b+1)]+[c(3.3,.4,i) for i in range(b,a-1,-1)],'#6d2219' if a else '#8f2d22','stroke="#4d1a13" stroke-width=".6"')
        for i in range(a,b+1,2): L.add([c(3.3,.4,i),c(3.9,3.2,i)],'#8f2d22',1.6)
        for h,r,w in((3.2,3.9,2.4),(1.8,3.6,1.3)): L.add([c(r,h,i) for i in range(a,b+1)],SCARLET if not a else '#7e2f22',w)
        L.flush()
def masts(m,base):
    t,cap,tm,_,truck=TOPS[m]; masting(m,TOPS[m],.92,base,SPAR,SPAR,SPAR,SPAR)
    for z in range(int(base)+6,int(t)-5,6): L.add([m.at(z,-.95),m.at(z,.95)],'#3a2a1c',2.6)      # rope that binds the mast
    L.flush(); top(m); dot(m.at(truck,1),1.8,GOLD)
def crossed(m,ys):
    for z,h,_ in ys:
        for s in(-1,1): L.add([m.arm(z,h*.97,s),m.at(min(z+9,TOPS[m][4]-1.5),1)],INK,.45)
    L.flush()
    for z,h,r in ys: m.yard(z,h,r,SPAR)
def george(patch,stripe): patch(0,1,0,1,CREAM,14); patch(.4,.6,0,1,RED); patch(0,1,.38,.62,RED,14)
MY,FY=[(47,22.5,.55),(80.5,11.5,.36)],[(41.6,19,.5),(72,10,.32)]
group('main-mast')
rope(miz.at(56),main.at(19,-1),.8); L.flush()
masts(main,14); standing(main,1); crossed(main,MY)
square(main,zt=46.4,ht=20.6,zb=21,hb=20.4,depth=6.4,roach=3.6,cols=16)
L.add([lerp(main.arm(46.4,20.4,s,2.6),main.arm(21,20.2,s,4.2),.72) for s in(-1,1)],'#a39068',.1); L.flush()
square(main,zt=79.9,ht=9.8,zb=49.6,hb=21,depth=6.6,roach=4.4,cols=14,rows=8)
rope(main.arm(21,20.4,1,5),(-20,8.4,18),.9); L.flush()
group('main-flag'); flag(main.at(97.6,1),13,7.4,george,.9)

group('beakhead')
def beak(x,z,s=1,off=0): t=clamp((x-FRONT)/14.8); return (x,s*(6.6*(1-t)**1.1+.75+off),z)
RISE=lambda x:12.6+(x-FRONT)*.02+max(0,x-46)*.1
xs=[FRONT-1.5+16*i/12 for i in range(13)]
poly([beak(x,RISE(x)-.3,-1) for x in xs]+[beak(x,RISE(x)-3.2,-1) for x in xs[::-1]],'#4a3d36')
poly([beak(x,RISE(x)-2,1) for x in xs]+[beak(x,RISE(x)-2,-1) for x in xs[::-1]],OAK)
bulkhead(FRONT,lambda x:11,lambda x:CASTLE(x),'#c79a62'); w=lambda z:half(FRONT-.2,min(z,11))
for z in(13.4,14.8,16.2,17.6): L.add([(FRONT+.05,-half(FRONT,z),z),(FRONT+.05,half(FRONT,z),z)],'#8a6233',.8)
L.flush(); z=CASTLE(FRONT); chevrons([(FRONT+.1,-half(FRONT,z),z-3),(FRONT+.1,half(FRONT,z),z-3)],[(FRONT+.1,-half(FRONT,z),z),(FRONT+.1,half(FRONT,z),z)])
spar(BS(-.02),BS(.3),.96,.86,*SPAR); L.add([lerp(BS(.13),(40.4,0,11.4),i/6) for i in range(7)],'#4a4038',7); L.flush()

group('hull')
WET=lambda x:half(x,0)*math.tan(C.heel)-.15
H.band(WET,DECK,PITCH,slices=12)
for f,a,b in TOPS_: H.band(up(DECK,-.1),f,PITCH,1,a,b)
H.band(WET,lambda x:WET(x)+1.1,TALLOW,off=.03)
for i in range(1,9): L.add(H.edge(lambda x,t=i/9:1.2+(DECK(x)-1.2)*t),'#453a35',.55)
for f,a,b in TOPS_:
    for i in range(1,7):
        if a>-900 or True: L.add(H.edge(lambda x,t=i:min(f(x)-.4,DECK(x)+1.7*t),a,b),'#453a35',.5)
L.flush()
def panel(f,h,a,b):      # red panels with gilded scrolls, along the top of the stern
    H.band(up(f,-h),f,SCARLET,1,a,b,.06); e=H.edge(f,a,b); p,q=e[0][0]+1,e[-1][0]-.8; k=max(1,int((q-p)/2.6))
    for i in range(k+1):
        x=p+(q-p)*i/k; m=1 if i%2 else -1; L.add([H.side(x+.95*(1-t/14)*cos(t*.75)*m,f(x)-h*.52+.75*(1-t/14)*sin(t*.75),1,.1) for t in range(12)],YELLOW,1.1)
    L.flush()
panel(up(POOP,-.2),3.2,-999,-34.5); panel(up(QUARTER,-.2),2.4,-34.5,-22); panel(up(HALF,-.2),1.9,-22,-6)
for a,b in((-6,16),(16,FRONT-.1)):      # chevrons along the waist and forecastle
    f=WAIST if a<0 else CASTLE; h=1.7 if a<0 else 2.6; H.band(up(f,-h),f,SCARLET,1,a,b,.06); k=int((b-a)/2.4)
    L.add([H.side(a+(b-a)*i/(2*k),f(a+(b-a)*i/(2*k))-h*(.85 if i%2 else .2),1,.1) for i in range(2*k+1)],YELLOW,2.6); L.flush()
for x in[-40.4,-36.6]+[-32.6+4.1*i for i in range(17)]:      # upright timbers
    if x>35 or -31<x<-29: continue
    f=next(f for f,a,b in TOPS_ if a<=x<b); poly([H.side(x-.33,WALE(x)-.4,1,.1),H.side(x+.33,WALE(x)-.4,1,.1),H.side(x+.33,f(x),1,.2),H.side(x-.33,f(x),1,.2)],TIMBER,'stroke="#4a3f39" stroke-width=".5"')
stripes(WALE); stripes(DECK)
for f,a,b,h in((POOP,-999,-34.5,3.4),(QUARTER,-34.5,-22,2.6),(HALF,-22,-6,2.1),(CASTLE,16,FRONT-.1,2.8)): stripes(up(f,-h),a,b,.55)
stripes(line((-43,22.6),(-22,19)),-999,-22,.6)
for f,a,b in TOPS_: stripes(up(f,.1),a,b,.65,off=.2)
def window(x,z,w=1.5,h=2.3):
    o=[(x-w/2,z-h/2),(x+w/2,z-h/2),(x+w/2,z+h*.2)]+[(x+w/2*cos(rad(a)),z+h*.2+w/2*sin(rad(a))) for a in range(20,180,20)]+[(x-w/2,z+h*.2)]
    big=[(x+(a-x)*1.55,z+(b-z)*1.32) for a,b in o]; poly([H.side(a,b,1,.2) for a,b in big],YELLOW,'stroke="#4d2a1c" stroke-width=".6"')
    for i in range(0,len(o),2): j=(i+1)%len(o); poly([H.side(*p,1,.22) for p in(o[i],o[j],big[j],big[i])],SCARLET)
    poly([H.side(a,b,1,.24) for a,b in o],'#5d7480'); d=lambda a,b:H.side(clamp(a,x-w/2,x+w/2),b,1,.26)
    for i in(-.5,0,.5): L.add([d(x+i*w-.4,z-h*.45),d(x+i*w+.4,z+h*.35)],'#d9dccf',.5); L.add([d(x+i*w+.4,z-h*.45),d(x+i*w-.4,z+h*.35)],'#d9dccf',.5)
    L.flush()
for x in(-38.6,-34.6,-28.6,-24.6): window(x,line((-42,25.4),(-22,21.2))(x),1.4,2)
for x in(-34.6,-26.4,-20.4,-14.4): window(x,DECK(x)+2.6,1.4,2.1)
def port(x,z,w=2,h=2,gun=True):
    H.box(x,z,w+.5,h+.5,'#4a3f39',.08); H.box(x,z,w,h,'#0e0b0a',.12); o=half(x,z+h/2); t=z+h/2+.2
    poly([(x-w/2,o,t),(x+w/2,o,t),(x+w/2,o+1.9,t+.8),(x-w/2,o+1.9,t+.8)],SCARLET,'stroke="#171312" stroke-width=".7"')      # a raised lid
    if gun: a,b=(x,half(x,z)-.4,z-.1),(x,half(x,z)+2.4,z+.1); spar(a,b,.42,.34,'#7d6a3a','#4d3f1f'); spar(lerp(a,b,.92),b,.46,.46,'#a38b4c','#5f4f28'); dot(b,1.8,'#000')
for x in(-24.6,-17,-9,-.6,7.6,15.8,24): port(x,WALE(x)-2.1)
out.append('<defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="-330" x2="290"><stop offset="0" stop-opacity=".34"/><stop offset=".4" stop-opacity=".04"/><stop offset=".72" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient></defs>')
H.band(WET,DECK,'url(#h)',extra='opacity="1"',slices=12)
for f,a,b in TOPS_: H.band(DECK,f,'url(#h)',1,a,b,.2)
group('gallery')      # an open walk round the stern
GB,GT=line((-44.6,11.6),(-29.6,9.8)),line((-44.6,16.2),(-29.6,14.2)); g=lambda x,z,o=2.4:(x,half(max(x,-42),z)+o,z); gx=[-45.2+15.8*i/14 for i in range(15)]
poly([g(x,GB(x)) for x in gx]+[g(x,GT(x)) for x in gx[::-1]],TIMBER,'stroke="#4a3f39" stroke-width=".6"')
for i in range(8):
    x=-44.4+i*2.05; a,b=GB(x)+.5,GT(x)-.5; poly([g(x-.32,a,2.5),g(x+.32,a,2.5),g(x+.32,b-1,2.5),g(x-.32,b-1,2.5)],YELLOW)
    if i<7: L.add([g(x+1.02-1.02*cos(math.pi*t/8),b-1.1+1.25*sin(math.pi*t/8),2.55) for t in range(9)],SCARLET,2.4); dot(g(x+1.02,(a+b)/2-.1,2.55),2,YELLOW)
L.flush()
for f in(GB,GT):
    poly([g(x,f(x)-.35,2.6) for x in gx]+[g(x,f(x)+.35,2.6) for x in gx[::-1]],YELLOW,'stroke="#4d2a1c" stroke-width=".6"')
    for i in range(11): x=-45.1+i*1.44; poly([g(x,f(x)-.35,2.62),g(x+.72,f(x+.72)-.35,2.62),g(x+.95,f(x+.95)+.35,2.62),g(x+.23,f(x+.23)+.35,2.62)],SCARLET)
poly([g(x,GT(x)+.35,2.6) for x in gx]+[g(x,GT(x)+.35,.1) for x in gx[::-1]],'#7a5530')
poly([g(-29.4,GB(-29.4),2.4),g(-29.4,GB(-29.4),0),g(-29.4,GT(-29.4),0),g(-29.4,GT(-29.4),2.4)],'#3a302b','stroke="#e5b93c" stroke-width=".8"')

group('head')
side=lambda f,g_:[beak(x,f(x)) for x in xs]+[beak(x,g_(x)) for x in xs[::-1]]
poly(side(lambda x:RISE(x)-3.2,RISE),PITCH,'stroke="#4a3f39" stroke-width=".5"')
poly([(stem(z)-.3,.5,z) for z in(3,6,8,9.6)]+[(51.6,0,9.7),(51.6,.6,RISE(51)-2.9)]+[beak(x,RISE(x)-3) for x in xs[::-1]][:9],'#231d1b','stroke="#4a3f39" stroke-width=".6"')      # the knee below
L.add([beak(x,RISE(x)-1.7) for x in xs],'#4d423c',.7); L.flush()
for f,w in((RISE,.75),(lambda x:RISE(x)-3.1,.75)):
    poly([beak(x,f(x)-w/2,1,.1) for x in xs]+[beak(x,f(x)+w/2,1,.1) for x in xs[::-1]],YELLOW,'stroke="#4d2a1c" stroke-width=".6"')
    for i in range(11): x=xs[0]+.2+i*1.42; poly([beak(x,f(x)-w/2,1,.12),beak(x+.7,f(x+.7)-w/2,1,.12),beak(x+.95,f(x+.95)+w/2,1,.12),beak(x+.25,f(x+.25)+w/2,1,.12)],SCARLET)
HIND,EDGE='#dfae4b','stroke="#7d5a20" stroke-width=".8"'
def at(a,z,y=.8): return 51+a,y-a*.35,9.6+z      # facing ahead, and a little towards the viewer
def hind(pts,c=HIND,ex=EDGE,k=2,y=.8): poly(smooth([at(a,z,y) for a,z in pts],k),c,ex)
hind([(-.6,-1.1),(2.3,-1.1),(2.5,.3),(-.6,.5)],SCARLET)
hind([(1.7,7.1),(1.9,8.6),(1.5,9.9),(.9,8.6),(1,7.2)],'#b98a35',y=-.5)      # the far ear
hind([(-.4,.1),(2.1,.1),(2.7,1.5),(2.4,3),(1.9,4.4),(1.9,5.3),(2.6,5.3),(3.7,4.9),(4.6,4.6),(5,4.9),(4.9,5.4),(4,6.1),(3.1,6.9),(2.2,7.5),(1.2,7.4),(.6,6.6),(.5,5),(.1,3)])      # neck and head, with a long narrow muzzle
hind([(2.2,.4),(2.6,1.6),(2.2,3),(1.7,4.4),(1.4,3),(1.6,1.4)],'#ecc877','')
hind([(1.6,5.3),(2.6,5.4),(3.7,5),(2.7,5.9),(1.7,6)],'#c8973a','')      # the cheek
hind([(1.3,7.2),(.4,8),(-.9,9.3),(-1.3,8.8),(-.9,7.7),(.4,6.7)]); hind([(.8,7.2),(-.2,8.1),(-.9,8.7),(-.7,8),(.2,7.2)],'#b56a4a','')      # the ears lie back
dot(at(2.5,6.7),1.5,BLACK); dot(at(4.8,5.2),1.3,BLACK); L.add([at(4.7,4.85),at(4,4.95),at(3.5,5.15)],'#7d5a20',.7); L.flush()
ring=H.side(33.4,13,1,3.4); cr=H.side(25.4,10.6,1,1.4); spar(H.side(34.6,16,1,-2),H.side(35,17,1,4),.5,.45,*JET)      # anchor
L.add([H.side(35,17,1,3.6),ring],INK,1.3); L.add(curve([(cr[0]+3,cr[1]+.4,cr[2]+3.4),(cr[0]+.6,cr[1]+.2,cr[2]+1.8),cr,(cr[0]+.8,cr[1]+.1,cr[2]-1.8),(cr[0]+3.2,cr[1]+.2,cr[2]-3)]),'#3f3b37',4.4); L.flush(); spar(ring,cr,.32,.42,'#4a453f','#201d1b')
c=lerp(ring,cr,.1); spar((c[0]-.6,c[1]-1.6,c[2]-3.8),(c[0]+.6,c[1]+1.6,c[2]+3.8),.45,.45,'#8a6233','#5e3f1c')
group('channels')
for m in(main,fore):
    xs_=SHROUD[m]+BACK[m]; a,b=min(xs_)-1,max(xs_)+1; e=lambda x,o,dz=0:H.side(x,DECK(x)+.1+dz,1,o)
    for x in xs_: L.add([e(x,1.5),H.side(x+(x-(a+b)/2)*.06,DECK(x)-3,1,.2)],'#5a4d45',1.5)
    L.flush(); ks=[a+(b-a)*i/8 for i in range(9)]; poly([e(x,0) for x in ks]+[e(x,1.6) for x in ks[::-1]],'#4a3a30'); poly([e(x,1.6) for x in ks]+[e(x,1.6,-.5) for x in ks[::-1]],TIMBER)
    for x in SHROUD[m]:
        p=chain(x); q=lerp(p,m.at(TOPS[m][0]),.09); L.add([p,q],'#b7a47c',1.5); L.flush()
        for r_ in(p,q): dot(r_,2.6,BLACK,'stroke="#7a6b5c" stroke-width=".5"')

group('fore-mast')
rope(main.at(TOPS[main][0]),fore.at(20,-.8),1.1); rope(main.at(TOPS[main][2]),fore.at(TOPS[fore][0]+3),.6)
for (z,h,_),t in zip(MY,(miz.at(30),miz.at(58))): L.add([main.arm(z,h*.96,1),t],INK,.45)
for (z,h,_),t in zip(FY,(main.at(42),main.at(60))):
    for s in(-1,1): L.add([fore.arm(z,h*.96,s),t],INK if s>0 else '#7c7362',.45)
L.flush(); masts(fore,16); standing(fore,1); crossed(fore,FY)
square(fore,zt=41,ht=17.4,zb=20.6,hb=17,depth=5.4,roach=3,cols=14)
square(fore,zt=71.4,ht=8.4,zb=44.2,hb=17.6,depth=5.6,roach=3.8,cols=12,rows=8)
rope(fore.arm(20.6,17,1,5),(4,9.6,15),.8); rope(fore.arm(20.6,17,1,5),(47,2.4,12.6),.7); L.flush()
group('stays'); rope(fore.at(TOPS[fore][0]),BS(.55),1.2); rope(fore.at(TOPS[fore][2]),BS(.97),.7); L.flush()
group('fore-flag'); flag(fore.at(87.6,1),11,6.4,george,.8)

group('foam'); finish()
rush=lambda x:clamp((x-12)/25)**2
foam(H,lambda x:3+1.1*wobble(x*.9)+3.6*rush(x),lambda x:.25,'#c9d3d1',.75,-37,37); slide()
foam(H,lambda x:1.4+.8*wobble(x*1.3)+2.8*rush(x),lambda x:.4+.3*wobble(x*1.2)+.9*rush(x),CREAM,.95,-37,37); finish()
poly(smooth([(30,8.6,.6),(34,5.6,1.7),(37.4,2,2.6),(39.4,0,2.7),(40.6,-.8,1.6),(42,1.4,.9),(41.6,4.8,.4),(37.6,9.4,0),(31,12.6,-.2),(24,13.6,-.2)]),CREAM,'',cam); spray()
save(sys.argv[1])
