"""har klip, har kadr: panja boshga kirishi, sakrash (kadrlararo), halqa choki"""
import sys;sys.path.insert(0,'H')
import warnings;warnings.filterwarnings('ignore')
from anim import *
for n in sys.argv[1].split(','):
    f,T,_=CL[n];D,sec=simulate(n);N=len(D);pw=[];pen=-9
    for k in range(N):
        d=D[k];st=state(d,sec[k],k,T);pen=max(pen,max(st['pen'].values()));pw.append(np.r_[st['bodyrigid']('wrR',PALM_R),st['bodyrigid']('wrL',PALM_L),st['headfn'](np.array([[0,.24,.6]]))[0]])
    P=np.array(pw).reshape(N,3,3);v=np.linalg.norm(np.roll(P,-1,0)-P,axis=2);a=np.linalg.norm(np.roll(P,-1,0)-2*P+np.roll(P,1,0),axis=2)
    print(f'{n:8s} kadr {N:3d} kirish {pen:+.3f} max tezlik {v.max():.3f} max sakrash {a.max():.3f} @{np.unravel_index(a.argmax(),a.shape)} chok {v[-1].max():.3f}')
