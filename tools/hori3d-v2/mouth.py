"""Og'iz qatlami: gapirish kliplarida og'iz yopiq chiziladi, ochiq shakllari alohida rasm bo'lib ustiga tushadi (ovozga qarab).
python mouth.py OUT kliplar spp -> OUT/<klip>_<shakl>.png (720x810, shaffof chetli bo'lak) + <klip>.json (har kadr uchun affin)."""
import sys,os,json;sys.path.insert(0,'H')
import warnings;warnings.filterwarnings('ignore')
from scene import *
from anim import *
out,names,spp=sys.argv[1],sys.argv[2].split(','),int(sys.argv[3]);os.makedirs(out,exist_ok=True);W,H_,Z=480,540,1.5
h=Hori(.8);bpy.context.scene.render.threads_mode='FIXED';bpy.context.scene.render.threads=int(sys.argv[4]) if len(sys.argv)>4 else 2
# a1..a4 — jag' ochilishi, o1 o2 — lab cho'chchayishi (o, u), e1 — keng (i, e)
SH=dict(a1=dict(w=.078,o=.024),a2=dict(w=.086,o=.048),a3=dict(w=.094,o=.076),a4=dict(w=.102,o=.102),o1=dict(w=.044,o=.042,r=.8,s=0,p=.006,y=-.016),o2=dict(w=.050,o=.072,r=1.,s=0,p=.0,y=-.030),e1=dict(w=.106,o=.034))
def P2(X):
    bpy.context.view_layer.update();c=h.cam;d=bpy.context.evaluated_depsgraph_get();M=np.array(c.calc_matrix_camera(d,x=W,y=H_)@c.matrix_world.inverted());q=np.c_[b3(X),np.ones(len(X))]@M.T;q=q[:,:2]/q[:,3:];return np.stack([(q[:,0]*.5+.5)*W,(.5-q[:,1]*.5)*H_],1)
cam=lambda:h.camera(-7,-5,dist=5.35,look=(0,.10,0),lens=60)
pt=Hv[(Hv[:,2]>.3)&(np.abs(Hv[:,0])<.17)&(Hv[:,1]>-.03)&(Hv[:,1]<.20)][::9]
for n in names:
    f,T,_=CL[n];D,sec=simulate(n);N=int(round(T*FPS));cam();r=bpy.context.scene.render;r.resolution_x,r.resolution_y=W,H_;A=[state(D[k],sec[k],k,T) for k in range(N)];X=np.stack([P2(a['headfn'](pt)) for a in A]);best=None
    for k in range(0,N,2):
        B_=np.c_[X[k],np.ones(X.shape[1])];Q=np.linalg.solve(B_.T@B_,B_.T);M=np.einsum('ij,njk->nik',Q,X);e=np.linalg.norm(np.einsum('ij,njk->nik',B_,M)-X,axis=2);v=np.percentile(e,98)
        if best is None or v<best[0]:best=(v,k,M,e.max())
    v,k,M,mx=best;json.dump(dict(k=k,m=np.round(M.transpose(0,2,1).reshape(N,6),4).tolist()),open(f'{out}/{n}.json','w'))
    c0=X[k].mean(0);r.use_border=True;r.use_crop_to_border=False;r.border_min_x,r.border_max_x=(c0[0]-62)/W,(c0[0]+62)/W;r.border_min_y,r.border_max_y=1-(c0[1]+62)/H_,1-(c0[1]-46)/H_
    for q in ['0',*SH]:
        d=dict(D[k]);d['mouth']=dict(d['mouth'],**(SH.get(q) or {}));st=state(d,sec[k],k,T);h.pose(st);h.props(st['props']);cam();h.render(f'{out}/{n}_{q}.png',(int(W*Z),int(H_*Z)),spp)
    r.use_border=False
    print(n,'k',k,'xato',round(float(v),2),round(float(mx),2),flush=True)
