"""Cuts a ship into layers that the web app can move.

A browser redraws a whole SVG for every frame of an animation inside it, which is
slow. Moving finished layers is cheap. The SVG holds the layers one above another,
and the JSON says where each belongs. apps/web/src/components/ship.tsx puts them
together, and ship.module.css moves them.

Call setup() first. Add shapes to out and tell seen() where they are, then call
finish() to end a layer."""
import json, math
FPS,WAVE_FPS=12,16
WIDTH=448      # pixels across the drawing in the web app
out=[]; bounds=[]; done=[]
class S: pass
def setup(frame,project,path):
    '''frame is x, y, width and height. project and path turn points of the model into points and paths of the drawing.'''
    S.frame,S.project,S.path,S.sails=frame,project,path,0
    # Flags need a whole number of pixels for each frame, or they would shimmer.
    S.step=frame[2]//math.gcd(frame[2],WIDTH)
    assert S.step<50,'choose a width that has more factors in common with 448'
    for a in(out,bounds,done): a.clear()
def seen(x,y): bounds.append((x,y)); return x,y
def note(t): out.append(f'<!-- {t} -->')
def extent(pad=7):
    X,Y,W,H=S.frame; xs,ys=zip(*bounds)
    x0,y0,x1,y1=max(X,min(xs)-pad),max(Y,min(ys)-pad),min(X+W,max(xs)+pad),min(Y+H,max(ys)+pad)
    return math.floor(x0),math.floor(y0),math.ceil(x1)-math.floor(x0),math.ceil(y1)-math.floor(y0)
def finish(motion='still',box=None,**extra):
    '''Ends the current layer. Its box is around everything seen.'''
    if any(not o.startswith('<!--') for o in out):
        Y,H=S.frame[1],S.frame[3]; clip=any(not Y-10<y<Y+H+10 for _,y in bounds)      # or it could show in the layer above or below
        done.append(dict(motion=motion,box=box or extent(),body=list(out),clip=clip,**extra))
    out.clear(); bounds.clear()

# ---------- motions, each named after its class in ship.module.css
def ticks(t): return round(t*FPS)/FPS
def timing(i,base):
    t=ticks(base+(i*.37)%1.5)
    return {'animationDuration':f'{t:.4g}s','animationDelay':f'-{ticks(i*1.3%5):.4g}s','animationTimingFunction':f'steps({round(t*FPS)})'}
def sway(a,b,rim,draw,out_=.021,along=.034):
    """Draws a sail that breathes, keeping the edge from a to b where it is."""
    finish(); draw()
    A,B=S.project(a),S.project(b); dx,dy=B[0]-A[0],B[1]-A[1]; l=math.hypot(dx,dy); t=(dx/l,dy/l); m=(-t[1],t[0])
    def matrix(k):
        w=[k*(out_*m[i]+along*t[i]) for i in(0,1)]
        return 'matrix('+','.join(f'{v:.4f}' for v in(1+w[0]*m[0],w[1]*m[0],w[0]*m[1],1+w[1]*m[1],0,0))+')'
    S.sails+=1
    finish('sail',origin=A,style={'--a':matrix(-1),'--b':matrix(1),**timing(S.sails,3.4)},
        shade=f'<path d="{S.path(rim)}" fill="url(#b)"/>')
def flutter(draw,time=2.5):
    '''Draws a flag at each moment of a wave, side by side. draw(phase) draws one.'''
    finish(); frames=round(time*WAVE_FPS); steps=[]
    for i in range(frames): draw(2*math.pi*i/frames); steps.append(''.join(out)); out.clear()
    xs,ys=zip(*bounds); x0,y0=math.floor(min(xs))-2,math.floor(min(ys))-2; w,h=math.ceil(max(xs))+2-x0,math.ceil(max(ys))+2-y0
    w=math.ceil(w/S.step)*S.step
    out.extend(f'<g transform="translate({i*w})">{s}</g>' for i,s in enumerate(steps))
    finish('flag',(x0,y0,w,h),frames=frames,style={'--frames':frames,'animationDuration':f'{time}s','animationTimingFunction':f'steps({frames})'})
def stream(sea,time=6):
    '''Waves at three distances, each in three sets that take turns. All share the bounds seen so far.'''
    everything=list(bounds); half_time=time*WAVE_FPS//2
    for i,waves in enumerate(sea):
        far,moment=divmod(i,3); bounds[:]=everything; out.extend(waves)
        finish('wave',style={'--x':f'{(3.6,5.6,8)[far]}%','animationDuration':f'{time}s','animationDelay':f'-{moment*time/3:.4g}s','animationTimingFunction':f'steps({half_time})'})
def slide(x=None,y=None):
    '''Ends a layer of foam that slides to and fro along the hull, by default as far on every ship.'''
    if x is None: _,_,w,h=extent(); W=S.frame[2]; x,y=f'{.55*W/w:.2f}%',f'{.3*W/h:.2f}%'
    finish('wash',style={'--x':x,'--y':y,**timing(1,2)})
def spray():
    '''Ends a layer of foam that rises and falls at the bow.'''
    finish('spray',style=timing(0,2.25))

# ---------- output
def save(file):
    '''Writes file.svg and file.json.'''
    finish(); X,Y,W,H=S.frame; spec=[]; bottom=widest=0
    body=['<defs><linearGradient id="b" x1="0" y1=".1" x2="1" y2=".9"><stop offset=".25" stop-color="#8a7448" stop-opacity="0"/><stop offset="1" stop-color="#8a7448" stop-opacity=".55"/></linearGradient></defs>']
    def place(name,box,items,clip=False):
        nonlocal bottom,widest
        x,y,w,h=box; widest=max(widest,w); body.append(f'<view id="{name}" viewBox="0 {bottom} {w} {h}"/>')
        a,b=(f'<svg y="{bottom}" width="{w}" height="{h}" viewBox="{x} {y} {w} {h}">','</svg>') if clip else (f'<g transform="translate({-x} {bottom-y})">','</g>')
        body[-1]+=a+'\n'.join(items)+b; bottom+=h+20
    pc=lambda v,of:f'{100*v/of:.3f}%'
    for i,l in enumerate(done):
        x,y,w,h=l['box']; style={'left':pc(x-X,W),'top':pc(y-Y,H),'width':pc(w,W),'height':pc(h,H),**l.get('style',{})}
        if 'origin' in l: style['transformOrigin']=f"{pc(l['origin'][0]-x,w)} {pc(l['origin'][1]-y,h)}"
        item={'id':f'l{i}','motion':l['motion'],'style':style}
        place(f'l{i}',(x,y,w*l.get('frames',1),h),l['body'],l['clip'] and 'frames' not in l)
        if 'shade' in l: item['shade']=f's{i}'; place(f's{i}',l['box'],[l['shade']])
        spec.append(item)
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {widest} {bottom}" stroke-linejoin="round" stroke-linecap="round">\n'+'\n'.join(body)+'\n</svg>\n'
    with open(file+'.svg','w') as f: f.write(svg)
    with open(file+'.json','w') as f: json.dump({'width':W,'height':H,'layers':spec},f,indent=2); f.write('\n')
    print(file.split('/')[-1],len(svg)//1024,'KB in',len(spec),"layers")
