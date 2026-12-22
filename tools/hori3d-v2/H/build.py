"""Hori aktivlari: skaner (rasmdan qurilgan shakl) -> toza bosh, quloq, tana, og'irliklar. Hammasi dunyo ramkasida (y yuqori, z old)."""
import trimesh,numpy as np,sys,time
from scipy.spatial import cKDTree
from scipy import sparse
import scipy.sparse.csgraph
from scipy.sparse.linalg import splu
import fast_simplification as fs
t0=time.time()
def comps(m):
    n=len(m.vertices);F=np.asarray(m.faces);g=sparse.coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(n,n));_,l=sparse.csgraph.connected_components(g,directed=False);c=np.bincount(l);print('bolaklar',np.sort(c)[::-1][:5]);k=l==c.argmax();o=trimesh.Trimesh(m.vertices,F[k[F].all(1)],process=False);o.remove_unreferenced_vertices();return o
m=trimesh.load('a7_0.glb',force='mesh',process=False);V=np.asarray(m.vertices,float);F=np.asarray(m.faces);hf=np.load('hf.npz');M,O=hf['M'],hf['O'];d=np.load('paint.npz')
P=(V-O)@M.T                                   # bosh ramkasi: x simmetriya, z old
# ---------- BOSH QOBIG'I
C=np.array([0,.42,.2]);ax=np.array([0,-.27,.46]);ax/=np.linalg.norm(ax);ux=np.array([1.,0,0]);uy=np.cross(ax,ux);uy=-uy if uy[1]<0 else uy
nt,nf=300,560;s=np.linspace(0,1,nt);th=np.pi*(.34*s+.66*s**2.6);ph=np.linspace(0,2*np.pi,nf,endpoint=False)
T,H=np.meshgrid(th,ph,indexing='ij');D=(np.sin(T)*np.cos(H))[...,None]*ux+(np.sin(T)*np.sin(H))[...,None]*uy+np.cos(T)[...,None]*ax;D=D.reshape(-1,3)
Q=P-C;r=np.linalg.norm(Q,axis=1);q=Q/r[:,None];x,y,z=np.abs(P[:,0]),P[:,1],P[:,2]
w=np.ones(len(P));w[(y<.0)|((z<.3)&(y<.17))|((z<.42)&(y<.05))]=0
w[(y>.44)&(x>.24+.0*y)&(z<.46)&(z>.02)&((x-.0)>.24)]=0            # quloqlar
w[((x-.215)/.185)**2+((y-.36)/.185)**2<1]=0;w[(x<.1)&(y<.31)&(z>.3)]=0;w[(x<.17)&(y<.135)&(z>.3)]=0;w[(x<.085)&(y>.165)&(y<.27)&(z>.55)]=0
w[r<.3]=0;w[(y>.83)&(x<.26)&(z>.1)]=0
# qolgan ichki yuzalar: yo'nalish bo'yicha eng tashqisi
k=np.where(w>0)[0];k=k[::2];tq=cKDTree(q[k]);
from scipy.special import sph_harm_y
from scipy import ndimage as N
def basis(d,L=11):
    # qutb = +z; simmetriya: faqat x bo'yicha juft funksiyalar
    th_=np.arccos(np.clip(d[:,2],-1,1));ph_=np.arctan2(d[:,0],d[:,1]);o=[];ls=[]
    for l in range(L+1):
        for m_ in range(l+1):o.append(np.real(sph_harm_y(l,m_,th_,ph_))*(1 if m_==0 else 1.414));ls.append(l)
    return np.stack(o,1),np.array(ls)
key=(q[k]/.03).round().astype(int);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();mx=np.zeros(inv.max()+1);np.maximum.at(mx,inv,r[k]);ok=r[k]>mx[inv]-.04
n_=np.bincount(inv[ok],minlength=len(mx));rr=np.bincount(inv[ok],r[k][ok],minlength=len(mx))/np.maximum(n_,1);qq=np.stack([np.bincount(inv[ok],q[k][ok][:,i],minlength=len(mx))/np.maximum(n_,1) for i in range(3)],1);g=n_>3;rr=rr[g];qq=qq[g];qq/=np.linalg.norm(qq,axis=1)[:,None]
Bm,ls=basis(qq);wt=np.ones(len(rr))
for _ in range(6):
    co=np.linalg.solve((Bm*wt[:,None]).T@Bm+np.diag(2e-4*(ls*(ls+1.))**2),(Bm*wt[:,None]).T@rr);e_=np.abs(Bm@co-rr);wt=1/(1+(e_/.03)**2)
print('moslash xatosi',np.median(e_),np.percentile(e_,90),len(rr))
A=(basis(D)[0]@co).reshape(nt,nf)
e_=1/np.sqrt((D[:,0]/.555)**2+(D[:,1]/.485)**2+(D[:,2]/.43)**2).reshape(nt,nf);up=np.clip((D[:,1].reshape(nt,nf)-.18)/.45,0,1);up=up*up*(3-2*up);k_=18.;sm_=np.log(np.exp(k_*A)+np.exp(k_*e_))/k_-np.log(2)/k_*np.exp(-np.abs(A-e_)*k_);A=A*(1-up)+(.05*sm_+.95*e_)*up
Hv=C+D*A.reshape(-1,1)
g2=lambda cx,cy,sx,sy:np.exp(-.5*(((Hv[:,0]-cx)/sx)**2+((Hv[:,1]-cy)/sy)**2))
bump=.078*np.maximum(g2(.058,.172,.058,.046),g2(-.058,.172,.058,.046))+.035*g2(0,.215,.05,.05)+.050*g2(0,.03,.085,.045)
Hv=Hv+(Hv[:,2]>.35)[:,None]*bump[:,None]*np.array([0,-.12,1]);A=np.linalg.norm(Hv-C,axis=1).reshape(nt,nf)
i=np.arange(nt-1)[:,None]*nf;a=(i+np.arange(nf));b=(i+(np.arange(nf)+1)%nf);Hf=np.concatenate([np.stack([a,a+nf,b],-1).reshape(-1,3),np.stack([b,a+nf,b+nf],-1).reshape(-1,3)])
hm=trimesh.Trimesh(Hv,Hf,process=False)
if hm.volume<0:Hf=Hf[:,::-1];hm=trimesh.Trimesh(Hv,Hf,process=False)
print('bosh',Hv.min(0).round(3),Hv.max(0).round(3),time.time()-t0)
def inside(Pt,off=0.):                          # bosh qobig'iga nisbatan masofa (radial)
    v=Pt-C;rr=np.linalg.norm(v,axis=1);dd,j=cKDTree(D).query(v/rr[:,None],k=3);return rr-A.reshape(-1)[j].mean(1)-off
rad=inside(P)
# ---------- QULOQ (o'ng, aniqrog'i) -> oyna
e=(P[:,0]>.27)&(rad>-.03)&(((P[:,0]-.475)/.215)**2+((P[:,1]-.715)/.235)**2<1.12)&(P[:,2]<.45);fe=e[F].all(1);me=trimesh.Trimesh(P,F[fe],process=False);me.remove_unreferenced_vertices();me=comps(me)
v2,f2=fs.simplify(me.vertices.astype('f4'),me.faces,target_count=36000);me=trimesh.Trimesh(v2,f2);trimesh.smoothing.filter_taubin(me,iterations=25);print('quloq',len(me.vertices),me.vertices.min(0).round(3),me.vertices.max(0).round(3))
Ev=np.asarray(me.vertices);Ef=np.asarray(me.faces)
# ---------- TANA
paw=(V[:,0]<-.36)&(V[:,2]>.1)&(V[:,1]<.13)&(rad>.02)
cut=(V[:,0]>-.765)&((P[:,1]<np.where(P[:,2]>.2,np.where((np.abs(P[:,0])<.15)&(P[:,2]>.30),-.045,-.012),.135))|paw)&~((rad<.02)&(P[:,1]>-.06))
fb=cut[F].all(1);Fb=F[fb];Fb=Fb[(Fb[:,0]!=Fb[:,1])&(Fb[:,1]!=Fb[:,2])&(Fb[:,0]!=Fb[:,2])];_,u=np.unique(np.sort(Fb,1),axis=0,return_index=True);mb=trimesh.Trimesh(V,Fb[u],process=False);mb.remove_unreferenced_vertices();mb=comps(mb)
trimesh.smoothing.filter_taubin(mb,iterations=6)
_e=np.sort(np.asarray(mb.edges),1);_u,_c=np.unique(_e,axis=0,return_counts=True);_b=_u[_c==1];_V=np.array(mb.vertices)
for _ in range(60):
    _s=np.zeros_like(_V);_n=np.zeros(len(_V))
    for a_,b_ in((0,1),(1,0)):np.add.at(_s,_b[:,a_],_V[_b[:,b_]]);np.add.at(_n,_b[:,a_],1)
    k_=_n>0;_V[k_]=.5*_V[k_]+.5*_s[k_]/_n[k_][:,None]
mb.vertices=_V
B=np.asarray(mb.vertices);Bf=np.asarray(mb.faces);Bn=np.asarray(mb.vertex_normals);print('tana',len(B),len(Bf),time.time()-t0)
np.savez('H/geo.npz',Hv=Hv,Hf=Hf,Ev=Ev,Ef=Ef,B=B,Bf=Bf,M=M,O=O,C=C)
