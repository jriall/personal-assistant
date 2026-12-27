"""What the ship illustrations have in common: a simple 3D model drawn as an SVG in layers.

Units are feet. x is forward, y is to starboard (towards the viewer), z is up from
the water. Call setup() first. layers.py explains the layers: sails, flags, waves and foam
get their own, and everything drawn between them shares one. Shapes are drawn in order, from far to near. The
light and the way sails are shaded follow draw-hms-surprise.py."""
import math, random
from math import sin, cos, radians as rad
import layers
from layers import FPS, out, seen, finish, note, sway, flutter, stream, slide, spray
INK,BLACK,CREAM,GOLD='#3a332a','#1e1d1d','#fffdf6','#d9a441'
PINE,JET=('#c08d49','#80581f'),('#34302c','#171615')
WHITE=('#f3efe4','#b9b3a4')
class C: pass      # the camera and wind, set by setup()
def setup(view,heel,dist,eye,scale,mid,brace,frame,wind=(.995,.1),lift=0):
    '''lift raises the ship, whose heights then start that far above the water.'''
    C.view,C.heel,C.dist,C.eye,C.scale,C.mid,C.brace,C.frame,C.wind,C.lift=rad(view),rad(heel),dist,eye,scale,mid,rad(brace),frame,wind,lift
    layers.setup(frame,P,path)

# ---------- projection
def heel(p): x,y,z=p[0],p[1],p[2]+C.lift; return x, y*cos(C.heel)+z*sin(C.heel), z*cos(C.heel)-y*sin(C.heel)
def plan(x,y): return (x-C.mid)*cos(C.view)-y*sin(C.view), (x-C.mid)*sin(C.view)+y*cos(C.view)
def ground(r,d,z=0):
    '''A point given by how far it is to the right, and how far towards the viewer.'''
    k=C.dist/(C.dist-d)*C.scale; return seen(r*k, -(z-C.eye)*k-C.eye*C.scale)
def cam(p): return ground(*plan(p[0],p[1]),p[2])
def P(p): return cam(heel(p))
def flat(p): return seen(*p)
def horizon(): return -C.eye*C.scale
def level(d): return C.eye*C.scale*(C.dist/(C.dist-d)-1)

# ---------- drawing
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
def poly(pts,fill,extra='',proj=P): out.append(f'<path d="{path(pts,True,proj)}" fill="{fill}"{" "+extra if extra else ""}/>')
class Lines:
    '''Collects lines of the same colour and width into one path.'''
    def __init__(s): s.g={}
    def add(s,pts,color,w,proj=P): s.g.setdefault((color,w),[]).append(path(pts,False,proj))
    def flush(s):
        for (c,w),d in s.g.items(): out.append(f'<path d="{"".join(d)}" fill="none" stroke="{c}" stroke-width="{w}"/>')
        s.g={}
L=Lines()
def group(name): L.flush(); note(name)
def dot(p,r,c,extra='',proj=P): a=proj(p); out.append(f'<circle cx="{n(a[0])}" cy="{n(a[1])}" r="{r}" fill="{c}"{" "+extra if extra else ""}/>')
def save(file): L.flush(); layers.save(file)

# ---------- shapes
def lerp(a,b,t): return tuple(p+(q-p)*t for p,q in zip(a,b))
def clamp(v,a=0,b=1): return max(a,min(b,v))
def mix(a,b,t):
    t=clamp(t); A=[int(a[i:i+2],16) for i in(1,3,5)]; B=[int(b[i:i+2],16) for i in(1,3,5)]
    return '#'+''.join(f'{round(p+(q-p)*t):02x}' for p,q in zip(A,B))
def curve(p,k=6):      # smooth, and through every point
    q=[p[0]]+list(p)+[p[-1]]; r=[]
    for a,b,c,d in zip(q,q[1:],q[2:],q[3:]):
        for i in range(k):
            t=i/k; r.append(tuple(.5*(2*B+(C-A)*t+(2*A-5*B+4*C-D)*t*t+(3*B-A-3*C+D)*t**3) for A,B,C,D in zip(a,b,c,d)))
    return r+[p[-1]]
def smooth(p,times=3):
    for _ in range(times): p=[q for i in range(len(p)) for q in(lerp(p[i],p[(i+1)%len(p)],.25),lerp(p[i],p[(i+1)%len(p)],.75))]
    return p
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

class Hull:
    '''half(x, z) is half the width; stern(z) and bow(z) are where the hull ends at each height.'''
    def __init__(h,half,stern,bow): h.half,h.stern,h.bow=half,stern,bow
    def side(h,x,z,s=1,off=0): return (x,s*(h.half(x,z)+off),z)
    def edge(h,zf,x0=-999,x1=999,s=1,off=0,k=80):
        '''A line along the side, from stern to bow unless told otherwise. On the far side, x0=None or x1=None
        stops it where a round bow turns: beyond that the outside shows, and before it the inside.'''
        outside,inside=x0 is None,x1 is None; x0=-999 if outside else x0; x1=999 if inside else x1
        f=zf if callable(zf) else lambda x:zf
        a,b=h.stern(6),h.bow(6); ends=x0<-900,x1>900; k=k*3 if outside or inside else k; x0,x1=max(x0,a),min(x1,b)
        for _ in range(6): x0,x1=h.stern(f(x0)) if ends[0] else max(x0,h.stern(f(x0))),h.bow(f(x1)) if ends[1] else min(x1,h.bow(f(x1)))
        r=[]
        for i in range(k+1):      # closer together at the ends, where it curves most
            t=i/k; t=.5-.5*cos(math.pi*t) if all(ends) else 1-(1-t)**1.7 if ends[1] else t**1.7 if ends[0] else t
            x=x0+(x1-x0)*t; r.append(h.side(x,f(x),s,off))
        if ends[0] and s>0: r=r[min(range(k//2),key=lambda i:P(r[i])[0]):]      # a round stern turns out of sight
        if outside or inside: i=max(range(len(r)//2,len(r)),key=lambda i:P(r[i])[0]); r=r[i:] if outside else r[:i+1]
        return r
    def band(h,z0,z1,color,s=1,x0=-999,x1=999,off=0,extra='',slices=1):
        '''Use slices for a tall band that reaches an end which curves in as it goes down.'''
        f,g=(z if callable(z) else lambda x,z=z:z for z in(z0,z1)); cut=lambda t:lambda x:f(x)+(g(x)-f(x))*t
        E=[h.edge(cut(i/slices),x0,x1,s,off) for i in range(slices+1)]
        if slices>1 and not extra: extra=f'stroke="{color}" stroke-width=".6"'
        out.append(f'<path d="{"".join(path(a+b[::-1]) for a,b in zip(E,E[1:]))}" fill="{color}"{" "+extra if extra else ""}/>')
    def deck(h,f,x0,x1,color): poly(h.edge(f,x0,x1)+h.edge(f,x0,x1,-1)[::-1],color)
    def box(h,x,z,w,t,color,off=0,extra=''): poly([h.side(x+i*w/2,z+j*t/2,1,off) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))],color,extra)
def slab(x0,x1,y0,y1,z0,z1,top,near,front,extra=''):
    '''A box, showing its top, its side towards the viewer and its front.'''
    poly([(x0,y1,z0),(x1,y1,z0),(x1,y1,z1),(x0,y1,z1)],near,extra); poly([(x1,y0,z0),(x1,y1,z0),(x1,y1,z1),(x1,y0,z1)],front,extra)
    poly([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],top,extra)

# ---------- spars and masts
def spar(a,b,r0,r1,color,dark):
    A,B=P(a),P(b); dx,dy=B[0]-A[0],B[1]-A[1]; l=math.hypot(dx,dy) or 1; nx,ny=-dy/l,dx/l
    if ny<0 or (abs(ny)<.05 and nx<0): nx,ny=-nx,-ny
    r0*=C.scale; r1*=C.scale
    q=lambda p,r:(p[0]+nx*r,p[1]+ny*r)
    poly([q(A,-r0),q(B,-r1),q(B,r1),q(A,r0)],color,proj=flat); poly([q(A,r0*.15),q(B,r1*.15),q(B,r1),q(A,r0)],dark,proj=flat)
class Mast:
    def __init__(m,x,rake,deck): m.x,m.slope,m.deck=x,math.tan(rad(rake)),deck
    def at(m,z,dx=0,y=0): return (m.x-(z-m.deck)*m.slope+dx,y,z)
    def part(m,z0,z1,r0,r1,color,dx=0): spar(m.at(z0,dx),m.at(z1,dx),r0,r1,*color)
    def arm(m,z,h,s,fwd=2): c=m.at(z,fwd); return (c[0]-s*sin(C.brace)*h,c[1]+s*cos(C.brace)*h,z)
    def yard(m,z,h,r,color=JET,fwd=2):
        for s in(-1,1): spar(m.at(z,fwd),m.arm(z,h,s,fwd),r,r*.45,*color)
def rope(a,b,w=.8,sag=0,color=INK): L.add([(lambda p:(p[0],p[1],p[2]-sag*4*(i/8)*(1-i/8)))(lerp(a,b,i/8)) for i in range(9)] if sag else [a,b],color,w)
def shrouds(feet,head,color,w=.7,rungs=0,start=.1,rung=.3,clear=0,stop=.95):
    '''Ropes from the side to the mast, with ratlines. clear hides feet that are behind the far bulwark.'''
    for p in feet: L.add([lerp(p,head,clear),head],color,w)
    for j in range(rungs):
        t=start+(stop-start)*j/rungs; L.add([lerp(p,head,t) for p in feet],color,rung)

def masting(m,heights,k,base,low,doubling,upper,pole):
    '''heights: the top (a platform), the cap, the topmast head, the topgallant mast head and the truck. k is the size.'''
    top,cap,tm,tg,truck=heights
    m.part(base,top-3,1.02*k,.86*k,low); m.part(top-3,cap,.86*k,.7*k,doubling)
    m.part(cap-10.5,tm,.62*k,.42*k,upper,1.2*k)
    if tg>tm: m.part(tm-3,tg,.42*k,.3*k,upper,1.9*k)
    m.part(max(tm,tg)-.5,truck,.27*k,.12*k,pole,1.9*k if tg>tm else 1.2*k)
    r=4.4*k; poly([m.at(top,-3.4*k,-r),m.at(top,2.6*k,-r*.8),m.at(top,2.6*k,r*.8),m.at(top,-3.4*k,r)],BLACK); L.add([m.at(top+.3,-3.4*k,r),m.at(top+.3,2.6*k,r*.8),m.at(top+.3,2.6*k,-r*.8)],'#5a554f',1)
    for y in(-1,1): L.add([m.at(top-3.6*k,.4,y*.7),m.at(top,.2,y*r*.8)],BLACK,1.4)
    m.part(cap-.5,cap+.5,1.1*k,1.1*k,JET,.6*k); L.flush()
def rigging(m,heights,feet,backstays,s,k=1,rungs=22,lower=24):
    '''The shrouds and backstays on one side; s is 1 for the side towards the viewer.'''
    top,cap,tm,tg,_=heights; c=INK if s>0 else '#7c7362'; w=(.9,.6)[s<0]
    shrouds(feet,m.at(top-.5,-.2,s*.8),c,w,lower,.12 if s>0 else .2,.35,0 if s>0 else .06)
    shrouds([m.at(top+.3,-dx*k,s*4.3*k) for dx in(.2,1.8,3.4)],m.at(tm-1,-.2),c,w*.7,rungs,.04,.3)
    for p,z in zip(backstays,(tm,tg-1,tg-1)): L.add([lerp(p,m.at(z),0 if s>0 else .06),m.at(z)],c,w*.75)
    L.flush()

# ---------- sails
LIGHT=(.66,.12,.74)
CL,CM,CD='#fffdf6','#ece0c4','#a8946b'
def shade(a,b,c,d,flip,extra):  # few steps, to keep the file small
    step=lambda t:round(clamp(t)*16)/16
    u=[c[i]-a[i] for i in range(3)]; v=[d[i]-b[i] for i in range(3)]
    N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; l=math.sqrt(sum(k*k for k in N)) or 1
    k=flip*sum(p*q for p,q in zip(N,LIGHT))/l-extra
    return mix(CM,CL,step((k-.5)/.38)) if k>.5 else mix(CD,CM,step((k+.25)/.75))
def surface(f,cols,rows,flip=-1,extra=lambda u,v:0,seams=True):
    G=[[f(i/cols,j/rows) for i in range(cols+1)] for j in range(rows+1)]
    rim=G[0]+[r[-1] for r in G[1:]]+G[-1][::-1][1:]+[r[0] for r in G[::-1][1:]]
    L.flush(); poly(rim,CM); cells={}
    for j in range(rows):
        for i in range(cols):
            q=(G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i])
            cells.setdefault(shade(*q,flip,extra((i+.5)/cols,(j+.5)/rows)),[]).append(path(q))
    for c,d in cells.items(): out.append(f'<path d="{"".join(d)}" fill="{c}" stroke="{c}" stroke-width=".4"/>')
    if seams:
        for i in range(1,cols): L.add([G[j][i] for j in range(rows+1)],'#b7a47c',.35)
    L.flush(); out.append(f'<path d="{path(rim)}" fill="none" stroke="#7d6b48" stroke-width=".8"/>')
def square(m,zt,ht,zb,hb,depth,roach,cols,rows=7,reefs=0,shadow=.35,fwd=2.6,drop=.4):
    c0=m.at(zt,fwd); c1=m.at(zb,fwd); d=(-sin(C.brace),cos(C.brace)); nrm=(cos(C.brace),sin(C.brace))
    def f(u,v):
        s=2*u-1; h=(ht+(hb-ht)*v)*(1-.05*sin(math.pi*v))      # hollow leeches
        z=zt+(zb-zt)*v+roach*(1-s*s)*v**3                     # arched foot
        belly=depth*(1-abs(s)**2.3)*(sin(math.pi*min(1,v*.62+.03)))+depth*.25*v
        cx=c0[0]+(c1[0]-c0[0])*v
        return cx+d[0]*h*s+nrm[0]*belly, d[1]*h*s+nrm[1]*belly, z-drop*(v<.01)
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
        return p[0]+.35*w,p[1]+w+.15*depth*sin(math.pi*v)*(1-u),p[2]-.3*depth*4*u*(1-u)*max(0,v-.75)*3
    L.flush(); sway(tack,head,outline(f),lambda:surface(f,cols,rows,extra=lambda u,v:.3*u-.42),.024,.012)
def quad(throat,peak,clew,tack,depth,cols=12,rows=8,foot=.4):
    '''A gaff sail, or a staysail with four corners.'''
    def f(u,v):
        p=lerp(lerp(throat,tack,v),lerp(peak,clew,v),u); w=depth*4*u*(1-u)*sin(math.pi*(.15+.7*v))
        return p[0],p[1]+w,p[2]+foot*depth*4*u*(1-u)*v**4
    L.flush(); sway(throat,clew,outline(f),lambda:surface(f,cols,rows,extra=lambda u,v:.2*(1-u)-.36),.013,.005)

# ---------- flags
RED,NAVY='#b5382c','#2f4560'
def flag(at,length,hoist,cells,amp=1.0,droop=.22,time=2.5):
    L.flush(); flutter(lambda phase:moment(phase,at,length,hoist,cells,amp,droop),time)
def moment(phase,at,length,hoist,cells,amp,droop,cols=12):
    wx,wy=C.wind
    def f(u,v):
        w=amp*sin(u*8.5+.6-phase)*u**.6
        return at[0]+wx*length*u-wy*w, at[1]+wy*length*u+wx*w, at[2]-hoist*v-u*u*hoist*droop
    def patch(u0,u1,v0,v1,color,k=5): poly([f(u0+(u1-u0)*i/k,v0) for i in range(k+1)]+[f(u1-(u1-u0)*i/k,v1) for i in range(k+1)],color)
    def stripe(a,b,w,c): (u0,v0),(u1,v1)=a,b; poly([f(u0,v0),f(u0+w,v0),f(u1,v1),f(u1-w,v1)],c)
    cells(patch,stripe)
    for i in range(cols):
        k=max(0,-cos((i+.5)/cols*8.5+.6-phase))*.2
        if k>.01: poly([f(i/cols,0),f((i+1)/cols,0),f((i+1)/cols,1),f(i/cols,1)],BLACK,f'opacity="{k:.2f}"')
    L.add([f(i/14,0) for i in range(15)]+[f(1-i/14,1) for i in range(15)]+[f(0,0)],INK,.5); L.flush()
def union(patch,stripe,U=.5,V=.5,patrick=True):
    '''The Union in the corner; without St Patrick's cross before 1801.'''
    patch(0,U,0,V,NAVY); diagonals=((0,0),(U,V)),((0,V),(U,0)); t=U/.46
    for a,b in diagonals: stripe(a,b,.06*t,CREAM)
    if patrick:
        for a,b in diagonals: stripe(a,b,.022*t,RED)
    v=V/.43; patch(U/2-.055*t,U/2+.055*t,0,V,CREAM); patch(0,U,V/2-.07*v,V/2+.07*v,CREAM)
    patch(U/2-.032*t,U/2+.032*t,0,V,RED); patch(0,U,V/2-.042*v,V/2+.042*v,RED)
def ensign(field,patrick=True):
    def cells(patch,stripe): patch(0,1,0,1,field,14); union(patch,stripe,.5,.5,patrick)
    return cells

# ---------- sea
def backdrop(color='#6d808b',far=-150,strength=.55):
    '''Water that fades out at every edge of the picture.'''
    X,Y,W,H=C.frame; y=n(level(far)); h=n(Y+H-float(y)); seen(X,float(y)); seen(X+W,Y+H)
    out.append(f'<defs><linearGradient id="s"><stop offset=".02" stop-color="{color}" stop-opacity="0"/><stop offset=".2" stop-color="{color}" stop-opacity="{strength}"/><stop offset=".8" stop-color="{color}" stop-opacity="{strength}"/><stop offset=".98" stop-color="{color}" stop-opacity="0"/></linearGradient><linearGradient id="v" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="m"><rect x="{X}" y="{y}" width="{W}" height="{h}" fill="url(#v)"/></mask></defs><rect x="{X}" y="{y}" width="{W}" height="{h}" fill="url(#s)" mask="url(#m)"/>')
def waves(R,count,spread,colors,far=-135,near=240,center=20,size=1,height=1,strength=1,moving=True):
    '''Draw these before the ship, which then hides the ones behind her as they pass.'''
    X0,Y0,W,H=C.frame; depth=near-far; sea=[[] for _ in range(9)]; L.flush(); finish()
    for i in range(count):
        d=far+depth*R.random(); X=R.gauss(center,spread*.45); k=C.dist/(C.dist-d); Y=level(d); w=R.uniform(18,62)*k*size; h=R.uniform(2,4.6)*k*height; c=R.choice(colors)
        e=max(0,1-((X-center-20)/spread)**2)*min(1,(d-far+15)/(depth*.16))*clamp((Y0+H-Y)/(H*.13))
        if e<.12: continue
        seen(X-w/2,Y-h*2); seen(X+w/2,Y+h*2); sea[int((d-far)/depth*3)*3+i%3].append(f'<path d="M{n(X-w/2)} {n(Y)}q{n(w*.25)}-{n(h)} {n(w*.5)}-{n(h*.35)}t{n(w*.5)} {n(h*.35)}q-{n(w*.3)} {n(h*.5)}-{n(w*.5)} {n(h*.35)}t-{n(w*.5)}-{n(h*.35)}z" fill="{c}" opacity="{min(1,(.12+.5*e)*strength):.2f}"/>')
    if moving: stream(sea)
    else: out.extend(w for waves in sea for w in waves); finish()
def foam(hull,lo,hi,c,o,x0,x1,k=190):
    xs=[x0+(x1-x0)*i/k for i in range(k+1)]
    poly([(x,hull.half(x,1)+.1,hi(x)) for x in xs]+[(x,hull.half(x,1)+lo(x),-.2) for x in xs[::-1]],c,f'opacity="{o}"',cam)
def wobble(x): return .35*sin(x*.8)+.25*sin(x*2.1+1)+.2*sin(x*.29)
