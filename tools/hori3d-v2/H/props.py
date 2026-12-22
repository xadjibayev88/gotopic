import numpy as np
from hori import *
from rig import E,R
def gridF(a,b,wrap=True):
    i=np.arange(a-1)[:,None]*b;n=b if wrap else b-1;j=np.arange(n);p=(i+j).ravel();q=(i+(j+1)%b).ravel();return np.concatenate([np.stack([p,q,q+b],1),np.stack([p,q+b,p+b],1)])
def join(*ps):
    V=[];F=[];o=0
    for v,f in ps:V.append(v);F.append(f+o);o+=len(v)
    return np.concatenate(V),np.concatenate(F)
def tube(path,r,n=20):
    P=np.asarray(path,float);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];u=np.array([0,0,1.]);V=[]
    r=np.broadcast_to(r,(len(P),));t=np.linspace(0,2*np.pi,n,endpoint=False)
    for p,k,q in zip(P,T,r):
        u=u-k*(u@k);u/=np.linalg.norm(u);w=np.cross(k,u);V.append(p+q*(np.cos(t)[:,None]*u+np.sin(t)[:,None]*w))
    V=np.concatenate([np.repeat(P[:1],n,0)]+V+[np.repeat(P[-1:],n,0)]);return V,gridF(len(P)+2,n)[:,::-1]
def lathe(pr,n=48):
    pr=np.asarray(pr,float);t=np.linspace(0,2*np.pi,n,endpoint=False);V=np.stack([pr[:,:1]*np.cos(t),np.repeat(pr[:,1:],n,1),pr[:,:1]*np.sin(t)],-1).reshape(-1,3);return V,gridF(len(pr),n)[:,::-1]
def ball(c,r,n=20):t=np.linspace(-np.pi/2,np.pi/2,n);v,f=lathe(np.stack([np.cos(t),np.sin(t)],1),n*2);return v*r+c,f
def pillow(o,d,nr=14):
    o=np.asarray(o,float);n=len(o);r=np.linspace(0,1,nr);z=d*np.sqrt(np.clip(1-r**2.6,0,1));A=np.concatenate([np.c_[o*q,np.full(n,h)] for q,h in zip(r,z)]);Bk=A*[1,1,-1];f=gridF(nr,n);return np.r_[A,Bk],np.r_[f[:,::-1],f+len(A)]
def dens(o,k=8):
    o=np.asarray(o,float);return np.concatenate([o[i]+(o[(i+1)%len(o)]-o[i])*np.linspace(0,1,k,endpoint=False)[:,None] for i in range(len(o))])
def roundp(o,it=3,k=8):
    o=dens(o,k)
    for _ in range(it):o=.5*o+.25*(np.roll(o,1,0)+np.roll(o,-1,0))
    return o
_a=np.pi/2+np.arange(10)*np.pi/5;STAR=roundp(np.stack([np.cos(_a),np.sin(_a)],1)*np.where(np.arange(10)%2,.52,1.)[:,None])
_t=np.linspace(0,2*np.pi,90,endpoint=False);HEART=np.stack([16*np.sin(_t)**3,13*np.cos(_t)-5*np.cos(2*_t)-2*np.cos(3*_t)-np.cos(4*_t)+2],1)/17
star=lambda s=1:(lambda v,f:(v*s,f))(*pillow(STAR,.34))
heart=lambda s=1:(lambda v,f:(v*s,f))(*pillow(HEART[::-1],.42))
def crown():
    t=np.linspace(0,2*np.pi,160,endpoint=False);z=np.abs(((t*5/(2*np.pi))%1)*2-1);top=.075+.10*z**1.15;V=[]
    for rr,h in((.150,0),(.158,.0),(.163,1),(.155,1.0),(.148,0)):V.append(np.stack([rr*np.cos(t)*(1+.12*h*top/.17),(top if h else 0*t),rr*np.sin(t)*(1+.12*h*top/.17)],1))
    a=(np.concatenate(V),gridF(5,160)[:,::-1]);bs=[ball(np.array([.185*np.cos(k),.182,.185*np.sin(k)]),.021) for k in np.arange(5)*2*np.pi/5+np.pi*0]
    bs=[ball(np.array([.183*np.cos(k),.185,.183*np.sin(k)]),.021) for k in np.arange(5)*2*np.pi/5]
    g=[ball(np.array([.163*np.cos(k),.045,.163*np.sin(k)]),.019) for k in(np.arange(10)+.5)*2*np.pi/10];return join(a,*bs),join(*g)
def headset():
    """katta quloqchin: tasma quloqlar oldidan o'tadi, kosachalar yonoqda (rasmdagidek)"""
    from scipy.spatial import cKDTree
    ph=np.linspace(-.02,np.pi+.02,60);D=np.stack([np.cos(ph),np.sin(ph)*1.0,.42*np.ones(60)],1);D/=np.linalg.norm(D,axis=1)[:,None];v=Hv-C;r=np.linalg.norm(v,axis=1);_,j=cKDTree(v/r[:,None]).query(D,k=6);rr=r[j].mean(1);k=np.ones(7)/7;rr=np.convolve(np.pad(rr,3,'edge'),k,'valid');p=C+D*(rr*1.02+.055)[:,None];band=tube(p,.036);cups=[];pads=[]
    for s in(-1,1):
        q=lathe([(0,.085),(.09,.080),(.145,.055),(.165,.02),(.16,-.02),(0,-.022)],44);w=lathe([(0,.0),(.13,.0),(.172,-.018),(.172,-.065),(.13,-.085),(0,-.085)],44);c=p[0 if s>0 else -1]+[s*.02,-.03,-.02];f=lambda x:R.from_euler('y',-s*24,degrees=True).apply(x[:,[1,0,2]]*[s,1,1])+c
        cups.append((f(q[0]),q[1][:,::s]));pads.append((f(w[0]),w[1][:,::s]))
    return join(band,*cups),join(*pads)
def glasses():
    P=[];t=np.linspace(0,2*np.pi,72)
    for s in(-1,1):
        c,f=EYE[s];c=c+f[2]*.062;q=c+(np.cos(t)[:,None]*f[0]*.152+np.sin(t)[:,None]*f[1]*.150);P.append(tube(q,.0125,14))
    a,b=[EYE[s][0]+EYE[s][1][2]*.066-s*EYE[s][1][0]*.150+[0,.03,0] for s in(-1,1)];m=(a+b)/2+[0,.018,.03];u=np.linspace(0,1,14)[:,None];P.append(tube((1-u)**2*a+2*u*(1-u)*m+u*u*b,.0115,14))
    for s in(-1,1):
        c,f=EYE[s];a=c+f[2]*.062+s*f[0]*.152+[0,.02,0];P.append(tube(np.linspace(a,[s*.555,a[1]+.015,.33],10),.010,12))
    return join(*P)
def book():
    n=22;u=np.linspace(0,1,n);w=.25;h=.17;pg=[];cv=[]
    for s in(-1,1):
        x=s*u*w;z=.040*np.sin(u*np.pi*.85)*(1-u*.35)+u*.055;
        def slab(z0,z1,W,H):
            top=np.stack([x*W,z+z1],1);bot=np.stack([x*W,z+z0],1);o=np.r_[top,bot[::-1]];V=np.concatenate([np.c_[o[:,0],np.full(2*n,y),o[:,1]] for y in(-H,-H,H,H)]);V[:2*n]=[0,-H,.03];V[-2*n:]=[0,H,.03];return V,gridF(4,2*n)[:,::s]
        pg.append(slab(.0,.024,1,h));cv.append(slab(-.018,-.002,1.05,h*1.07))
    return join(*pg),join(*cv)
def trophy():
    cup=lathe([(0,.0),(.09,.0),(.095,.02),(.03,.045),(.022,.10),(.06,.13),(.115,.20),(.130,.30),(.138,.34),(.126,.34),(.115,.29),(.09,.21),(0,.15)],56);H=[]
    for s in(-1,1):
        t=np.linspace(-1.45,1.45,24);H.append(tube(np.stack([s*(.115+.075*np.cos(t)),.245+.07*np.sin(t),0*t],1),.0125,12))
    st=star(.05);return join(cup,*H,(st[0]+[0,.255,.128],st[1]))
