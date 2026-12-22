import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,math,mathutils
from hori import *
W2B=np.array([[1,0,0],[0,0,-1],[0,1,0]],float)         # (x,y,z)->(x,-z,y)
b3=lambda P:P@W2B.T
rng=np.random.default_rng(11);unit_=lambda v:v/np.maximum(np.linalg.norm(v,axis=1),1e-9)[:,None]
# ================= mo'yna ildizlari (dam holatida)
def sample(V,F,dens,n):
    a=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)*dens[F].mean(1);c=np.cumsum(a);f=np.searchsorted(c,rng.random(n)*c[-1]);u,v=rng.random(n),rng.random(n);s=u+v>1;u[s]=1-u[s];v[s]=1-v[s];return f,np.stack([1-u-v,u,v],1)
def bary(V,F,f,w):return (V[F[f]]*w[...,None]).sum(1)
def tang(V,F,f):
    e=V[F[f,1]]-V[F[f,0]];n=np.cross(e,V[F[f,2]]-V[F[f,0]]);n/=np.maximum(np.linalg.norm(n,axis=1),1e-12)[:,None];e/=np.maximum(np.linalg.norm(e,axis=1),1e-12)[:,None];return np.stack([e,np.cross(n,e),n],1)
class Fur:
    """tolalar uchburchakning o'z ramkasida saqlanadi -> tana bilan birga harakat qiladi"""
    def __init__(s,V,F,N,dens,n,length,flow,lift,noise=.10,w=.0011):
        s.F=F;s.f,s.w=sample(V,F,dens,n);p=bary(V,F,s.f,s.w);nn=bary(N,F,s.f,s.w);nn/=np.linalg.norm(nn,axis=1)[:,None];L=bary(length[:,None],F,s.f,s.w)[:,0]*(.75+.5*rng.random(n))
        fl=flow(p);fl-=nn*(fl*nn).sum(1)[:,None];fl/=np.maximum(np.linalg.norm(fl,axis=1),1e-6)[:,None];li=bary(lift[:,None],F,s.f,s.w)[:,0][:,None]
        # sekin o'zgaruvchi tutam yo'nalishi
        q=np.sin(p@np.array([[23,41,17],[37,-19,29],[-31,13,43]]).T);jit=noise*(q*.8+rng.normal(size=(n,3))*.7)
        d0=nn*li+fl*(1-li)+jit;d0/=np.linalg.norm(d0,axis=1)[:,None];d1=nn*li*.35+fl*(1-li*.35)+jit*1.4;d1/=np.linalg.norm(d1,axis=1)[:,None]
        t=np.array([0,.34,.68,1.])[None,:,None];o=(d0[:,None]*t+(d1-d0)[:,None]*t**2*.75)*L[:,None,None];o[:,0]=-nn*.002
        T=tang(V,F,s.f);s.v=(.965+.035*rng.random(n)+.012*q[:,0])[:,None]*np.array([1.,.985,1.]);s.loc=np.einsum('nij,nkj->nki',T,o);s.p0=p;s.n=n;s.wd=w;s.L=L;s.nn=nn
    def pts(s,V,scale=None):
        p=bary(V,s.F,s.f,s.w);T=tang(V,s.F,s.f);l=s.loc if scale is None else s.loc*scale[:,None,None];return p[:,None]+np.einsum('nij,nki->nkj',T,l)
    def make(s,name,mat):
        c=bpy.data.hair_curves.new(name);c.add_curves([4]*s.n);a=c.attributes.new('radius','FLOAT','POINT');r=np.tile(np.array([1,.9,.6,.12]),s.n)*np.repeat(s.wd*(.7+.6*rng.random(s.n)),4);a.data.foreach_set('value',r.astype('f4'));c.attributes.new('col','FLOAT_COLOR','CURVE');c.materials.append(mat)
        s.o=bpy.data.objects.new(name,c);bpy.context.scene.collection.objects.link(s.o);s.c=c;return s
    def set(s,P,col=None):
        s.c.attributes['position'].data.foreach_set('vector',b3(P.reshape(-1,3)).astype('f4').ravel())
        if col is not None:s.c.attributes['col'].data.foreach_set('color',np.c_[np.clip(col*s.v,0,1),np.ones(len(col))].astype('f4').ravel())
        s.c.update_tag()
def mkmesh(name,V,F,mat,col=None,uv=None):
    m=bpy.data.meshes.new(name);m.from_pydata(np.zeros((len(V),3)),[],F.tolist());m.polygons.foreach_set('use_smooth',np.ones(len(F),bool));m.materials.append(mat)
    a=m.attributes.new('col','FLOAT_COLOR','POINT');r=m.attributes.new('rest','FLOAT_VECTOR','POINT');r.data.foreach_set('vector',V.astype('f4').ravel())
    if uv is not None:
        l=m.uv_layers.new(name='uv');l.data.foreach_set('uv',uv[F.ravel()].astype('f4').ravel())
    o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o);setmesh(o,V,col);return o
def setmesh(o,V,col=None):
    o.data.vertices.foreach_set('co',b3(V).astype('f4').ravel())
    if col is not None:o.data.attributes['col'].data.foreach_set('color',np.c_[col,np.ones(len(col))].astype('f4').ravel())
    o.data.update()
# ================= materiallar
def mat(name,rough=.6,coat=0,sheen=0,sss=0,col=None,attr=True,spec=.5,emi=0,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=rough;p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=.04;p.inputs['Sheen Weight'].default_value=sheen;p.inputs['Sheen Roughness'].default_value=.4;p.inputs['Subsurface Weight'].default_value=sss;p.inputs['Subsurface Radius'].default_value=(.05,.02,.02);p.inputs['Specular IOR Level'].default_value=spec;p.inputs['Metallic'].default_value=metal
    if col is not None:
        p.inputs['Base Color'].default_value=(*col,1)
        if emi:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emi
    elif attr:
        a=t.nodes.new('ShaderNodeAttribute');a.attribute_name='col';t.links.new(a.outputs['Color'],p.inputs['Base Color'])
    return m
def furmat():
    m=bpy.data.materials.new('fur');m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];a=t.nodes.new('ShaderNodeAttribute');a.attribute_name='col';t.links.new(a.outputs['Color'],p.inputs['Base Color']);p.inputs['Roughness'].default_value=.55;p.inputs['Specular IOR Level'].default_value=.25
    tr=t.nodes.new('ShaderNodeBsdfTranslucent');t.links.new(a.outputs['Color'],tr.inputs['Color']);mx=t.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.42;t.links.new(p.outputs[0],mx.inputs[1]);t.links.new(tr.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],t.nodes['Material Output'].inputs[0]);return m
def hoodmat():
    m=mat('hood',.85,sheen=.08);t=m.node_tree;p=t.nodes['Principled BSDF'];a=[n for n in t.nodes if n.type=='ATTRIBUTE'][0]
    im=bpy.data.images.new('logo',1024,1024,alpha=False,float_buffer=False);im.colorspace_settings.name='Non-Color';q=np.repeat(LG[::-1,:,None],4,2);q[...,3]=1;im.pixels.foreach_set(q.astype('f4').ravel());im.pack()
    r=t.nodes.new('ShaderNodeAttribute');r.attribute_name='rest';mp=t.nodes.new('ShaderNodeMapping');S=.40;mp.vector_type='POINT';mp.inputs['Scale'].default_value=(1/S,1/S,1);mp.inputs['Location'].default_value=(.5-.012/S,.5+.385/S,0);t.links.new(r.outputs['Vector'],mp.inputs[0]);x=t.nodes.new('ShaderNodeTexImage');x.image=im;x.extension='CLIP';t.links.new(mp.outputs[0],x.inputs[0])
    sx=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(r.outputs['Vector'],sx.inputs[0]);gt=t.nodes.new('ShaderNodeMath');gt.operation='GREATER_THAN';gt.inputs[1].default_value=.2;t.links.new(sx.outputs[2],gt.inputs[0]);mu=t.nodes.new('ShaderNodeMath');mu.operation='MULTIPLY';t.links.new(x.outputs[0],mu.inputs[0]);t.links.new(gt.outputs[0],mu.inputs[1])
    mx=t.nodes.new('ShaderNodeMix');mx.data_type='RGBA';t.links.new(mu.outputs[0],mx.inputs[0]);t.links.new(a.outputs['Color'],mx.inputs[6]);mx.inputs[7].default_value=(.92,.90,1,1);t.links.new(mx.outputs[2],p.inputs['Base Color'])
    n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=170;t.links.new(r.outputs['Vector'],n.inputs['Vector']);bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.12;bp.inputs['Distance'].default_value=.004;t.links.new(n.outputs[0],bp.inputs['Height']);t.links.new(bp.outputs[0],p.inputs['Normal']);return m
def eyemat(name):
    m=mat(name,.35,attr=False,spec=.15);t=m.node_tree;p=t.nodes['Principled BSDF'];im=bpy.data.images.new(name,640,640,alpha=True,float_buffer=True);im.colorspace_settings.name='Non-Color';im.alpha_mode='CHANNEL_PACKED';x=t.nodes.new('ShaderNodeTexImage');x.image=im;t.links.new(x.outputs[0],p.inputs['Base Color'])
    s=t.nodes.new('ShaderNodeMath');s.operation='SUBTRACT';s.inputs[0].default_value=.35;s.use_clamp=True;t.links.new(x.outputs[1],s.inputs[1]);t.links.new(s.outputs[0],p.inputs['Coat Weight']);mr=t.nodes.new('ShaderNodeMath');mr.operation='MULTIPLY_ADD';mr.inputs[1].default_value=.5;mr.inputs[2].default_value=.3;t.links.new(x.outputs[1],mr.inputs[0]);t.links.new(mr.outputs[0],p.inputs['Roughness'])
    t.links.new(x.outputs[0],p.inputs['Emission Color']);es=t.nodes.new('ShaderNodeMath');es.operation='MULTIPLY_ADD';es.inputs[1].default_value=-.2;es.inputs[2].default_value=.2;t.links.new(x.outputs[1],es.inputs[0]);t.links.new(es.outputs[0],p.inputs['Emission Strength'])
    bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.6;bp.inputs['Distance'].default_value=.012;t.links.new(x.outputs[1],bp.inputs['Height']);t.links.new(bp.outputs[0],p.inputs['Normal']);return m,im
MATS=dict(sole=('#FF9FB0',.6,.05,0),gold=('#FFB91A',.28,.5,.35),purple=('#6A35E0',.35,.5,0),dark=('#17131F',.35,.6,0),pink=('#FF7FA8',.4,.4,0),white=('#FFFFFF',.6,0,0),page=('#FFF8EC',.7,0,0),red=('#F0416B',.3,.6,0),blue=('#4E9BFF',.3,.6,0),lens=('#FFFFFF',.1,1,0))
class Hori:
    def __init__(s,q=1.):
        bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;s.sc=sc
        s.fm=furmat();skin=mat('skin',.7);s.gl=mat('mouthgloss',.38,spec=.4)
        s.head=mkmesh('head',Hv,Hf,s.gl);hoodF=(part[Bf]==0).all(1);s.bF=[Bf[hoodF],Bf[~hoodF]];s.hood=mkmesh('hood',B,s.bF[0],hoodmat(),BCOL);s.body=mkmesh('body',B,s.bF[1],skin,BCOL)
        s.ear={}
        for sd in(-1,1):s.ear[sd]=mkmesh('ear%d'%sd,Ev*[sd,1,1],Ef[:,::sd],skin,ECOL)
        s.eye={};s.eimg={}
        for sd in(-1,1):m,im=eyemat('eye%d'%sd);s.eye[sd]=mkmesh('eye%d'%sd,EGP,EGF,m,uv=EGUV);s.eimg[sd]=im
        # burun
        nt,nf=40,64;t,f=np.meshgrid(np.linspace(0,np.pi,nt),np.linspace(0,2*np.pi,nf,endpoint=False),indexing='ij');sg=lambda v,e:np.sign(v)*np.abs(v)**e
        X=sg(np.sin(t),.85)*sg(np.cos(f),.85);Y=sg(np.cos(t),.85);Z=sg(np.sin(t),.85)*sg(np.sin(f),.85);X=X*(1+.42*Y);N_=np.stack([X*.066,Y*.042-.006*np.exp(-(X/.35)**2)*(Y>0),Z*.040],-1).reshape(-1,3);i=np.arange(nt-1)[:,None]*nf;a=i+np.arange(nf);b=i+(np.arange(nf)+1)%nf
        s.NF=np.concatenate([np.stack([a,b,a+nf],-1).reshape(-1,3),np.stack([b,b+nf,a+nf],-1).reshape(-1,3)]);p,n=surf([0,.242]);s.NV=N_+p[0]+[0,0,.006];s.nose=mkmesh('nose',s.NV,s.NF,mat('nosem',.3,coat=.6,col=hx('#FF6E86'),sss=.1))
        X=np.sin(t)*np.cos(f);Y=np.cos(t);Z=np.sin(t)*np.sin(f);s.KV=np.stack([X*.34,Y*.085,Z*.27],-1).reshape(-1,3)+np.array([.01,-.02,.045]);s.neck=mkmesh('neck',s.KV,s.NF,mat('neckm',.9,col=PURP*.7))
        s.fur(q,s.fm)
        w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.93,.84,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.58;w.cycles_visibility.glossy=False
        def area(n,loc,tg,size,e,c):
            l=bpy.data.lights.new(n,'AREA');l.size=size;l.energy=e*1.13*(.92 if n=='key' else .55 if n in('fill','bot') else 1.35 if n[:3]=='rim' else .8);l.color=c;o=bpy.data.objects.new(n,l);sc.collection.objects.link(o);o.location=b3(np.array([loc],float))[0];d=mathutils.Vector(b3(np.array([np.array(tg,float)-loc]))[0]);o.rotation_euler=d.to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
        area('key',(-1.6,2.6,3.2),(0,.2,0),2.4,96,(1,.965,.93));area('fill',(3.0,.6,2.6),(0,0,0),2.5,28,(.86,.86,1));area('rimR',(2.6,1.6,-2.4),(0,.1,0),1.5,120,(.62,.40,1));area('rimL',(-2.8,.8,-2.2),(0,0,0),1.5,105,(.70,.42,1));area('top',(0,3.4,.9),(0,.6,.2),2.6,34,(1,.98,1));area('bot',(0,-1.5,2.2),(0,0,0),2.4,20,(.8,.6,1))
        c=bpy.data.cameras.new('c');s.cam=bpy.data.objects.new('c',c);sc.collection.objects.link(s.cam);sc.camera=s.cam;s.camera()
        r=sc.render;r.engine='CYCLES';r.film_transparent=True;r.image_settings.file_format='PNG';r.image_settings.color_mode='RGBA';sc.view_settings.view_transform='Standard';sc.cycles.use_adaptive_sampling=True;sc.cycles.max_bounces=8;sc.cycles.diffuse_bounces=6;sc.cycles.transmission_bounces=6;sc.cycles.transparent_max_bounces=6;sc.cycles.use_denoising=True;sc.cycles.denoiser='OPENIMAGEDENOISE';r.use_persistent_data=False;sc.cycles_curves.shape='RIBBONS' if hasattr(sc,'cycles_curves') else None
    def camera(s,yaw=-6,pitch=4,dist=6.5,look=(-.02,-.02,0),lens=62,roll=0):
        a,b=math.radians(yaw),math.radians(pitch);d=np.array([math.sin(a)*math.cos(b),math.sin(b),math.cos(a)*math.cos(b)]);p=np.array(look)+d*dist;s.cam.location=b3(p[None])[0];s.cam.rotation_euler=mathutils.Vector(b3(-d[None])[0]).to_track_quat('-Z','Y').to_euler();s.cam.rotation_euler.rotate_axis('Z',math.radians(roll));s.cam.data.lens=lens
    def fur(s,q,fm):
        x,y,z=Hv.T;f=z>.25
        eye=np.zeros(len(Hv),bool)
        for sd in(-1,1):
            p,fr=EYE[sd];l=(Hv-p)@fr.T;eye|=((l[:,0]/(EA*.70))**2+(l[:,1]/(EB*.70))**2<1)&(l[:,2]>-.2)
        nose=f&((x/.066)**2+((y-.242)/.043)**2<1);dn=np.where(eye|nose|(y<-.02),0.,1.);dn*=1+1.0*np.exp(-((x/.3)**2+((y-.2)/.25)**2))*f
        mz=np.exp(-((x/.15)**2+((y-.14)/.10)**2)**2)*f;fa=np.exp(-((x/.47)**2+((y-.45)/.44)**2)**2)*f;L=.036-.012*fa;L=L*(1-mz)+.012*mz
        ck=ss(.40,.58,np.abs(x))*ss(.62,.40,y)*ss(.02,.12,y);L+=.060*ck;tf=np.exp(-((x/.13)**2+((z-.34)/.16)**2))*ss(.78,.90,y);L+=.11*tf;rm=ss(.70,.86,y)*(z>-.2);L+=.028*rm
        li=np.full(len(Hv),.40)-.10*fa+.12*ck+.30*tf+.15*rm
        def fl(p):
            d=p-np.array([0,.20,.62]);d[:,1]*=np.where(d[:,1]>0,1.,.8);d[:,2]-=.25;t=np.exp(-((p[:,0]/.10)**2+((p[:,2]-.30)/.16)**2))*ss(.8,.92,p[:,1]);
            d=d/np.linalg.norm(d,axis=1)[:,None]
            for sd in(-1,1):
                pc,fr=EYE[sd];v=p-pc;q=np.sqrt(((v@fr[0])/EA)**2+((v@fr[1])/EB)**2);w=np.exp(-((q-1)/.35)**2)*(p[:,2]>.2);v=v/np.maximum(np.linalg.norm(v,axis=1),1e-6)[:,None];d=d*(1-w[:,None])+v*w[:,None]*1.2
            return d+t[:,None]*np.array([0,1.2,.5])
        s.fh=Fur(Hv,Hf,HN,dn,int(230000*q),L,fl,li,.13,.00115).make('furH',fm);s.stay=None
        s.fe={}
        for sd in(-1,1):
            V=Ev*[sd,1,1];F=Ef[:,::sd];N=EN*[sd,1,1];d=ELEN.copy();s.fe[sd]=Fur(V,F,N,d,int(24000*q),.012+.020*ELEN,lambda p,sd=sd:p-np.array([sd*.40,.62,.25]),np.full(len(V),.30),.06,.00095).make('furE%d'%sd,fm)
        s.fl={}
        for sd in(-1,1):
            V=eyepos(sd);N=vnorm(V,EGF);pc,fr=EYE[sd];s.fl[sd]=Fur(V,EGF,N,np.ones(len(V)),int(15000*q),np.full(len(V),.014),lambda p,pc=pc,fr=fr:(lambda q:unit_(p-np.array([0,.20,.40]))+unit_(p-pc)*np.clip((q-.68)/.2,0,1)[:,None]*2)(np.sqrt((((p-pc)@fr[0])/EA)**2+(((p-pc)@fr[1])/EB)**2)),np.full(len(V),.2),.05,.00095).make('furL%d'%sd,fm)
        d=((part!=0)&(PADM<.25)&~TUCK).astype(float);L=np.where(part==4,.046,np.where(part==3,.026,.018));L=np.where((part==3)&(B[:,1]<-.8),.017,L);Bt=rg['tp']
        def fb(p):
            o=np.tile([0.,-1,.0],(len(p),1));q_=cKDTree(B).query(p)[1];pt=part[q_];t=ta[q_];k=np.clip((t*6).astype(int),0,5);o[pt==4]=(Bt[1:]-Bt[:-1])[k][pt==4];o[pt==1]=(-.6,.4,.6);o[pt==2]=(.6,.4,.6);return o
        F=s.bF[1];s.fb=Fur(B,F,BN,d,int(150000*q),L,fb,np.where(part==4,.40,.34),.12,.00115).make('furB',fm);s.fb.set(s.fb.pts(B),bary(BCOL,s.fb.F,s.fb.f,s.fb.w)*1.0)
        for sd in(-1,1):e=s.fe[sd];c=bary(ECOL,e.F,e.f,e.w);pk=np.clip((c[:,0]-c[:,1])*1.6,0,1)[:,None]*.45;c=c*(1-pk)+WHITE*pk;e.set(e.pts(Ev*[sd,1,1]),c)
    def pose(s,st):
        """st: headstate + eye + bones"""
        P,col,ins,line=headstate(st);HM=st.get('H',(np.eye(3),np.zeros(3)));tw=lambda p:st['headfn'](p) if 'headfn' in st else p@M+O
        setmesh(s.head,tw(P),col);f=s.fh;sc=np.ones(f.n);i=bary(ins[:,None],f.F,f.f,f.w)[:,0];l=bary(line[:,None],f.F,f.f,f.w)[:,0];x,y,z=f.p0.T;fr=z>.3
        op=st['mouth']['o'];near=np.where(fr,np.maximum(ss(-.016,.0,i)*(op>.012),ss(.010,.002,l)*(np.abs(x)<st['mouth']['w']+.02)),0);sc*=1-near;sc*=1-fr*ss(.010,.003,np.abs(x))*(y<.22)*(y>.12)
        if s.stay is None:s.jt=rng.normal(size=f.n)*.0045;s.stay=1;s.rho={sd:np.where(z>.2,np.sqrt((((f.p0-EYE[sd][0])@EYE[sd][1][0])/EA)**2+(((f.p0-EYE[sd][0])@EYE[sd][1][1])/EB)**2),9) for sd in(-1,1)}
        for sd in(-1,1):cl_=np.clip(1-st['eye'][sd].get('op',1)/.3,0,1);r_=s.rho[sd];sc=np.where(r_<.90,cl_*.62,sc*(1-.42*cl_*np.exp(-((r_-1.05)/.32)**2)))
        k=ss(.004,-.004,stripes(f.p0,st.get('brow'))+s.jt)[:,None];hc=WHITE*(1-k)+DARK*k;bl=st.get('blush',.35)
        for sd in(-1,1):e=np.exp(-(((x-sd*.33)/.07)**2+((y-.20)/.045)**2))*fr*bl*.45*(1-k[:,0]);hc=hc*(1-e[:,None])+hx('#FF9DB0')*e[:,None]
        f.set(tw(f.pts(P,sc).reshape(-1,3)).reshape(-1,4,3),hc)
        for sd in(-1,1):
            setmesh(s.eye[sd],tw(eyepos(sd,st['eye'][sd].get('op',1))));im,lid=eyeimg(st['eye'][sd],sd);px=np.concatenate([im,lid[...,None]],2)[::-1].astype('f4');s.eimg[sd].pixels.foreach_set(px.ravel());s.eimg[sd].update()
            e=s.fl[sd];uv=bary(EGUV,EGF,e.f,e.w);S=lid.shape[0];li=lid[np.clip(((1-uv[:,1])*S).astype(int),0,S-1),np.clip((uv[:,0]*S).astype(int),0,S-1)];e.set(tw(e.pts(eyepos(sd,st['eye'][sd].get('op',1)),np.where(li>.9,.62,0.)).reshape(-1,3)).reshape(-1,4,3),np.tile(WHITE,(e.n,1)))
            er=st.get('ear',{}).get(sd,np.eye(3));pv=np.array([sd*.40,.60,.12]);ef=lambda p:tw(((p-pv)*.93)@er.T+pv);setmesh(s.ear[sd],ef(Ev*[sd,1,1]));e=s.fe[sd];e.set(ef(e.pts(Ev*[sd,1,1]).reshape(-1,3)).reshape(-1,4,3))
        setmesh(s.nose,tw(s.NV));setmesh(s.neck,st['bodyrigid']('neck',s.KV) if 'bodyrigid' in st else s.KV)
        if 'bodyfn' in st:
            BP=st['bodyfn'](B);setmesh(s.hood,BP);setmesh(s.body,BP);s.fb.set(s.fb.pts(BP))
    def prop(s,name,V,F,m,col=None):
        if name not in s.__dict__.setdefault('pr',{}):s.pr[name]=mkmesh(name,V,F,m,col)
        s.pr[name].hide_render=False;return s.pr[name]
    def props(s,items):
        for o in s.__dict__.get('pr',{}).values():o.hide_render=True
        for n,V,F,m in items:
            if m not in s.__dict__.setdefault('mt',{}):
                c,r,ct,me=MATS[m];s.mt[m]=mat('p_'+m,r,coat=ct,col=hx(c),metal=me)
            setmesh(s.prop(n,V,F,s.mt[m]),V)
    def render(s,path,res=(640,720),spp=48):
        r=s.sc.render;r.resolution_x,r.resolution_y=res;s.sc.cycles.samples=spp;r.filepath=os.path.abspath(path);bpy.ops.render.render(write_still=True)
