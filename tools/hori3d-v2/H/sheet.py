import sys;sys.path.insert(0,'H')
from scene import *
from anim import *
h=Hori(.8);at=dict(salom=.95,xursand=.36,hayajon=.9,oylash=1.0,kozqis=.8,xafa=1.4,hayrat=.42,dalda=1.1,uyqu=1.,tingla=.3,gapir=.85,galaba=.42,dars=.6,kubok=1.1,idle=.3,yur=.25)
ns=sys.argv[2].split(',');off=int(sys.argv[3])
for i,n in enumerate(ns):
    f,T,_=CL[n];D,sec=simulate(n);k=int(at[n]*FPS);st=state(D[k],sec[k],k,T);h.pose(st);h.props(st['props']);h.camera(-7,-5,dist=5.35,look=(0,.10,0),lens=60);h.render('%s_%d.png'%(sys.argv[1],off+i),eval(sys.argv[4]) if len(sys.argv)>4 else (400,460),14);print(n,{a:round(b,3) for a,b in st['pen'].items()})
