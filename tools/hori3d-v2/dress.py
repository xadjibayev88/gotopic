"""HT2 qatlamlari -> ilova: dress/<libos>.webp (atlas) + .json, afishalar dress/<libos>_<klip>.webp. python dress.py OUT"""
import sys,os,json,glob
import numpy as np
from PIL import Image,ImageDraw,ImageChops
OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True);W,H,S=480,540,1.5
MAP=dict(salom='greeting',xursand='happy',hayajon='excited',oylash='thinking',idle='idle',kozqis='wink',xafa='sad',hayrat='surprised',uyqu='sleeping',tingla='listening',gapir='speaking',kubok='victory',dars='reading',dalda='motivation',galaba='levelUp',yur='walk')
PEAK=dict(salom=.95,xursand=.36,hayajon=.9,oylash=1.0,kozqis=.8,xafa=1.4,hayrat=.42,dalda=1.1,uyqu=1.,tingla=.3,gapir=.85,galaba=.42,dars=.6,kubok=1.1,idle=.3,yur=.25)
T=dict(hanbok='#F07FB6',uniform='#2F3775',graduation='#33285F',detective='#B98C55',space='#DAD5F2',winter='#3E8DEB',summer='#22B8A6',champion='#F2A91B',royal='#8E1F4F',newyear=None)
SKIP={('uyqu',o,0) for o in T}|{('tingla','winter',1),('tingla','space',1)}|{('galaba',o,1) for o in T}   # quloqchin va daraja toji klipning o'zida bor
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def tint(a,hexc):
    c=a[...,:3]*a[...,3:];al=a[...,3:];hi=c.max(-1);lo=c.min(-1);s=(hi-lo)/np.maximum(hi,.02);m=ss(.42,.62,s)*(c[...,2]>=c[...,1])*(c[...,2]>=c[...,0])*ss(0,.05,c[...,0]-c[...,1]+.03);k=np.array([int(hexc[i:i+2],16)/255 for i in(1,3,5)]);l=(c@np.array([.35,.25,.40]))/.36
    c=c*(1-m[...,None])+np.minimum(k*l[...,None],al)*m[...,None];return np.concatenate([c/np.maximum(al,1e-4),al],-1).clip(0,1)
base={}
HD=json.load(open('HT2/hands.json')) if os.path.exists('HT2/hands.json') else {}
def cuts(n,o,q,k,box):
    """Bo'yindagi buyum ustiga tushgan panja/buyum siluetlari (kadr px)."""
    A=np.array(q['m'][k]).reshape(2,3);c=np.array([[x/S,y/S,1] for x in box[0::2] for y in box[1::2]])@A.T;lo,hi=c.min(0),c.max(0)
    return [p for p in HD.get(n,[[]]*999)[k] if (np.max(p,0)>lo).all() and (np.min(p,0)<hi).all()]
def frame(n,k):
    if (n,k) not in base:
        fs=sorted(f for f in glob.glob(f'R/{n}/[0-9]*.png') if 'tmp' not in f);base[n,k]=np.asarray(Image.open(fs[k]).convert('RGBA').resize((W,H),Image.LANCZOS)).astype('f4')/255
    return base[n,k]
def layers(n,o):
    J=json.load(open(f'HT2/{n}.json'))
    for L in(0,1):
        q=J.get(f'{n}_{o}_{L}')
        if q and (n,o,L) not in SKIP:yield L,q,Image.open(f'HT2/{n}_{o}_{L}.png').convert('RGBA')
def masked(im,C):
    if not C:return im
    m=Image.new('L',(W*3,H*3),255);d=ImageDraw.Draw(m)
    for p in C:d.polygon([(x*3,y*3) for x,y in p],fill=0)
    im.putalpha(ImageChops.multiply(im.getchannel('A'),m.resize((W,H),Image.BOX)));return im
def comp(n,o,k):
    a=frame(n,k);a=tint(a,T[o]) if T[o] else a;b=Image.fromarray((a*255+.5).astype('u1'))
    for L,q,s in layers(n,o):A=np.r_[np.array(q['m'][k]).reshape(2,3),[[0,0,1]]]@np.diag([1/S,1/S,1]);lay_=s.transform((W,H),Image.AFFINE,np.linalg.inv(A)[:2].ravel(),Image.BICUBIC);C=cuts(n,o,q,k,s.getchannel('A').getbbox()) if L==0 else [];b.alpha_composite(masked(lay_,C))
    return b
if __name__=='__main__':
    names=[n for n in MAP if os.path.exists(f'HT2/{n}.json')]
    for o in T:
        cells=[]
        for n in names:
            for L,q,s in layers(n,o):
                b=s.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox()
                if b:cells.append((n,q,s.crop(b),b,[cuts(n,o,q,k,b) for k in range(len(q['m']))] if L==0 else None))
            comp(n,o,int(PEAK[n]*24)).resize((360,405),Image.LANCZOS).save(f'{OUT}/{o}_{MAP[n]}.webp',quality=82,method=6,alpha_quality=90)
        cells.sort(key=lambda c:-c[2].height);AW=1024;x=y=h=0;pos=[]
        for c in cells:
            w,hh=c[2].size
            if x+w+2>AW:x=0;y+=h+2;h=0
            pos.append((x,y));x+=w+2;h=max(h,hh)
        A=Image.new('RGBA',(AW,y+h));J={}
        for (n,q,im,b,C),(x,y) in zip(cells,pos):A.paste(im,(x,y));J.setdefault(MAP[n],[]).append(dict(r=[x,y,im.width,im.height],o=[round(b[0]/S,2),round(b[1]/S,2)],m=[[round(v,3) if i%3<2 else round(v,1) for i,v in enumerate(r)] for r in q['m']],**(dict(c=[[sum(p,[]) for p in f] for f in C]) if C and any(C) else {})))
        A.save(f'{OUT}/{o}.webp',quality=86,method=6,alpha_quality=92);json.dump(J,open(f'{OUT}/{o}.json','w'),separators=(',',':'));print(o,A.size,os.path.getsize(f'{OUT}/{o}.webp')//1024,os.path.getsize(f'{OUT}/{o}.json')//1024,flush=True)
