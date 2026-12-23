"""Panja va qo'ldagi buyum siluetlari: python hands.py OUT -> OUT/hands.json {klip:[[ [x,y]... ] har kadr]} — bo'yindagi libos ularning ortida chiziladi."""
import sys,json;sys.path.insert(0,'H')
import warnings;warnings.filterwarnings('ignore')
from wear import *
from scipy.spatial import ConvexHull
W,H_=480,540;h=Hori(.8);h.camera(-7,-5,dist=5.35,look=(0,.10,0),lens=60);sc=bpy.context.scene;sc.render.resolution_x=W;sc.render.resolution_y=H_
c=h.cam;bpy.context.view_layer.update();M=np.array(c.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(),x=W,y=H_)@c.matrix_world.inverted())
def P2(X):q=np.c_[b3(X),np.ones(len(X))]@M.T;q=q[:,:2]/q[:,3:];return np.stack([(q[:,0]*.5+.5)*W,(.5-q[:,1]*.5)*H_],1)
def hull(X,g):
    p=X[ConvexHull(X).vertices];c=p.mean(0);d=p-c;p=c+d*(1+g/np.linalg.norm(d,axis=1,keepdims=True))
    a=np.arctan2(*(p-c).T[::-1]);T=np.linspace(-np.pi,np.pi,17)[:16];o=np.argsort(a);a=a[o];p=p[o];return np.round(np.stack([np.interp(T,np.r_[a[-1]-2*np.pi,a,a[0]+2*np.pi],np.r_[p[-1:,i],p[:,i],p[:1,i]]) for i in(0,1)],1)).astype(int).tolist()

names=NAMES
G={s:np.isin(BW.argmax(1),[names.index(n) for n in names if n in('wr'+s,'el'+s)]) for s in'RL'} if names else {}
print({s:int(g.sum()) for s,g in G.items()},names)
out={}
for n,(f,T,_) in CL.items():
    if n.startswith('w_'):continue
    D,sec=simulate(n);N=int(round(T*FPS));L=[]
    for k in range(N):
        st=state(D[k],sec[k],k,T);BP=st['bodyfn'](B);z=[]
        for s in'RL':z.append(hull(P2(BP[G[s]][::3]),3))
        for nm,V,F,m in st['props']:
            if nm=='star':
                q=P2(V);cc=q.mean(0);a=np.arctan2(*(q-cc).T[::-1]);r=np.linalg.norm(q-cc,axis=1);T_=np.linspace(-np.pi,np.pi,41)[:40];z.append([np.round(cc+np.array([np.cos(t),np.sin(t)])*r[np.abs(np.angle(np.exp(1j*(a-t))))<.09].max(initial=1)).astype(int).tolist() for t in T_])
            elif nm in('bk1','bk2','tr'):z.append(hull(P2(V),1))
        L.append(z)
    out[n]=L
json.dump(out,open(sys.argv[1]+'/hands.json','w'),separators=(',',':'));print({k:len(v) for k,v in out.items()})
