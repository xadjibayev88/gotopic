"""Duolingo uslubidagi harakatlar: har klip t (soniya) -> holat. Hamma klip silliq aylanadi."""
import numpy as np
from rig import *
import props as PR
FPS=24
def ez(k,u):
    u=min(max(u,0.),1.)
    if k=='io':return u*u*(3-2*u)
    if k=='out':return 1-(1-u)**3
    if k=='in':return u**3
    if k=='back':u=u**1.6;c=1.5;return 1+(c+1)*(u-1)**3+c*(u-1)**2
    if k=='hold':return 0. if u<1 else 1.
    return u
def K(t,*ks):
    """ks: (vaqt, qiymat[, egri])"""
    if t<=ks[0][0]:return np.asarray(ks[0][1],float)
    for a,b in zip(ks,ks[1:]):
        if t<b[0]:e=ez(b[2] if len(b)>2 else 'io',(t-a[0])/(b[0]-a[0]));return np.asarray(a[1],float)*(1-e)+np.asarray(b[1],float)*e
    return np.asarray(ks[-1][1],float)
S=lambda t,T,ph=0:np.sin(2*np.pi*(t/T+ph))
def blink(t,*at):
    o=1.
    for a in at:
        u=(t-a)/.20
        if 0<u<1:o=min(o,abs(2*u-1)**1.4 if u<.5 else ((u-.5)*2)**.8)
    return o
DN=(-.50,-.84,.24);DL=(.50,-.84,.24);UP=(-.86,.55,.25);UL=(.86,.55,.25)
m_=lambda v:np.asarray(v,float)*[-1,1,1]
SMILE=dict(w=.100,o=0,s=.014,p=.017,e=1.35);BIG=dict(w=.120,o=.098,s=.014,p=.030,e=1.5);OOH=dict(w=.044,o=.075,s=0,p=.0,e=1.0,r=1.,y=-.040);SADM=dict(w=.066,o=0,s=-.030,p=.002,e=1.0,y=-.012);FLAT=dict(w=.055,o=0,s=.003,p=.006,e=1.1,x=.015)
def mm(a,b,u):
    k=set(a)|set(b);d=dict(x=0,y=0,r=0,e=1.4,p=.03);return {q:float(a.get(q,d.get(q,0))*(1-u)+b.get(q,d.get(q,0))*u) for q in k}
def base(t,T):
    b=S(t,T);return dict(aR=np.array(DN),aL=np.array(DL),tR=55.,tL=-55.,sq=1+.008*b,hd=np.array([0.,0,0]),ch=np.array([0.,0,0]),root=np.array([0.,0,0]),air=np.array([0.,0,0]),mouth=dict(SMILE),op=1.,lo=0.,g=np.array([0.,0]),pup=1.,tl=12*S(t,T,.1),tw=1.,brow=(0.,0.),cheek=.15,blush=.35,items=[],earx=0.,earz=0.,kind='',eyeL={},eyeR={},hsq=1.,hoff=np.zeros(3))
def set_(d,**k):d.update(k);return d
def sit(d,u=1.,sp=16):
    """o'tirish: oyoqlar oldinga, tana pastga"""
    d['root'][1]-=.34*u;d['lg']=(E(-78*u,0,0)*E(0,0,-sp*u*0),E(-78*u,0,0));d['lgY']=sp*u;d['ft']=-6*u;return d
# ---------------- KLIPLAR
def c_idle(t):
    T=3.;d=base(t,T);d['hd']+=[1.5*S(t,T,.2),5*S(t,T),3*S(t,T,.1)];d['ch']+=[0,2*S(t,T),0];d['op']=blink(t,.9,2.2)*.97;d['g'][:]=K(t,(0,(0,0)),(1.1,(0,0)),(1.25,(.35,.05)),(2.1,(.35,.05)),(2.25,(0,0)));return d
def c_salom(t):
    T=2.5;d=base(t,T);u=K(t,(0,0),(.22,-.18),(.55,1,'back'),(1.95,1),(2.35,0));w=S(t-.55,.36)*K(t,(.5,0),(.7,1),(1.75,1),(1.95,0))
    d['aR']=unit(np.array(DN)*(1-u)+np.array((-.66,.36,.66))*u+np.array([w*.20,abs(w)*.02,0])*max(u,0));d['tR']=55*(1-u)+w*10;d['hRz']=w*-16
    d['hd']+=[-3*u,4*u,-9*u+2.5*w];d['ch']+=[0,-5*u,3*u];d['sq']*=float(K(t,(0,1),(.2,.955),(.42,1.05,'out'),(.62,.99),(.8,1)));d['mouth']=mm(SMILE,BIG,np.clip(u,0,1));d['cheek']=.2+.6*u;d['op']=blink(t,1.25);d['brow']=(.012*u,0);d['tl']=22*S(t,.62 if 0 else T/4);return d
def c_xursand(t):
    T=1.5;d=base(t,T);h=t%.75/.75;j=max(0,np.sin(np.pi*np.clip((h-.22)/.62,0,1)));sd=1 if t<.75 else -1
    d['air'][:]=[0,.13*j,0];d['sq']*=float(K(h,(0,.90),(.16,.90),(.30,1.10,'out'),(.55,1.0),(.82,1.05),(.93,.89),(1,.90)));d['aR']=unit((-.86,.30+.35*j,.32));d['aL']=unit((.86,.30+.35*j,.32));d['tR']=0;d['tL']=0
    d['hd']+=[-4*j,0,7*sd*j];d['mouth']=mm(BIG,BIG,1);d['op']=0;d['kind']='happy';d['cheek']=1;d['ch']+=[0,0,3*sd*j];d['tl']=26*S(t,.75);return d
def c_hayajon(t):
    T=2.;d=base(t,T);u=float(K(t,(0,0),(.16,-.2),(.42,1,'back'),(1.7,1),(1.95,0)));s=S(t,.17)*float(K(t,(.4,0),(.6,1),(1.4,1),(1.7,0)))
    d['aR']=unit(np.array(DN)*(1-u)+np.array((-.36,.22,.90))*u);d['aL']=unit(np.array(DL)*(1-u)+np.array((.36,.22,.90))*u);d['tR']=55*(1-u);d['tL']=-55*(1-u);d['air'][:]=[0,.025*abs(s),0];d['ch']+=[2*s,0,0];d['hd']+=[-7*u+1.6*s,0,2*S(t,1.)*u];d['kind']='star' if .30<t<1.80 else '';d['op']=1-.95*max(np.exp(-((t-.29)/.055)**2),np.exp(-((t-1.81)/.055)**2));d['mouth']=mm(SMILE,dict(BIG,o=.106,w=.124),np.clip(u,0,1));d['cheek']=.8*u;d['brow']=(.022*u,0);d['sq']*=float(K(t,(0,1),(.16,.94),(.36,1.06,'out'),(.55,1)));d['tl']=28*S(t,.4);return d
def c_oylash(t):
    T=3.;d=base(t,T);u=float(K(t,(0,0),(.45,1,'back'),(2.55,1),(2.95,0)));tp=max(0,S(t,.5))*float(K(t,(.6,0),(.8,1),(2.2,1),(2.4,0)))
    d['aL']=unit(np.array(DL)*(1-u)+np.array((-.24,.06+.03*tp,.97))*u);d['tL']=-55*(1-u)+-70*u;d['aR']=unit(np.array(DN)*(1-u)+np.array((.25,-.72,.70))*u);d['tR']=55
    d['hd']+=[-6*u,9*u,9*u+1.5*S(t,1.5)*u];d['g'][:]=np.array(K(t,(0,(0,0)),(.4,(.65,.75)),(1.4,(.65,.75)),(1.6,(-.55,.8)),(2.4,(-.55,.8)),(2.7,(0,0))));d['mouth']=mm(SMILE,FLAT,u);d['brow']=(.018*u,.0);d['browR']=(.024*u,-.12*u);d['browL']=(-.010*u,.14*u);d['op']=blink(t,1.45)*.96;d['tl']=9*S(t,1.5);return d
def c_kozqis(t):
    T=2.;d=base(t,T);u=float(K(t,(0,0),(.18,-.15),(.45,1,'back'),(1.55,1),(1.9,0)));w=float(K(t,(.38,0),(.50,1,'out'),(1.05,1),(1.18,0)))
    d['aL']=unit(np.array(DL)*(1-u)+np.array((.66,.22,.80))*u);d['tL']=-55*(1-u);d['hd']+=[2*u,-7*u,8*u];d['ch']+=[0,5*u,-2*u];d['eyeL']=dict(op=1-w,kind='happy' if w>.5 else '');d['mouth']=mm(SMILE,dict(w=.095,o=.050,s=.018,p=.026,e=1.5),np.clip(u,0,1));d['cheek']=.2+.6*u;d['browL']=(-.010*w,0);d['browR']=(.02*w,0);d['sq']*=float(K(t,(0,1),(.18,.96),(.38,1.04,'out'),(.55,1)));d['tl']=20*S(t,.5);return d
def c_xafa(t):
    T=3.;d=base(t,T);u=float(K(t,(0,0),(.5,1),(2.5,1),(2.95,0)));d['aR']=unit((-.40,-.88,.30));d['aL']=unit((.40,-.88,.30));d['hd']+=[13*u,3*S(t,1.5)*u,-4*u];d['ch']+=[7*u,0,0];d['sq']*=1-.03*u+.006*S(t,1.);d['mouth']=mm(SMILE,SADM,u);d['brow']=(.012*u,-.44*u);d['op']=blink(t,1.6)*(1-.10*u);d['tilt']=-.50*u;d['wet']=u;d['pup']=1+.08*u;d['g'][:]=[0,-.25*u];d['earz']=26*u;d['earx']=10*u;d['cheek']=.15*(1-u);d['tl']=3*S(t,T);d['droop']=u;d['hd'][0]-=5;d['aR']=unit((-.14,-.62,.77));d['aL']=unit((.14,-.62,.77));d['tR']=20;d['tL']=-20;return sit(d)
def c_hayrat(t):
    T=2.;d=base(t,T);u=float(K(t,(0,0),(.12,-.25),(.30,1.12,'out'),(.48,1),(1.55,1),(1.9,0)));d['aR']=unit(np.array(DN)*(1-u)+np.array((-.42,.26,.86))*u);d['aL']=unit(np.array(DL)*(1-u)+np.array((.42,.26,.86))*u);d['tR']=55*(1-u);d['tL']=-55*(1-u)
    d['air'][:]=[0,.07*max(0,np.sin(np.pi*np.clip((t-.14)/.34,0,1))),0];d['sq']*=float(K(t,(0,1),(.12,.91),(.27,1.10,'out'),(.50,.95),(.68,1.01),(.8,1)));d['hd']+=[-7*u,0,0];d['mouth']=mm(SMILE,OOH,np.clip(u,0,1));d['brow']=(.038*u,0);d['pup']=1-.30*u;d['op']=1+.0*u;d['earx']=-10*u;d['cheek']=0;d['tl']=10*S(t,.5);d['puffT']=u;return d
def c_dalda(t):
    T=2.4;d=base(t,T);u=float(K(t,(0,0),(.2,-.12),(.55,1,'back'),(2.0,1),(2.35,0)));b=S(t,.6)*u
    d['aR']=unit(np.array(DN)*(1-u)+np.array((-.10,.02+.05*b,.99))*u);d['aL']=unit(np.array(DL)*(1-u)+np.array((.10,.02+.05*b,.99))*u);d['tR']=55*(1-u)+20*u;d['tL']=-55*(1-u)-20*u;d['hd']+=[-2*u,0,7*S(t,1.2)*u];d['mouth']=mm(SMILE,BIG,np.clip(u,0,1));d['cheek']=.8*u;d['op']=1-float(K(t,(.30,0),(.42,1),(2.0,1),(2.15,0)));d['kind']='happy' if d['op']<.6 else '';d['brow']=(.014*u,.06*u);d['tl']=20*S(t,.6)
    if u>.05:v,f=PR.star(.215*min(u,1.05));q=E(-8,18*S(t,1.2),6*b).apply(v);d['items']+=[('star',lambda a,q=q,u=u,b=b:.5*(a['bodyrigid']('wrR',PALM_R)+a['bodyrigid']('wrL',PALM_L))+np.array([0,.03,.13])+q,f,'gold')]
    return d
def c_uyqu(t):
    T=3.;d=base(t,T);b=S(t,T);d['root'][:]=[.30,-.10,-.30];d['hips']=E(0,-62,0)*E(80,0,0);d['ch'][:]=[-4+1.5*b,0,0];d['aR']=unit((-.45,.80,.35));d['aL']=unit((.45,.80,.35));d['tR']=0;d['tL']=0
    d['hcomp']=E(6+1.2*b,-10,16+1.*b);d['hd'][:]=0;d['hoff']=np.array([-.18,.035+.006*b,.21]);d['sq']=1+.006*b;d['op']=0;d['mouth']=dict(w=.040,o=.010+.010*b,s=.004,p=.004,e=1.,r=.6,y=-.012);d['earz']=8;d['earx']=4;d['brow']=(-.004,-.08);d['tl']=6*b;d['droop']=0;d['cheek']=.35;return d
def c_tingla(t):
    T=2.;d=base(t,T);b=S(t,.5);q=S(t,1.);d['hd']+=[3*abs(b)-2,0,8*q];d['ch']+=[0,3*q,-3*q];d['root'][:]=[.018*q,-.004*abs(b),0];d['sq']*=1-.014*b;d['aR']=unit((-.50,-.60+.10*b,.62));d['aL']=unit((.50,-.60-.10*b,.62));d['tR']=25;d['tL']=-25;d['op']=0;d['kind']='happy';d['mouth']=dict(SMILE,s=.018,w=.098);d['cheek']=.7;d['tl']=20*q
    (a,fa),(b_,fb)=PR.headset();d['items']+=[('hs1',lambda s:s['headfn'](a),fa,'purple'),('hs2',lambda s:s['headfn'](b_),fb,'dark')];return d
def c_gapir(t):
    T=2.4;d=base(t,T);o=.030+.055*abs(np.sin(2*np.pi*t/.6))*(.55+.45*S(t,2.4,.1)**2)+.018*abs(np.sin(2*np.pi*t/.4));w=.086+.016*S(t,.8);d['mouth']=dict(w=w,o=o,s=.012,p=.027,e=1.45);u=.5+.5*S(t,1.2,-.25);v=.5+.5*S(t,1.2,.25)
    d['aR']=unit(np.array((-.62,-.45,.62))*(1-u)+np.array((-.68,.10,.72))*u);d['aL']=unit(np.array((.62,.12,.78))*(1-v)+np.array((.60,.24,.76))*v);d['tR']=20;d['tL']=-20;d['hd']+=[2.5*S(t,.6),6*S(t,2.4),4*S(t,1.2)];d['op']=blink(t,1.0,2.0);d['brow']=(.012*u,0);d['cheek']=.4;d['tl']=15*S(t,1.2);return d
def c_galaba(t):
    T=2.;d=base(t,T);h=t%1./1.;j=max(0,np.sin(np.pi*np.clip((h-.20)/.50,0,1)));d['air'][:]=[0,.17*j,0];d['sq']*=float(K(h,(0,.96),(.15,.88),(.28,1.11,'out'),(.5,1.),(.70,1.06),(.79,.90),(.92,1.015),(1,.96)));d['aR']=unit((-.84,.50+.18*j,.26));d['aL']=unit((.84,.50+.18*j,.26));d['tR']=d['tL']=0;d['hd']+=[-7*j,0,5*S(t,2.)];d['mouth']=dict(BIG,o=.104,w=.124);d['cheek']=1;d['op']=0;d['kind']='happy';d['tl']=20*S(t,.5);d['air'][1]*=.35;sit(d,1,22)
    (a,fa),(g,fg)=PR.crown();P0=np.array([0,.885,.24]);fl=.05*max(0,np.sin(np.pi*np.clip((h-.42)/.40,0,1)));r=E(6,0,-7);d['items']+=[('cr1',lambda s:s['headfn'](r.apply(a*1.18)+P0+[0,fl,0]),fa,'gold'),('cr2',lambda s:s['headfn'](r.apply(g*1.18)+P0+[0,fl,0]),fg,'red')];return d
def c_dars(t):
    T=3.;d=base(t,T);d['aR']=unit((-.06,-.20,.98));d['aL']=unit((.06,-.20,.98));d['tR']=35;d['tL']=-35;x=K(t,(0,-.45),(1.2,.45),(1.35,-.45),(2.55,.45),(2.7,-.45),(3,-.45));d['g'][:]=[float(x),-.62];d['hd']+=[9+1.2*S(t,1.5),5*float(x),2*S(t,T)];d['op']=blink(t,1.27,2.62)*.9;d['mouth']=dict(SMILE);d['cheek']=.3;d['tl']=12*S(t,1.5)
    gl,fg=PR.glasses();(p,fp),(c,fc)=PR.book();r=E(-52,0,0);bk=lambda s:.5*(s['bodyrigid']('wrR',PALM_R)+s['bodyrigid']('wrL',PALM_L))+np.array([0,-.015,.075]);d['items']+=[('gl',lambda s:s['headfn'](gl),fg,'dark'),('bk1',lambda s:r.apply(p)+bk(s),fp,'page'),('bk2',lambda s:r.apply(c)+bk(s),fc,'purple')];return d
def c_kubok(t):
    T=2.4;d=base(t,T);u=float(K(t,(0,0),(.22,-.15),(.58,1,'back'),(2.0,1),(2.35,0)));b=S(t,.6)*u;d['aR']=unit(np.array((-.45,-.45,.75))*(1-u)+np.array((-.86,.52,.40))*u);d['tR']=30*(1-u);d['aL']=unit(np.array(DL)*(1-u)+np.array((.60,-.40,.45))*u);d['air'][:]=[0,.05*max(0,np.sin(np.pi*np.clip((t-.26)/.36,0,1))),0];d['sq']*=float(K(t,(0,1),(.22,.93),(.42,1.07,'out'),(.62,.97),(.8,1)));d['hd']+=[-5*u,-6*u,-6*u+3*b];d['mouth']=mm(SMILE,BIG,np.clip(u,0,1));d['cheek']=.9*u;d['op']=blink(t,1.35);d['tl']=22*S(t,.6)
    v,f=PR.trophy();d['items']+=[('tr',lambda s:E(8,20*S(t,2.4),-6+4*b).apply(v*1.0)+s['bodyrigid']('wrR',PALM_R*1.0)+np.array([0,.055,.05]),f,'gold')];return d
def c_yur(t):
    T=1.;d=base(t,T);a=S(t,T);b=abs(S(t,T,.25));d['hips']=E(0,56,0);d['hcomp']=E(-2+2*b,46,3*a);d['hd'][:]=0;d['lg']=(E(-30*a,0,0),E(30*a,0,0));d['lgY']=0;d['ft']=0
    d['aR']=unit((-.42,-.80,.24+.50*a));d['aL']=unit((.42,-.80,.24-.50*a));d['air'][:]=[0,.035*b,0];d['sq']=1+.03*(b-.5);d['op']=1;d['mouth']=dict(SMILE,w=.105);d['cheek']=.4;d['tl']=16*S(t,T);return d
PALM_R=B[part==1].mean(0)+np.array([-.03,.03,.09]);PALM_L=PALM_R*[-1,1,1]+[.02,0,0]
CL=dict(salom=(c_salom,2.5,'Salom!'),idle=(c_idle,3.,'Kutish'),xursand=(c_xursand,1.5,'Xursand'),hayajon=(c_hayajon,2.,'Hayajon'),oylash=(c_oylash,3.,"O'ylash"),kozqis=(c_kozqis,2.,"Ko'z qisish"),xafa=(c_xafa,3.,'Xafa'),hayrat=(c_hayrat,2.,'Hayrat'),dalda=(c_dalda,2.4,'Dalda berish'),uyqu=(c_uyqu,3.,'Uyqu'),tingla=(c_tingla,2.,'Tinglash'),gapir=(c_gapir,2.4,'Gapirish'),galaba=(c_galaba,2.,"G'alaba"),dars=(c_dars,3.,'Dars rejimi'),kubok=(c_kubok,2.4,'Kubok'),yur=(c_yur,1.,'Yurish'))
def soles():
    out=[]
    for s_ in(-1,1):
        q=B[(part==3)&(B[:,0]*s_>.05)&(B[:,1]<-.97)];lo,hi=q.min(0),q.max(0);c=(lo+hi)/2;w=(hi-lo)/2;y=B[(part==3)][:,1].min();P=[]
        def pad(dx,dz,a,b):v,f=PR.ball(np.zeros(3),1.,14);return v*[a,.016,b]+[c[0]+dx*w[0],y+.004,c[2]+dz*w[2]],f
        P=[pad(0,-.10,.42*w[0],.34*w[2])]+[pad(x_,z_,.17*w[0],.15*w[2]) for x_,z_ in((-.62,.42),(-.23,.68),(.23,.68),(.62,.42))];out.append(PR.join(*P))
    return out
SOLE=soles()
def smooth(D):
    """qo'l/bosh kalitlarini halqa bo'ylab yumshatadi: keskin sakrash qolmaydi"""
    for k in('aR','aL','hd','ch','tR','tL'):
        A=np.array([np.asarray(d[k],float) for d in D])
        for _ in range(3 if k in('aR','aL','tR','tL') else 1):A=.25*np.roll(A,1,0)+.5*A+.25*np.roll(A,-1,0)
        for d,a in zip(D,A):d[k]=unit(a) if k in('aR','aL') else a
    return D
def simulate(name):
    """quloq va dum prujinasi: ikki aylanish hisoblanadi, ikkinchisi olinadi"""
    f,T,_=CL[name];n=int(round(T*FPS));D_=smooth([f(i/FPS) for i in range(n)]);sub=6;dt=1/FPS/sub;hy=np.array([[d['hd'][0]+d['ch'][0],d['hd'][1]+d['ch'][1],d['hd'][2]+d['ch'][2],d['air'][1]*160+(d['sq']-1)*120] for d in D_]);x=np.zeros(3);v=np.zeros(3);tx=0.;tv=0.;res=[]
    x[:]=[hy[0,3]*.6-hy[0,0],hy[0,2],hy[0,1]];tx=hy[0,3]
    for lp in range(3):
        for i in range(n):
            a,b=hy[i],hy[(i+1)%n]
            for k in range(sub):
                u=k/sub;h=a*(1-u)+b*u;tg=np.array([h[3]*.6-h[0],h[2],h[1]]);w=2*np.pi*3.1;v+=(w*w*(tg-x)-2*.28*w*v)*dt;x+=v*dt;w2=2*np.pi*1.9;tv+=(w2*w2*(h[3]-tx)-2*.32*w2*tv)*dt;tx+=tv*dt
            if lp==2:res.append((np.r_[b[3]*.6-b[0],b[2],b[1]]-x,b[3]-tx))
    return D_,res
def state(d,sec,i,T):
    er,tk=sec;p=dict(aR=d['aR'],aL=d['aL'],tR=d['tR'],tL=d['tL'],root=d['root'],air=d['air'],sq=d['sq'],head=E(*d['hd']),hoff=d['hoff'],hsq=1+(d['sq']-1)*.5);c=d['ch'];p['spine']=E(*(c*.4))
    if 'lg' in d:y_=d['lgY'];p['lgR']=E(0,-y_,0)*d['lg'][0];p['lgL']=E(0,y_,0)*d['lg'][1];p['ftR']=p['ftL']=E(d['ft'],0,0)
    if 'hips' in d:p['hips']=d['hips'];p['hcomp']=d['hcomp']
    p['chest']=E(*(c*.6))
    if 'hRz' in d:p['hR']=E(0,0,d['hRz'])
    t=i/FPS;dr=d.get('droop',0);p['tail']=[E((-tk*.10 if k<3 else -tk*.16)-dr*(9 if k<2 else 5),d['tl']*(.55+.22*k)*np.cos(k*.42)*.55+0*t,0) for k in range(6)]
    p=fit(p);a=apply(p);bl=d['brow'];st=dict(a);st['mouth']=d['mouth'];st['cheek']=d['cheek'];st['blush']=d['blush'];st['brow']={-1:(*d.get('browR',bl),0),1:(*d.get('browL',bl),0)}
    e=dict(gx=float(d['g'][0]),gy=float(d['g'][1]),op=float(np.clip(d['op'],0,1)),lo=d['lo'],pup=d['pup'],kind=d['kind'],tilt=d.get('tilt',0),wet=d.get('wet',0));st['eye']={-1:{**e,**d['eyeR']},1:{**e,**d['eyeL']}}
    cl=lambda v,m:float(np.clip(v,-m,m));st['ear']={s:E(cl(-er[0]*1.1,22)+d['earx'],0,cl(er[1]*.8,16)-s*(d['earz']+cl(er[0]*.35,8))).as_matrix() for s in(-1,1)}
    st['props']=[(n,fn(a),f,m) for n,fn,f,m in d['items']]+([('sole'+k,a['bodyrigid']('ft'+k,v),f,'sole') for k,(v,f) in zip('RL',SOLE)] if 'lg' in d else []);st['pen']=clear(p);return st
