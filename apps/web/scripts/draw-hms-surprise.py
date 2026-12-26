"""Draws HMS Surprise as an SVG from a simple 3D model. Units are feet.
x is forward, y is to starboard (towards the viewer), z is up from the water.

The drawing is cut into layers, because a browser redraws a whole SVG for every
frame of an animation inside it, which is slow. Moving finished layers is cheap.
The SVG holds the layers one above another, and the JSON says where each belongs.

The hull, ports, channels, masts and head are measured from the Admiralty's
survey of the real ship, drawn at Plymouth in 1796 (commons.wikimedia.org,
"Plan of HMS Surprise.jpg"; positions are its pixels). It gives no colours, so
those follow the ship used in the film Master and Commander. Neither shows how
tall the real masts were, so the heights above the deck are estimates.

Run: python3 draw-hms-surprise.py ../src/components/hms-surprise"""
import json, math, sys
from math import sin, cos, radians as rad
VIEW, HEEL, DIST, EYE, SCALE = rad(24), rad(3.5), 620, 24, 4.2
BRACE = rad(27)              # how far the yards are swung round
WIND = (0.86, 0.51)          # where the wind blows to
out=[]
# ---------- layers
W0,H0,W,H=-428,-662,864,752
layers=[]; bounds=[]; FPS=12; WAVE_FPS=16
def seen(x,y): bounds.append((x,y))
def finish(motion='still',box=None,**extra):
    '''Ends the current layer. Its box is around everything projected for it.'''
    global out,bounds
    if any(not o.startswith('<!--') for o in out):
        if not box:
            xs,ys=zip(*bounds); pad=7
            x0,y0,x1,y1=max(W0,min(xs)-pad),max(H0,min(ys)-pad),min(W0+W,max(xs)+pad),min(H0+H,max(ys)+pad)
            box=(math.floor(x0),math.floor(y0),math.ceil(x1)-math.floor(x0),math.ceil(y1)-math.floor(y0))
        layers.append(dict(motion=motion,box=box,body=out,**extra))
    out=[]; bounds=[]
def ticks(t): return round(t*FPS)/FPS
def timing(i,base): 
    t=ticks(base+(i*.37)%1.5)
    return {'animationDuration':f'{t:.4g}s','animationDelay':f'-{ticks(i*1.3%5):.4g}s','animationTimingFunction':f'steps({round(t*FPS)})'}
def heel(p):
    x,y,z=p; return x, y*cos(HEEL)+z*sin(HEEL), z*cos(HEEL)-y*sin(HEEL)
def cam(p):
    x,y,z=p; r=(x-8)*cos(VIEW)-y*sin(VIEW); d=(x-8)*sin(VIEW)+y*cos(VIEW)
    k=DIST/(DIST-d)*SCALE
    q=r*k, -(z-EYE)*k-EYE*SCALE
    seen(*q); return q
def P(p): return cam(heel(p))
def n(v):
    t=f"{v:.1f}"; return t[:-2] if t.endswith('.0') else t
def path(pts,close=True,proj=P):
    q=[proj(p) for p in pts]; X=[(round(a,1),round(b,1)) for a,b in q]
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
def note(t): out.append(f'<!-- {t} -->')
BLACK,OCHRE,RED,INK='#1c1b1a','#c8963e','#9c3d2e','#3a332a'
SPAR,SPARD='#a87b35','#5e451d'

# ---------- hull: 126 ft long, 31 ft 8 in wide
def plan(px,py): return (px-828)/7.3,(215-py)/7.3      # plan pixels to feet
def line(*pts):
    '''A smooth curve through points on the plan: the height for any x.'''
    q=[plan(*a) for a in pts]
    def f(x):
        i=max(0,min(len(q)-2,sum(x>=a[0] for a in q)-1)); (x0,y0),(x1,y1)=q[i],q[i+1]; t=(x-x0)/(x1-x0)
        g=lambda k:(q[min(k+1,len(q)-1)][1]-q[max(k-1,0)][1])/(q[min(k+1,len(q)-1)][0]-q[max(k-1,0)][0])*(x1-x0)
        if not 0<=t<=1: return y0+(y1-y0)*t
        return (2*t**3-3*t**2+1)*y0+(t**3-2*t**2+t)*g(i)+(3*t**2-2*t**3)*y1+(t**3-t**2)*g(i+1)
    return f
def up(f,d): return lambda x:f(x)+d
QUARTER=line((303,72),(400,82),(498,89),(690,97),(806,98))
WAIST=line((806,127),(1044,127))
FORECASTLE=line((1044,103),(1170,100),(1295,93))
TOP=line((331,117),(435,122),(572,130),(709,136),(846,138),(1051,138),(1189,136),(1290,131))      # of the ochre band
FOOT=line((331,150),(435,158),(572,165),(709,169),(846,171),(1051,171),(1189,168),(1290,163))
PORTS=line((435,137),(503,141.5),(572,145),(640,147.5),(709,149.5),(778,150.5),(914,151),(1051,151),(1189,149.5))
BREAK,BEAK=plan(806,0)[0],plan(1044,0)[0]              # where the waist begins and ends
def stem(z): return 59.9+min(z,5)*.34+max(z-5,0)*.17
def sternx(z): return -64.8 if z<6.8 else -64.8-(z-6.8)*1.33 if z<9.2 else -68-(z-9.2)*.375
def half(x,z):
    zz=max(0,z); tumble=1-.11*max(0,min(1,(zz-6)/12))**1.3
    if x>8:
        u=min(1,(x-8)/(stem(zz)-8)); p=2.3+zz*.085
        return 15.8*tumble*(max(0,1-u**p))**(.72-.012*zz)
    w=min(1,(8-x)/73); a=.55-.022*min(zz,14)
    return 15.8*tumble*(1-a*w**3)
def side(x,z,s=1,off=0): return (x,s*(half(x,z)+off),z)
def edge(zf,x0=-80,x1=80,s=1,off=0,k=60):
    '''A line along the side at a height, from stern to stem unless told otherwise.'''
    f=zf if callable(zf) else lambda x:zf
    for _ in range(4): x0,x1=max(x0,sternx(f(x0))),min(x1,stem(f(x1)))
    r=[]
    for i in range(k+1):
        t=i/k; t=t if x1<50 else 1-(1-t)**1.7
        x=x0+(x1-x0)*t; r.append(side(x,f(x),s,off))
    return r
def band(z0,z1,color,s=1,x0=-80,x1=80,off=0,extra=''): poly(edge(z0,x0,x1,s,off)+edge(z1,x0,x1,s,off)[::-1],color,extra)
UPPER=((QUARTER,-80,BREAK),(WAIST,BREAK,BEAK),(FORECASTLE,BEAK,80))
def hullside(s):
    band(.6,1.7,'#7c5136',s)
    band(1.6,FOOT,BLACK,s)
    band(FOOT,TOP,OCHRE if s>0 else '#8f6a2b',s)
    for rail,a,b in UPPER: band(up(TOP,-.1),rail,BLACK if s>0 else '#6e3a2c',s,a,b)
    if s>0:
        band(up(FOOT,-.15),up(FOOT,.2),'#3b2f1c'); band(up(TOP,-.2),up(TOP,.15),'#8a6420')
        for z in (-1.4,-2.9): L.add(edge(up(FOOT,z)),'#4b4844',.7)
        for z in (1.4,2.9): L.add(edge(up(FOOT,z)),'#a87b30',.4)
        L.add(edge(up(TOP,2.3),-61,BREAK),RED,1.3); L.add(edge(up(TOP,2.3),BEAK,80),RED,1.3)
        for rail,a,b in UPPER: L.add(edge(rail,a,b),OCHRE,.8)
def box(x,zf,w,h,color):
    a,b=x-w/2,x+w/2; poly([side(a,zf(a)-h/2),side(b,zf(b)-h/2),side(b,zf(b)+h/2),side(a,zf(a)+h/2)],color)
def port(x,zf,w,h,lid=True):
    box(x,zf,w+.6,h+.6,'#6f501d' if lid else '#4b4844'); box(x,zf,w,h,'#0f0e0d')
    z=zf(x); o=half(x,z)
    if lid:   # raised, showing its red inner face
        t=z+h/2+.2; poly([(x-w/2,o,t),(x+w/2,o,t),(x+w/2,o+2.1,t+.9),(x-w/2,o+2.1,t+.9)],RED,' stroke="#1c1b1a" stroke-width=".5"')
    A=(x,o-.5,z-.2); B=(x,o+(3.1 if lid else 1.9),z)
    a1,b1=P(A),P(B); out.append(f'<path d="M{n(a1[0])} {n(a1[1])}L{n(b1[0])} {n(b1[1])}" stroke="#2c2a28" stroke-width="{4 if lid else 3}"/><circle cx="{n(b1[0])}" cy="{n(b1[1])}" r="{1.9 if lid else 1.4}" fill="#4b4844"/>')

# ---------- spars
def spar(a,b,r0,r1,color=SPAR,dark=SPARD):
    A,B=P(a),P(b); dx,dy=B[0]-A[0],B[1]-A[1]; l=math.hypot(dx,dy) or 1; nx,ny=-dy/l,dx/l
    if ny<0 or (abs(ny)<.05 and nx<0): nx,ny=-nx,-ny
    r0*=SCALE; r1*=SCALE
    q=lambda p,r:(p[0]+nx*r,p[1]+ny*r); same=lambda p:p
    poly([q(A,-r0),q(B,-r1),q(B,r1),q(A,r0)],color,proj=same)
    poly([q(A,r0*.15),q(B,r1*.15),q(B,r1),q(A,r0)],dark,proj=same)
class Mast:
    def __init__(m,x,rake,deck,top,cap,tmhead,tghead,truck): m.__dict__.update(locals())
    def at(m,z,dx=0,y=0): return (m.x-(z-10)*math.tan(rad(m.rake))+dx,y,z)
fore=Mast(47,0,16,53,63,96,111,124)
main=Mast(-5.2,1.2,16,62,74,115,132,148)
miz =Mast(-45.2,3,18,47,56,83,96,107)
def yard(m,z,h,r=.55,fwd=2.2):
    c=m.at(z,fwd); d=(-sin(BRACE),cos(BRACE))
    e=[(c[0]+d[0]*h*t,c[1]+d[1]*h*t,z) for t in(-1,0,1)]
    spar(e[1],e[0],r,r*.45,'#4a4032','#1c1b1a'); spar(e[1],e[2],r,r*.45,'#4a4032','#1c1b1a')
def yardarm(m,z,h,s,fwd=2.2):
    c=m.at(z,fwd); return (c[0]-s*sin(BRACE)*h,c[1]+s*cos(BRACE)*h,z)

# ---------- sails
LIGHT=(.66,.12,.74)
HF,SF=-1,-1
CL,CM,CD='#fffdf6','#ece0c4','#a8946b'
sails=0
def sway(a,b,rim,draw,out_=.021,along=.034):
    """Draws a sail that breathes, keeping the edge from a to b where it is."""
    global sails
    finish(); draw()
    A,B=P(a),P(b); dx,dy=B[0]-A[0],B[1]-A[1]; l=math.hypot(dx,dy); t=(dx/l,dy/l); m=(-t[1],t[0])
    def matrix(k):
        w=[k*(out_*m[i]+along*t[i]) for i in(0,1)]
        return 'matrix('+','.join(f'{v:.4f}' for v in(1+w[0]*m[0],w[1]*m[0],w[0]*m[1],1+w[1]*m[1],0,0))+')'
    sails+=1
    finish('sail',origin=A,style={'--a':matrix(-1),'--b':matrix(1),**timing(sails,3.4)},
        shade=f'<path d="{path(rim)}" fill="url(#b)"/>')
def shade(a,b,c,d,flip=1,extra=0):  # few steps, to keep the file small
    step=lambda t:round(max(0,min(1,t))*16)/16
    u=[c[i]-a[i] for i in range(3)]; v=[d[i]-b[i] for i in range(3)]
    N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; l=math.sqrt(sum(k*k for k in N)) or 1
    k=flip*sum(p*q for p,q in zip(N,LIGHT))/l-extra
    return mix(CM,CL,step((k-.5)/.38)) if k>.5 else mix(CD,CM,step((k+.25)/.75))
def surface(f,cols,rows,flip=1,seam=True,extra=lambda u,v:0):
    G=[[f(i/cols,j/rows) for i in range(cols+1)] for j in range(rows+1)]
    rim=G[0]+[r[-1] for r in G[1:]]+G[-1][::-1][1:]+[r[0] for r in G[::-1][1:]]
    poly(rim,CM)
    cells={}
    for j in range(rows):
        for i in range(cols):
            q=(G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i])
            c=shade(*q,flip,extra((i+.5)/cols,(j+.5)/rows))
            cells.setdefault(c,[]).append(path(q))
    for c,d in cells.items(): out.append(f'<path d="{"".join(d)}" fill="{c}" stroke="{c}" stroke-width=".4"/>')
    if seam:
        for i in range(1,cols): L.add([G[j][i] for j in range(rows+1)],'#b7a47c',.3)
    L.flush()
    out.append(f'<path d="{path(rim)}" fill="none" stroke="#7d6b48" stroke-width=".7"/>')
def square(m,zt,ht,zb,hb,depth,roach,cols,rows=7,reefs=0,shadow=.35):
    c0=m.at(zt,3); c1=m.at(zb,3); d=(-sin(BRACE),cos(BRACE)); nrm=(cos(BRACE),sin(BRACE))
    def f(u,v):
        s=2*u-1; h=ht+(hb-ht)*v
        h*=1-.05*sin(math.pi*v)                       # hollow leeches
        z=zt+(zb-zt)*v+roach*(1-s*s)*v**3             # arched foot
        belly=depth*(1-abs(s)**2.3)*(sin(math.pi*min(1,v*.62+.03)))+depth*.25*v
        cx=c0[0]+(c1[0]-c0[0])*v
        return cx+d[0]*h*s+nrm[0]*belly, d[1]*h*s+nrm[1]*belly, z-.6*(v<.01)
    def draw(): surface(f,cols,rows,flip=-1,extra=lambda u,v:shadow*max(0,1-v*7)+.10*max(0,v-.6))
    def reefed():
        draw()
        for r in range(reefs):
            v=.12+.12*r; L.add([f(i/16,v) for i in range(17)],'#a39068',.5)
            for i in range(1,cols*2):
                L.add([f(i/(cols*2),v-.018),f(i/(cols*2),v+.035)],'#8a7650',.35)
        L.flush()
    sway(f(0,0),f(1,0),outline(f),reefed)
def outline(f,k=10):
    e=[i/k for i in range(k+1)]
    return [f(t,0) for t in e]+[f(1,t) for t in e]+[f(1-t,1) for t in e]+[f(0,1-t) for t in e]
def triangle(tack,head,clew,depth,cols=7,rows=8):
    def f(u,v):    # v runs from head to foot, u from the stay to the leech
        a=lerp(head,tack,v); b=lerp(head,clew,v); p=lerp(a,b,u)
        w=v*depth*4*u*(1-u)*(1-.3*v); sag=(0,1.2*sin(math.pi*v)*(1-u),0)
        return p[0]+.35*w,p[1]+w+sag[1],p[2]-2.2*4*u*(1-u)*max(0,v-.75)*3
    sway(tack,head,outline(f),lambda:surface(f,cols,rows,flip=HF,extra=lambda u,v:.3*u-.42),.024,.012)

# ---------- rigging
class Channel:      # the ledge that spreads the shrouds, and where each is fixed
    def __init__(c,ends,shrouds,backstays):
        c.z=line(*ends); c.ends=[plan(*e)[0] for e in ends]; c.shrouds,c.backstays=[[plan(px,0)[0] for px in v] for v in(shrouds,backstays)]
    def at(c,x,s,o=1.5,dz=0): return (x,s*(half(x,c.z(x))+o),c.z(x)+dz)
CHANNEL={miz:Channel(((417,120),(502,126)),(492,480,468,458,450),(423,)),
    main:Channel(((601,132),(803,137)),(792,763,750,739,728,692,681,668),(658,626,614)),
    fore:Channel(((1037,137),(1180,135)),(1173,1160,1145,1136,1103,1094,1084),(1070,1063,1041))}
def shrouds(m,s):
    ch=CHANNEL[m]; zt=m.top-1.5; head=m.at(zt,-.3,s*.8); c=INK if s>0 else '#8b8069'; foot=[ch.at(x,s) for x in ch.shrouds]
    clear=0 if s>0 else .12                                # the far side's feet are hidden by its bulwark
    for p in foot: L.add([lerp(p,head,clear),head],c,.6 if s>0 else .4)
    k=int((zt-foot[0][2])/2.1)
    for j in range(3,k): L.add([lerp(p,head,j/k) for p in foot],c,.28)
    if s>0:
        a,b=ch.ends; poly([ch.at(a,1,0),ch.at(b,1,0),ch.at(b,1,1.9),ch.at(a,1,1.9)],BLACK); poly([ch.at(a,1,1.9),ch.at(b,1,1.9),ch.at(b,1,1.9,-.55),ch.at(a,1,1.9,-.55)],'#3b3835')
        for x in ch.shrouds+ch.backstays:
            p=ch.at(x,1); L.add([(x-1,half(x-1,p[2]-4)+.15,p[2]-3.9),ch.at(x,1,1.8,-.3)],INK,.8)
            for t in(.4,2.3): L.add([(x,p[1],p[2]+t),(x+.05,p[1],p[2]+t)],BLACK,2.1)
def topshrouds(m,s,r=5.2):
    head=m.at(m.tmhead-7,-.3); c=INK if s>0 else '#8b8069'; ft=[m.at(m.top+.6,-dx,s*r) for dx in(.5,2,3.5,5)]
    for p in ft: L.add([p,head],c,.45)
    for j in range(2,14): L.add([lerp(p,head,j/15) for p in ft],c,.25)
    tg=m.at(m.tghead,-.2)
    for dx in(.3,1.8): L.add([m.at(m.tmhead-7,-dx,s*2.4),tg],c,.35)
    for i,x in enumerate(CHANNEL[m].backstays):
        p=CHANNEL[m].at(x,s); t=m.at((m.tmhead-6,m.tghead,m.truck-3)[i],-.3); L.add([lerp(p,t,0 if s>0 else .08),t],c,.45-.07*i)
def maststick(m):
    b=19
    spar(m.at(b),m.at(m.cap),1.25,1.0,'#d0a453','#8a6420')
    for z in range(int(b)+9,int(m.top)-3,6): L.add([m.at(z,-1.1),m.at(z,1.1)],INK,1)
    L.flush()
    spar(m.at(m.top-1,.9),m.at(m.tmhead),.75,.5,'#c39a4d','#7a5a22')
    spar(m.at(m.tmhead-6,1.4),m.at(m.truck),.45,.2,'#c39a4d','#7a5a22')
    r=6; poly([m.at(m.top,-5,-r),m.at(m.top,3,-r*.8),m.at(m.top,4,0),m.at(m.top,3,r*.8),m.at(m.top,-5,r),m.at(m.top-1,-4,r*.7),m.at(m.top-2.2,0,0)],BLACK)
    spar(m.at(m.cap,-1.4),m.at(m.cap,2),.5,.5,BLACK,BLACK); spar(m.at(m.tmhead,-1),m.at(m.tmhead,1.8),.35,.35,BLACK,BLACK)
    a=P(m.at(m.truck)); out.append(f'<circle cx="{n(a[0])}" cy="{n(a[1])}" r="1.4" fill="{OCHRE}"/>')
def flag(at,length,hoist,cells,amp=1.0,cols=12,time=2.5):
    def shape(phase):
        def f(u,v):
            w=amp*sin(u*8.5+.6-phase)*u**.6; dn=u*u*hoist*.22
            return (at[0]+WIND[0]*length*u-WIND[1]*w, at[1]+WIND[1]*length*u+WIND[0]*w, at[2]-hoist*v-dn)
        parts=[]
        def add(pts,attrs,close=True): parts.append((path(pts,close),attrs,None))
        def patch(u0,u1,v0,v1,color,k=5):
            a=[f(u0+(u1-u0)*i/k,v0) for i in range(k+1)]; b=[f(u0+(u1-u0)*i/k,v1) for i in range(k+1)]; add(a+b[::-1],f'fill="{color}"')
        cells(f,patch,add)
        for i in range(cols):
            k=cos((i+.5)/cols*8.5+.6-phase)
            add([f(i/cols,0),f((i+1)/cols,0),f((i+1)/cols,1),f(i/cols,1)],f'fill="{BLACK}"'); parts[-1]=parts[-1][:2]+(f'{max(0,-k)*.2:.2f}',)
        add([f(i/14,0) for i in range(15)]+[f(1-i/14,1) for i in range(15)],f'fill="none" stroke="{INK}" stroke-width=".4"',False)
        return parts
    finish(); frames=round(time*WAVE_FPS); steps=[shape(2*math.pi*i/frames) for i in range(frames)]
    xs,ys=zip(*bounds); x0,y0=math.floor(min(xs))-2,math.floor(min(ys))-2; w,h=math.ceil(max(xs))+2-x0,math.ceil(max(ys))+2-y0
    w=math.ceil(w/27)*27    # whole pixels at the size used (448 wide), or the flag would shimmer
    for i,parts in enumerate(steps):
        out.append(f'<g transform="translate({i*w})">'+''.join(f'<path d="{d}" {a}'+(f' opacity="{o}"' if o else '')+'/>' for d,a,o in parts if o!='0.00')+'</g>')
    finish('flag',(x0,y0,w,h),frames=frames,style={'--frames':frames,'animationDuration':f'{time}s','animationTimingFunction':f'steps({frames})'})
def ensign(f,patch,add):
    patch(0,1,0,1,RED,14)
    U,V=.46,.5; patch(0,U,0,V,'#2f4560')
    def stripe(a,b,w,c):
        (u0,v0),(u1,v1)=a,b; add([f(u0,v0),f(u0+w,v0),f(u1,v1),f(u1-w,v1)],f'fill="{c}"')
    CR='#fffdf6'
    for a,b in(((0,0),(U,V)),((0,V),(U,0))): stripe(a,b,.06,CR)      # St Andrew only: before 1801 there was no St Patrick
    patch(U/2-.055,U/2+.055,0,V,CR); patch(0,U,V/2-.075,V/2+.075,CR)
    patch(U/2-.032,U/2+.032,0,V,RED); patch(0,U,V/2-.043,V/2+.043,RED)

# ========== drawing, from far to near
note('Far side of the hull'); hullside(-1); L.flush()
poly(edge(up(TOP,.4))+edge(up(TOP,.4),s=-1)[::-1],'#6b5230')
note('Far shrouds')
for m in(miz,main,fore): shrouds(m,-1)
L.flush()
note('Masts where they pass behind the near side')
for m in(miz,main,fore): spar(m.at(10),m.at(24),1.25,1.25,'#d0a453','#8a6420')
note('Bowsprit and jibboom')
BS=(56,0,9.4); CAPB=(86.6,0,22.8); JB=(111,0,33.6)      # rising at 24 degrees, as on the plan
STR=(87,0,11.5)
spar(BS,CAPB,1.2,.9,'#d0a453','#8a6420'); spar(lerp(BS,CAPB,.72),JB,.65,.35,'#c39a4d','#7a5a22'); spar((86.2,0,23.8),STR,.2,.13,BLACK,BLACK)
for a,b,w in((STR,JB,.5),(STR,(68,0,4),.5),(CAPB,(66.5,0,2.6),.9),(lerp(BS,CAPB,.8),(65,0,1.6),.8),(CAPB,(57,10,12),.5)): L.add([a,b],INK,w)
for t in(.4,.46): L.add([lerp(BS,CAPB,t),plan(1318+35*(t-.4)/.06*.4,165)[:1]+(0,)+plan(0,165)[1:]],INK,1.4)
L.flush()

note('Head: knee, rails and figurehead')
def head(*pts,y=None):
    r=[]
    for px,py in pts:
        x,z=plan(px,py); t=max(0,min(1,(px-1262)/112)); r.append((x,(.6+7.5*(1-t)**1.25) if y is None else y,z))
    return r
def curve(p,k=6):      # smooth, and through every point
    q=[p[0]]+p+[p[-1]]; r=[]
    for a,b,c,d in zip(q,q[1:],q[2:],q[3:]):
        for i in range(k):
            t=i/k; r.append(tuple(.5*(2*B+(C-A)*t+(2*A-5*B+4*C-D)*t*t+(3*B-A-3*C+D)*t**3) for A,B,C,D in zip(a,b,c,d)))
    return r+[p[-1]]
poly(curve(head((1290,212),(1302,203),(1322,188),(1342,179),(1360,167),(1372,153),(1379,141),y=0))+head((1366,138),(1350,150),(1325,158),(1262,163),(1250,212),y=0),BLACK)
L.add(curve(head((1292,206),(1318,184),(1345,170),(1364,155),y=.3)),'#4b4844',.6)
def smooth(p,times=3):
    for _ in range(times): p=[q for i in range(len(p)) for q in(lerp(p[i],p[(i+1)%len(p)],.25),lerp(p[i],p[(i+1)%len(p)],.75))]
    return p
def carve(pts,color,extra=' stroke="#5e451d" stroke-width=".4"',y=.8): poly(smooth(head(*pts,y=y),2),color,extra)
def ink(pts,color,w,y=.9): L.add(head(*pts,y=y),color,w); L.flush()
note('Near side of the hull')
hullside(1); L.flush()
for (rail,_,_),x0,x1,h in zip(UPPER,(-66,BREAK+1.5,BEAK+1),(BREAK-1,BEAK-1.5,57),(1.3,1,1.2)): band(rail,up(rail,h),'#d9cba9',1,x0,x1,.1,' stroke="#7d6b48" stroke-width=".5"')     # hammocks
for px in(435,503,572,640,709,778,846,914,983,1051,1121,1189): port(plan(px,0)[0],PORTS,2.4,2.5)
for px,py in((413.5,94),(539,102),(602.5,105.5),(717,108.5),(777.5,109.5),(1117.5,113.5),(1182,111)):
    x,z=plan(px,py); rail=QUARTER if px<806 else FORECASTLE; port(x,up(rail,z-rail(x)),2.2,2.3,False)
for i in range(8):      # steps up the side
    x,z=plan(814,136+8*i); o=half(x,z); poly([(x-1.1,o,z),(x+1.1,o,z),(x+1.1,o+.8,z-.05),(x-1.1,o+.8,z-.05)],'#7a5a22'); L.add([(x-1.1,o+.8,z-.05),(x+1.1,o+.8,z-.05)],INK,1.1)
L.flush()
note('Light falling along the hull')
out.append('<defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="-265" x2="215"><stop offset="0" stop-opacity=".32"/><stop offset=".35" stop-opacity=".04"/><stop offset=".72" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient></defs>')
band(.6,TOP,'url(#h)')
for rail,a,b in UPPER: band(TOP,rail,'url(#h)',1,a,b)
note('Quarter gallery')
L.add([side(sternx(z)+.2,z,1,.1) for z in(9.2,12,15,19.4)],OCHRE,2.2); L.flush()
EDGE=' stroke="#1c1b1a" stroke-width=".6"'
def gal(pts,c,ex=EDGE,o=0): poly([side(*plan(px,py),1,o+2.4-1.9*max(0,px-331)/78) for px,py in pts],c,ex)
gal([(346,151),(401,157),(396,165),(387,173),(374,168),(360,163)],OCHRE); gal([(338,149),(405,155),(401,160),(352,156)],BLACK,'')
gal([(320,97),(327,94),(336,97),(382,103),(392,108),(399,116),(337,113)],'#2f3a42')      # the roof
for a,b in(((328,99),(388,106)),((333,106),(394,111))): L.add([side(*plan(*q),1,1.8) for q in(a,b)],'#56636c',.5)
L.flush(); gal([(320,113),(399,116),(409,144),(404,156),(331,148)],OCHRE); gal([(318,111),(399,115),(400,118),(320,115)],'#e0b362'); gal([(329,143),(409,147),(406,151),(331,147)],'#e0b362')
for a,b,c,d in(((339,119),(352,119.5),(363,141),(350,140)),((358,120),(372,120.5),(382,142.5),(369,141.5)),((378,121),(390,121.5),(400,144),(388,143))):
    gal([a,b,c,d],'#33414c',' stroke="#fffdf6" stroke-width=".8"',.1)
    mid=lambda p,q,t:(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t); at=lambda q:side(*plan(*q),1,2.5-1.9*(q[0]-331)/78)
    L.add([at(mid(a,b,.5)),at(mid(d,c,.5))],'#fffdf6',.5)
    for t in(.33,.67): L.add([at(mid(a,d,t)),at(mid(b,c,t))],'#fffdf6',.5)
L.flush()
note('Head rails and figurehead')
RAILS=[((1262,125),(1280,139),(1305,143),(1335,140),(1355,130),(1372,117)),((1283,146),(1305,149),(1330,147),(1354,137),(1372,123)),((1284,155),(1305,156),(1330,153),(1356,143),(1371,130))]
for x,a,b in((1298,142,164),(1313,143,163),(1328,141,161),(1344,136,156),(1357,129,148)): L.add(head((x,a),(x,b)),BLACK,2); L.add(head((x,a),(x,b)),OCHRE,.8)
for r,w in zip(RAILS,(3,2.2,2.2)): L.add(curve(head(*r)),BLACK,w)
for r,w in zip(RAILS,(1.7,1,1)): L.add(curve(head(*r)),OCHRE,w)
for r in(((1274,166),(1300,166),(1330,161),(1352,151),(1366,140)),((1274,178),(1305,174),(1338,166),(1358,155),(1372,143))): L.add(curve(head(*r)),OCHRE,1.5)
L.flush()
# The plan shows a warrior's head and chest in a crested helmet, on carved scrolls.
carve([(1366,130),(1381,130),(1379,139),(1371,149),(1352,157),(1339,162),(1350,151),(1362,142)],OCHRE)
ink([(1345,157),(1358,150),(1368,142),(1374,134)],'#7a5a22',.7); ink([(1366,146),(1372,144),(1373,138),(1369,137)],'#7a5a22',.6)
carve([(1372,113),(1381,111),(1386,116),(1386.5,125),(1382,132),(1372,133),(1369,124)],'#d9ac55')
ink([(1374,114),(1375.5,122),(1374,131)],'#6f501d',1.2); ink([(1379,121),(1383,122),(1386,120)],'#8a6420',.5)
carve([(1376,112),(1376,103),(1384,101),(1387,107),(1384.5,111),(1381,114)],'#e3bd78')
carve([(1374,109),(1375,103),(1379,100),(1386,100.5),(1386.5,103),(1380,104.5),(1378,109)],'#8a6420')
carve([(1370.5,112),(1371,103),(1377,96.5),(1385,95),(1390,99),(1387,101),(1380,100),(1375,104),(1374,111)],RED)

note('Cathead and anchor')
spar((57.5,8.5,13.4),(59.5,14.5,15.4),.6,.55,BLACK,BLACK)
def off(x,z,o,dy=0,dz=0): return (x,half(x,z)+o+dy,z+dz)
IRON,IROND='#34322f','#161514'
ring=(58,14,12.6); crown=off(43.4,11.4,3)
arm=(.74,-.67); stock=(.67,.74)          # the stock is at right angles to the arms
def arms(s): return [(crown[0]+4.4*(t/6)**2,crown[1]+s*arm[0]*5*t/6,crown[2]+s*arm[1]*5*t/6) for t in range(7)]
def palm(s):
    a=arms(s); t,b=a[6],a[3]; m=lerp(b,t,.55)
    poly([(t[0]+.5,t[1],t[2]),(m[0]+1.1,m[1]+.3,m[2]+.3),(b[0]+.5,b[1],b[2]),(m[0]-.9,m[1]-.3,m[2]-.3)],'#3d3a36',' stroke="#6d675e" stroke-width=".5"')
L.add(arms(-1),IROND,2.6); L.flush(); palm(-1)
spar(ring,crown,.32,.48,IRON,IROND)
L.add(arms(1),IRON,2.8); L.add([crown,(crown[0]-.7,crown[1],crown[2])],IRON,3); L.flush(); palm(1)
c=lerp(ring,crown,.09); e=lambda k:(c[0],c[1]+k*stock[0]*5.2,c[2]+k*stock[1]*5.2)
for k in(-1,1): spar(e(0),e(k),.62,.36,'#8a5a30','#5a3819')
for k in(-.75,-.35,.35,.75): L.add([(e(k)[0]-.5,)+e(k)[1:],(e(k)[0]+.5,)+e(k)[1:]],IROND,.9)
L.flush(); a=P((ring[0]+.7,)+ring[1:]); out.append(f'<circle cx="{n(a[0])}" cy="{n(a[1])}" r="3.4" fill="none" stroke="{IRON}" stroke-width="1.2"/>')
L.add([(59.5,14.5,15.4),(ring[0]+.7,ring[1],ring[2]+.7)],INK,1.1)                      # hung from the cathead
L.add([off(45.6,12.6,1.2,0,2.4),off(45.6,11.6,3.4),off(45.6,10.4,.6)],'#b39a69',.9)          # and lashed to the side
L.flush()

def group(m,sails,yards):
    topshrouds(m,-1); L.flush(); maststick(m)
    shrouds(m,1); topshrouds(m,1); L.flush()
    for y in yards: yard(m,*y)
    for y in yards:    # lifts, behind the sails
        z,h=y[0],y[1]
        for s in(-1,1): L.add([yardarm(m,z,h*.97,s),m.at(min(z+h*.42,m.truck-1),1)],INK,.3)
    L.flush()
    for s in sails: square(m,**s)
note('Mizzen mast')
def spanker():
    sw=rad(11); d=(-cos(sw),sin(sw)); j=miz.at(24,-1); th=miz.at(43,-1)
    pk=(th[0]+d[0]*29,th[1]+d[1]*36,60); ce=(j[0]+d[0]*39,j[1]+d[1]*39,25)
    def f(u,v):
        a=lerp(th,(j[0],0,24),v); b=lerp(pk,ce,v); p=lerp(a,b,u); w=4.2*4*u*(1-u)*sin(math.pi*(.15+.7*v))
        return p[0],p[1]+w,p[2]+1.6*4*u*(1-u)*(v**4)
    sway(th,ce,outline(f),lambda:surface(f,10,7,flip=SF,extra=lambda u,v:.2*(1-u)-.36),.013,.005)
    spar(miz.at(43,0),(th[0]+d[0]*31.5,th[1]+d[1]*38,61.6),.5,.3); spar(miz.at(23,0),(j[0]+d[0]*43,j[1]+d[1]*43,24.2),.6,.4)
    for t in(.55,.98): L.add([miz.at(miz.cap,0),lerp(th,pk,t)],INK,.45)
    L.add([(ce[0]+2,ce[1],25.5),(-69,3,19.5)],INK,.5); L.add([(ce[0]+1,ce[1],25),miz.at(miz.cap)],INK,.35); L.flush()
    return pk
pk=spanker()
group(miz,[dict(zt=76,ht=15,zb=50,hb=21.5,depth=6,roach=4,cols=13,reefs=2),dict(zt=92,ht=10,zb=77.5,hb=14.5,depth=4,roach=1.8,cols=9),dict(zt=103,ht=6.6,zb=93.2,hb=9.6,depth=2.8,roach=1.2,cols=6,rows=5)],[(48,23,.5),(76.6,16.5,.42),(92.6,11,.3),(103.5,7.4,.22)])
note('Red Ensign, in the form used before 1801'); L.add([(pk[0],pk[1],pk[2]),(pk[0]+4,pk[1],26)],INK,.3); L.flush(); flag((pk[0]-.5,pk[1]+.6,pk[2]-1),25,13.5,ensign,1.3)
note('Main mast')
def stay(a,b,w=.8): L.add([lerp(a,b,i/8)[:2]+(lerp(a,b,i/8)[2]-1.2*sin(math.pi*i/8),) for i in range(9)],INK,w)
stay(miz.at(miz.top),main.at(20,-1)); stay(miz.at(miz.tmhead-6),main.at(main.top-1),.5); stay(miz.at(miz.tghead),main.at(main.cap),.4); L.flush()
group(main,[dict(zt=58.5,ht=34,zb=23,hb=35,depth=9,roach=4.5,cols=22,reefs=1),dict(zt=104,ht=25.5,zb=61.5,hb=34.5,depth=10,roach=6,cols=21,reefs=3),dict(zt=127,ht=17,zb=105.8,hb=24.5,depth=6,roach=2.6,cols=14),dict(zt=143,ht=11,zb=128.6,hb=16.3,depth=4,roach=1.6,cols=9,rows=5)],[(59.3,38,.8),(104.7,27.5,.6),(127.6,18.3,.4),(143.5,12,.28)])
def pennant(f,patch,add):
    q=lambda u0,u1,a,b,c,k=16: add([f(u0+(u1-u0)*i/k,.5+(a-.5)*(1-.85*(u0+(u1-u0)*i/k))) for i in range(k+1)]+[f(u1-(u1-u0)*i/k,.5+(b-.5)*(1-.85*(u1-(u1-u0)*i/k))) for i in range(k+1)],f'fill="{c}"')
    q(0,1,0,1,RED,24); q(0,.14,0,1,'#fffdf6',4); q(0,.14,.38,.62,RED,4)
flag((main.at(148)[0],0,148),46,2.6,pennant,1.6,time=3)
note('Fore mast')
stay(main.at(main.top),fore.at(19,2)); stay(main.at(main.tmhead-6),fore.at(fore.top-1),.6); stay(main.at(main.tghead),fore.at(fore.tmhead-6),.45); stay(main.at(main.truck-3),fore.at(fore.tghead),.35)
for z,h,to in((59,38,(-52,14,19)),(104.5,27,miz.at(miz.top)),(127.5,18,miz.at(miz.tmhead))):
    L.add([yardarm(main,z,h,1),to],INK,.35)
L.flush()
group(fore,[dict(zt=50.5,ht=28,zb=21.5,hb=28.5,depth=8,roach=4,cols=18,reefs=1),dict(zt=87.5,ht=20.5,zb=53.5,hb=28.5,depth=8.5,roach=5,cols=17,reefs=3),dict(zt=107,ht=13.7,zb=89.2,hb=19.6,depth=5,roach=2.2,cols=12),dict(zt=120,ht=8.8,zb=108.4,hb=13,depth=3.4,roach=1.4,cols=8,rows=5)],[(51.2,31,.7),(88.2,22.5,.52),(107.6,15,.36),(120.5,9.8,.25)])
for z,h,to in((51,31,main.at(main.top-2)),(88,22,main.at(main.cap)),(107.5,15,main.at(main.tmhead))):
    L.add([yardarm(fore,z,h,1),to],INK,.35)
for z,h,to in((23,28,(58,12,14)),(24.5,34.5,(18,15.5,12))):
    L.add([yardarm(fore if h==28 else main,z,h,1),to],INK,.45)
note('Stays and headsails'); st=lambda t:lerp(BS,CAPB,t)
stay(fore.at(fore.top),st(.62),1); stay(fore.at(fore.tmhead-6),st(1),.7); stay(fore.at(fore.tmhead-4),lerp(CAPB,JB,.62),.6); stay(fore.at(fore.tghead),JB,.5); L.flush()
triangle(lerp(st(1),fore.at(90),.05),lerp(st(1),fore.at(90),.80),(58,9,24),5)
j0=lerp(CAPB,JB,.62); triangle(lerp(j0,fore.at(92),.05),lerp(j0,fore.at(92),.86),(68,11,27.5),6)
triangle(lerp(JB,fore.at(111),.05),lerp(JB,fore.at(111),.72),(80,9,36),5,6)
for a,b in(((58,9,24),(50,13,15.5)),((68,11,27.5),(52,12.5,15.5)),((80,9,36),(54,12,15.5))): L.add([a,b],INK,.45)
L.flush()
finish(); ship=layers; layers=[]

# ---------- sea
def S(p): return cam(p)
note('Sea')
import random; R=random.Random(1799)
def wave(x,y,w,h,c,o):
    p=S((x,y,0)); X,Y=p; seen(X-w/2,Y-h*2); seen(X+w/2,Y+h*2); out.append(f'<path d="M{n(X-w/2)} {n(Y)}q{n(w*.25)}-{n(h)} {n(w*.5)}-{n(h*.35)}t{n(w*.5)} {n(h*.35)}q-{n(w*.3)} {n(h*.5)}-{n(w*.5)} {n(h*.35)}t-{n(w*.5)}-{n(h*.35)}z" fill="{c}" opacity="{o}"/>')
X0,X1=-430,440
Y0=n(S((0,-60,0))[1])
out.append('<defs><linearGradient id="s"><stop offset=".02" stop-color="#6d808b" stop-opacity="0"/><stop offset=".28" stop-color="#6d808b" stop-opacity=".55"/><stop offset=".72" stop-color="#6d808b" stop-opacity=".5"/><stop offset=".97" stop-color="#6d808b" stop-opacity="0"/></linearGradient><linearGradient id="v" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="m"><rect x="-430" y="'+Y0+'" width="870" height="92" fill="url(#v)"/></mask></defs>')
out.append(f'<rect x="{X0}" y="{Y0}" width="{X1-X0}" height="92" fill="url(#s)" mask="url(#m)"/>')
seen(X0,float(Y0)); seen(X1,float(Y0)+92); finish(); sea_back=layers; layers=[]; sea=[[] for _ in range(9)]     # three distances, each at three moments
for i in range(360):
    y=16+165*R.random()**1.05; X=R.gauss(0,150); e=max(0,1-(X/400)**2)*(1-(y-16)/190)
    if e<.12: continue
    x=8+(X/SCALE+y*sin(VIEW))/cos(VIEW); k=1+y/120
    wave(x,y,R.uniform(18,58)*k*.8,R.uniform(1.4,3.4)*k,R.choice(['#33485a','#46586b','#e9ebe4','#5d6f7c','#f6f4ea']),f'{.12+.5*e:.2f}'); sea[min(2,int((y-16)/38))*3+i%3].append(out.pop())
everything=bounds
for i,waves in enumerate(sea):
    far,moment=divmod(i,3); time=6; half_time=time*WAVE_FPS//2
    bounds=list(everything); out.extend(waves)
    finish('wave',style={'--x':f'{(3.6,5.6,8)[far]}%','animationDuration':f'{time}s','animationDelay':f'-{moment*time/3:.4g}s','animationTimingFunction':f'steps({half_time})'})
note('Foam along the waterline and at the bow')
def foam(lo,hi,c,o,x0=-64.6,x1=60.6,k=150):
    xs=[x0+(x1-x0)*i/k for i in range(k+1)]
    poly([(x,half(x,1)+.1,hi(x)) for x in xs]+[(x,half(x,1)+lo(x),-.2) for x in xs[::-1]],c,f' opacity="{o}"',cam)
bow=lambda x:max(0,(x-36)/24)**2
wob=lambda x:.35*sin(x*.9)+.25*sin(x*2.3+1)+.2*sin(x*.31)
foam(lambda x:5.5+2*wob(x*.7)+7*bow(x),lambda x:.3,'#c9d3d1',.75); finish('wash',style={'--x':'.9%','--y':'5%',**timing(1,2)})
foam(lambda x:2.6+1.5*wob(x)+5*bow(x),lambda x:.75+.6*wob(x)+2.6*bow(x),'#fffdf6',.95)
finish()
c=[(50,14,1.2),(54,11,2.2),(57,8,3.1),(60,4,3.8),(62.5,3,4),(64,5,3.1),(67,6,2.7),(66,8,1.7),(70,10,1),(68,13,.3),(63,16,-.2),(56,18,-.3),(48,18,-.2)]
poly(smooth(c),'#fffdf6','',cam)
poly(smooth([(52,15,.5),(58,10,1.6),(62,7,2.1),(63,9,1.2),(59,14,.3)]),'#c9d3d1',' opacity=".8"',cam)
finish('spray',style=timing(0,2.25))
poly(smooth([(-64,9,.9),(-71,8,.6),(-84,7,.1),(-104,9,-.2),(-88,15,-.5),(-66,17,-.5),(-62,14,-.2)]),'#fffdf6',' opacity=".7"',cam)
finish(); layers=sea_back+ship+layers

# ---------- output
body=['<defs><linearGradient id="b" x1="0" y1=".1" x2="1" y2=".9"><stop offset=".25" stop-color="#8a7448" stop-opacity="0"/><stop offset="1" stop-color="#8a7448" stop-opacity=".55"/></linearGradient></defs>']
spec=[]; bottom=0; widest=0
def place(name,box,items):
    global bottom,widest
    x,y,w,h=box; widest=max(widest,w)
    body.append(f'<view id="{name}" viewBox="0 {bottom} {w} {h}"/><g transform="translate({-x} {bottom-y})">'+'\n'.join(items)+'</g>'); bottom+=h+20
pc=lambda v,of:f'{100*v/of:.3f}%'
for i,l in enumerate(layers):
    x,y,w,h=l['box']; style={'left':pc(x-W0,W),'top':pc(y-H0,H),'width':pc(w,W),'height':pc(h,H),**l.get('style',{})}
    if 'origin' in l: style['transformOrigin']=f"{pc(l['origin'][0]-x,w)} {pc(l['origin'][1]-y,h)}"
    item={'id':f'l{i}','motion':l['motion'],'style':style}
    place(f'l{i}',(x,y,w*l.get('frames',1),h),l['body'])
    if 'shade' in l: item['shade']=f's{i}'; place(f's{i}',l['box'],[l['shade']])
    spec.append(item)
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {widest} {bottom}" stroke-linejoin="round" stroke-linecap="round">\n'+'\n'.join(body)+'\n</svg>\n'
open(sys.argv[1]+'.svg','w').write(svg); json.dump(spec,open(sys.argv[1]+'.json','w'),indent=2); open(sys.argv[1]+'.json','a').write('\n')
print(len(svg)//1024,'KB in',len(spec),'layers')
