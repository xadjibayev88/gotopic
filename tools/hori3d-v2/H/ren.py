import sys,os,time;sys.path.insert(0,'H')
import warnings;warnings.filterwarnings('ignore')
from scene import *
from anim import *
# klip oralig'i: python ren.py out W H spp i n  (har n-kadr)
out,W_,H_,spp,i0,nn=sys.argv[1],*map(int,sys.argv[2:7]);h=Hori(.8);bpy.context.scene.render.threads_mode='FIXED';bpy.context.scene.render.threads=4//nn;j=0
for n in(sys.argv[7].split(',') if len(sys.argv)>7 else CL):
    f,T,_=CL[n][:3];D=None;os.makedirs(f'{out}/{n}',exist_ok=True)
    for k in range(int(round(T*FPS))):
        j+=1;p=f'{out}/{n}/{k:03d}.png'
        if j%nn!=i0 or os.path.exists(p):continue
        if D is None:D,sec=simulate(n)
        st=state(D[k],sec[k],k,T);h.pose(st);h.props(st['props']);h.camera(-7,-5,dist=5.35,look=(0,.10,0),lens=60);h.render(p+'.tmp.png',(W_,H_),spp);os.rename(p+'.tmp.png',p)
