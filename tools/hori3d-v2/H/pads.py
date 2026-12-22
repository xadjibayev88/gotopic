import sys;sys.path[:0]=['.','H']
import trimesh,numpy as np
from scipy.spatial import cKDTree
_g=np.load('H/geo2.npz');B=_g['B'];part=np.load('H/rig.npz',allow_pickle=True)['part']
m=trimesh.load('a7_0.glb',force='mesh',process=False);V=np.asarray(m.vertices);d=np.load('paint.npz');c=d['col'][:,:3];v=d['vis']
r,gg,b=c.T;pk=v&(r>200)&(r-gg>55)&(r-b>25)&(V[:,0]<-.4)&(V[:,1]<.12)
t=cKDTree(V[v]);Bm=np.where((part==2)[:,None],B*[-1,1,1]+[.02,0,0],B);_,j=t.query(Bm,k=8);pr=pk[v][j].mean(1)*((part==1)|(part==2));print((pr>.5).sum());np.save('H/pads.npy',pr.astype('f4'))
