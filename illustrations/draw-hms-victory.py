"""Draws HMS Victory, as she was at Trafalgar in 1805, as an SVG from a simple 3D
model. Units are feet. x is forward from the middle of the gun deck, y is to
starboard (towards the viewer), z is up from the water. The method, light and
sea are those of draw-hms-surprise.py, and layers.py cuts the drawing into layers.

Sources:
- Gunports, rails, masts' positions and rakes, bowsprit: the hull patterns in the
  manual of Caldercraft's 1:72 model, which was drawn from the Admiralty plans
  (jotika-ltd.com). The decks are lined up with each other, and the heights of the
  bands, galleries and head measured, from photographs of the ship at Portsmouth
  (commons.wikimedia.org, "HMSVictoryPortsmouthEngland (version 2).jpg").
- Lengths of masts and yards: the table at dbwebsite.de/en/hms-victory-technical-details.
- The fore topsail follows the one that survives from Trafalgar: about 80 ft wide
  at the foot, 54 ft at the head and 54 ft deep.
- Colours: the paint found by the 2015 research, which is paler than the yellow
  she wore before.
- In 1805, unlike today, she had high barricades on the forecastle and poop.
The sails' curves, the heights of the yards and the rigging are estimates.

Run: python3 draw-hms-victory.py ../apps/web/src/components/ships/hms-victory"""
import math, random, sys
from math import sin, cos, radians as rad
import layers
from layers import out, seen, finish, note, sway, flutter, stream, slide, spray
VIEW, HEEL, DIST, EYE, SCALE = rad(47), rad(3), 600, 34, 4.2
MID=22                       # the x that sits in the middle of the picture
BRACE = rad(27)              # how far the yards are swung round
WIND = (0.995, 0.1)          # where the wind blows to
X0,Y0,W,H=-558,-905,1260,1040
def heel(p):
    x,y,z=p; return x, y*cos(HEEL)+z*sin(HEEL), z*cos(HEEL)-y*sin(HEEL)
def cam(p):
    x,y,z=p; r=(x-MID)*cos(VIEW)-y*sin(VIEW); d=(x-MID)*sin(VIEW)+y*cos(VIEW)
    k=DIST/(DIST-d)*SCALE
    return seen(r*k, -(z-EYE)*k-EYE*SCALE)
def P(p): return cam(heel(p))
def n(v):
    t=f"{v:.1f}"; t=t[:-2] if t.endswith('.0') else t
    return '0' if t=='-0' else t
def path(pts,close=True,proj=P):
    X=[(round(a,1),round(b,1)) for a,b in map(proj,pts)]
    s=f"M{n(X[0][0])} {n(X[0][1])}"; prev=X[0]
    for a in X[1:]:
        dx,dy=round(a[0]-prev[0],1),round(a[1]-prev[1],1)
        if dx==0 and dy==0: continue
        s+=f"l{n(dx)} {n(dy)}"; prev=a
    return (s+('z' if close else '')).replace(' -','-')
def poly(pts,fill,extra='',proj=P): out.append(f'<path d="{path(pts,True,proj)}" fill="{fill}"{extra}/>')
class Lines:
    def __init__(s): s.g={}
    def add(s,pts,color,w): s.g.setdefault((color,w),[]).append(path(pts,False))
    def flush(s):
        for (c,w),d in s.g.items(): out.append(f'<path d="{"".join(d)}" fill="none" stroke="{c}" stroke-width="{w}"/>')
        s.g={}
L=Lines()
def lerp(a,b,t): return tuple(p+(q-p)*t for p,q in zip(a,b))
def mix(a,b,t):
    t=max(0,min(1,t)); A=[int(a[i:i+2],16) for i in(1,3,5)]; B=[int(b[i:i+2],16) for i in(1,3,5)]
    return '#'+''.join(f'{round(p+(q-p)*t):02x}' for p,q in zip(A,B))
layers.setup((X0,Y0,W,H),P,path)
def group(name): L.flush(); note(name)
def curve(p,k=6):      # smooth, and through every point
    q=[p[0]]+list(p)+[p[-1]]; r=[]
    for a,b,c,d in zip(q,q[1:],q[2:],q[3:]):
        for i in range(k):
            t=i/k; r.append(tuple(.5*(2*B+(C-A)*t+(2*A-5*B+4*C-D)*t*t+(3*B-A-3*C+D)*t**3) for A,B,C,D in zip(a,b,c,d)))
    return r+[p[-1]]
def smooth(p,times=3):
    for _ in range(times): p=[q for i in range(len(p)) for q in(lerp(p[i],p[(i+1)%len(p)],.25),lerp(p[i],p[(i+1)%len(p)],.75))]
    return p
BLACK,YELLOW,RED,INK,BLUE='#1e1d1d','#dfb780','#a23b2b','#3a332a','#34507c'
SHADE,DARK,GOLD='#a67f4d','#6d5230','#d9a441'
CREAM='#fffdf6'

# ---------- hull: 186 ft along the gun deck, 51 ft 10 in wide
def line(*q):
    '''A smooth curve through points: the height for any x.'''
    q=sorted(q)
    def f(x):
        i=max(0,min(len(q)-2,sum(x>=a[0] for a in q)-1)); (x0,y0),(x1,y1)=q[i],q[i+1]; t=(x-x0)/(x1-x0)
        g=lambda k:(q[min(k+1,len(q)-1)][1]-q[max(k-1,0)][1])/(q[min(k+1,len(q)-1)][0]-q[max(k-1,0)][0])*(x1-x0)
        if t<0: return y0+g(0)*t
        if t>1: return y1+g(len(q)-1)*(t-1)
        return (2*t**3-3*t**2+1)*y0+(t**3-2*t**2+t)*g(i)+(3*t**2-2*t**3)*y1+(t**3-t**2)*g(i+1)
    return f
def up(f,d): return lambda x:f(x)+d
def ports(offset,zero,height,pattern):
    '''Gunports from the pattern sheet, whose pixels are 7.15 to the foot.'''
    return [(75-(along+offset-395)/7.15,height+(zero-across)/7.15) for along,across in pattern]
LOWER=ports(0,823.5,6.5,((395,810),(470,815.5),(547,818.5),(625,821),(701,822.5),(778,823.5),(857,823.5),(935,823),(1025,822),(1099,820.5),(1175,818.5),(1255,816),(1331,812),(1407,807),(1483,802)))
MIDDLE=ports(-31,756,13.3,((379,741),(457,747.5),(532,750),(611,753.5),(686,755),(763,756),(840,756),(917,756),(1086,753.5),(1161,751.5),(1239,749),(1317,746),(1394,742),(1470,737)))
TOP=ports(78,624.5,20.2,((298,614.5),(373,619),(452,620),(529,622),(605,624),(682,624.5),(759,623.5),(840,622.5),(929,622),(1003,620.5),(1081,619),(1160,616.5),(1235,613),(1313,610.5),(1387,606)))
QUARTER=ports(78,624.5,20.2,((1033,574),(1105,572),(1175,569.5),(1247,567),(1336,562),(1421,556.5)))
FORE=((79.6,27.4),(69,27),(58.6,26.7))                                # in the barricade
lower,middle,top=(line(*p) for p in(LOWER,MIDDLE,TOP))
WAIST=lambda x:24.2
QD=line((-49,30.1),(-25,29.2),(-3.5,28.8))
POOP=line((-98,36.8),(-84,34.8),(-70,33.2),(-49,31.9))
BARRICADE=up(POOP,3.2)
FORECASTLE=line((44,28.9),(65,29.2),(85,29.9))
POOPEND,BREAK,FORE0,BEAK=-49,-3.5,44,84.5
def stem(z): return 90+min(z,8)*.44+max(0,min(z,18)-8)*.06
def sternx(z): return -88 if z<10.5 else -88-(z-10.5)*1.8 if z<13 else -92.5-(z-13)*.27
def bowx(z): return stem(z) if z<18.4 else BEAK                       # the beakhead cuts the bow off square
def half(x,z):
    zz=max(0,z); b=25.9*(1-.26*max(0,min(1,(zz-7)/21))**1.15)
    if x>28:
        u=max(0,min(1,(x-28)/(stem(zz)+.05-28))); return b*max(0,1-u**(2.5+zz*.045))**(.62-.007*zz)
    w=max(0,min(1,(-12-x)/78)); a=.86-.68*min(1,zz/13)**.8
    return b*(1-a*w**2.7)
def side(x,z,s=1,off=0): return (x,s*(half(x,z)+off),z)
def edge(zf,x0=-120,x1=120,s=1,off=0,k=70):
    '''A line along the side at a height, from stern to stem unless told otherwise.'''
    f=zf if callable(zf) else lambda x:zf
    for _ in range(4): x0,x1=max(x0,sternx(f(x0))),min(x1,bowx(f(x1)))
    r=[]
    for i in range(k+1):
        t=i/k; t=t if x1<70 else 1-(1-t)**1.7
        x=x0+(x1-x0)*t; r.append(side(x,f(x),s,off))
    return r
def band(z0,z1,color,s=1,x0=-120,x1=120,off=0,extra=''): poly(edge(z0,x0,x1,s,off)+edge(z1,x0,x1,s,off)[::-1],color,extra)
UPPER=((POOP,-120,POOPEND),(QD,POOPEND,BREAK),(WAIST,BREAK,FORE0),(FORECASTLE,FORE0,120))
STRIPES=((lower,-2.2,1.5),(middle,-2.1,1.3),(top,-2.5,1.0))
def hullside(s):
    if s>0: band(lambda x:half(x,1)*sin(HEEL)-.1,lambda x:half(x,1)*sin(HEEL)+1.6,'#8a5b3d')      # copper, at the heeled waterline
    band(18.1,18.6,BLACK if s>0 else '#8f7146',s,-120,BEAK)
    band(lambda x:s*half(x,1)*sin(HEEL)+1.5,18.2,BLACK if s>0 else '#2b2622',s)
    for rail,a,b in UPPER: band(18.5,rail,BLACK if s>0 else '#8f7146',s,a-.4,b)
    for f,a,b in STRIPES: band(up(f,a),up(f,b),YELLOW if s>0 else SHADE,s)
    if s<0: return
    for f,a,b in STRIPES:
        L.add(edge(up(f,a)),SHADE,.9); L.add(edge(up(f,b)),SHADE,.7); L.add(edge(up(f,(a+b)/2+.9)),'#c99f69',.35)
    for z in(-3.3,-4.3): L.add(edge(up(lower,z)),'#4b4844',.6)
    for f in(lower,middle):
        for z in(2.6,3.7): L.add(edge(up(f,z)),'#4b4844',.45)
    L.add(edge(up(top,2.2)),'#4b4844',.5); L.add(edge(up(top,4.6),-120,BREAK),'#4b4844',.5); L.add(edge(up(top,4.8),FORE0,120),'#4b4844',.5)
    for rail,a,b in UPPER: L.add(edge(rail,a,b),'#5a554f',1)
def box(x,z,w,h,color,off=0): poly([side(x+i*w/2,z+j*h/2,1,off) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))],color)
def gun(x,z,l,w,o=0):
    a,b=P((x,half(x,z)-.5,z-.25)),P((x,half(x,z)+l*.85,z)); m=lerp(a,b,.93)
    out.append(f'<path d="M{n(a[0])} {n(a[1])}L{n(b[0])} {n(b[1])}" stroke="#2c2a28" stroke-width="{w}"/><path d="M{n(m[0])} {n(m[1])}L{n(b[0])} {n(b[1])}" stroke="#5a5650" stroke-width="{w+.9}"/><circle cx="{n(b[0])}" cy="{n(b[1])}" r="{w*.24:.1f}" fill="#000"/>')
def port(x,z,w,h,l,lid=True,g=3.6):
    box(x,z,w+.7,h+.7,RED if lid else '#84402f'); box(x,z,w,h,'#0f0e0d')
    if lid:      # raised, showing its red inner face
        o=half(x,z+h/2); t=z+h/2+.25
        poly([(x-w/2-.1,o,t),(x+w/2+.1,o,t),(x+w/2+.1,o+2.5,t+.75),(x-w/2-.1,o+2.5,t+.75)],RED,f' stroke="{BLACK}" stroke-width=".7"')
        for i in(-.3,.3): L.add([(x+i*w,o+2.3,t+.8),(x+i*w,half(x,t+2.6),t+2.6)],'#8d8570',.4)
        L.flush()
    if g: gun(x,z,l,g)

# ---------- spars
def spar(a,b,r0,r1,color,dark):
    A,B=P(a),P(b); dx,dy=B[0]-A[0],B[1]-A[1]; l=math.hypot(dx,dy) or 1; nx,ny=-dy/l,dx/l
    if ny<0 or (abs(ny)<.05 and nx<0): nx,ny=-nx,-ny
    r0*=SCALE; r1*=SCALE
    q=lambda p,r:(p[0]+nx*r,p[1]+ny*r); same=lambda p:p
    poly([q(A,-r0),q(B,-r1),q(B,r1),q(A,r0)],color,proj=same)
    poly([q(A,r0*.15),q(B,r1*.15),q(B,r1),q(A,r0)],dark,proj=same)
PAINT,PINE=(YELLOW,'#b18a57'),('#c08d49','#80581f')
JET=('#34302c','#171615')
class Mast:
    '''Heights: where the hull stops hiding the mast, the top (platform), then the head of each part up to the truck.'''
    def __init__(m,x,rake,foot,top,cap,tmhead,tghead,truck,size): m.__dict__.update(locals())
    def at(m,z,dx=0,y=0): return (m.x-(z-26)*math.tan(rad(m.rake))+dx,y,z)
fore=Mast(71,0,33.5,76,92,137,167,182,1)
main=Mast(-9,2.2,33,87,103.5,154,188,205,1.06)
miz =Mast(-60,3.8,38.5,79,88.5,127,149,160,.74)
def yard(m,z,h,r=.55,fwd=2.6):
    c=m.at(z,fwd); d=(-sin(BRACE),cos(BRACE)); e=[(c[0]+d[0]*h*t,c[1]+d[1]*h*t,z) for t in(-1,0,1)]
    for i in(0,2): spar(e[1],e[i],r,r*.45,*JET)
def yardarm(m,z,h,s,fwd=2.6):
    c=m.at(z,fwd); return (c[0]-s*sin(BRACE)*h,c[1]+s*cos(BRACE)*h,z)

# ---------- sails
LIGHT=(.66,.12,.74)
CL,CM,CD='#fffdf6','#ece0c4','#a8946b'
def shade(a,b,c,d,flip,extra):  # few steps, to keep the file small
    step=lambda t:round(max(0,min(1,t))*16)/16
    u=[c[i]-a[i] for i in range(3)]; v=[d[i]-b[i] for i in range(3)]
    N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; l=math.sqrt(sum(k*k for k in N)) or 1
    k=flip*sum(p*q for p,q in zip(N,LIGHT))/l-extra
    return mix(CM,CL,step((k-.5)/.38)) if k>.5 else mix(CD,CM,step((k+.25)/.75))
def surface(f,cols,rows,flip=-1,extra=lambda u,v:0):
    G=[[f(i/cols,j/rows) for i in range(cols+1)] for j in range(rows+1)]
    rim=G[0]+[r[-1] for r in G[1:]]+G[-1][::-1][1:]+[r[0] for r in G[::-1][1:]]
    poly(rim,CM); cells={}
    for j in range(rows):
        for i in range(cols):
            q=(G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i])
            cells.setdefault(shade(*q,flip,extra((i+.5)/cols,(j+.5)/rows)),[]).append(path(q))
    for c,d in cells.items(): out.append(f'<path d="{"".join(d)}" fill="{c}" stroke="{c}" stroke-width=".4"/>')
    for i in range(1,cols): L.add([G[j][i] for j in range(rows+1)],'#b7a47c',.35)
    L.flush()
    out.append(f'<path d="{path(rim)}" fill="none" stroke="#7d6b48" stroke-width=".8"/>')
def square(m,zt,ht,zb,hb,depth,roach,cols,rows=7,reefs=0,shadow=.35):
    c0=m.at(zt,3.4); c1=m.at(zb,3.4); d=(-sin(BRACE),cos(BRACE)); nrm=(cos(BRACE),sin(BRACE))
    def f(u,v):
        s=2*u-1; h=(ht+(hb-ht)*v)*(1-.05*sin(math.pi*v))      # hollow leeches
        z=zt+(zb-zt)*v+roach*(1-s*s)*v**3                     # arched foot
        belly=depth*(1-abs(s)**2.3)*(sin(math.pi*min(1,v*.62+.03)))+depth*.25*v
        cx=c0[0]+(c1[0]-c0[0])*v
        return cx+d[0]*h*s+nrm[0]*belly, d[1]*h*s+nrm[1]*belly, z-.6*(v<.01)
    def draw():
        surface(f,cols,rows,extra=lambda u,v:shadow*max(0,1-v*7)+.10*max(0,v-.6))
        for r in range(reefs):
            v=.1+.105*r; L.add([f(i/16,v) for i in range(17)],'#a39068',.6)
            for i in range(1,cols*2): L.add([f(i/(cols*2),v-.012),f(i/(cols*2),v+.028)],'#8a7650',.4)
        L.flush()
    L.flush(); sway(f(0,0),f(1,0),outline(f),draw)
def outline(f,k=10):
    e=[i/k for i in range(k+1)]; return [f(t,0) for t in e]+[f(1,t) for t in e]+[f(1-t,1) for t in e]+[f(0,1-t) for t in e]
def triangle(tack,head,clew,depth,cols=8,rows=8):
    def f(u,v):    # v runs from head to foot, u from the stay to the leech
        a=lerp(head,tack,v); b=lerp(head,clew,v); p=lerp(a,b,u); w=v*depth*4*u*(1-u)*(1-.3*v)
        return p[0]+.35*w,p[1]+w+1.2*sin(math.pi*v)*(1-u),p[2]-2.2*4*u*(1-u)*max(0,v-.75)*3
    L.flush(); sway(tack,head,outline(f),lambda:surface(f,cols,rows,extra=lambda u,v:.3*u-.42),.024,.012)

# ---------- rigging
class Channel:      # the ledge that spreads the shrouds, and where each is fixed
    def __init__(c,x0,x1,z,first,last,count,backstays):
        c.ends,c.z,c.backstays=(x0,x1),z,backstays; c.shrouds=[first+(last-first)*i/(count-1) for i in range(count)]
    def at(c,x,s,o=2.6,dz=0): return (x,s*(half(x,c.z)+o),c.z+dz)
CHANNEL={fore:Channel(42.5,75,23.1,73.5,50.5,10,(47.6,45.4,43.4)),
    main:Channel(-44,-3,23.3,-4.5,-33,11,(-36.5,-39.5,-42.5)),
    miz:Channel(-81,-56,27.1,-57.5,-73,7,(-75.5,-77.8,-80))}
def deadeye(p,r):
    a=P(p); out.append(f'<circle cx="{n(a[0])}" cy="{n(a[1])}" r="{r}" fill="{BLACK}"/>')
def shrouds(m,s):
    ch=CHANNEL[m]; zt=m.top-2; head=m.at(zt,-.4,s*1.1); c=INK if s>0 else '#8b8069'; foot=[ch.at(x,s) for x in ch.shrouds]
    clear=0 if s>0 else .1                                # the far side's feet are hidden by its bulwark
    for p in foot: L.add([lerp(p,head,clear),head],c,.75 if s>0 else .45)
    k=int((zt-ch.z)/2.2)
    for j in range(4,k): L.add([lerp(p,head,j/k) for p in foot],c,.3)
    if s<0: return
    a,b=ch.ends
    for i,x in enumerate(ch.shrouds+list(ch.backstays)):      # chains, down to the black below the port
        p=ch.at(x,1); f=x-(a+b)/2; low=ch.z-(6.4 if m is not miz else 4)
        L.add([side(x+f*.05,low,1,.15),ch.at(x,1,2.6,-.4)],BLACK,.9)
    L.flush()
    poly([ch.at(a,1,0),ch.at(b,1,0),ch.at(b,1),ch.at(a,1)],'#45413c'); poly([ch.at(a,1),ch.at(b,1),ch.at(b,1,2.6,-.7),ch.at(a,1,2.6,-.7)],BLACK)
    for x in ch.shrouds:
        p=ch.at(x,1); q=lerp(p,head,4.6/(zt-ch.z))
        for i in(-.25,.25): L.add([(p[0]+i,p[1],p[2]+.6),(q[0]+i,q[1],q[2])],'#9c9277',.5)
    for x in ch.backstays: L.add([ch.at(x,1,2.6,.6),ch.at(x,1,2.6,3.6)],'#9c9277',.8)
    L.flush()
    for x in ch.shrouds:
        p=ch.at(x,1); deadeye((p[0],p[1],p[2]+.7),1.9*m.size); q=lerp(p,head,4.8/(zt-ch.z)); deadeye(q,1.9*m.size)
def topshrouds(m,s):
    r=8.6*m.size; head=m.at(m.tmhead-9,-.3); c=INK if s>0 else '#8b8069'; ft=[m.at(m.top+.8,-dx*m.size,s*r) for dx in(.5,2.1,3.7,5.3,6.9)]
    for p in ft:
        L.add([p,head],c,.5); L.add([p,m.at(m.top-9*m.size,p[0]*0-1.5,s*1.8)],c,.5)
    for j in range(2,19): L.add([lerp(p,head,j/20) for p in ft],c,.25)
    tg=m.at(m.tghead,-.2)
    for dx in(.3,1.5,2.7): L.add([m.at(m.tmhead-8,-dx,s*3.6*m.size),tg],c,.35)
    for i,x in enumerate(CHANNEL[m].backstays):
        p=CHANNEL[m].at(x,s,2.6,3.4); t=m.at((m.tmhead-8,m.tghead,m.truck-4)[i],-.3); L.add([lerp(p,t,0 if s>0 else .08),t],c,.55-.08*i)
def maststick(m):
    k=m.size; b=m.foot; bibbs=m.top-5
    spar(m.at(b),m.at(bibbs),1.75*k,1.45*k,*PAINT)
    for z in range(int(b)+9,int(bibbs)-2,5): L.add([m.at(z,-1.55*k),m.at(z,1.55*k)],SHADE,1)       # Nelson had the iron hoops painted yellow
    L.flush()
    spar(m.at(bibbs),m.at(m.cap),1.45*k,1.2*k,*JET)
    spar(m.at(m.cap-1,1.8*k),m.at(m.tmhead-9,1.4*k),.95*k,.7*k,*PINE); spar(m.at(m.tmhead-9,1.4*k),m.at(m.tmhead),.72*k,.62*k,*JET)
    spar(m.at(m.tmhead-.5,2*k),m.at(m.tghead,1.2*k),.55*k,.42*k,*PINE); spar(m.at(m.tghead-1,1.2*k),m.at(m.truck),.42*k,.2*k,*PINE)
    r=8.8*k; t=m.top
    poly([m.at(t-3.2*k,-3.5*k,r*.45),m.at(t-3.2*k,3.5*k,r*.45),m.at(t,6.5*k,r*.7),m.at(t,-8*k,r)],'#2b2825')
    poly([m.at(t,-8*k,-r),m.at(t,4*k,-r),m.at(t,8*k,-r*.45),m.at(t,8.6*k,0),m.at(t,8*k,r*.45),m.at(t,4*k,r),m.at(t,-8*k,r)],BLACK)
    L.add([m.at(t+.4,-8*k,r),m.at(t+.4,4*k,r),m.at(t+.4,8*k,r*.45),m.at(t+.4,8.6*k,0)],'#55504a',.8)
    for y in(-r,-r*.33,r*.33,r): L.add([m.at(t,-8*k,y),m.at(t+3.4,-8*k,y)],BLACK,.8)
    L.add([m.at(t+3.4,-8*k,-r),m.at(t+3.4,-8*k,r)],BLACK,.9); L.flush()
    spar(m.at(m.cap,-1.8*k),m.at(m.cap,3.2*k),.75*k,.75*k,*JET); spar(m.at(m.tmhead,-1.2*k),m.at(m.tmhead,2.6*k),.45*k,.45*k,*JET)
    for i in(-1.4,.6,2.2): L.add([m.at(m.tmhead-8,i*k-1,-3.8*k),m.at(m.tmhead-8,i*k-1,3.8*k)],BLACK,1)
    L.flush(); a=P(m.at(m.truck)); out.append(f'<circle cx="{n(a[0])}" cy="{n(a[1])}" r="1.6" fill="{GOLD}"/>')
def flag(at,length,hoist,cells,amp=1.0): L.flush(); flutter(lambda phase:moment(phase,at,length,hoist,cells,amp))
def moment(phase,at,length,hoist,cells,amp,cols=12):
    def f(u,v):
        w=amp*sin(u*8.5+.6-phase)*u**.6; dn=u*u*hoist*.22
        return (at[0]+WIND[0]*length*u-WIND[1]*w, at[1]+WIND[1]*length*u+WIND[0]*w, at[2]-hoist*v-dn)
    def patch(u0,u1,v0,v1,color,k=5):
        a=[f(u0+(u1-u0)*i/k,v0) for i in range(k+1)]; b=[f(u0+(u1-u0)*i/k,v1) for i in range(k+1)]; poly(a+b[::-1],color)
    def stripe(a,b,w,c):
        (u0,v0),(u1,v1)=a,b; poly([f(u0,v0),f(u0+w,v0),f(u1,v1),f(u1-w,v1)],c)
    cells(patch,stripe)
    for i in range(cols):
        k=max(0,-cos((i+.5)/cols*8.5+.6-phase))*.2
        if k>.01: poly([f(i/cols,0),f((i+1)/cols,0),f((i+1)/cols,1),f(i/cols,1)],BLACK,f' opacity="{k:.2f}"')
    L.add([f(i/14,0) for i in range(15)]+[f(1-i/14,1) for i in range(15)]+[f(0,0)],INK,.5); L.flush()
FLAGRED='#b5382c'
def george(patch,stripe):      # St George's cross
    patch(0,1,0,1,CREAM,14); patch(.42,.58,0,1,FLAGRED); patch(0,1,.4,.6,FLAGRED,14)
def ensign(patch,stripe):      # the White Ensign, with the Union of 1801
    patch(0,1,0,1,CREAM,14); patch(.46,.54,0,1,FLAGRED); patch(0,1,.43,.57,FLAGRED,14)
    U,V=.46,.43; patch(0,U,0,V,'#2f4560')
    for a,b in(((0,0),(U,V)),((0,V),(U,0))): stripe(a,b,.06,CREAM)
    for a,b in(((0,0),(U,V)),((0,V),(U,0))): stripe(a,b,.022,FLAGRED)      # St Patrick
    patch(U/2-.055,U/2+.055,0,V,CREAM); patch(0,U,V/2-.07,V/2+.07,CREAM)
    patch(U/2-.032,U/2+.032,0,V,FLAGRED); patch(0,U,V/2-.042,V/2+.042,FLAGRED)

# ========== drawing, from far to near
def rope(a,b,w=.8,sag=1.6): L.add([lerp(a,b,i/8)[:2]+(lerp(a,b,i/8)[2]-sag*sin(math.pi*i/8),) for i in range(9)],INK,w)
def S(p): return cam(p)
R=random.Random(1805)
group('sea')
level=lambda d:EYE*SCALE*(DIST/(DIST-d)-1)      # where water at a distance towards the viewer is drawn
sy=n(level(-150)); sh=n(Y0+H-float(sy)); seen(X0,float(sy)); seen(X0+W,Y0+H)
out.append(f'<defs><linearGradient id="s"><stop offset=".02" stop-color="#6d808b" stop-opacity="0"/><stop offset=".22" stop-color="#6d808b" stop-opacity=".55"/><stop offset=".78" stop-color="#6d808b" stop-opacity=".5"/><stop offset=".98" stop-color="#6d808b" stop-opacity="0"/></linearGradient><linearGradient id="v" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="m"><rect x="{X0}" y="{sy}" width="{W}" height="{sh}" fill="url(#v)"/></mask></defs><rect x="{X0}" y="{sy}" width="{W}" height="{sh}" fill="url(#s)" mask="url(#m)"/>')

group('waves'); finish(); sea=[[] for _ in range(9)]     # three distances, each at three moments
def wave(X,Y,w,h,c,o): seen(X-w/2,Y-h*2); seen(X+w/2,Y+h*2); return f'<path d="M{n(X-w/2)} {n(Y)}q{n(w*.25)}-{n(h)} {n(w*.5)}-{n(h*.35)}t{n(w*.5)} {n(h*.35)}q-{n(w*.3)} {n(h*.5)}-{n(w*.5)} {n(h*.35)}t-{n(w*.5)}-{n(h*.35)}z" fill="{c}" opacity="{o}"/>'
for i in range(1000):      # the ship hides the ones behind her as they pass
    d=-135+375*R.random(); X=R.gauss(20,250); Y=level(d); w=R.uniform(18,62)*(1+d/300)
    e=max(0,1-((X-40)/560)**2)*min(1,(d+150)/60)*(1-max(0,d)/260)
    if e>=.12: sea[int((d+135)/125)*3+i%3].append(wave(X,Y,w,R.uniform(2,4.6)*(1+d/300),R.choice(['#33485a','#46586b','#e9ebe4','#5d6f7c','#f6f4ea']),f'{.12+.5*e:.2f}'))
stream(sea)

group('far-side'); hullside(-1); L.flush()
deck=lambda f,a,b: poly(edge(f,a,b)+edge(f,a,b,-1)[::-1],'#a98d60')
deck(up(WAIST,-5),BREAK,FORE0); deck(up(QD,-4),POOPEND,BREAK); deck(up(POOP,-1.5),-120,POOPEND); deck(up(FORECASTLE,-4.5),FORE0,120)
band(POOP,BARRICADE,YELLOW,-1,-120,POOPEND)
group('far-shrouds')
for m in(miz,main,fore): shrouds(m,-1)
L.flush()
for m in(miz,main,fore): spar(m.at(19),m.at(m.foot+1),1.75*m.size,1.72*m.size,*PAINT)

def h3(pts,w0=None):      # points on a rail: x, z and how far the rail stands from the middle
    return [(x,y,z) for x,z,y in pts]
WB=half(BEAK,24)
RAILS=([(84.6,27.5,WB+.6),(85.6,23,WB+.4),(89,20.2,12.2),(94,19.8,8.6),(99,21.4,5.2),(103.4,24.4,2.6),(106.6,28.4,1.2)],
       [(88.5,17.9,12.6),(93,17.5,8.9),(98,18.6,5.4),(102.6,21.6,2.8),(106,25.6,1.2)],
       [(90,16,9.6),(94,15.7,7),(98.6,16.6,4.4),(102.6,19,2.4),(105.4,22.6,1.1)])
def port_side(p): return [(x,-y,z) for x,y,z in p]
CHEEKS=([(x,half(x,z)+.3,z) for x,z in((85,13.4),(89,13.2),(92,13.2))]+[(96,1.4,14),(100.5,1,16.6),(103.6,.9,20)],
        [(x,half(x,z)+.3,z) for x,z in((86,7.4),(89.5,7.2),(92,7.2))]+[(96,1.3,7.8),(100.2,1,11),(103,.9,15),(105.3,.8,19.5),(107,.8,24)])
BOOMKIN=[(93.5,8,18.6),(107.5,19,15.5),(99,0,5)]
CAT=[(83,WB-1,27.6),(91.5,WB+8.5,31.4)]; CATKNEE=[(84.4,WB+.4,19),(85.4,WB+1.6,22.5),(87.5,WB+4,26.8),(89.5,WB+6.5,29.3)]
ANCHOR=[(88.5,half(80,22)+9,23.5),(70.5,half(70.5,17)+3.6,17.3)]
BOWWAVE=[(74,23,1.2),(80,18,2.4),(85.5,12.5,3.6),(89.5,6.5,4.6),(92.5,1.5,5),(95,2,3.6),(98,5,2.6),(98.5,9,1.6),(102,12,.9),(99,17,.2),(93,22,-.2),(84,27,-.3),(72,29,-.2)]
def netting():      # above the rail
    net=curve(h3(RAILS[0])); L.add([(p[0],p[1],p[2]+2.2) for p in net[10:-3]],'#8b8069',.6)
    for i in range(10,len(net)-4): L.add([net[i],(net[i+1][0],net[i+1][1],net[i+1][2]+2.2)],'#8b8069',.35); L.add([net[i+1],(net[i][0],net[i][1],net[i][2]+2.2)],'#8b8069',.35)
    L.flush()

def headrails(side):
    for r,k in((2,2.6),(1,2.6),(0,4.2)):
        for c,d in((DARK,1),(YELLOW,0)): L.add(side(curve(h3(RAILS[r]))),c,k+d); L.flush()
IRON,IROND='#3a3734','#191817'
def anchor(ring,crown,arm,stock):
    '''The arms and the wooden stock are at right angles to each other.'''
    ax=lerp(ring,crown,1); u=[ring[i]-crown[i] for i in range(3)]; l=math.sqrt(sum(v*v for v in u)); u=[v/l for v in u]
    pt=lambda s,t:tuple(crown[i]+s*arm[i]*7*t+u[i]*5.2*t*t for i in range(3))
    for s in(-1,1): L.add([pt(s,t/6) for t in range(7)],IRON if s>0 else IROND,4.2); L.flush()
    spar(ring,crown,.42,.62,IRON,IROND)
    for s in(-1,1):
        a,b=pt(s,1.04),pt(s,.6); m=lerp(a,b,.55); poly([a,tuple(m[i]+stock[i]*1.5 for i in range(3)),b,tuple(m[i]-stock[i]*1.5 for i in range(3))],'#46423d',' stroke="#6d675e" stroke-width=".5"')
    c=lerp(ring,crown,.09); e=lambda k:tuple(c[i]+k*stock[i]*9.5 for i in range(3))
    for k in(-1,1): spar(e(0),e(k),.95,.55,'#3b3835',BLACK)
    for k in(-.8,-.5,-.2,.2,.5,.8): L.add([(e(k)[0]-.8,)+e(k)[1:],(e(k)[0]+.8,)+e(k)[1:]],'#66605a',1)
    L.flush(); a=P(ring); out.append(f'<circle cx="{n(a[0])}" cy="{n(a[1])}" r="5" fill="none" stroke="{BLACK}" stroke-width="2"/>')
def cathead(beam,knee):
    L.add(curve(knee),YELLOW,3); L.flush(); spar(*beam,.95,.9,YELLOW,SHADE)
    for a,b in((.3,.6),(.67,.93)): spar(lerp(*beam,a),lerp(*beam,b),.45,.45,BLUE,BLUE)
group('port-bow')      # what shows of the far side beyond the bow
anchor(*port_side(ANCHOR),(.08,.5,.86),(.1,-.42,.9)); cathead(port_side(CAT),port_side(CATKNEE)); L.add([lerp(*port_side(CAT),.92),port_side(ANCHOR)[0]],INK,1.4); L.flush()
poly([(85,-2.2,18.4),(87.4,-2.2,18.4),(87.4,-2.2,26.5),(85,-2.2,26.5)],BLACK)
group('bowsprit')
BS=(84.8,0,21.8); CAPB=(133,0,50.5); JB=(160,0,66.5); FJ=(186,0,80.5); STR=(134,0,31)
bow=lambda t:lerp(BS,CAPB,t)
spar(lerp(CAPB,JB,.6),FJ,.62,.3,*PINE); spar(lerp(BS,CAPB,.62)[:2]+(lerp(BS,CAPB,.62)[2]+1.7,),(JB[0],0,JB[2]+.4),.95,.65,*PINE)
spar(BS,bow(.56),1.7,1.5,*PAINT); spar(bow(.55),CAPB,1.5,1.25,*JET); spar((133,0,53.5),(133.4,0,48),.8,.8,*JET)
spar((133.8,0,48),STR,.36,.24,*JET)
for a,b,w in((STR,FJ,.55),(STR,JB,.55),(STR,(108,0,17),.55),(bow(.97),(104,0,11),1),(bow(.8),(102,0,9),1),(bow(.62),(100.5,0,7),1),(CAPB,(80,16,24),.55),(JB,(82,16.5,27),.45),(FJ,(82,17,27.5),.4)): L.add([a,b],INK,w)
L.flush()
def crossed(c,h,r):
    d=(-sin(BRACE),cos(BRACE)); e=lambda t:(c[0]+d[0]*h*t,c[1]+d[1]*h*t,c[2])
    for t in(-1,1): spar(e(0),e(t),r,r*.45,*JET)
    for t in(-.95,.95): L.add([e(t),lerp(c,(c[0]+9,0,c[2]+7.5),1)],INK,.4)
    L.flush()
crossed((bow(.74)[0],0,bow(.74)[2]-2.6),32.2,.62); crossed((JB[0]-3,0,JB[2]-3),21.5,.42)       # spritsail and sprit topsail yards

group('head')
KNEE=lambda: poly([(89.5,0,.2),(92,0,2)]+curve([(95,0,3.2),(99,0,6.2),(102.6,0,11),(105,0,16),(107,0,21),(108.6,0,25.5),(108.3,0,28.6)])+curve([(106.4,0,28.6),(105.2,0,24.5),(102.6,0,19.5),(98,0,16.5),(93.5,0,15.5)])+[(93.2,0,12),(92.8,0,8),(91.4,0,4)],BLACK)
poly([side(BEAK,18.4,-1),side(BEAK,18.4)]+edge(18.3,BEAK-.1,120)[1:]+edge(18.3,BEAK-.1,120,-1)[::-1],'#5b4a33')       # the platform below the bulkhead
def bulk(y0,y1,z0,z1,c,ex=''): poly([(BEAK+.1,y0,z0),(BEAK+.1,y1,z0),(BEAK+.1,y1,z1),(BEAK+.1,y0,z1)],c,ex)
w=half(BEAK,24); bulk(-w,w,18.4,29.9,BLACK); bulk(-w,w,18.4,26.6,BLUE)
for i in range(9):
    y=-w+w*2*i/8; bulk(y-.45,y+.45,18.4,25.4,YELLOW)
    if i<8: L.add([(BEAK+.2,y+w/4*t,25+1.2*sin(math.pi*t)) for t in(0,.17,.33,.5,.67,.83,1)],YELLOW,1.4)
bulk(-w,w,26.3,27,YELLOW); L.flush()
spar(BS,bow(.4),1.7,1.58,*PAINT)
for c,a,b in((BLACK,85,87.4),('#3b3835',87,87.4)): poly([(a,2.2,18.4),(b,2.2,18.4),(b,2.2,26.5),(a,2.2,26.5)],c)      # a knighthead, holding the bowsprit

headrails(port_side); spar(*port_side(BOOMKIN[:2]),.55,.4,*JET); L.add(port_side(BOOMKIN[1:]),INK,.5); L.flush()
poly(smooth(port_side(BOWWAVE)),CREAM,'',cam); KNEE()

group('hull'); hullside(1); L.flush()
band(POOP,BARRICADE,BLACK,1,-120,POOPEND,0,' stroke="#55504a" stroke-width=".8"')
for rail,a,b,h in((WAIST,BREAK+.6,FORE0-.4,2.6),(QD,POOPEND+.5,BREAK,1.7),(FORECASTLE,FORE0,83.5,1.2)):         # hammocks, stowed along the rail
    band(rail,up(rail,h),'#dccfae',1,a,b,-.3,' stroke="#7d6b48" stroke-width=".6"')
    k=int((b-a)/3.3)
    for i in range(k+1): x=a+(b-a)*i/k; L.add([side(x,rail(x),1,-.2),side(x,rail(x)+h+.3,1,-.2)],INK,.6)
L.flush()
for x in(-88,-74.5,-60.5): box(x,POOP(x)+1.7,2.9,2.5,'#55504a',.03); box(x,POOP(x)+1.7,2.5,2.1,'#0f0e0d',.05)
for x,z in QUARTER: port(x,z,2.5,2.4,2.6,x>-60,3)
for (x,z),(l,g) in zip(FORE,((2.4,5),(2.8,3.2),(0,0))): port(x,z,2.5,2.4,l,False,g)      # a carronade, a 12-pounder and a spare port: 52 guns a side, 104 in all
for x,z in TOP: port(x,z,3.1,2.9,3.4,False,3.4)
for x,z in MIDDLE: port(x,z,3.1,2.9,3.8,True,3.9)
for x,z in LOWER: port(x,z,3.4,3,4.2,True,4.4)
box(84,lower(84),2.6,3,'#55504a',.05); box(84,lower(84),2.2,2.6,'#26231f',.05)                # bow ports, without guns
box(87,middle(87)+.1,2.2,2.7,BLACK,.05)
for x in(85.2,88.4): box(x,middle(87)+.1,.9,2.7,RED,.1)

ex=-6.8; ez=middle(ex)+.3                                                         # the entry port, with its canopy
for i in range(15):      # steps up the side, painted like the band behind them
    z=5+1.3*i; x=-3.5; o=half(x,z); c=next((YELLOW for f,a,b in STRIPES if f(x)+a<z<f(x)+b),'#3b3835')
    poly([(x-1.15,o,z+.2),(x+1.15,o,z+.2),(x+1.15,o+.8,z),(x-1.15,o+.8,z)],c); L.add([(x-1.15,o+.8,z-.15),(x+1.15,o+.8,z-.15)],DARK if c==YELLOW else '#0f0e0d',.8)
L.flush(); box(ex,ez,2.9,4.4,'#0f0e0d')
for i in(-1.8,1.8): box(ex+i,ez+.1,.75,4.6,GOLD,.3)
o=half(ex,ez+2.6)
arch=((-2.8,2.3),(-1.5,3.5),(0,3.8),(1.5,3.5),(2.8,2.3))
for (a,b),(c,d) in zip(arch,arch[1:]): poly([(ex+a,o-.3,ez+b+.5),(ex+c,o-.3,ez+d+.5),(ex+c,o+.9,ez+d),(ex+a,o+.9,ez+b)],'#b98a35')
L.add([(ex+a,o+.9,ez+b) for a,b in arch],GOLD,2); L.flush()
out.append('<defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="-400" x2="280"><stop offset="0" stop-opacity=".3"/><stop offset=".35" stop-opacity=".04"/><stop offset=".72" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity=".09"/></linearGradient></defs>')
band(1.4,18.2,'url(#h)')
for rail,a,b in UPPER: band(18.5,rail,'url(#h)',1,a,b)

group('quarter-gallery')
def gal(u,z,o=0):      # u runs from the stern to the front of the gallery
    a=sternx(z)-.4; b=-83.6+(33-z)*.32; x=a+(b-a)*u; return (x,half(x,z)+o+3.4-3*u**1.6,z)
def panel(z0,z1,c,u0=0,u1=1,o=0,ex=''): poly([gal(u0+(u1-u0)*i/6,z0,o) for i in range(7)]+[gal(u1-(u1-u0)*i/6,z1,o) for i in range(7)],c,ex)
poly([gal(0,11),gal(.45,8.6),gal(1,9.4),gal(1,13),gal(0,13)],BLACK)
L.add([gal(u/6,10.9-1.2*sin(math.pi*u/6),.1) for u in range(7)],YELLOW,2.2); L.add([gal(.12+u/9,9.4-.7*sin(math.pi*u/6),.1) for u in range(7)],SHADE,1.2); L.flush()
panel(13,32.4,YELLOW,ex=f' stroke="{DARK}" stroke-width=".6"')
poly([gal(0,32.4),gal(1,32.4),(gal(1,32.4)[0]-3,half(-86,35),34.6),(sternx(35),half(sternx(35),35),35.4)],'#3b3f45')
for z0,z1 in((14.3,17.6),(21.4,24.2),(27.9,30.6)):
    panel(z0,z1,BLACK,.05,.97,.03)
    for i in range(3):
        u=.11+.29*i; panel(z0,z1,YELLOW,u,u+.24,.06); panel(z0+.35,z1-.3,'#4d5d68',u+.03,u+.21,.08)
        for t in(1/3,2/3): L.add([gal(u+.03+.18*t,z0+.35,.1),gal(u+.03+.18*t,z1-.3,.1)],CREAM,.5); L.add([gal(u+.03,z0+.35+(z1-z0-.65)*t,.1),gal(u+.21,z0+.35+(z1-z0-.65)*t,.1)],CREAM,.5)
for z0,z1 in((18.8,20.8),(25.3,27.2)):
    panel(z0,z1,BLACK,.02,.98,.05)
    for i in range(20): L.add([gal(.05+.9*i/19,z0,.1),gal(.05+.9*i/19,z1,.1)],YELLOW,1.1)
L.flush()
for z in(13.1,18.4,21,24.9,27.5,31.2,32.4): L.add([gal(i/6,z,.35) for i in range(7)],'#ecca99',1.3); L.add([gal(i/6,z-.35,.35) for i in range(7)],DARK,.5)
L.add([(sternx(z)-.4,half(sternx(z),z)+3.2*(z<33),z) for z in(13,20,27,33,40.6)],YELLOW,2.4); L.flush()
for y in(-9,0,9):      # stern lanterns
    a=(-100.5,y,38.5); b=(-103.5,y,41); L.add([a,b],BLACK,1.1); L.flush()
    poly([(b[0]-1,y,41),(b[0]+1,y,41),(b[0]+1.6,y,44.6),(b[0]-1.6,y,44.6)],'#e9d6a4',f' stroke="{DARK}" stroke-width=".8"'); poly([(b[0]-1.8,y,44.6),(b[0]+1.8,y,44.6),(b[0],y,46.6)],GOLD,f' stroke="{DARK}" stroke-width=".6"')

group('head-rails')
netting()
def on(r,x):
    c=curve(h3(r)); return min(c,key=lambda p:abs(p[0]-x))
for x in(91.5,95.5,99.3,102.6):      # timbers, blue between yellow edges
    a,b=on(RAILS[0],x+.8),on(RAILS[2],x); b=(b[0]-.2,b[1]*.95,b[2]-.1)
    for c,k in((YELLOW,4.6),(BLUE,2.6)): L.add([a,b],c,k); L.flush()
headrails(list)
for c in CHEEKS:
    L.add(curve(c),DARK,3.6); L.flush(); L.add(curve(c),YELLOW,2.5); L.flush()
for x in(89.6,91.2): 
    a=P(side(x,10.3,1,.1)); out.append(f'<ellipse cx="{n(a[0])}" cy="{n(a[1])}" rx="1.9" ry="2.6" fill="#000" stroke="#4b4844" stroke-width=".7"/>')      # hawse holes
spar(*BOOMKIN[:2],.55,.4,*JET); L.add(BOOMKIN[1:],INK,.5); L.flush()           # boomkin
cathead(CAT,CATKNEE)

group('figurehead')      # the royal arms under a crown, held up by a cherub on each side
def turned(pts): return [(108+(x-108)*.85,1.3-(x-108)*.53,z) for x,z in pts]      # facing ahead as much as to the side
def fig(pts,c,ex=f' stroke="{DARK}" stroke-width=".5"',k=2): poly(smooth(turned(pts),k) if k else turned(pts),c,ex)
SKIN=' stroke="#a79f8c" stroke-width=".5"'
def cherub(at,sash):
    f=lambda pts,*a,**k:fig([(at(x),z) for x,z in pts],*a,**k)
    f([(105.4,30.2),(106,32),(107.2,31.6),(107.6,28),(107.4,24.5),(106.4,22.8),(104.6,22.6),(104.8,26)],sash)
    f([(106.3,28.8),(107.8,28.8),(108,26.8),(107.6,25.4),(108.3,23.8),(107.7,21.6),(106.9,21.6),(106.9,23.6),(106,25.6)],CREAM,SKIN)
    f([(105.9,26.4),(107.9,26.1),(108,24.9),(106,24.6)],sash)
    f([(107.1,28.6),(108.8,30.8),(109.7,31.2),(109.5,30.4),(107.8,27.9)],CREAM,SKIN); f(oval(107.2,30.3,.95,1.15),CREAM,SKIN,k=0)
    f([(106.2,30.2),(106.3,31.5),(107.4,31.8),(108.2,31.1),(107.2,30.9)],'#e4dcc6','')
oval=lambda cx,cz,rx,rz,a=0,b=360,m=24:[(cx+rx*cos(rad(a+(b-a)*i/m))+.18*rz*sin(rad(a+(b-a)*i/m)),cz+rz*sin(rad(a+(b-a)*i/m))) for i in range(m)]
fig([(104.8,20.6),(106.8,18.8),(109,18),(110.2,16),(111.2,16),(112.4,18),(114.6,18.8),(116.6,20.6),(114.8,22.8),(110.7,23.2),(106.6,22.8)],GOLD)
fig([(105.2,21.9),(108,21.2),(110.7,20.6),(113.4,21.2),(116.2,21.9),(116.4,20.9),(113.4,19.9),(110.7,19.3),(108,19.9),(105,20.9)],BLUE)
cherub(lambda x:221.5-x,'#a23b2b')
fig(oval(110.6,26.2,2.7,3.7),GOLD,k=0); fig(oval(110.65,26.2,2.2,3.15),BLUE,'',k=0); fig(oval(110.75,26.2,1.65,2.5),FLAGRED,'',k=0)
fig(oval(110.75,26.2,1.65,2.5,180,270,8)+[(110.75,26.2)],'#2f4560','',k=0)
L.add(turned([(109.6,27.4),(110.9,27.3)]),GOLD,.8); L.add(turned([(110.9,25.6),(112,25.4)]),GOLD,.8); L.add(turned([(111.2,28.4),(111,24)]),GOLD,.5); L.flush()
fig([(109.3,30.9),(109,33.1),(110.2,34.4),(111.4,33.8),(112.6,34.6),(114,33.3),(113.7,30.9)],FLAGRED)
crown=lambda p,k:L.add(curve(turned(p)),GOLD,k)
crown([(109.3,31),(108.8,32.9),(109.9,34.5),(111.5,34)],1.7); crown([(113.7,31),(114.2,33.1),(113,34.7),(111.5,34)],1.7); crown([(111.4,31),(111.5,34)],1.4)
for x in(109.4,110.45,111.5,112.55,113.6): crown([(x,31),(x,32)],1.3)
crown([(109.2,30.6),(111.5,30.35),(113.8,30.6)],3); L.flush(); L.add(turned([(109.2,30),(111.5,29.75),(113.8,30)]),CREAM,2); L.flush()
fig(oval(111.55,34.8,.55,.6),GOLD,k=0); L.add(turned([(111.6,35.2),(111.6,36.5)]),GOLD,.9); L.add(turned([(111.2,35.9),(112,35.9)]),GOLD,.9)
L.flush(); cherub(lambda x:x,'#6f97c4')

group('anchors')
anchor(*ANCHOR,(.08,-.5,.86),(.1,.42,.9))
L.add([lerp(*CAT,.92),ANCHOR[0]],INK,1.4); L.add([(72,)+ANCHOR[1][1:],side(73,24,1,2.6)],'#b39a69',1.4); L.flush()       # the bower hangs from the cathead

def rig(m,sails,yards):
    topshrouds(m,-1); L.flush(); maststick(m)
    shrouds(m,1); topshrouds(m,1); L.flush()
    for y in yards: yard(m,*y)
    for z,h,_ in yards:    # lifts, behind the sails
        for s in(-1,1): L.add([yardarm(m,z,h*.97,s),m.at(min(z+h*.42,m.truck-1),1)],INK,.35)
    L.flush()
    for s in sails: square(m,**s)

group('mizzen-mast')
sw=rad(11); d=(-cos(sw),sin(sw)); j=miz.at(44,-1); th=miz.at(69,-1)
pk=(th[0]+d[0]*43,th[1]+d[1]*55,95); ce=(j[0]+d[0]*62,j[1]+d[1]*62,52)
def driver(u,v):
    a=lerp(th,(j[0],0,44),v); b=lerp(pk,ce,v); p=lerp(a,b,u); w=6*4*u*(1-u)*sin(math.pi*(.15+.7*v))
    return p[0],p[1]+w,p[2]+2.4*4*u*(1-u)*(v**4)
L.flush(); sway(th,ce,outline(driver),lambda:surface(driver,14,8,extra=lambda u,v:.2*(1-u)-.36),.013,.005)
spar(miz.at(69,0),(th[0]+d[0]*46,th[1]+d[1]*58,97),.7,.4,*PINE); spar(miz.at(42.6,0),(j[0]+d[0]*73,j[1]+d[1]*73,51.4),.85,.5,*JET)
for t in(.5,.97): L.add([miz.at(miz.cap,0),lerp(th,pk,t)],INK,.5)
L.add([(ce[0]+3,ce[1],51),(-101,4,40)],INK,.6); L.add([(ce[0]-6,ce[1],51.5),miz.at(miz.cap)],INK,.4); L.flush()
rig(miz,[dict(zt=115.3,ht=21,zb=77,hb=30,depth=8.5,roach=5.5,cols=15,reefs=3),dict(zt=143.8,ht=15,zb=118.2,hb=21,depth=5.5,roach=2.6,cols=11),dict(zt=155,ht=9.6,zb=145.8,hb=14,depth=3.4,roach=1.4,cols=8,rows=5)],
    [(74,33,.6),(116,23,.5),(144.5,16.4,.38),(155.6,10.8,.26)])
group('white-ensign'); L.add([pk,(pk[0]+6,pk[1],51)],INK,.35); L.flush(); flag((pk[0]-1,pk[1]+.8,pk[2]-.5),42,23,ensign,2.1)

group('main-mast')
rope(miz.at(miz.top),main.at(30,-1)); rope(miz.at(miz.tmhead-8),main.at(main.top-1),.55); rope(miz.at(miz.tghead),main.at(main.cap),.45); L.flush()
rig(main,[dict(zt=81,ht=46.5,zb=39,hb=47.5,depth=12,roach=6,cols=26,reefs=2),dict(zt=140.3,ht=32.5,zb=84.5,hb=46.5,depth=13.5,roach=8.5,cols=25,reefs=4),dict(zt=181.8,ht=22.3,zb=143.5,hb=33,depth=8.5,roach=3.8,cols=17),dict(zt=198.5,ht=14.6,zb=184.2,hb=21.5,depth=5.2,roach=2,cols=11,rows=5)],
    [(82,51.2,1),(141,36.5,.75),(182.5,24.3,.5),(199.1,16,.34)])

group('fore-mast')
rope(main.at(main.top),fore.at(30,2),1.1,1); rope(main.at(main.top-2),fore.at(27,2),.9,1); rope(main.at(main.tmhead-8),fore.at(fore.top-1),.7); rope(main.at(main.tghead),fore.at(fore.tmhead-8),.5); rope(main.at(main.truck-4),fore.at(fore.tghead),.4)
for z,h,to in((82,51,(-88,16,37)),(141,36,miz.at(miz.cap)),(182.5,24,miz.at(miz.tmhead))): L.add([yardarm(main,z,h,1),to],INK,.4)
L.flush()
rig(fore,[dict(zt=70,ht=40.5,zb=37,hb=41.5,depth=10.5,roach=5,cols=23,reefs=2),dict(zt=123.8,ht=27.2,zb=73.6,hb=40,depth=11.5,roach=7.5,cols=22,reefs=4),dict(zt=161.5,ht=19.6,zb=126.6,hb=28.8,depth=7.2,roach=3.2,cols=15),dict(zt=176,ht=12.8,zb=163.8,hb=19,depth=4.6,roach=1.8,cols=10,rows=5)],
    [(71,44.5,.92),(124.5,32.2,.68),(162.2,21.5,.45),(176.6,14.2,.3)])
for z,h,to in((71,44.5,main.at(main.top-2)),(124.5,32,main.at(main.cap)),(162.2,21.5,main.at(main.tmhead))): L.add([yardarm(fore,z,h,1),to],INK,.4)
for m,z,h,to in((fore,38,40,(83,16,27)),(main,40,46,(27,20.5,22))): L.add([yardarm(m,z,h,1,6),to],INK,.55)
L.flush()
group('nelsons-flag'); flag((fore.at(182)[0],0,181.5),19,12.5,george,1.2)      # a vice-admiral of the White flew St George's cross at the fore

group('headsails')
rope(fore.at(fore.top),bow(.6),1.3); rope(fore.at(fore.top-1.5),bow(.52),1.1); rope(fore.at(fore.tmhead-8),bow(1),.8); rope(fore.at(fore.tmhead-5),JB,.65); rope(fore.at(fore.tghead),FJ,.55); L.flush()
for foot,z,a,b,clew,depth in((bow(1),128,.05,.80,(88,13,43),7.5),(JB,131,.04,.86,(106,15,50),8.5),(FJ,164,.05,.66,(131,12,65),6.5)):
    head=fore.at(z); tack=lerp(foot,head,a); triangle(tack,lerp(foot,head,b),clew,depth); L.add([clew,(80,16.5,31)],INK,.55); L.flush()

# ---------- foam
group('foam')
def foam(lo,hi,c,o,x0=-88,x1=91,k=190):
    xs=[x0+(x1-x0)*i/k for i in range(k+1)]
    poly([(x,half(x,1)+.1,hi(x)) for x in xs]+[(x,half(x,1)+lo(x),-.2) for x in xs[::-1]],c,f' opacity="{o}"',cam)
wash=lambda x:max(0,(x-58)/33)**2
wob=lambda x:.35*sin(x*.8)+.25*sin(x*2.1+1)+.2*sin(x*.29)
foam(lambda x:6.5+2.2*wob(x*.7)+8*wash(x),lambda x:.4,'#c9d3d1',.75); slide()
foam(lambda x:3+1.7*wob(x)+6*wash(x),lambda x:.8+.6*wob(x)+2.8*wash(x),CREAM,.95); finish()
poly(smooth([(86,7,3),(91,.5,3.4),(94.5,-3,2.2),(98,-8,.8),(98,-3,-.6),(95,5,-1.2),(88,12,-1)]),CREAM,'',cam)      # foam round the stem
poly(smooth(BOWWAVE),CREAM,'',cam)
poly(smooth([(79,23,.5),(86,16,1.8),(90.5,9.5,2.6),(93,11,1.4),(88,20,.4)]),'#c9d3d1',' opacity=".8"',cam); spray()
poly(smooth([(-87,8,.9),(-95,8,.6),(-110,7,.1),(-136,10,-.2),(-116,19,-.5),(-88,24,-.5),(-84,18,-.2)]),CREAM,' opacity=".7"',cam)
layers.save(sys.argv[1])
