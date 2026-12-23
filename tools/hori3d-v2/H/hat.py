"""Liboslarni alohida qatlam qilib chiqaradi: python hat.py OUT kliplar spp -> OUT/<klip>_<libos>_<0|1>.png (0=tana,1=bosh) + har kadr uchun affin yurish.
Bosh/tana 'holdout' — kiyim yuz va yung ortida to'g'ri yashirinadi."""
import sys,os,json;sys.path.insert(0,'H')
import warnings;warnings.filterwarnings('ignore')
from wear import *
out,names,spp=sys.argv[1],sys.argv[2].split(','),int(sys.argv[3]);os.makedirs(out,exist_ok=True);W,H_=480,540
h=Hori(.8);bpy.context.scene.render.threads_mode='FIXED';bpy.context.scene.render.threads=int(sys.argv[4]) if len(sys.argv)>4 else 4
from mathutils import Matrix
def P2(X):
    bpy.context.view_layer.update();c=h.cam;d=bpy.context.evaluated_depsgraph_get();M=np.array(c.calc_matrix_camera(d,x=W,y=H_)@c.matrix_world.inverted());q=np.c_[b3(X),np.ones(len(X))]@M.T;q=q[:,:2]/q[:,3:];return np.stack([(q[:,0]*.5+.5)*W,(.5-q[:,1]*.5)*H_],1)
items={o:HAT[o]()[0] for o in HAT};lay=lambda q:1 if len(q)<5 else 0
objs=lambda *a:[x.o if hasattr(x,'o') else x for x in a]
headO=objs(h.head,h.nose,h.fh,*h.eye.values(),*h.ear.values(),*h.fe.values(),*h.fl.values());bodyO=objs(h.body,h.fb,h.neck);hoodO=[h.hood]
front=lambda v:(lambda f:f[::max(1,len(f)//160)])(v[v[:,2]>=np.median(v[:,2])])
res={}
for n in names:
    f,T,_=CL[n];D,sec=simulate(n);N=int(round(T*FPS));h.camera(-7,-5,dist=5.35,look=(0,.10,0),lens=60);A=[state(D[k],sec[k],k,T) for k in range(N)];cam=None
    import bpy as _b;_b.context.scene.render.resolution_x=W;_b.context.scene.render.resolution_y=H_
    tr={};best={}
    for L in(0,1):
        E_=np.zeros((N,N));tot=[]
        for o in items:
            its=[q for q in items[o] if lay(q)==L]
            if not its:continue
            tr[o,L]=np.stack([np.concatenate([P2((a['headfn'] if L else (lambda v,g=(q[4] if len(q)>4 else 'neck'):a['bodyrigid'](g,v)))(front(q[1]))) for q in its]) for a in A])
        if not any(k[1]==L for k in tr):continue
        def fitto(X,k):
            X=X[:,np.isfinite(X).all((0,2))].astype('f8');B_=np.c_[X[k],np.ones(X.shape[1])];Q=np.linalg.solve(B_.T@B_,B_.T);M=np.einsum('ij,njk->nik',Q,X);R_=np.linalg.norm(np.einsum('ij,njk->nik',B_,M)-X,axis=2);return M,R_
        sc=[sum(np.percentile(fitto(tr[o,l],k)[1],95) for o,l in tr if l==L) for k in range(0,N,3)];best[L]=int(np.argmin(sc)*3)
        for o,l in tr:
            if l!=L:continue
            M,R_=fitto(tr[o,l],best[L]);res[f'{n}_{o}_{L}']=dict(m=np.round(M.transpose(0,2,1).reshape(N,6),4).tolist(),k=best[L],e=round(float(np.percentile(R_,95)),2),x=round(float(R_.max()),2))
    for L,k in best.items():
        st=A[k];h.pose(st)
        for x in headO:x.is_holdout=True;x.hide_render=False
        for x in hoodO:x.is_holdout=True;x.hide_render=bool(L)
        for x in bodyO:x.hide_render=True
        for o in items:
            its=[q for q in items[o] if lay(q)==L]
            if not its:continue
            for q in its:pass
            fn={'neck':lambda v:st['bodyrigid']('neck',v),'chest':lambda v:st['bodyrigid']('chest',v)}
            h.props([(f'{o}_{q[0]}',(fn[q[4]] if len(q)>4 else st['headfn'])(q[1]),q[2],q[3]) for q in its]);h.camera(-7,-5,dist=5.35,look=(0,.10,0),lens=60);h.render(f'{out}/{n}_{o}_{L}.png',(720,810),spp)
    print(n,best,{k[len(n)+1:]:(v['e'],v['x']) for k,v in res.items() if k.startswith(n+'_')},flush=True)
    json.dump({k:v for k,v in res.items() if k.startswith(n+'_')},open(f'{out}/{n}.json','w'))
