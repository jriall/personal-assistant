"""Draws Shackleton's Endurance as she passed between Saunders Island and Candlemas
Volcano on 7 December 1914, among flat-topped icebergs, hours before she met her
first pack ice. shipkit.py explains the units and does the drawing.

Sources:
- Hull, decks, stem, funnel, the masts' positions and rakes: the builder's drawings of
  1911, when she was the Polaris, reproduced in J. Tuhkuri, "Why did Endurance sink?",
  Polar Record 2025. 10.27 pixels of the reduced long section are a foot.
- Heights of the masts, tops, gaffs and crow's nest: Frank Hurley's broadside photograph
  (RMG P00018), scaled by the 42 ft and 39 ft between the masts. Yards: his view off the
  bow ("Endurance trapped in pack ice.jpg").
- Paint, white yards, scrollwork, star, boats, the shape of the square sails: Hurley's
  colour photograph under full sail (State Library of NSW a090012h) and RMG P00004. As
  in his photographs the main sail is gathered to its mast, clear of the funnel.
- The islands, bergs and the blue ensign: Shackleton, South, chapters 1 and 4.
Staysails, the sails' curves and the running rigging are estimates.

Run: python3 draw-endurance.py ../apps/web/src/components/ships/endurance"""
import random, sys
from shipkit import *
setup(view=43,heel=2.5,dist=430,eye=27,scale=7.2,mid=9,brace=24,frame=(-700,-740,1400,950))
BUFF=('#c9995c','#8f6432'); DARK=('#3f3a35','#1b1918'); PALE='#efeade'
R=random.Random(1914)

# ---------- hull
stem=line((-8,57),(-3,60),(0,62.6),(4,66),(8,69.2),(12.5,75.6),(15,78))
def stern(z): return -73 if z>8.4 else -73+(8.4-z)*1.15 if z>1 else -64.5+(1-z)*.6
def half(x,z):
    zz=clamp(z,0,14); b=12.5-.045*max(0,z-3)**1.5
    if x>12:
        u=clamp((x-12)/(stem(zz)+.05-12)); return b*max(0,1-u**(2+zz*.1))**(1-zz*.024)
    if x<-20:
        w=clamp((-20-x)/(-20-stern(z))); q=clamp((z-1)/4); return b*max(0,1-w**(1.8+.7*q))**(1-.5*q)
    return b
H=Hull(half,stern,stem)
RAIL=line((-73,9.8),(-50,8.6),(-20,7.9),(10,8),(34,9.3),(55,10.9),(76,12.9))
LOW=line((-73,5.6),(-50,5),(-20,4.4),(10,4.5),(34,5.6),(55,7.2))
POOP=line((-57,11.9),(-30,11.4),(-7,11.3))
FCSL=47
fore,main,miz=Mast(36.1,3.3,4),Mast(-5.7,4.1,4),Mast(-45,4.8,4)

# ---------- the scene behind her
def ragged(pts,amp,seed,k=5):
    r=random.Random(seed); q=[]
    for a,b in zip(pts,pts[1:]):
        for i in range(k): p=lerp(a,b,i/k); q.append((p[0]+r.uniform(-amp,amp)*.5,p[1]+r.uniform(-amp,amp)) if i else a)
    return q+[pts[-1]]
F=lambda pts,c,ex='':poly(pts,c,ex,flat)
group('sky')
X,Y,W,HH=C.frame; hz=horizon(); seen(X,Y); seen(X+W,Y+HH)
out.append(f'<defs><radialGradient id="k" gradientUnits="userSpaceOnUse" cx="0" cy="{hz}" r="655" gradientTransform="translate(0 {hz*.12:.0f}) scale(1 .88)"><stop offset="0" stop-color="#f3e6d3"/><stop offset=".3" stop-color="#d5dfe2"/><stop offset=".62" stop-color="#b4cbd8" stop-opacity=".85"/><stop offset="1" stop-color="#a9c4d4" stop-opacity="0"/></radialGradient>'
 f'<linearGradient id="w" gradientUnits="userSpaceOnUse" x1="0" y1="{hz}" x2="0" y2="{Y+HH}"><stop offset="0" stop-color="#9db4bf"/><stop offset=".22" stop-color="#557488"/><stop offset=".6" stop-color="#3f6178"/><stop offset="1" stop-color="#4d7186"/></linearGradient>'
 f'<radialGradient id="e" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(0 {hz+40}) scale(685 325)"><stop offset=".62" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="f"><rect x="{X}" y="{Y}" width="{W}" height="{HH}" fill="url(#e)"/></mask></defs>'
 f'<rect x="{X}" y="{Y}" width="{W}" height="{n(hz-Y)}" fill="url(#k)"/>')
for x,y,w,h in((-330,-430,250,9),(-250,-446,150,7),(330,-500,260,10),(400,-482,150,7),(150,-300,190,6),(-120,-330,230,6)):
    out.append(f'<ellipse cx="{x}" cy="{y}" rx="{w/2}" ry="{h}" fill="#fff" opacity=".35"/>')
group('islands')
def island(cx,w,h,seed,rock,snow,shadow):
    '''A volcano under snow, with bare ridges.'''
    r=random.Random(seed); prof=[(-1,0),(-.8,.1),(-.55,.28),(-.3,.62),(-.13,.93),(-.05,1),(.06,.97),(.15,.88),(.34,.55),(.6,.27),(.84,.09),(1,0)]
    out_=ragged([(cx+a*w,hz-b*h) for a,b in prof],h*.018,seed); F(out_+[(cx+w,hz+2),(cx-w,hz+2)],snow)
    top=(cx-.02*w,hz-h*.93)
    F([(cx-w,hz+1)]+[p for p in out_ if p[0]<cx-.04*w]+[top]+ragged([top,(cx-.1*w,hz-.6*h),(cx-.03*w,hz-.33*h),(cx-.12*w,hz)],h*.03,seed+1),shadow)
    for i in range(13):      # ridges run down to the sea, wider as they fall
        a=-.8+1.62*i/12+r.uniform(-.04,.04); t=r.uniform(.3,.62); q=(1-abs(a))**1.25
        a0=a*(1-t*.75); z0=max(.05,q*r.uniform(.55,1.05)*.75); ww=r.uniform(.03,.07)
        F(ragged([(cx+a0*w*.85,hz-z0*h),(cx+(a-ww)*w,hz-.02*h),(cx+(a-ww)*w,hz+1)],h*.02,seed+i,4)+ragged([(cx+(a+ww)*w,hz+1),(cx+(a+ww*.2)*w,hz-.12*h),(cx+a0*w*.85,hz-z0*h)],h*.02,seed+40+i,4),rock)
island(300,150,70,8,'#93a5b2','#e6ecee','#c0d0da'); island(478,205,185,3,'#8295a4','#eef2f3','#bccdd8'); island(-120,120,46,5,'#93a5b2','#e9eef0','#c0d0da')
for i in range(9):      # the volcanoes steam
    t=i/8; out.append(f'<ellipse cx="{n(474+95*t)}" cy="{n(hz-187-24*t+6*sin(i*1.7))}" rx="{n(7+19*t)}" ry="{n(4+7*t)}" fill="#fff" opacity="{.75-.6*t:.2f}"/>')
group('sea'); out.append(f'<rect x="{X}" y="{n(hz)}" width="{W}" height="{n(Y+HH-hz)}" fill="url(#w)" mask="url(#f)"/>')
group('icebergs')
ICE=dict(top='#fdfefe',lit='#eef4f6',mid='#cfe0e8',dark='#9fc0d1',deep='#6f9fb8',crack='#86adc1')
def tabular(x0,x1,base,h,seed,corner=.3,rise=0):
    '''A flat-topped berg: a shaded end to the left of the corner, and a sunlit front.'''
    r=random.Random(seed); w=x1-x0; c=x0+w*corner; amp=h*.02; t=base-h
    left=ragged([(x0,t+h*.13),(c,t)],amp,seed); right=ragged([(c,t),(x1,t+h*.1-rise)],amp,seed+1,16); back=[(x1-w*.1,t-h*.02-rise),(x0+w*.3,t-h*.05),(x0+w*.09,t+h*.03)]
    F(left+right[1:]+back,ICE['top'])
    foot=lambda x:base+h*.05*sin((x-x0)/w*2.6)*(1 if x>c else .6)
    F(left+[(c,foot(c)),(x0+w*.012,base)],ICE['dark']); F(right+[(x1-w*.008,base),(c,foot(c))],ICE['mid'])
    top=lambda x:right[min(len(right)-1,int((x-c)/(x1-c)*(len(right)-1)))][1]
    x=c
    while x<x1-w*.02:      # upright facets, where slabs have broken away
        a=x; x=min(x1,x+w*r.uniform(.025,.085)); k=r.random(); y0,y1=top(a)+1,top(x)+1; m=r.uniform(.55,1)
        F([(a,y0),(x,y1),(x-w*.006,y1+(foot(x)-y1)*m),(a+w*.004,y0+(foot(a)-y0)*m*.94)],mix(ICE['mid'],ICE['lit'],.35+.65*k) if k>.25 else ICE['dark'])
    for i in range(3):      # layers of old snow
        v=.12+.13*i; L.add([(a,top(a)+(base-top(a))*v+r.uniform(-.6,.6)) for a in [c+(x1-c)*j/24 for j in range(25)]],ICE['crack'],.5,flat); L.add([lerp((x0,t+h*.13+h*v),(c,t+h*v),j/6) for j in range(7)],ICE['deep'],.5,flat)
    for i in range(int(w/26)):
        a=r.uniform(x0+w*.04,x1-w*.04); y=(t+h*.13-(a-x0)/(c-x0)*h*.13) if a<c else top(a); e=r.uniform(.25,.8); L.add([(a,y+1),(a+r.uniform(-2,2),y+h*e*.5),(a+r.uniform(-3,3),y+h*e)],ICE['deep'],.7,flat)
    L.flush(); F([(x0+w*.012,base-h*.05)]+[(a,foot(a)-h*.045) for a in [x0+w*j/16 for j in range(1,16)]]+[(x1-w*.008,base-h*.05),(x1-w*.008,base)]+[(a,foot(a)) for a in [x1-w*j/16 for j in range(1,16)]]+[(x0+w*.012,base)],'#5f9cb3','opacity=".75"')      # where the swell has cut in
def spire(cx,base,s,parts):
    '''A weathered berg, from facets given as (colour, points).'''
    for c,p in parts: F(ragged([(cx+x*s,base-y*s) for x,y in p]+[(cx+p[0][0]*s,base-p[0][1]*s)],s*.012,len(p)*7+int(p[0][0]*50),4),ICE.get(c,c))
def pinnacle(cx,base,s,m=1):
    f=lambda *p:[(m*x,y) for x,y in p]; a,b=('dark','lit') if m>0 else('mid','lit')
    spire(cx,base,s,[(a,f((-1,0),(-.92,.24),(-.7,.42),(-.62,.72),(-.42,1.0),(-.3,1.34),(-.12,1.5),(.02,1.18),(.16,.9),(.3,.98),(.5,.7),(.74,.52),(.86,.22),(1.05,0))),
        (b,f((-.12,1.5),(.02,1.18),(.16,.9),(.1,.5),(.2,0),(-.18,0),(-.1,.45),(-.2,.9))),(b,f((.3,.98),(.5,.7),(.74,.52),(.86,.22),(1.05,0),(.42,0),(.36,.4))),
        ('mid',f((-.42,1.0),(-.3,1.34),(-.12,1.5),(-.2,.9),(-.34,.5),(-.5,.62))),('mid',f((.16,.9),(.3,.98),(.36,.4),(.42,0),(.2,0),(.1,.5))),('top',f((-.7,.42),(-.5,.5),(-.34,.36),(-.5,.2),(-.86,.22))),
        ('deep',f((-1,0),(-.97,.07),(-.3,.05),(.3,.08),(1,.05),(1.05,0)))])
tabular(180,330,hz+8,30,24,.2); tabular(-215,-95,hz+8,32,21,.42)
tabular(-612,-318,hz+20,128,31,.2,6); pinnacle(-268,hz+22,38)
pinnacle(455,hz+30,50,-1)
for x,d,s in((-590,34,11),(95,24,10),(545,32,12),(-425,36,9),(380,22,8)): pinnacle(x,hz+d,s,1 if s%2 else -1)

# ---------- floes on the water
ground_=lambda p:ground(*p)
def floe(r,d,w,depth,seed,thick=1.5):
    q=random.Random(seed); k=q.randint(8,11) if d>-60 else 6; pts=[]
    for i in range(k): a=2*math.pi*i/k+q.uniform(-.2,.2); s=q.uniform(.78,1.08); pts.append((r+w*s*cos(a),d+depth*s*sin(a)))
    if d>-60: pts=[p for i in range(k) for p in(lerp(pts[i],pts[(i+1)%k],.12),lerp(pts[i],pts[(i+1)%k],.5),lerp(pts[i],pts[(i+1)%k],.88))]
    if d>-60: poly([(a+w*.02,b+depth*.1,-.9) for a,b in pts],'#7fb4c4','opacity=".55"',ground_)      # under water
    poly([(a,b,0) for a,b in pts],ICE['deep'],'',ground_)
    for i in range(len(pts)):      # the edge towards the viewer
        a,b=pts[i],pts[(i+1)%len(pts)]
        if a[0]>b[0]: poly([(*a,0),(*b,0),(*b,thick),(*a,thick)],(e:=mix(ICE['deep'],ICE['mid'],clamp(.55+(b[1]-a[1])/(abs(b[0]-a[0])+.1)*.5))),f'stroke="{e}" stroke-width=".6"',ground_)
    poly([(*p,thick) for p in pts],'#f3f7f7','',ground_)
    if d>-60: poly([(r+(a-r)*.72-w*.12,d+(b-d)*.6+depth*.12,thick) for a,b in pts],'#dfeaee','',ground_)
    for i in range(int(2+w/7) if d>-60 else 2):      # blocks forced up by the pressure
        a=2*math.pi*q.random(); s=q.uniform(.3,.78); x,y=r+w*s*cos(a),d+depth*s*sin(a); g=q.uniform(.5,1.15)*min(3.4,1+w*.09); h=g*q.uniform(.6,1.2); t=thick
        poly([(x-g,y,t),(x-g*.55,y,t+h*.8),(x,y,t+h),(x+g*.15,y+.3,t+.1)],ICE['dark'],'',ground_); poly([(x,y,t+h),(x+g*.7,y,t+h*.62),(x+g,y,t),(x+g*.1,y+.3,t)],ICE['top'],'',ground_)
def penguin(r,d,z,s=1,turn=1):
    f=lambda pts:[(r+x*s*turn,d,z+y*s) for x,y in pts]; q=lambda pts,c:poly(smooth(f(pts),2),c,'',ground_)
    q([(-.55,0),(-.7,1.2),(-.55,2.5),(-.2,3.1),(-.2,3.6),(.1,3.8),(.38,3.6),(.35,3.1),(.62,2.4),(.6,1),(.45,0)],'#262a30'); q([(.02,.15),(-.02,1.3),(.1,2.7),(.4,2.75),(.62,2.2),(.58,.9),(.4,.15)],CREAM)
    q([(.1,2.9),(.15,3.25),(.36,3.2),(.36,2.9)],'#e3a83c'); L.add(f([(.32,3.55),(.75,3.45)]),'#262a30',.8,ground_); L.flush()
nearside=[plan(x,half(x,0)) for x in range(-62,63,2)]
def place(r,d,w,dp):
    '''Whether a floe is behind the hull, in front of it, or in its way.'''
    near=[b for a,b in nearside if abs(a-r)<w+3]; far=[plan(x,-half(x,0))[1] for x in range(-62,63,2) if abs(plan(x,-half(x,0))[0]-r)<w+3]
    return 0 if not near or not far or d+dp<min(far)-2 else 1 if d-dp>max(near)+3 else None
FLOES=[]
def try_(r,d,w,dp,seed):
    k=place(r,d,w,dp)
    if k is None or any(abs(r-a)<w+b+1 and abs(d-c)<dp+e+2 for a,c,b,e,*_ in FLOES): return
    FLOES.append((r,d,w,dp,seed,k))
for q in((-51,74,16,11,1),(60,70,10,7,2),(-22,104,12,7,3),(28,112,13,6,4)): try_(*q)
for i in range(420):
    d=R.uniform(-900,125); k=C.dist/(C.dist-d); r=R.gauss(0,43)/k*1.1; w=R.uniform(2.5,12)*(1+max(0,-d)/330)
    lead=abs(r-(plan(62,0)[0]+(d-plan(62,0)[1])*.9))<16+w and d>20      # open water ahead of her
    if not lead and (r*k*7.2/600)**2+((level(d)-horizon()-40)/235)**2<1: try_(r,d,w,w*R.uniform(.5,.75),100+i)
FLOES.sort(key=lambda q:q[1])
SEA=['#2f5067','#3c5d73','#5c7f92','#86a4b1','#dfe8ea']
group('far-waves'); waves(R,260,560,SEA,far=-420,near=0,center=0,size=.8,height=.7,strength=.8,moving=False)
group('far-floes')
for q in FLOES:
    if q[5]==0: floe(*q[:5])
group('waves'); waves(R,380,600,SEA,far=-60,near=135,center=0,size=.8,height=.8,strength=.95)

# ---------- the ship
def boat(x,s,cover):
    y=s*17.2; z=13.2; l=11; g=lambda u,v:(x+l*u,y+3.1*v*(1-abs(u)**2.6)**.8,z+1.1*u*u)
    top=[g(-1+i/8,1) for i in range(17)]; far=[g(-1+i/8,-1) for i in range(17)]; keel=[(x+l*(-.93+.93*i/8),y+.1,z-3.1+.5*abs(-1+i/8)**6) for i in range(17)]
    poly(top+keel[::-1],'#f0ebdd' if s>0 else '#cfc8b8','stroke="#5c564b" stroke-width=".7"')
    for v in(.25,.5,.75): L.add([lerp(a,b,v) for a,b in zip(top,keel)],'#b3ab98',.5)
    L.flush(); poly(top+far[::-1],'#6b543a')
    if cover: poly(top+[(p[0],p[1]*.5+y*.5,p[2]+1.5*(1-abs(-1+i/8)**2)) for i,p in enumerate(far)][::-1],'#cfc8b6','stroke="#6b6455" stroke-width=".6"')
    else:
        for u in(-.6,-.2,.2,.6): L.add([g(u,.9),g(u,-.9)],'#c9a878',1.8)
    L.add(top,'#3c3630',1.4); L.flush()
def davits(x,s):
    for u in(-8.6,8.6):
        p=curve([(x+u,s*12.6,9.2),(x+u,s*13.1,14),(x+u,s*14,18.6),(x+u,s*16,20),(x+u,s*17.3,19.2)])
        L.add(p,'#4a453e',3.6); L.flush(); L.add(p,PALE,2.4); L.flush(); L.add([p[-1],(x+u,s*17.2,14.1)],INK,1.3); L.flush()
BOATS=((-26,True),(12,False))
group('far-side')
H.band(-.3,up(RAIL,.9),'#2a2725',-1); H.deck(up(RAIL,-3.6),-73,75,'#a58a62')
H.band(up(RAIL,.9),POOP,'#cfc8b8',-1,-57,-7); H.band(up(RAIL,.9),up(RAIL,3),'#2a2725',-1,FCSL)
H.band(up(RAIL,-.2),up(RAIL,.35),PALE,-1)
SHROUD={fore:[34,31.6,29.2,26.8],main:[-8,-10.4,-12.8,-15.2],miz:[-47.5,-49.7,-51.9]}
BACK={fore:[24.6,22.6],main:[-17.4,-19.6],miz:[-54.2]}
TOPS={fore:(38.5,50,66.5,80,84.5),main:(38.5,50,75.5,75.5,83.5),miz:(36.5,47,69,69,76)}      # top, cap, topmast head, upper mast head, truck
CHAIN=lambda x,s=1:H.side(x,RAIL(x)+1,s,.35)
def standing(m,s): rigging(m,TOPS[m],[CHAIN(x,s) for x in SHROUD[m]],[CHAIN(x,s) for x in BACK[m]],s,.8 if m is miz else 1,rungs=0 if m is miz else 22)
group('far-rigging')
for m in(miz,main,fore): standing(m,-1)
for x,c in BOATS: boat(x,-1,c); davits(x,-1)

group('bowsprit')
BS=lambda t:(60+38.5*t,0,13.8+7.4*t)
rope(BS(.97),(63.6,0,2.2),1); rope(BS(.62),(62.8,0,1.4),1.1)      # bobstays
for t in(.62,.97): L.add([BS(t),H.side(58,RAIL(58)-1,-1)],'#7c7362',.6)
L.flush(); spar(BS(.3),BS(1),.95,.62,*DARK)
for t in(.6,.95): spar(BS(t),BS(t+.03),1.15,1.1,*JET)

group('deck')
H.deck(up(RAIL,-3.6),-7,FCSL,'#b59b70')
slab(7.5,34.8,-6,6,4.4,12.3,'#d6cfbf','#f0ebdd','#c4bda9','stroke="#77705f" stroke-width=".6"')      # deckhouse, with the galley
for x in(12,18,24,30): poly([(x-1,6.05,8),(x+1,6.05,8),(x+1,6.05,10.4),(x-1,6.05,10.4)],'#43565f','stroke="#8d6a3c" stroke-width="1.2"')
H.deck(POOP,-57,-7,'#c2ab82')
H.deck(up(RAIL,1),FCSL,999,'#bda47a')
def bulkhead(x,z0,z1,c): poly([(x,-half(x,z0),z0),(x,half(x,z0),z0),(x,half(x,z1)-.2,z1),(x,-half(x,z1)+.2,z1)],c)
bulkhead(-7,4.2,11.3,'#e9e3d5')
for y in(-6.5,6.5): poly([(-6.9,y-1.3,4.3),(-6.9,y+1.3,4.3),(-6.9,y+1.3,10),(-6.9,y-1.3,10)],'#8d6a3c')
slab(-38.5,-30.5,-2.5,2.5,11.4,13.9,'#8d6a3c','#75562f','#64481f'); slab(-13.6,-10.8,-1.6,1.6,11.3,13.4,'#8d6a3c','#75562f','#64481f')      # engine-room and other skylights
slab(66,70,-1.6,1.6,12.6,14.2,'#5b5650','#3a3733','#2a2725')
for s in(-1,1):      # rails round the quarterdeck and poop
    for x in range(-56,-8,6): L.add([(x,s*(half(x,12)-.4),POOP(x)),(x,s*(half(x,12)-.4),POOP(x)+3)],PALE if s>0 else '#a8a294',1)
    for h in(1.5,3): L.add([(x,s*(half(x,12)-.4),POOP(x)+h) for x in range(-56,-7,2)],PALE if s>0 else '#a8a294',.8)
L.flush()

group('mizzen-mast')
standing_gaff={miz:(37.5,(-15.5,2.6,11.8)),main:(38.5,(-14.5,3,11.6))}
def masts(m,k): masting(m,TOPS[m],k,11 if m is not fore else 10.2,BUFF,JET,BUFF,WHITE)
masts(miz,.86); standing(miz,1)
jaw,(gx,gy,gz)=standing_gaff[miz]; th=miz.at(jaw,-.8); pk=(th[0]+gx,th[1]+gy,th[2]+gz)
tack=miz.at(18,-1); clew=(tack[0]-28,6.4,19.6)
quad(th,pk,clew,tack,3.6,12,9,.35)
spar(th,lerp(th,pk,1.06),.42,.26,*WHITE); spar(miz.at(17,-.4),lerp(miz.at(17,-.4),(clew[0],clew[1],18.4),1.07),.5,.34,*WHITE)
rope(pk,miz.at(TOPS[miz][1]),.7); rope(lerp(th,pk,.55),miz.at(TOPS[miz][1]-1),.7); rope((clew[0]+3,clew[1],18.4),(-68,3,11),.9); L.flush()
group('blue-ensign'); rope(pk,(-70,5,12),.45); flag((pk[0]-.6,pk[1]+.3,pk[2]-.6),13,7.2,ensign('#2f4a78'),.75)

group('funnel')
a,b=(-23.4,0,11.4),(-26,0,30.6); spar(a,b,2.3,2.2,'#2e2b29','#131211')
spar(lerp(a,b,.9),lerp(a,b,1.005),2.42,2.42,'#46413c','#1b1918'); spar(lerp(a,b,.0),lerp(a,b,.05),2.7,2.6,'#46413c','#1b1918'); t=P(b)
out.append(f'<ellipse cx="{n(t[0])}" cy="{n(t[1])}" rx="17" ry="4" fill="#0b0a0a" stroke="#5b554e" stroke-width="1.2"/>')
L.add([lerp(a,b,.62)[:1]+(y,lerp(a,b,.62)[2]) for y in(-2,2.2)],'#5b554e',1); spar((-20.6,2.4,12),(-22.9,2.4,29),.3,.3,'#8a6d3d','#5c4522')      # steam pipe
for s in(-1,1): rope(lerp(a,b,.88),(-15,s*10,12),.5); rope(lerp(a,b,.88),(-36,s*10,12),.5)
for x,y in((-16.5,5),(-31.5,5.6),(-31.5,-5.6)):      # ventilators
    spar((x,y,11.4),(x,y,15.6),.6,.6,*WHITE); q=P((x+.5,y+.2,16.2)); out.append(f'<ellipse cx="{n(q[0])}" cy="{n(q[1])}" rx="7.4" ry="8" fill="{PALE}" stroke="#6b6455" stroke-width=".8"/><ellipse cx="{n(q[0]+2)}" cy="{n(q[1]+.4)}" rx="4.6" ry="5.6" fill="#8b3a2c"/>')

group('main-mast')
rope(miz.at(TOPS[miz][0]),main.at(12.6,-1.2),.9); rope(miz.at(TOPS[miz][2]),main.at(TOPS[main][0]),.7); L.flush()
masts(main,1)
nest=[main.at(z,1.2) for z in(69.5,73.8)]; spar(*nest,1.55,1.75,*WHITE)      # the crow's nest, a barrel
for t in(.12,.5,.88): p=lerp(*nest,t); spar(p,lerp(*nest,t+.05),1.72+.18*t,1.72+.18*t,'#6d665a','#443f37')
jaw,(gx,gy,gz)=standing_gaff[main]; mth=main.at(jaw,-.9); mpk=(mth[0]+gx,mth[1]+gy,mth[2]+gz)
spar(mth,lerp(mth,mpk,1.04),.42,.26,*WHITE); rope(mpk,main.at(TOPS[main][1]),.7); rope(lerp(mth,mpk,.5),main.at(TOPS[main][1]-1),.7)
L.flush(); bun=[(z,w) for z,w in((38,.7),(33,1.5),(28,1.4),(22,2),(17,2.7),(13.6,1.6))]      # the main sail, gathered to its mast
poly(smooth([main.at(z,-.7,.6) for z,_ in bun]+[main.at(z,-1.1-w*1.15,1.3) for z,w in bun[::-1]],2),'#d8caa8','stroke="#7d6b48" stroke-width=".8"')
for i in range(4): L.add(curve([main.at(z,-1-w*(.2+.24*i),1.2) for z,w in bun]),'#a8946b',.7)
for z,w in bun[1:-1]: L.add([main.at(z+.4,1,1.3),main.at(z-.5,-1.4-w*1.1,1.4)],INK,1)
L.flush(); standing(main,1)

group('main-staysails')
def stay(m,z,foot,a,b,clew,depth,w=.8,sail=True,sheet=None):
    head=m.at(z); rope(head,foot,w); L.flush()
    if sail: triangle(lerp(foot,head,a),lerp(foot,head,b),clew,depth); rope(clew,sheet or (clew[0]-5,11.5,RAIL(clew[0]-5)+1),.8); L.flush()
stay(main,TOPS[main][0],(33.4,0,13),.2,.88,(5,8.4,17.5),3,1)
stay(main,TOPS[main][2],fore.at(TOPS[fore][0]+1,-.8),.05,.8,(4,7.5,36),3.2,.7,True,(-9,11.8,9))

group('hull')
WET=lambda x:half(x,0)*math.tan(C.heel)-.1      # the water's edge, as she leans
H.band(WET,up(RAIL,.9),BLACK,slices=12)
H.band(up(RAIL,.9),up(RAIL,3),BLACK,1,FCSL)
H.band(up(RAIL,.9),POOP,'#f4f0e6',1,-57,-7,0,'stroke="#8f897b" stroke-width=".6"')
H.band(up(RAIL,.9),up(RAIL,3.1),'#e6dfcf',1,-999,-57,0,'stroke="#8f897b" stroke-width=".6"')      # canvas round the quarterdeck
for i in range(1,15):      # planks
    t=i/15; L.add(H.edge(lambda x:.2+(RAIL(x)-.4)*t),'#383532' if i%2 else '#2d2a28',.55)
for f in(1.6,2.35): L.add(H.edge(up(RAIL,f),FCSL,999),'#3b3835',.55)
L.add(H.edge(up(RAIL,3.05),FCSL,999),PALE,1.8); L.add(H.edge(up(RAIL,.95),-7,FCSL),'#6b655b',1.2)
L.flush(); H.band(up(RAIL,-.28),up(RAIL,.3),PALE,1,-999,999,.12,'stroke="#77705f" stroke-width=".4"')
H.band(up(LOW,-.18),up(LOW,.2),PALE,1,-999,-53,.1)      # the second white line, round the stern
for x in(0,8,20,28): H.box(x,RAIL(x)-1.7,2.2,.8,'#0c0b0b',.05,'stroke="#4b4844" stroke-width=".6"')      # freeing ports
for i in range(60):      # scars from working in ice
    x=R.uniform(-55,58); z=R.uniform(.6,3.6); w=R.uniform(.8,3.4); L.add([H.side(x,z,1,.05),H.side(min(60,x+w),z+R.uniform(-.1,.15),1,.05)],R.choice(['#5b554e','#4b4742','#6e6253']),R.choice([.5,.8]))
out.append('<defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="-400" x2="330"><stop offset="0" stop-opacity=".35"/><stop offset=".4" stop-opacity=".05"/><stop offset=".75" stop-color="#bcd3df" stop-opacity=".09"/><stop offset="1" stop-color="#dfeaf0" stop-opacity=".17"/></linearGradient></defs>')
L.flush(); H.band(WET,up(RAIL,-.3),'url(#h)',extra='opacity="1"',slices=12)
for m in(fore,main,miz):      # chain plates
    for x in SHROUD[m]+BACK[m]: L.add([CHAIN(x),H.side(x+(x-SHROUD[m][1])*.06,RAIL(x)-3.6,1,.12)],'#56514a',1.3)
L.flush()
for m in(fore,main,miz):
    for x in SHROUD[m]: dot(CHAIN(x),2.3,BLACK,'stroke="#5a554f" stroke-width=".5"')

group('bow')
sb=lambda x,z,o=.12:H.side(x,z,1,o)
o=lambda x,z:(x,half(x,z)+.12 if x<stem(z)-.6 else .5,z)
top=curve([(58.4,RAIL(58.4)-3.5),(62,RAIL(62)-2.7),(66,RAIL(66)-2),(69,RAIL(69)-1.4),(71.2,RAIL(71.2)-.2),(73,14.2),(75.4,15.8),(78.6,17.2),(80.4,17.7)],4)
low=curve([(80.6,17),(79,15.4),(77.2,13.8),(75,11.8),(73,10),(71,8.4),(69.6,7.5),(66,7.3),(62,7.4),(58.4,RAIL(58.4)-3.9)],4)
poly([o(*p) for p in top+low],PALE,'stroke="#5c564b" stroke-width=".7"'); L.add([o(x+.05,z+.3) for x,z in low[22:]],CREAM,2.2); L.flush()      # the board that carries the scrollwork
for x,z,k in((62.6,8.3,.5),(65.2,8.6,.8),(68,9,1),(70.7,9.9,1.1)): L.add([o(x+k*1.2*(1-t/14)*cos(t*.8+x),z+k*(1-t/14)*sin(t*.8+x)) for t in range(13)],'#b5673f' if k in(.5,1) else '#b98a35',1.3)
L.add(curve([o(*p) for p in((60,7.7),(61.4,8.4),(63.8,7.9),(66.6,9.3),(69.4,8.4),(71.8,11.4),(73.4,12),(75,14.4),(77.4,15.4),(78.9,16.7),(78.2,16.8))]),'#b98a35',1); L.flush()
poly([(stem(z)+d,0,z) for z,d in((0,.5),(3,.5),(6,.5),(9,.6),(11,.6))]+[(stem(z)-.25,.35,z) for z in(12,9,6,3,0)],'#2f2c29','stroke="#4f4a44" stroke-width=".5"')      # the stem, plated with iron
for z in range(1,8): L.add([(stem(z)+.5,0,z),(stem(z)-.25,.4,z)],'#6b655b',.8)
L.flush(); spar(BS(0),BS(.34),1.25,1.05,*WHITE)
c=P((73.5,.6,12.9)); out.append('<path d="M'+'L'.join(f'{n(c[0]+(6 if i%2==0 else 2.4)*sin(i*math.pi/5))} {n(c[1]-(6 if i%2==0 else 2.4)*cos(i*math.pi/5))}' for i in range(10))+f'z" fill="{GOLD}" stroke="#6d5230" stroke-width=".7"/>')      # the pole star, from when she was the Polaris
p=P(sb(66,RAIL(66)-1.05)); out.append(f'<path d="M{n(p[0])} {n(p[1]+4)}l-5-5.4q2.4-3.4 5-.7q2.6-2.7 5 .7z" fill="#0c0b0b" stroke="{PALE}" stroke-width="1.3"/>')
hz_=sb(59.6,5.6,.2); q=P(hz_); out.append(f'<ellipse cx="{n(q[0])}" cy="{n(q[1])}" rx="4.4" ry="5" fill="#0c0b0b" stroke="#8b6f55" stroke-width="1.7"/>')
CATH=[(61,half(61,12)-1,14.2),(63.4,half(61,12)+3.6,15.4)]; spar(*CATH,.42,.38,*DARK)
ring=(60.4,half(60,11)+2.6,12.6); ah=(51.6,half(51,11)+.9,10.4)      # the anchor, stowed along the bulwark
spar(ring,ah,.34,.4,'#4a453f','#23201e'); L.add(curve([(53.4,ah[1]+.5,13.6),(51.5,ah[1]+.4,12.2),(51.2,ah[1],10.4),(51.9,ah[1]+.2,8.6),(54,ah[1]+.3,7.3)]),'#4a453f',4); L.add([(59.6,ring[1]-.3,15.3),(59.9,ring[1]+.3,9.9)],'#4a453f',3.2)
L.add([CATH[1],ring],INK,1.4); L.add(curve([ring,(61.4,half(61,9)+1.1,9),hz_]),'#6e5a4a',2.4); L.flush()
group('boats')
for x,c in BOATS: boat(x,1,c); davits(x,1)

group('fore-mast')
SQ=[(38,23.5,.5),(62.5,20.5,.42),(78,15.5,.32)]
for (z,h,_),b in zip(SQ,(main.at(37),main.at(49),main.at(74))):
    for s in(-1,1): L.add([fore.arm(z,h*.96,s),b],INK if s>0 else '#7c7362',.5)      # braces
L.flush(); masts(fore,1); standing(fore,1)
for z,h,_ in SQ:
    for s in(-1,1): L.add([fore.arm(z,h*.97,s),fore.at(min(z+10,83),1.4)],INK,.45)
L.flush()
for z,h,r in SQ: fore.yard(z,h,r,WHITE)
square(fore,zt=37.4,ht=20.6,zb=18.4,hb=18.6,depth=4.8,roach=2.6,cols=15,rows=7)
square(fore,zt=61.9,ht=17.8,zb=39.4,hb=21.4,depth=5.6,roach=4,cols=15,rows=8,reefs=2)
square(fore,zt=77.5,ht=12.6,zb=63.6,hb=18.8,depth=3.7,roach=2.4,cols=12,rows=6)
for z,h,to in((18.4,18.6,(2,12.4,9)),): L.add([fore.arm(z,h,1,4.6),to],INK,.8); L.add([fore.arm(z,h,1,4.6),(58,9,14)],INK,.7)
L.flush()
for z,h,r in SQ:      # each yard shows above the head of its sail
    for s in(-1,1): spar(fore.arm(z+.35,h*.0,s),fore.arm(z+.35,h,s),r*.8,r*.45,*WHITE)

group('headsails')
stay(fore,TOPS[fore][0],BS(.2),.1,.82,(47,7.5,18),2.2,1.1,True,(36,12.4,10.5))
stay(fore,TOPS[fore][2]-1,BS(.62),.05,.8,(56.5,8,20),2.8,.9,True,(40,12.4,11))
stay(fore,TOPS[fore][3]-1,BS(.97),.05,.66,(75,7,23.5),2.8,.8,True,(46,12,12))

# ---------- water and ice in front of her
group('foam')
wash=lambda x:max(0,(x-34)/28)**2
foam(H,lambda x:3+wobble(x*.9)+3.2*wash(x),lambda x:.25,'#b9d0d8',.7,-62,62); slide()
foam(H,lambda x:1.3+.8*wobble(x*1.4)+2.6*wash(x),lambda x:.45+.3*wobble(x*1.3)+1*wash(x),CREAM,.95,-62,62); finish()
poly(smooth([(56,8.5,.4),(59.5,4.6,1.7),(62.6,.6,2.5),(65,.4,1.5),(66,3.4,.8),(63.4,8,.2),(58,12.5,-.1),(51,14.5,-.1)]),CREAM,'',cam); spray()
poly(smooth([(-62,3,.5),(-69,3,.3),(-88,4,0),(-104,9,-.1),(-84,12,-.2),(-62,11,-.2)]),CREAM,'opacity=".6"',cam)
group('near-floes')
for q in FLOES:
    if q[5]==1: floe(*q[:5])
group('penguins')      # emperors came to look at the ship
for r,d,s,t in((-56,72,1.05,1),(-53.6,74.5,1,1),(-49.6,71.4,1.05,-1),(-45,75.6,1,1),(-42.8,73.2,.95,1)): penguin(r,d,1.5,s,t)
save(sys.argv[1])
