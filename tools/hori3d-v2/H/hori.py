import numpy as np
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw,ImageFont
import os
D_=os.path.dirname(os.path.abspath(__file__))
g=np.load(D_+'/geo2.npz');rg=np.load(D_+'/rig.npz',allow_pickle=True)
M,O,C=g['M'],g['O'],g['C'];Hv,Hf,Ev,Ef,B,Bf=[g[k].astype(float if k[-1]!='f' else int) for k in('Hv','Hf','Ev','Ef','B','Bf')]
TUCK=g['tuck'];part=rg['part'];BW=rg['W'];JP=rg['JP'];PAR=rg['par'];NAMES=list(rg['names']);ta=rg['ta'];IDX={n:i for i,n in enumerate(NAMES)}
def lin(c):
    c=np.asarray(c,float);return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
def hx(h):return lin([int(h[i:i+2],16)/255 for i in(1,3,5)])
WHITE=hx('#FFF9FD');DARK=hx('#231C2F');PINK=hx('#FF7F93');PINKL=hx('#FFB3BC');PURP=hx('#3F14A8');STR=hx('#191527')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def vnorm(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);o=np.stack([np.bincount(F.ravel(),np.repeat(n[:,i],3),minlength=len(V)) for i in range(3)],1)
    return o/np.maximum(np.linalg.norm(o,axis=1),1e-12)[:,None]
HN=vnorm(Hv,Hf);EN=vnorm(Ev,Ef);BN=vnorm(B,Bf)
# ---------------- yuz joylashuvi
EX,EY=.224,.378;EA,EB,EH=.165,.172,.066
front=Hv[:,2]>.25
_tf=cKDTree(Hv[front][:,:2]);_fi=np.where(front)[0]
def surf(xy):
    d,j=_tf.query(np.atleast_2d(xy),k=6);w=1/(d+1e-5);w/=w.sum(1,keepdims=True);i=_fi[j];return (Hv[i]*w[...,None]).sum(1),(lambda n:n/np.linalg.norm(n,axis=1)[:,None])((HN[i]*w[...,None]).sum(1))
def eyeframe(s):
    p,n=surf([s*EX,EY]);n=n[0]*.75+np.array([0,.0,1])*.45;n/=np.linalg.norm(n);r=np.cross([0,1,0],n);r/=np.linalg.norm(r);u=np.cross(n,r);return p[0],np.stack([r,u,n])
EYE={s:eyeframe(s) for s in(-1,1)}
def eyegrid(nr=60,nt=120):
    r=np.linspace(0,1,nr)[:,None]**.9;t=np.linspace(0,2*np.pi,nt,endpoint=False)[None];X=r*np.cos(t);Y=r*np.sin(t);Z=np.sqrt(np.clip(1-(r*.97)**2,0,1))*np.ones_like(t)
    P=np.stack([X*EA,Y*EB,Z*EH-.017+.012*r],-1).reshape(-1,3);uv=np.stack([X*.5+.5,Y*.5+.5],-1).reshape(-1,2);i=(np.arange(nr-1)[:,None]*nt);a=i+np.arange(nt);b=i+(np.arange(nt)+1)%nt
    return P,np.concatenate([np.stack([a,a+nt,b+nt],-1).reshape(-1,3),np.stack([a,b+nt,b],-1).reshape(-1,3)]),uv
EGP,EGF,EGUV=eyegrid()
def _ep(s):
    p,f=EYE[s];q=EGP.copy();rho=np.hypot(q[:,0]/EA,q[:,1]/EB);q[:,2]=0;w=p+q@f;b,n=surf(w[:,:2]);b2,_=surf([s*EX,EY]);h=.040*(1-rho**2)-.005
    from scipy import ndimage as N
    z=((b-p)@f[2]);k=z.reshape(60,120);z=np.where(rho>.0,N.gaussian_filter(k,(3,4),mode=('nearest','wrap')).ravel(),z);return w+f[2]*(z+h)[:,None],f[2]*h[:,None]
_EP={s:_ep(s) for s in(-1,1)}
def eyepos(s,op=1.):
    c=np.clip(1-op/.35,0,1);return _EP[s][0]-_EP[s][1]*.62*c
# ---------------- bosh rangi
_r=np.random.default_rng(5)
def stripes(P,brow=None):
    """0..1 qora yo'l niqobi (bosh ramkasi). brow: {side:(dy,rot,dx)}"""
    x,y,z=P.T;a=np.abs(x);sd=np.full(len(P),.2);f=z>.2;fy=lambda q:np.where(f,q,.2)
    brow=brow or {}
    for s in(-1,1):
        dy,ro,dx=brow.get(s,(0,0,0));ang=.10+ro;u=(a-.235-dx);v=y-.603-dy;c,q=np.cos(ang),np.sin(ang);uu=u*c+v*q;vv=-u*q+v*c+uu*uu*1.6
        t=np.clip(uu,-.058,.058);dd=np.hypot(uu-t,vv)-(.0315+.10*np.clip(t,-.06,.02)*0);sd=np.where((np.sign(x)==s)&f,np.minimum(sd,dd),sd)
    # peshonadagi yulduz
    h=np.where(y<.675,.158,.21);k=(a/.150)**.62+(np.abs(y-.675)/h)**.62;sd=np.minimum(sd,fy((k-1)*.045))
    # tepa yoylari
    yy=.800-.9*np.maximum(a-.03,0)**2*1.6;wd=.021*np.clip(1-(a/.27)**2,0,1);sd=np.minimum(sd,np.where((a<.27)&f,np.abs(y-yy)-wd,.2))
    # yonoq: tepadagi uchburchak
    def poly(pts):
        pts=np.array(pts);d=np.full(len(P),-9.)
        for i in range(len(pts)):
            p,q=pts[i],pts[(i+1)%len(pts)];e=q-p;n=np.array([e[1],-e[0]])/np.hypot(*e);d=np.maximum(d,(a-p[0])*n[0]+(y-p[1])*n[1])
        return d
    sd=np.minimum(sd,fy(poly([(.375,.285),(.545,.30),(.44,.485)])));sd=np.minimum(sd,fy(poly([(.325,.205),(.36,.155),(.50,.115),(.53,.165),(.44,.212)])))
    # orqa va yon tomon
    bk=z<=.2
    for y0,x0,l in((.60,.62,.34),(.42,.66,.36),(.25,.64,.30)):
        w=.034*np.clip((a-(x0-l))/l,0,1)**.7*np.clip((.26-z)/.12,0,1)
        sd=np.minimum(sd,np.where(z<.26,np.abs(y-y0-.15*(.6-a))-w,.2))
    w=.05*np.clip((y-.45)/.4,0,1);sd=np.minimum(sd,np.where((z<.2),np.hypot(a,0)-w,.2))
    for y0 in(.86,.72):
        w=.026*np.clip(1-a/.30,0,1)**.5;sd=np.minimum(sd,np.where(z<.22,np.abs(y-y0+.6*a*a)-w,.2))
    return sd
# ---------------- og'iz
PADY=.140
def mouthfn(x,y,m):
    """m: w kenglik, o ochilish, s tabassum, y siljish, r dumaloqlik -> (ichkari masofa, lab chizig'i masofasi, u,v)"""
    w,o,s,y0,ro=m['w'],m['o'],m['s'],m.get('y',0),m.get('r',0);a=np.abs(x-m.get('x',0));u=np.clip(a/w,0,1.4)
    pad=m.get('p',.030)*np.sin(np.pi*np.clip(u,0,1)*.98)*(1-ro);top=PADY+y0-pad+s*u**2+ro*o*.45*np.sqrt(np.clip(1-u**2,0,1))
    bot=PADY+y0+s*u**2-pad*(1-ro)*u**3-o*np.clip(1-np.clip(u,0,1)**(2.8-.8*ro),0,1)**(.5)*(1-.45*ro)
    ins=np.minimum(top-y,y-bot);ins=np.where(u<1,ins,-np.hypot(a-w,y-(PADY+y0+s)));e_=m.get('e',1.4);uu=np.clip(a/w,0,e_);top2=PADY+y0-pad*(uu<1)+s*uu**2;line=np.where(a/w<e_,np.abs(y-top2)/np.sqrt(1+(2*s*uu/w)**2),np.hypot(a-w*e_,y-(PADY+y0+s*e_**2)))+.004*np.clip(a/w-1,0,1)
    return ins,line,u,top,bot
def headstate(st):
    P=Hv.copy();x,y,z=P.T;f=z>.3;m=st['mouth'];ins,line,u,top,bot=mouthfn(x,y,m);ins=np.where(f,ins,-1);line=np.where(f,line,1)
    sm=st.get('cheek',0)
    if sm:                                         # tabassumda yonoq ko'tariladi
        for s in(-1,1):P+=HN*(sm*.022*np.exp(-(((x-s*.2)/.09)**2+((y-.18)/.05)**2))*f)[:,None]
    pf=st.get('puff',0)
    if pf:
        for s in(-1,1):P+=HN*(pf*.05*np.exp(-(((x-s*.26)/.11)**2+((y-.14)/.08)**2))*f)[:,None]
    jaw=np.clip(m['o'],0,.2);P[:,1]-=f*jaw*.30*np.exp(-((x/.17)**2+((y-(bot-.03))/.06)**2))
    dep=ss(0,.028,ins)*.095*np.clip(m['o']/.05,0,1);tz=ss(.01,-.012,y-(bot+m['o']*(.60-.22*(x/m['w'])**2)))*(ins>0);dep=dep*(1-.5*tz);P[:,2]-=dep;P[:,1]-=dep*.12
    col=np.tile(WHITE,(len(P),1));sd=stripes(Hv,st.get('brow'));k=ss(.006,-.006,sd)[:,None];col=col*(1-k)+DARK*k
    # ko'z atrofi: terisi oq qoladi; lunj qizarishi
    bl=st.get('blush',.35)
    for s in(-1,1):
        q=np.exp(-(((x-s*.33)/.07)**2+((y-.20)/.045)**2))*f*bl*.45*(1-k[:,0]);col=col*(1-q[:,None])+hx('#FF9DB0')*q[:,None]
    # lab va burun ostidagi chiziq
    ln=ss(.0072,.003,line)*f;ph=ss(.0055,.002,np.abs(x-m.get('x',0)))*((y<.215)&(y>PADY+m.get('y',0)-.002)&f);l=np.maximum(ln,ph)[:,None];col=col*(1-l)+hx('#5A2A3C')*l
    # ichi
    i=ss(-.001,.004,ins)*np.clip(m['o']/.012,0,1);oc=np.tile(hx('#47091A'),(len(P),1));dk=ss(.0,.05,top-y)[:,None];oc=oc*(1-.0*dk)
    th=bot+m['o']*(.60-.22*(x/m['w'])**2);tn=ss(.006,-.006,y-th)[:,None]*ss(1.0,.8,np.abs(x)/(m['w']*.86))[:,None];oc=oc*(1-tn)+hx('#F25D73')*tn
    gr=ss(.006,.001,np.abs(x))*ss(.0,.02,th-y);oc=oc*(1-.25*gr[:,None])
    for s in(-1,1):                                # kichik oq tishlar
        cx=s*m['w']*.56;ht=.0145*np.clip(m['o']/.07,0,1);t=(y>top-ht*(1-(np.abs(x-cx)/.0085)**2.2))&(np.abs(x-cx)<.0085);oc[t]=hx('#FFFFFF')
    i=i[:,None];col=col*(1-i)+oc*i
    return P,col,ins,line
# ---------------- quloq
def earcol(P,N):
    e=np.hypot((P[:,0]-.478)/.200,(P[:,1]-.712)/.222);fr=(N[:,2]*.9+N[:,0]*-.1>-.05)
    c=np.tile(WHITE,(len(P),1));q=ss(.58,.30,np.hypot((P[:,0]-.468)/.2,(P[:,1]-.69)/.222))[:,None];c=c*(1-q)+hx('#FFA3AE')*q
    k=np.where(fr,ss(.76,.83,e),1.)[:,None];return c*(1-k)+DARK*k,np.where(fr,np.where(e<.30,0.,.55),1.)
ECOL,ELEN=earcol(Ev,EN)
# ---------------- tana
def logo():
    S=1024;im=Image.new('L',(S,S),0);d=ImageDraw.Draw(im);f=ImageFont.truetype(D_+'/../pop.ttf',205)
    d.polygon([(512,120),(790,245),(512,370),(234,245)],fill=255);d.polygon([(352,330),(512,402),(672,330),(672,430),(512,520),(352,430)],fill=255);d.line([(512,385),(352,313)],fill=0,width=14);d.line([(512,385),(672,313)],fill=0,width=14)
    d.line([(752,262),(752,400)],fill=255,width=20);d.ellipse([732,390,772,440],fill=255);w=d.textlength('GoTopic',font=f);d.text((512-w/2,560),'GoTopic',font=f,fill=255);return im
LG=np.asarray(logo(),float)/255
def strm(P):
    x,y,z=P.T;f=(z>.15)
    def pl(p,w):
        p=np.array(p);d=np.full(len(P),9.)
        for i in range(len(p)-1):
            a,b=p[i],p[i+1];t=np.clip(((x-a[0])*(b-a)[0]+(y-a[1])*(b-a)[1])/((b-a)@(b-a)),0,1);d=np.minimum(d,np.hypot(x-a[0]-t*(b-a)[0],y-a[1]-t*(b-a)[1]))
        return ss(w+.003,w-.003,d)*f
    q=[(-.150,-.105),(-.168,-.25),(-.165,-.375)];return pl(q,.0165),pl([(.02-a,b) for a,b in q],.0165)
def bodycol(P,part,ta):
    x,y,z=P.T;c=np.tile(WHITE,(len(P),1));hd=(part==0);c[hd]=PURP
    # dum halqalari
    t=ta;k=np.zeros(len(P))
    for a,b in((.10,.19),(.29,.42),(.52,.66),(.74,.86)):k=np.maximum(k,ss(a-.008,a+.008,t)*ss(b+.008,b-.008,t))
    k=k*(part==4)
    # oyoq yo'llari
    for s in(-1,1):
        cx=s*.25;az=np.arctan2(z-.03,(x-cx)*s)     # 0 = tashqi yon
        for y0,l in((-.665,1.25),(-.765,1.15)):
            w=.024*np.clip(1-(az-.35)**2/l**2,0,1)**.6;k=np.maximum(k,ss(.004,-.004,np.abs(y-y0-.035*np.cos(az*1.4))-w)*(part==3)*(np.sign(x)==s)*(w>.002))
    c=c*(1-k[:,None])+DARK*k[:,None]
    a,b=strm(P);q=(np.maximum(a,b)*hd)[:,None];c=c*(1-q)+STR*q
    return c
BCOL=bodycol(B,part,ta)
def _sm(q,it=14):
    from scipy import sparse
    n=len(B);r=np.r_[Bf[:,0],Bf[:,1],Bf[:,2]];c=np.r_[Bf[:,1],Bf[:,2],Bf[:,0]];A=sparse.coo_matrix((np.ones(len(r)),(r,c)),shape=(n,n)).tocsr();A=A+A.T;d=np.asarray(A.sum(1)).ravel()
    for _ in range(it):q=A@q/np.maximum(d,1)
    return q
PADM=np.load(D_+'/pads.npy') if os.path.exists(D_+'/pads.npy') else np.zeros(len(B))
PADM=_sm(PADM);_p=ss(.42,.56,PADM)[:,None];BCOL=BCOL*(1-_p)+hx('#FF8093')*_p
# ---------------- ko'z chizmasi
_SD={}
def star_sdf(S):
    if S not in _SD:
        from scipy.ndimage import distance_transform_edt as edt
        yy,xx=np.mgrid[0:S,0:S];u=np.abs((xx+.5)/S*2-1)/.66;v=np.abs(1-(yy+.5)/S*2)/.72;im=((u**.62+v**.62)<1)*255;m=np.asarray(im)>127;_SD[S]=(edt(~m)-edt(m))*2/S-.02
    return _SD[S]
def eyeimg(e,side,S=640):
    """e: gx,gy qarash; op ochiqlik; lo pastki qovoq; tilt; pup; kind"""
    yy,xx=np.mgrid[0:S,0:S];X=(xx+.5)/S*2-1;Y=1-(yy+.5)/S*2;X=X*side;px=2/S*1.3    # X>0 = tashqi burchak
    op,lo=e.get('op',1),e.get('lo',0);ti=e.get('tilt',0);pu=e.get('pup',1);kd=e.get('kind','')
    A=lambda d:np.clip(.5-d/px,0,1)
    w=.80;q=np.clip(1-(X/w)**2,0,1)**.5
    uy=.79*q;ly=-.79*q;cl=-.18-.16*q                                    # to'liq yumilgan chiziq
    if kd=='happy':cl=-.30+.62*q
    U=cl+(uy-cl)*op+ti*X*.28*np.clip(1-abs(op-.75),0,1)*(op<.995);Lo=cl+(ly-cl)*np.clip(op*1.4,0,1);Lo=Lo+(lo*(.95*q-.12*0))*np.clip(op,0,1)
    U=np.minimum(U,uy);Lo=np.maximum(Lo,ly);ins=np.maximum(np.maximum(Y-U,Lo-Y),np.abs(X)-w)
    skin=WHITE*np.array([.98,.96,.99]);im=np.tile(skin,(S,S,1))
    # oq qismi: yuqorida yumshoq soya
    sc=np.tile(hx('#FFFFFF'),(S,S,1));sh=ss(.30,-.02,U-Y)[...,None]*.55;sc=sc*(1-sh)+hx('#A9A2D8')*sh
    gx,gy=e.get('gx',0)*side,e.get('gy',0);cx,cy=-.12+gx*.24,-.07+gy*.22;R0=.70;ax_=R0*.93;dx,dy=X-cx,Y-cy;rr=np.hypot(dx/ax_,dy/R0)
    ang=np.arctan2(dy,dx);t=np.clip((dy/R0+1)/2,0,1)[...,None];ir=hx('#57AEFF')*(1-t)+hx('#1A3FA8')*t;ir=ir*(1+.10*np.sin(ang*38)[...,None]*ss(.45,.8,rr)[...,None]*ss(1,.8,rr)[...,None])
    ed=ss(.84,1.,rr)[...,None];ir=ir*(1-ed)+hx('#0D1E5C')*ed;a=A((rr-1)*R0)[...,None];sc=sc*(1-a)+ir*a
    pr=.79*pu;a=(A((rr-pr)*R0)*(rr<1.01))[...,None];sc=sc*(1-a)+hx('#07060F')*a
    if kd in('star','heart'):
        if kd=='star':
            sc=np.tile(hx('#140C22'),(S,S,1));hz=ss(.75,.15,np.hypot(X-cx*.3,Y))[...,None]*.35;sc=sc*(1-hz)+hx('#7A4A12')*hz;d=star_sdf(S)
        else:
            u=np.abs(X)/.62;v=(Y+.05)/.62;d=(np.hypot(u,v-.62*np.sqrt(np.clip(u,0,2)))-.86)*.5
        a=A(d-.045)[...,None];sc=sc*(1-a)+hx('#C77A00' if kd=='star' else '#A8184A')*a;a=A(d)[...,None];gc=(hx('#FFE57A')*ss(-.4,.5,Y)[...,None]+hx('#FFB400')*(1-ss(-.4,.5,Y)[...,None])) if kd=='star' else (hx('#FF8FB4')*ss(-.4,.5,Y)[...,None]+hx('#F0316E')*(1-ss(-.4,.5,Y)[...,None]));sc=sc*(1-a)+gc*a
    else:
        sgn=side                                                       # yorug'lik doim bir tomondan
        for hx_,hy,r1,r2,al in((-.24*sgn,.25,.155,.175,1),(.27*sgn,.22,.065,.075,.95),(.13*sgn,-.36,.10,.05,.35)):
            d=np.hypot((X-cx-hx_)/r1,(Y-cy-hy)/r2)-1;a=(A(d*r2)*al)[...,None];sc=sc*(1-a)+a
        wt=e.get('wet',0)
        if wt:
            d=np.hypot((X-cx)/.42,(Y-cy+.40)/.15)-1;a=(A(d*.15)*.7*wt)[...,None];sc=sc*(1-a)+a
    if kd=='dizzy':
        R_=np.hypot(X/.74,Y/.73);th_=np.arctan2(Y/.73,X/.74)*sgn if False else np.arctan2(Y/.73,X/.74);ph_=(R_*2.6-(th_*side)/(2*np.pi)+e.get('spin',0))%1.;wd=.30*np.clip(R_*3.2,0,1);sc=np.tile(hx('#FFFFFF'),(S,S,1));sh=ss(.30,-.02,U-Y)[...,None]*.45;sc=sc*(1-sh)+hx('#A9A2D8')*sh;a=(ss(wd*.5+.05,wd*.5-.05,np.abs(ph_-.5))*ss(1.02,.94,R_))[...,None];sc=sc*(1-a)+hx('#2A1E6B')*a
    a=A(ins)[...,None];im=im*(1-a)+sc*a
    # kipriklar chizig'i: tepada qalin, pastda ingichka
    from scipy.ndimage import distance_transform_edt as edt
    mk=(ins<.004)|((np.abs(X)<w*.97)&(Y<U+.012)&(Y>Lo-.012));D=edt(~mk)*2/S;v=np.clip(Y/.8,-1,1);o_=np.clip(op,0,1)
    th=np.where(v>0,.062+.105*v,.062+.018*v)*(.55+.45*o_)+.012;th=th*(1+.12*np.clip(X,-1,1))
    if op<.15:th=th*np.clip((w*1.02-np.abs(X))/.25,.25,1)
    l=np.where(ins<0,0,A(D-th))
    l=np.clip(l,0,1)[...,None];im=im*(1-l)+hx('#120E1A')*l
    if kd=='hurt':                                  # qattiq yumilgan ko'z: > <
        def seg(p,q):
            p=np.array(p);q=np.array(q);d=q-p;t=np.clip(((X-p[0])*d[0]+(Y-p[1])*d[1])/(d@d),0,1);return np.hypot(X-p[0]-t*d[0],Y-p[1]-t*d[1])
        D=np.minimum(seg((-.50,-.06),(.50,.34)),seg((-.50,-.06),(.50,-.46)));l=A(D-.085);im=np.tile(skin,(S,S,1))*(1-l[...,None])+hx('#120E1A')*l[...,None];return im,1-np.clip(l*.7,0,1)
    lid=1-np.clip(a[...,0]+l[...,0]*.7,0,1);return im,lid
