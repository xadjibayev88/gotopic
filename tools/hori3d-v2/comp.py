"""Namoyish: comp.py video|sheet  (MOTION.md: tungi fon, binafsha-pushti nur, Unbounded, prujina, crossfade yo'q)"""
import sys,os,subprocess,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageChops
W,H,FP=1080,1920,24
CL=[('salom','Salom!',60),('xursand','Xursand',36),('hayajon','Hayajon',48),('oylash',"O‘ylash",72),('kozqis',"Ko‘z qisish",48),('xafa','Xafa',72),('hayrat','Hayrat',48),('dalda','Ruhlantirish',58),('uyqu','Uyqu',72),('tingla','Tinglash',48),('gapir','Gapirish',58),('galaba','Yangi daraja',48),('dars','Dars',72),('kubok','G‘alaba',58),('idle','Kutish',72)]
def _f(p,w):
    c={}
    def g(s):
        if s not in c:
            c[s]=ImageFont.truetype(p,s)
            try:c[s].set_variation_by_axes([w])
            except Exception:pass
        return c[s]
    return g
U=_f('Unbounded-900-latin.ttf',900);O=_f('Onest-700-latin.ttf',700)
def bg():
    y,x=np.mgrid[0:H:4,0:W:4].astype(float);b=np.array([11,13,36.]);a=np.tile(b,(*y.shape,1))
    for cx,cy,r,c,k in((540,980,640,(123,92,240),.62),(860,1420,520,(224,71,158),.20),(200,520,520,(123,92,240),.22)):
        w=np.exp(-(((x-cx)/r)**2+((y-cy)/r)**2)*1.6)[...,None]*k;a=a*(1-w)+np.array(c)*w
    return Image.fromarray(a.astype('u1')).resize((W,H),Image.BICUBIC).convert('RGB')
def fr(n,k,s):
    im=Image.open(f'R/{n}/{k:03d}.png').convert('RGBA');a=np.asarray(im,float);a[...,:3]*=a[...,3:]/255;ch=[Image.fromarray(a[...,i].astype('f4')).resize((int(480*s),int(540*s)),Image.LANCZOS) for i in range(4)];q=np.stack([np.asarray(c) for c in ch],-1).clip(0,255);al=q[...,3:]/255;q[...,:3]=np.where(al>0,q[...,:3]/np.maximum(al,1e-3),0).clip(0,255);return Image.fromarray(q.astype('u1'),'RGBA')
def spring(t):w=9.;return 1-np.exp(-w*t)*(1+w*t) if t>0 else 0.
def glyph(d,n,t):
    """kichik belgilar: faqat holatni tushuntiradi"""
    k=spring(t-.45)
    if k<.02:return
    def tx(s,x,y,sz,c):d.text((x,y),s,font=U(max(4,int(sz*k))),fill=c,anchor='mm')
    f=8*np.sin(2*np.pi*t/2)
    if n=='oylash':tx('?',870,620+f,170,'#B49CFF')
    if n=='hayrat':tx('!!',890,620+f,150,'#FF8FD0')
    if n=='uyqu':
        for i,(x,y,z) in enumerate(((760,860,60),(840,770,84),(935,660,112))):
            q=spring(t-.4-.25*i)
            if q>.05:d.text((x,y+8*np.sin(2*np.pi*t/3+i)),'z',font=U(int(z*q)),fill='#B49CFF',anchor='mm')
    if n=='gapir':
        for i in range(3):
            q=.5+.5*np.sin(2*np.pi*(t*1.6-i*.18));r=50+42*i;d.arc((840-r,900-r,840+r,900+r),-42,42,fill=(180,156,255) if q>.35 else (92,78,170),width=16)
    if n=='kubok':
        s='+100 XP';w=300*k;x,y=540,1640+f*.6;d.rounded_rectangle((x-w,y-58*k,x+w,y+58*k),58*k,fill='#12153A',outline='#FFD23F',width=4);tx(s,x,y,56,'#FFD23F')
def video():
    B=bg();sh=Image.new('L',(W,H),0);ImageDraw.Draw(sh).ellipse((300,1378,780,1440),fill=150);sh=sh.filter(ImageFilter.GaussianBlur(22));S=2.05
    ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FP),'-i','-','-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[2]],stdin=subprocess.PIPE)
    prev=None;px=lambda im,x:(int((W-im.width)/2+x),455)
    for ci,(n,lab,N) in enumerate(CL):
        reps=2 if N<=48 else 1
        for i in range(N*reps):
            t=i/FP;im=B.copy();q=spring(t*1.15);dx=(1-q)*W*1.05
            im.paste((6,6,20),(0,0),ImageChops.offset(sh,int(dx),0) if dx<2 else ImageChops.multiply(sh,Image.new('L',(W,H),int(255*q))))
            if prev and t<.5:
                p=fr(prev[0],0,S);im.paste(p,px(p,-W*1.05*spring(t*1.15)),p)
            p=fr(n,i%N,S);im.paste(p,px(p,dx),p);d=ImageDraw.Draw(im);sz=128
            while d.textlength(lab,font=U(sz))>930:sz-=4
            L=Image.new('L',(W,190),0);ld=ImageDraw.Draw(L);y=95+(1-spring(t*1.3))*190;ld.text((540,y),lab,font=U(sz),fill=255,anchor='mm')
            if prev and t<.45:ld.text((540,95-spring(t*1.3)*190),prev[1],font=U(prev[2]),fill=255,anchor='mm')
            im.paste((238,240,255),(0,250),L);glyph(d,n,t)
            for j in range(len(CL)):x0=90+j*60;d.rounded_rectangle((x0,1800,x0+48,1810),5,fill='#7B5CF0' if j<ci else '#12153A');
            d.rounded_rectangle((90+ci*60,1800,90+ci*60+max(10,48*(i+1)/(N*reps)),1810),5,fill='#FF8FD0');ff.stdin.write(im.tobytes())
        prev=(n,lab,sz)
    ff.stdin.close();ff.wait()
if __name__=='__main__':video()
