"""Tana yorliqlari, ranglari, suyak og'irliklari va mo'yna ildizlari -> H/rig.npz"""
import numpy as np,sys
from scipy import sparse
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
g=np.load('H/geo.npz');M,O,C=g['M'],g['O'],g['C'];Hv,Hf,Ev,Ef,B,Bf=[g[k] for k in('Hv','Hf','Ev','Ef','B','Bf')]
rng=np.random.default_rng(3)
def vn(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);o=np.zeros_like(V)
    for i in range(3):np.add.at(o,F[:,i],n)
    return o/np.maximum(np.linalg.norm(o,axis=1),1e-12)[:,None]
x,y,z=B.T
# qismlar: 0 xudi 1 qo'lR(ko'tarilgan) 2 qo'lL 3 oyoq 4 dum 5 bo'yin
dR=np.array([-.64,.1,.76]);dR/=np.linalg.norm(dR);cR=np.array([-.435,-.1,.265])+dR*.065
part=np.zeros(len(B),int);tail=(z<-.275)|((z<-.19)&(y<-.47));hem=y<-.495-.28*z
part[hem]=3;part[tail]=4
hand=(y<-.43+(x-.41)*.37)&(x>.352)&(z>.09)&(y>-.66)&(((x-.51)/.172)**2+((y-.49+.98)/.175)**2+((z-.25)/.19)**2<1);part[hand]=2
part[((B-cR)@dR>0)&(x<-.3)&(y>-.34)]=1
part[(np.abs(x-.045)<.10)&(y>-.135+.55*np.abs(x-.03))&(z>.2)&(y<.03)]=5
# xudi+qo'l: o'ng yarmi va uning oynasi; oyoq va dum asl holicha, xudi ichiga kirib turadi
import trimesh
XM=.01
fp=part[Bf];hf_=np.isin(fp,[0,1,5]).all(1)|(np.isin(fp,[0,1,5]).sum(1)>=2);
hm=trimesh.Trimesh(B,Bf[hf_],process=False);hm=hm.slice_plane([XM,0,0],[-1,0,0]);hm.merge_vertices(digits_vertex=6);hm.remove_unreferenced_vertices()
def big(m):
    n=len(m.vertices);F=np.asarray(m.faces);g_=sparse.coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(n,n));import scipy.sparse.csgraph as cg_;l=cg_.connected_components(g_,directed=False)[1];k=l==np.bincount(l).argmax();o=trimesh.Trimesh(m.vertices,F[k[F].all(1)],process=False);o.remove_unreferenced_vertices();return o
hm=big(hm);HV=np.array(hm.vertices);HF=np.asarray(hm.faces);tr=cKDTree(B);pl=part[tr.query(HV)[1]];pl[np.isin(pl,[2,3,4])]=0
on=np.abs(HV[:,0]-XM)<2e-4;HV[on,0]=XM;nR=len(HV);idx=np.arange(nR);mir=np.where(on,idx,-1);mir[~on]=nR+np.arange((~on).sum())
MV=HV[~on]*[-1,1,1]+[2*XM,0,0];V2=np.r_[HV,MV];F2=np.r_[HF,mir[HF][:,::-1]];P2=np.r_[pl,np.where(pl[~on]==1,2,pl[~on])];src=np.r_[idx,idx[~on]]
# choknni silliqlash
A_=sparse.coo_matrix((np.ones(len(F2)*3),(F2.T.ravel(),np.roll(F2,-1,1).T.ravel())),shape=(len(V2),)*2).tocsr();A_=A_+A_.T;A_.data[:]=1;dg_=np.asarray(A_.sum(1)).ravel();ws=np.exp(-((V2[:,0]-XM)/.022)**2)[:,None]*.9
for _ in range(25):V2=V2*(1-ws)+ws*(A_@V2/dg_[:,None])
print('xudi',len(V2),V2.min(0).round(2),V2.max(0).round(2),'chok',on.sum())
Bn0=vn(B,Bf);hy=-.495-.28*z;lo=(part==3)|(part==4)|((part==0)&(y<hy+.075)&(y>hy-.2)&~((np.abs(x)>.37)&(z>.05)));lo&=~((part==2))
LF=Bf[lo[Bf].all(1)];lm=trimesh.Trimesh(B,LF,process=False);lm.remove_unreferenced_vertices();lm=big(lm);LV=np.array(lm.vertices);_j=tr.query(LV)[1];up_=LV[:,1]-(-.495-.28*LV[:,2]);LP=part[_j].copy();push=np.clip((up_+.03)/.035,0,1);LV=LV-Bn0[_j]*(push*.075*(LP!=4))[:,None];sh_=np.clip((up_+.07)/.07,0,1)*.075*(LP!=4);LV[:,0]-=(LV[:,0]-XM)*sh_*np.clip((np.abs(LV[:,0]-XM)-.12)/.12,0,1);tuck=(up_>-.004)&(LP!=4);LP[LP==0]=3
B=np.r_[V2,LV];Bf=np.r_[F2,np.asarray(lm.faces)+len(V2)];part=np.r_[P2,LP];tuck=np.r_[np.zeros(len(V2),bool),tuck];mside=np.r_[np.zeros(nR,bool),np.ones(len(MV),bool),np.zeros(len(LV),bool)];x,y,z=B.T
Bn=vn(B,Bf);np.savez('H/geo2.npz',Hv=Hv,Hf=Hf,Ev=Ev,Ef=Ef,B=B,Bf=Bf,M=M,O=O,C=C,tuck=tuck,XM=XM)
# ---- suyaklar (dam holati)
J=dict(hips=(0,-.62,.04),spine=(0,-.46,.06),chest=(0,-.25,.06),neck=(0,-.06,.04),
 shR=(-.24,-.12,.06),elR=(-.37,-.12,.2),wrR=(-.45,-.09,.28),shL=(.27,-.15,.06),elL=(.43,-.28,.14),wrL=(.5,-.40,.2),
 lgR=(-.23,-.60,.03),ftR=(-.27,-.84,.02),lgL=(.23,-.60,.03),ftL=(.29,-.84,.02))
mx_=lambda v:(2*.01-v[0],v[1],v[2])
for k_ in('sh','el','wr'):J[k_+'L']=mx_(J[k_+'R'])
# dum markaziy chizig'i
zt=[(-.17,-.53),(-.28,-.595),(-.42,-.63),(-.555,-.55),(-.61,-.41),(-.585,-.27),(-.5,-.15)]
T=B[part==4];tp=[]
for a,b in zt:
    k=np.hypot(T[:,2]-a,T[:,1]-b)<.09;c=T[k];tp.append([.5*(c[:,0].min()+c[:,0].max()),b,a])
tp=np.array(tp);print('dum',tp.round(2).tolist())
names=['hips','spine','chest','neck','shR','elR','wrR','shL','elL','wrL','lgR','ftR','lgL','ftL']+['t%d'%i for i in range(6)]
JP=np.array([J[n] for n in names[:14]]+list(tp[:6]))
par=[-1,0,1,2,2,4,5,2,7,8,0,10,0,12,0,14,15,16,17,18]
# og'irlik: issiqlik tarqalishi (qism chegarasi bo'ylab mesh topologiyasi)
n=len(B);E=np.concatenate([Bf[:,[0,1]],Bf[:,[1,2]],Bf[:,[2,0]]]);E=np.unique(np.sort(E,1),axis=0)
# oyoq<->qo'l kaftini ajratish
bad=np.zeros(len(E),bool)
E=E[~bad];print('ajratilgan',bad.sum())
W_=sparse.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n));W_=(W_+W_.T).tocsr();dg=np.asarray(W_.sum(1)).ravel()
seed=np.full(n,-1);
def cap(a,b,r):
    a,b=np.array(a),np.array(b);t=np.clip((B-a)@(b-a)/((b-a)@(b-a)),0,1);return np.linalg.norm(B-a-t[:,None]*(b-a),axis=1)<r
i={k:q for q,k in enumerate(names)}
seed[(part==0)&(np.abs(x)<.15)&(y>-.21)]=i['chest'];seed[(part==0)&(np.abs(x)<.2)&(y<-.40)&(y>-.425)]=i['spine'];seed[(part==0)&(y<-.44-.28*np.maximum(z,-.1))]=i['hips'];seed[(part==0)&(z<-.02)&(np.abs(x)<.18)&(y>-.3)]=i['chest']
seed[(part==0)&(y>.045)&(z<.12)&(np.abs(x-XM)<.37)]=i['neck'];seed[part==5]=i['neck']
seed[part==3]=-1;seed[(part==3)&(np.abs(x)<.05)]=i['hips'];seed[(part==3)&(y<-.55)&(y>-.6)]=i['hips']
for s_,l,f in((-1,'lgR','ftR'),(1,'lgL','ftL')):
    seed[(part==3)&(x*s_>.12)&(y<-.70)&(y>-.76)]=i[l];seed[(part==3)&(x*s_>0)&(y<-.88)]=i[f]
seed[part==1]=i['wrR'];seed[part==2]=i['wrL']
Bm=np.where(mside[:,None],B*[-1,1,1]+[2*XM,0,0],B);sR=(Bm-np.array(J['shR']))@dR
for sd,ms in(('R',~mside),('L',mside)):
    q_=ms&(part==0)&(Bm[:,0]<-.25)&(Bm[:,1]>-.3);seed[q_&(np.abs(sR-.14)<.02)&(z>.08)&(Bm[:,0]<-.27)]=i['el'+sd];seed[q_&(np.abs(sR-.03)<.012)&(Bm[:,1]>-.28)]=i['sh'+sd]
tt=np.linalg.norm(np.diff(tp,axis=0),axis=1);sc=np.r_[0,np.cumsum(tt)]
def along(P):
    best=np.full(len(P),9.);t=np.zeros(len(P))
    for k in range(6):
        a,b=tp[k],tp[k+1];u=np.clip((P-a)@(b-a)/((b-a)@(b-a)),0,1);d=np.linalg.norm(P-a-u[:,None]*(b-a),axis=1);m=d<best;best[m]=d[m];t[m]=sc[k]+u[m]*tt[k]
    return t/sc[-1]
ta=along(B)
for k in range(6):
    a=(sc[k]+.35*tt[k])/sc[-1];b=(sc[k]+.65*tt[k])/sc[-1];seed[(part==4)&(ta>a)&(ta<b)]=i['t%d'%k]
seed[(part==4)&(ta>.93)]=i['t5']
fr=seed<0;print('urug',np.bincount(seed[seed>=0],minlength=20));nb=len(names)
S=np.zeros((n,nb));S[~fr,seed[~fr]]=1
# iterativ Jacobi o'rniga CG
A=sparse.diags(dg+1e-9)-W_;Aff=A[fr][:,fr].tocsr();rhs=-A[fr][:,~fr]@S[~fr]
from scipy.sparse.linalg import cg
Dm=sparse.diags(1/Aff.diagonal())
for q in range(nb):
    if np.abs(rhs[:,q]).sum()==0:continue
    S[fr,q]=cg(Aff,rhs[:,q],maxiter=700,rtol=1e-3,M=Dm)[0]
S=np.clip(S,0,1);S/=np.maximum(S.sum(1),1e-9)[:,None];S=S**1.3;S/=np.maximum(S.sum(1),1e-9)[:,None]
S[S.sum(1)<.5]=np.eye(nb)[2]
np.savez('H/rig.npz',part=part,W=S.astype('f4'),JP=JP,par=par,names=names,tp=tp,ta=ta,Bn=Bn)
