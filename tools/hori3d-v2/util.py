import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as N
def splat(P,C,res=800,span=1.3,c=(0,0),bg=(120,200,120)):
    """P: x o'ng, y yuqori, z kameraga"""
    u=((P[:,0]-c[0])/span+.5)*res;v=(.5-(P[:,1]-c[1])/span)*res
    k=(u>=0)&(u<res-1)&(v>=0)&(v<res-1);u,v,z,C=u[k],v[k],P[k,2],C[k]
    o=np.argsort(z);I=np.full((res,res,3),bg,np.uint8);Z=np.full((res,res),-9.)
    for dx,dy in((0,0),(1,0),(0,1),(1,1)):
        x=(u+dx).astype(int)[o];y=(v+dy).astype(int)[o]
        Zn=np.full((res,res),-9.);J=np.zeros((res,res,3),np.uint8);Zn[y,x]=z[o];J[y,x]=C[o]
        m=Zn>Z+.004;I[m]=J[m];Z[m]=Zn[m]
    return I
def grid(I,span,c=(0,0),step=.1):
    im=Image.fromarray(I);d=ImageDraw.Draw(im);r=im.size[0]
    for k in range(-20,21):
        t=k*step;x=((t-c[0])/span+.5)*r;y=(.5-(t-c[1])/span)*r;col=(255,0,0) if k%5==0 else (255,180,180)
        d.line([(x,0),(x,r)],fill=col);d.line([(0,y),(r,y)],fill=col);d.text((x+2,2),'%.2g'%t,fill=(0,0,0));d.text((2,y+1),'%.2g'%t,fill=(0,0,0))
    return im
