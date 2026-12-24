import sys,os,time;sys.path.insert(0,'H')
import warnings;warnings.filterwarnings('ignore')
from scene import *
from anim import *
out,W_,H_,spp=sys.argv[1],*map(int,sys.argv[2:5]);jobs=[j.split(':') for j in sys.argv[5].split(',')];h=Hori(.5);bpy.context.scene.render.threads_mode='FIXED';bpy.context.scene.render.threads=2;os.makedirs(out,exist_ok=True)
for n,*ts in jobs:
    f,T,_=CL[n];D,sec=simulate(n)
    for t in ts:
        t0=time.time();k=min(int(float(t)*FPS),len(D)-1);st=state(D[k],sec[k],k,T);h.pose(st);h.props(st['props']);h.camera(-7,-5,dist=5.35,look=(0,.10,0),lens=60);t1=time.time();h.render(f'{out}/{n}_{t}.png',(W_,H_),spp);print(n,t,round(t1-t0,1),round(time.time()-t1,1),{k:round(v,3) for k,v in st['pen'].items()} if isinstance(st['pen'],dict) else '',flush=True)
