"""python renw.py OUT W H spp i n nomlar qadam  -> OUT/w_<nom>/NNN.png (12 kadr/s tinch holat)"""
import sys,os;sys.path.insert(0,'H')
import warnings;warnings.filterwarnings('ignore')
from wear import *
out,W_,H_,spp,i0,nn=sys.argv[1],*map(int,sys.argv[2:7]);names=sys.argv[7].split(',') if len(sys.argv)>7 and sys.argv[7] else list(HAT);step=int(sys.argv[8]) if len(sys.argv)>8 else 2
f,T,_=CL['idle'];D,sec=simulate('idle');h=Hori(.8);bpy.context.scene.render.threads_mode='FIXED';bpy.context.scene.render.threads=4//nn
for n in [x for i,x in enumerate(names) if i%nn==i0]:
    os.makedirs(f'{out}/w_{n}',exist_ok=True)
    for j,k in enumerate(range(0,int(round(T*FPS)),step)):
        p=f'{out}/w_{n}/{j:03d}.png'
        if os.path.exists(p):continue
        st=state(D[k],sec[k],k,T);h.pose(st);h.props(st['props']+dress(h,n,st));h.camera(-7,-5,dist=5.35,look=(0,.10,0),lens=60);h.render(p+'.tmp.png',(W_,H_),spp);os.rename(p+'.tmp.png',p)
