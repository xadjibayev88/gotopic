"""Yangi kliplarning og'iz atlasi va libos qatlamlarini ilovaga qo'shadi (eski kliplar o'zgarmaydi).
python addfiles.py mouth M <src/mascot> | python addfiles.py dress <src/mascot> | python addfiles.py mood <src/mascot> (suhbat tuyg'ulari: alohida varaq <libos>.mood.*)"""
import sys,os,json
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
import dress as D
NEW=dict(suhbat='talk',ustoz='talkStrict',mehr='talkSoft',hazil='talkFun',bezori='talkCool',diqqat='attentive',zarba='hit',zarba2='hitHard',nokaut='knockout')
TALK=dict(shod='talkHappy',qiziq='talkCurious',hayron='talkSurprised',gurur='talkProud',yulduz='talkExcited',shubha='talkSkeptical',befarq='talkUnimpressed',jahl='talkFired',xavotir='talkNervous',afsus='talkSad',xotir='talkCalm')   # har tuyg'uda gapirish (og'iz atlasi ham bor)
MOUTH={**dict(list(NEW.items())[:5]),**TALK}
import pack_map as P
S=1.5
if sys.argv[1]=='mouth':
    M,app=sys.argv[2:4];out=app+'/mouth';os.makedirs(out,exist_ok=True);Q=['a1','a2','a3','a4','o1','o2','e1']
    for n in MOUTH:
        if not os.path.exists(f'{M}/{n}_e1.png'):print(n,"yo'q");continue
        g=lambda q:np.asarray(Image.open(f'{M}/{n}_{q}.png').convert('RGBA')).astype('f4')/255
        z=g('0');L=[]
        for q in Q:
            a=g(q);d=np.abs(a[...,:3]*a[...,3:]-z[...,:3]*z[...,3:]).max(-1);m=np.clip((d-.05)/.10,0,1)
            im=Image.fromarray((m*255).astype('u1')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2.2));k=np.asarray(im).astype('f4')/255;L.append(np.dstack([a[...,:3],np.clip(k*1.25,0,1)*(a[...,3]>.02)*a[...,3]]))
        U=np.max([l[...,3] for l in L],0)>.02;ys,xs=np.where(U);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1;w,h=int(x1-x0),int(y1-y0)
        A=np.concatenate([l[y0:y1,x0:x1] for l in L],1);Image.fromarray((A.clip(0,1)*255+.5).astype('u1')).save(f'{out}/{MOUTH[n]}.webp',quality=88,method=6,alpha_quality=95)
        j=json.load(open(f'{M}/{n}.json'));m=[[round(v,4) if i%3<2 else round(v,2) for i,v in enumerate(r)] for r in j['m']]
        json.dump(dict(w=w,h=h,o=[round(x0/S,2),round(y0/S,2)],s=S,p=min(int(P.PEAK[n]*24),len(m)-1),m=m),open(f'{out}/{MOUTH[n]}.json','w'),separators=(',',':'));print(n,w,h,len(m),os.path.getsize(f'{out}/{MOUTH[n]}.webp')//1024,'KB')
else:
    app=sys.argv[2];OUT=app+'/dress';mood=sys.argv[1]=='mood';NEW=TALK if mood else NEW
    for o in D.T:
        old=Image.new('RGBA',(1024,1)) if mood else Image.open(f'{OUT}/{o}.webp').convert('RGBA');J={} if mood else json.load(open(f'{OUT}/{o}.json'));cells=[];F=f'{OUT}/{o}'+('.mood' if mood else '')
        for n in NEW:
            J.pop(NEW[n],None)
            for L,q,s in D.layers(n,o):
                b=s.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox()
                if b:cells.append((n,q,s.crop(b),b,[D.cuts(n,o,q,k,b) for k in range(len(q['m']))] if L==0 else None))
            D.comp(n,o,min(int(P.PEAK[n]*24),len(json.load(open(f'HT2/{n}.json'))[next(iter(json.load(open(f'HT2/{n}.json'))))]['m'])-1)).resize((360,405),Image.LANCZOS).save(f'{OUT}/{o}_{NEW[n]}.webp',quality=82,method=6,alpha_quality=90)
        y0=max([c['r'][1]+c['r'][3]+2 for v in J.values() for c in v] or [0]);cells.sort(key=lambda c:-c[2].height);AW=1024;x=h=0;y=y0;pos=[]
        for c in cells:
            w,hh=c[2].size
            if x+w+2>AW:x=0;y+=h+2;h=0
            pos.append((x,y));x+=w+2;h=max(h,hh)
        A=Image.new('RGBA',(AW,y+h));A.paste(old.crop((0,0,AW,y0)),(0,0))
        for (n,q,im,b,C),(x,y) in zip(cells,pos):A.paste(im,(x,y));J.setdefault(NEW[n],[]).append(dict(r=[x,y,im.width,im.height],o=[round(b[0]/S,2),round(b[1]/S,2)],m=[[round(v,3) if i%3<2 else round(v,1) for i,v in enumerate(r)] for r in q['m']],**(dict(c=[[sum(p,[]) for p in f] for f in C]) if C and any(C) else {})))
        for Qy in(86,78,70,62):
            A.save(f'{F}.webp',quality=Qy,method=6,alpha_quality=90)
            if os.path.getsize(f'{F}.webp')<198000:break
        json.dump(J,open(f'{F}.json','w'),separators=(',',':'));print(o,A.size,Qy,os.path.getsize(f'{F}.webp')//1024,os.path.getsize(f'{F}.json')//1024,flush=True)
