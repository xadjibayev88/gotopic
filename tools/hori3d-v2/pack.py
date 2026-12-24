"""PNG kadrlar -> ilova fayllari: <nom>.webm/.mp4 (chapda rang, o'ngda shaffoflik), <nom>.webp (afisha), meta.json"""
import sys,os,json,subprocess
import numpy as np
from PIL import Image
SRC,OUT=sys.argv[1],sys.argv[2];only=sys.argv[3].split(',') if len(sys.argv)>3 else None
MAP=dict(salom='greeting',xursand='happy',hayajon='excited',oylash='thinking',idle='idle',kozqis='wink',xafa='sad',hayrat='surprised',uyqu='sleeping',tingla='listening',gapir='speaking',kubok='victory',dars='reading',dalda='motivation',galaba='levelUp',yur='walk',
    suhbat='talk',ustoz='talkStrict',mehr='talkSoft',hazil='talkFun',bezori='talkCool',diqqat='attentive',zarba='hit',zarba2='hitHard',nokaut='knockout',
    shod='talkHappy',qiziq='talkCurious',hayron='talkSurprised',gurur='talkProud',yulduz='talkExcited',shubha='talkSkeptical',befarq='talkUnimpressed',jahl='talkFired',xavotir='talkNervous',afsus='talkSad',xotir='talkCalm')
PEAK=dict(salom=.95,xursand=.36,hayajon=.9,oylash=1.0,kozqis=.8,xafa=1.4,hayrat=.42,dalda=1.1,uyqu=1.,tingla=.3,gapir=.85,galaba=.42,dars=.6,kubok=1.1,idle=.3,yur=.25,
    suhbat=.7,ustoz=.8,mehr=.8,hazil=.8,bezori=.7,diqqat=.35,zarba=.25,zarba2=.4,nokaut=.45,
    shod=1.45,qiziq=.6,hayron=.5,gurur=.92,yulduz=.42,shubha=1.6,befarq=1.2,jahl=.6,xavotir=.9,afsus=1.2,xotir=1.2)
W,H=480,540;os.makedirs(OUT,exist_ok=True);mf=OUT+'/meta.json';meta=json.load(open(mf)) if os.path.exists(mf) else {}
for n in sorted(os.listdir(SRC)):
    nm=MAP.get(n,n)
    if only and n not in only:continue
    fs=sorted(f for f in os.listdir(f'{SRC}/{n}') if f.endswith('.png') and 'tmp' not in f)
    A=[]
    for f in fs:
        a=np.asarray(Image.open(f'{SRC}/{n}/{f}').convert('RGBA')).astype('f4')/255;a[...,:3]*=a[...,3:]          # oldindan ko'paytirilgan rang: chetida qora hoshiya qolmaydi
        if a.shape[1]!=W:a=np.stack([np.asarray(Image.fromarray(a[...,c]).resize((W,H),Image.LANCZOS)) for c in range(4)],-1).clip(0,1)
        A.append(a)
    A=np.stack(A);al=A[...,3];rows=(al>.5).sum(2)>3;bot=np.array([np.where(r)[0].max() for r in rows]);rest=int(np.percentile(bot,90))
    k=int(np.argmax(bot));band=al[k,max(0,rest-26):rest+1].max(0)>.5;xs=np.where(band)[0]
    fr=(np.concatenate([A[...,:3],np.repeat(al[...,None],3,-1)],2)*255+.5).astype('u1');fps=24 if len(fs)>=24 and not n.startswith('w_') else 12
    raw=fr.tobytes();base=['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{2*W}x{H}','-r',str(fps),'-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-an']
    subprocess.run(base+['-c:v','libx264','-preset','veryslow','-crf','24','-tune','animation','-g','48','-movflags','+faststart',f'{OUT}/{nm}.mp4'],input=raw,check=True)
    subprocess.run(base+['-c:v','libvpx-vp9','-crf','34','-b:v','0','-row-mt','1','-cpu-used','2','-g','48',f'{OUT}/{nm}.webm'],input=raw,check=True)
    p=A[min(int(PEAK.get(n,.3)*fps),len(A)-1)].copy();p[...,:3]/=np.maximum(p[...,3:],1e-4);Image.fromarray((p.clip(0,1)*255+.5).astype('u1')).resize((360,405),Image.LANCZOS).save(f'{OUT}/{nm}.webp',quality=82,method=6,alpha_quality=90)
    meta[nm]=dict(n=len(fs),fps=fps,foot=round((rest+1)/H,4),cx=round(float(xs.min()+xs.max())/2/W,4),w=round(float(xs.max()-xs.min())/W,4),lift=[round(max(0,rest-int(b))/H,3) for b in bot]);print(nm,len(fs),[os.path.getsize(f'{OUT}/{nm}.{e}')//1024 for e in('mp4','webm','webp')],meta[nm]['foot'],meta[nm]['cx'],meta[nm]['w'],flush=True)
json.dump(dict(sorted(meta.items())),open(mf,'w'),separators=(',',':'))
