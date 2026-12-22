"""Liboslar: bosh kiyim va buyumlar (kod bilan yasalgan geometriya) + kofta rangi. Tinch holat klipiga kiydiriladi: w_<nom>."""
from scene import *
from anim import *
import props as PR
MATS.update(ink=('#1C1830',.45,.3,0),cloth=('#33285F',.8,0,0),lilac=('#B49CFF',.4,.4,0),tan=('#A8743F',.85,0,0),brown=('#5B3C1E',.7,0,0),straw=('#F0C56A',.75,0,0),navy=('#2F3775',.75,0,0),wool=('#F4F8FF',.95,0,0),sky=('#3E8DEB',.8,0,0),shell=('#EDEAFB',.22,.8,0),santa=('#E0364F',.8,0,0),wine=('#8E1F4F',.8,0,0),teal=('#22B8A6',.7,0,0))
HP=np.array([0,.80,.185])
def at(v,p=HP,r=(0,0,0),s=(1,1,1)):return R.from_euler('xyz',r,degrees=True).apply(np.asarray(v)*np.asarray(s))+np.asarray(p)
def torus(R_,r,n=64,m=20):
    t=np.linspace(0,2*np.pi,n,endpoint=False)[:,None];f=np.linspace(0,2*np.pi,m,endpoint=False)[None];q=R_+r*np.cos(f);return np.stack([q*np.cos(t),r*np.sin(f)*np.ones_like(t),q*np.sin(t)],-1).reshape(-1,3),PR.gridF(n+1,m)[:0] if 0 else _tf(n,m)
def _tf(n,m):
    i=np.arange(n)[:,None];j=np.arange(m);a=(i*m+j).ravel();b=(((i+1)%n)*m+j).ravel();c=(((i+1)%n)*m+(j+1)%m).ravel();d=(i*m+(j+1)%m).ravel();return np.concatenate([np.stack([a,d,c],1),np.stack([a,c,b],1)])
def fluff(v,f,a=.012,sd=3):
    r=np.random.default_rng(sd);n=vnorm(v,f);q=np.sin(v@r.normal(size=(3,3))*70).prod(1)+.6*np.sin(v@r.normal(size=(3,3))*120).prod(1);return v+n*(q*a)[:,None],f
def slab(o,h):
    """qirralari yumaloq yassi plita (xz tekisligida)"""
    o=PR.roundp(o,2,14);L=[(.0,h/2),(.97,h/2),(1,h*.25),(1,-h*.25),(.97,-h/2),(.0,-h/2)];V=np.concatenate([np.c_[o[:,0]*k,np.full(len(o),y),o[:,1]*k] for k,y in L]);F=PR.gridF(len(L),len(o));return V,F
HAT={}
def hat(f):HAT[f.__name__]=f;return f
@hat
def graduation():
    r=(-9,14,-5);sq=np.array([[1,1],[-1,1],[-1,-1],[1,-1]])*.40;c=lambda v:at(v,r=r)
    a=PR.lathe([(.315,-.05),(.33,-.05),(.325,.06),(.30,.115),(0,.12)]);b=slab(sq,.028);k=PR.ball(np.array([0,.157,0]),.026);t=PR.tube([[0,.155,0],[.14,.162,.16],[.27,.158,.30],[.315,.12,.335],[.322,-.02,.342]],.010,12);m=PR.lathe([(0,0),(.018,0),(.024,-.03),(.040,-.13),(0,-.13)],20)
    return [('a',c(a[0]*[1,1,.98]),a[1],'cloth'),('b',c(b[0]+[0,.135,0]),b[1],'ink'),*[(n,c(v),f,'gold') for n,(v,f) in dict(k=k,t=t,m=(m[0]+[.322,-.01,.342],m[1])).items()]],'#33285F'
@hat
def hanbok():
    c=lambda v:at(v,(0,.815,.17),(-8,0,0));a=PR.lathe([(0,.30),(.165,.30),(.185,.285),(.225,.03),(.30,.005),(.46,-.02),(.555,-.055),(.56,-.045),(.47,.0),(.30,.03),(.235,.055)][::1]);b=torus(.228,.016);it=[('a',c(a[0]),a[1],'ink'),('b',c(b[0]+[0,.055,0]),b[1],'lilac')]
    B1=[];B2=[]
    for s in(-1,1):
        for i in range(7):(B1 if i%3 else B2).append(PR.ball(np.array([s*(.505-.004*i),.735-i*.052,.27+.012*i]),.021,12))
    return it+[('p1',*PR.join(*B1),'lilac'),('p2',*PR.join(*B2),'gold')],'#F07FB6'
@hat
def detective():
    c=lambda v:at(v,(0,.79,.19),(-6,0,0));d=PR.lathe([(.335,-.03),(.345,-.02),(.345,.07),(.305,.175),(.21,.25),(.09,.285),(0,.292)]);b=torus(.342,.020);t=np.linspace(0,2*np.pi,60,endpoint=False);it=[('d',c(d[0]*[1,1,1.02]),d[1],'tan'),('b',c(b[0]),b[1],'brown')]
    for i,s in enumerate((1,-1)):
        o=np.stack([.25*np.cos(t),.13*np.sin(t)],1);v,f=slab(o,.022);v[:,1]-=.9*v[:,0]**2+.12*v[:,2]*0;it.append(('v%d'%i,c(R.from_euler('x',s*14,degrees=True).apply(v)+[0,-.015,s*.40]),f,'tan'))
    k=PR.ball(np.array([0,.30,0]),.030);return it+[('k',c(k[0]),k[1],'brown')],'#B98C55'
@hat
def summer():
    c=lambda v:at(v,(0,.80,.17),(-3,0,4));a=PR.lathe([(0,.30),(.15,.297),(.235,.265),(.285,.15),(.315,.01),(.40,-.005),(.52,-.035),(.58,-.03),(.585,-.045),(.52,-.055),(.40,-.03),(.30,-.02)]);v=a[0].copy();q=np.hypot(v[:,0],v[:,2]);an=np.arctan2(v[:,2],v[:,0]);v[:,1]+=.028*np.clip((q-.33)/.25,0,1)*np.sin(an*3+.6)
    g=[torus(r,.005,72,8) for r in(.36,.41,.46,.51,.555)];g=PR.join(*[(x[0]+[0,-.004-(r-.33)*.13+.004,0],x[1]) for x,r in zip(g,(.36,.41,.46,.51,.555))]);b=PR.lathe([(.300,.09),(.312,.085),(.332,.02),(.328,.012)]);return [('a',c(v),a[1],'straw'),('b',c(b[0]),b[1],'pink')],'#22B8A6'
@hat
def uniform():
    c=lambda v:at(v,(0,.80,.19),(-9,0,0));a=PR.lathe([(.315,-.04),(.328,-.035),(.328,.045),(.40,.115),(.395,.15),(.30,.178),(0,.185)]);b=PR.lathe([(.329,-.02),(.337,-.015),(.337,.030),(.329,.035)]);t=np.linspace(.12*np.pi,.88*np.pi,40);o=np.r_[np.stack([.325*np.cos(t),.325*np.sin(t)],1),np.stack([.35*np.cos(t),.30*np.sin(t)+.20],1)[::-1]];v,f=PR.lathe([(0,0),(1,0)],4)
    n=40;top=np.stack([.325*np.cos(t),0*t-.02,.325*np.sin(t)],1);ed=np.stack([.33*np.cos(t),0*t-.075,.30*np.sin(t)+.175],1);G=np.concatenate([top,top*.5+ed*.5+[0,.012,0],ed,ed-[0,.014,0],top*.5+ed*.5-[0,.004,0],top-[0,.014,0]]);s=PR.star(.045);return [('a',c(a[0]),a[1],'navy'),('b',c(b[0]),b[1],'gold'),('v',c(G),np.concatenate([PR.gridF(6,n,False),PR.gridF(6,n,False)[:,::-1]]),'ink'),('s',c(R.from_euler('x',-28,degrees=True).apply(s[0])+[0,.085,.365]),s[1],'gold')],'#2F3775'
@hat
def newyear():
    c=lambda v:at(v,(0,.80,.18),(-8,0,0));b=fluff(*torus(.315,.062,120,36),.010);P=[[0,.03,0],[0,.10,0],[.01,.18,0],[.06,.27,.01],[.16,.335,.02],[.27,.33,.05],[.35,.26,.08]];k=np.linspace(0,1,40);P=np.stack([np.interp(k,np.linspace(0,1,7),np.array(P)[:,i]) for i in range(3)],1)
    for _ in range(6):P[1:-1]=.25*P[:-2]+.5*P[1:-1]+.25*P[2:]
    v,f=PR.tube(P,np.interp(k,[0,.12,.3,.5,.75,1],[.31,.30,.235,.155,.09,.045]),48);p=fluff(*PR.ball(np.array([.37,.215,.09]),.078,30),.010);return [('a',c(v),f,'santa'),('b',c(b[0]),b[1],'wool'),('p',c(p[0]),p[1],'wool')],None
def scarf(m1,m2):
    v,f=torus(.335,.088,90,26);v=v*[1.06,1,.92];v,f=fluff(v,f,.004);t=PR.tube([[.13,-.05,.31],[.16,-.14,.345],[.165,-.26,.36],[.17,-.36,.355]],[.06,.068,.070,.066],24);t=(t[0]*[1,1,.55]+[0,0,.16],t[1]);return [('sc',v+[0,-.055,.085],f,m1,'neck'),('st',t[0]+[0,-.05,-.02],t[1],m2,'chest')]
@hat
def winter():
    from math import pi
    ph=np.linspace(.02,pi-.02,60);b=PR.tube(np.stack([.60*np.cos(ph),.33+.60*np.sin(ph),.13+0*ph],1),.022,16);it=[('b',b[0],b[1],'sky')]
    for i,s in enumerate((-1,1)):
        q=fluff(*PR.ball(np.zeros(3),.165,40),.013,7+i);it.append(('m%d'%i,q[0]*[.66,1,1]+[s*.60,.29,.15],q[1],'pink'))
    return it+scarf('pink','pink'),'#3E8DEB'
@hat
def space():
    (a,fa),(b_,fb)=PR.headset();m=PR.tube([[-.60,.22,.26],[-.55,.10,.50],[-.42,.03,.66],[-.28,.03,.735]],.012,12);k=PR.ball(np.array([-.26,.035,.74]),.036);an=PR.tube([[.60,.40,.14],[.66,.60,.12],[.68,.74,.12]],.011,12);q=PR.ball(np.array([.685,.77,.12]),.038);return [('a',a,fa,'shell'),('b',b_,fb,'lilac'),('m',*m,'shell'),('k',*k,'pink'),('an',*an,'shell'),('q',*q,'pink')],'#DAD5F2'
@hat
def champion():
    from hori import surf
    rb=[PR.tube([[s*.26,-.06,.27],[s*.20,-.16,.40],[s*.10,-.28,.475],[0,-.345,.50]],.024,14) for s in(-1,1)];d=PR.lathe([(0,.022),(.098,.022),(.112,.010),(.112,-.010),(.098,-.022),(0,-.022)],56);s=PR.star(.062);r=R.from_euler('x',90-8,degrees=True)
    v=[('r%d'%i,x[0]*[1,1,.98],x[1],('purple','pink')[i],'chest') for i,x in enumerate(rb)];return v+[('d',r.apply(d[0])+[0,-.42,.505],d[1],'gold','chest'),('s',R.from_euler('x',-8,degrees=True).apply(s[0])+[0,-.42,.525],s[1],'white','chest')]+[(n,p,f,m) for n,p,f,m in band()],'#F2A91B'
def band():
    b=PR.lathe([(.360,-.035),(.374,-.030),(.374,.030),(.360,.035)],72);return [('hb',at(b[0]*[1.12,1,1.02],(0,.735,.195),(-9,0,0)),b[1],'red')]
@hat
def royal():
    (a,fa),(g,fg)=PR.crown();r=E(6,0,-7);P0=np.array([0,.855,.235]);return [('c1',r.apply(a*1.62)+P0,fa,'gold'),('c2',r.apply(g*1.62)+P0,fg,'red')]+[('sc',*fluff(torus(.345,.082,110,30)[0]*[1.08,1,.94]+[0,-.05,.085],torus(.345,.082,110,30)[1],.009),'wool','neck')],'#8E1F4F'
CACHE={}
def dress(h,name,a):
    """-> props ro'yxati; kofta rangini bir marta almashtiradi"""
    if name not in CACHE:
        it,col=HAT[name]();CACHE[name]=it
        c=BCOL.copy()
        if col:
            hc=hx(col);l=c@[.35,.25,.40]/(PURP@[.35,.25,.40]);w=np.clip((c.max(1)-c.min(1))/np.maximum(c.max(1),1e-3)*1.6-.2,0,1)*(part==0)*(c[:,2]>c[:,0]);c=c*(1-w[:,None])+hc*l[:,None]*w[:,None]
        h.hood.data.attributes['col'].data.foreach_set('color',np.c_[c,np.ones(len(c))].astype('f4').ravel());h.hood.data.update();h.neck.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*((hx(col) if col else PURP)*.7),1)
    fn={'head':a['headfn'],'neck':lambda v:a['bodyrigid']('neck',v),'chest':lambda v:a['bodyrigid']('chest',v)}
    return [(f'{name}_{q[0]}',fn[q[4] if len(q)>4 else 'head'](q[1]),q[2],q[3]) for q in CACHE[name]]
