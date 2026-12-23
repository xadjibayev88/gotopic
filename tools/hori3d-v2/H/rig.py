"""Suyaklar: ikki karrali kvaternion bilan silliq bukish (qo'l ko'targanda yelka ezilmaydi)."""
import numpy as np
from scipy.spatial.transform import Rotation as R
from hori import *
E=lambda x=0,y=0,z=0:R.from_euler('YXZ',[y,x,z],degrees=True)
def unit(v):v=np.asarray(v,float);return v/np.linalg.norm(v)
def aim(a,b,tw=0):
    a,b=unit(a),unit(b);c=np.cross(a,b);s=np.linalg.norm(c);ang=np.arctan2(s,a@b);r=R.from_rotvec(c/max(s,1e-9)*ang);return R.from_rotvec(b*np.radians(tw))*r
def frac(r,f):return R.from_rotvec(r.as_rotvec()*f)
RESTR=unit([-.64,.1,.76]);RESTL=RESTR*[-1,1,1]
HS=np.array([.90,1.07,.98])                                  # kalla nisbati: rasmdagidek yumaloqroq
HPIV=np.array([0.,.03,.10])                                  # bosh ramkasidagi bo'yin nuqtasi
HW=(HPIV@M+O)*[0,1,1]+[.01,0,0]                                                  # dunyodagi joyi
def solve(p):
    """p: root(3) hip,spine,chest(R) head(R) aR,aL(yo'nalish),tR,tL(burama) hR,hL(kaft R) lgR,lgL,ftR,ftL tail[6] sq"""
    I=R.identity();rot={n:I for n in NAMES}
    for k in('hips','spine','chest','neck','lgR','lgL','ftR','ftL'):rot[k]=p.get(k,I)
    for i in range(6):rot['t%d'%i]=p['tail'][i] if 'tail' in p else I
    G=[None]*len(NAMES);T=np.zeros((len(NAMES),3))
    aR=aim(RESTR,p.get('aR',RESTR),p.get('tR',0));aL=aim(RESTL,p.get('aL',RESTL),p.get('tL',0))
    for i,n in enumerate(NAMES):
        pa=PAR[i];g0=G[pa] if pa>=0 else I
        if n[:2] in('sh','el','wr'):
            ch=G[IDX['chest']];A=aR if n[2]=='R' else aL
            g=ch*{'sh':frac(A,.62),'el':A,'wr':A*p.get('h'+n[2],I)}[n[:2]]
        else:g=g0*rot[n]
        G[i]=g;j=JP[i];pj=(T[pa]+G[pa].apply(j)) if pa>=0 else j+np.asarray(p.get('root',(0,0,0)),float)
        T[i]=pj-g.apply(j)
    return G,T
def dqs(P,W,G,T):
    q=np.stack([g.as_quat() for g in G]);ref=q[IDX['chest']];q[(q@ref)<0]*=-1                # x,y,z,w
    t=T;d=.5*np.stack([t[:,0]*q[:,3]+t[:,1]*q[:,2]-t[:,2]*q[:,1],-t[:,0]*q[:,2]+t[:,1]*q[:,3]+t[:,2]*q[:,0],t[:,0]*q[:,1]-t[:,1]*q[:,0]+t[:,2]*q[:,3],-t[:,0]*q[:,0]-t[:,1]*q[:,1]-t[:,2]*q[:,2]],1)
    a=W@q;b=W@d;n=np.linalg.norm(a,axis=1)[:,None];a/=n;b/=n;v,w=a[:,:3],a[:,3:];bv,bw=b[:,:3],b[:,3:]
    out=P+2*np.cross(v,np.cross(v,P)+w*P);return out+2*(w*bv-bw*v+np.cross(v,bv))
def apply(p):
    """-> bodyfn, headfn, bodyrigid"""
    G,T=solve(p);sq=p.get('sq',1.);sx=1/np.sqrt(sq);y0=-1.0;lean=p.get('lean',(0,0))
    def glob(X):
        Y=X.copy();h=(Y[:,1]-y0);k=np.exp(-np.maximum(h-0,0)*0);Y[:,1]=y0+h*sq;Y[:,0]*=sx;Y[:,2]*=sx;Y[:,0]+=lean[0]*np.maximum(h,0)**1.5;Y[:,2]+=lean[1]*np.maximum(h,0)**1.5;return Y+np.asarray(p.get('air',(0,0,0)),float)
    def rigid(n,X):
        i=IDX[n];X=np.asarray(X,float)
        if X.ndim==1:return glob(G[i].apply(X[None])+T[i])[0]
        return glob(G[i].apply(X)+T[i])
    ni=IDX['chest'];hr=p['hcomp'] if 'hcomp' in p else G[ni]*p.get('head',I0);hp=G[IDX['neck']].apply(HW)+T[IDX['neck']]+np.asarray(p.get('hoff',(0,0,0)),float);hs=p.get('hsq',1.)
    def headfn(X):
        Y=(X-HPIV)*HS*np.array([1/np.sqrt(hs),hs,1/np.sqrt(hs)]);return glob(hr.apply(Y)+hp)
    return dict(bodyfn=lambda X:glob(dqs(X,BW,G,T)),headfn=headfn,bodyrigid=rigid,G=G,T=T,hr=hr,hp=hp,glob=glob)
I0=R.identity()
_c=cKDTree((Hv-C)/np.linalg.norm(Hv-C,axis=1)[:,None]);_hr=np.linalg.norm(Hv-C,axis=1)
_tip={k:np.where(part==v)[0][::15] for k,v in(('R',1),('L',2))}
def fit(p,lim=.004,n=14):
    """panja boshga kirsa, qo'lni tashqariga chetlatadi"""
    p=dict(p)
    for _ in range(n):
        c=clear(p,True);ok=True
        for k in 'RL':
            pen,X,nm=c[k]
            if pen>lim:ok=False;v=unit(p.get('a'+k,RESTR if k=='R' else RESTL));p['a'+k]=unit(v+nm*(.05+pen*1.3))
        if ok:break
    return p
def clear(p,full=False):
    """panja/yeng boshga necha birlik kirgan (musbat = kirgan)"""
    G,T=solve(p);a=apply(p);o={}
    for k,ix in _tip.items():
        X=dqs(B[ix],BW[ix],G,T);Y=a['hr'].inv().apply(X-a['hp'])/HS+HPIV-C;r=np.linalg.norm(Y,axis=1);_,j=_c.query(Y/r[:,None]);e=_hr[j]-r;m=int(np.argmax(e));o[k]=(float(e[m]),X[m],a['hr'].apply(Y[m]/r[m])) if full else float(e[m])
    return o
