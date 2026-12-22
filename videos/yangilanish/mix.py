import numpy as np,subprocess,glob
SR=48000;N=SR*42
def load(f,ss=None,t=None):
    c=['ffmpeg','-v','error']+(['-ss',str(ss)] if ss is not None else [])+(['-t',str(t)] if t else [])+['-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-']
    return np.frombuffer(subprocess.run(c,capture_output=True).stdout,'f4').reshape(-1,2).copy()
def put(b,x,at,g=1):
    i=int(at*SR);x=x[:max(0,N-i)];b[i:i+len(x)]+=x*g
M='/home/user/gotopic/media/sfx/'
g=lambda p:load(glob.glob(M+p)[0])
def norm(x,p=.8): return x*p/np.abs(x).max()
voice=np.zeros((N,2));v=norm(load('voice.mp3'),.9)
env=np.zeros(N)
for a,b,at in [(.0,2.72,1.4),(3.9,7.95,6.35),(8.5,13.7,15.9),(13.93,19.05,25.48),(19.32,23.15,33.57),(23.47,25.3,38.17)]:
    x=v[int(a*SR):int(b*SR)].copy();f=int(.02*SR);x[:f]*=np.linspace(0,1,f)[:,None];x[-f:]*=np.linspace(1,0,f)[:,None];put(voice,x,at)
    env[int((at-.12)*SR):int((at+b-a+.1)*SR)]=1
k=int(.18*SR);cs=np.cumsum(np.r_[np.zeros(k),env]);env=(cs[k:]-cs[:-k])/k
m=load('/root/.cache/huashu-motion/music/tracks/forward-motion.mp3',13.37,42.2)[:N];m=norm(m,.8)
t=np.arange(N)/SR;mg=np.interp(t,[0,1,1.05,5,33,40.6,42],[0,.25,.75,.9,1,1,0]);mu=m*(mg*(1-.62*env))[:,None]*.62
fx=np.zeros((N,2));rng=np.random.default_rng(3)
def boom(d=1.8,g=1):
    n=int(d*SR);tt=np.arange(n)/SR;f=36+70*np.exp(-tt*9);s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*2.6)
    nz=rng.normal(size=n);nz=np.convolve(nz,np.ones(24)/24,'same')*np.exp(-tt*11)*1.6
    return np.stack([s+nz]*2,1)*g*np.minimum(1,tt*400)[:,None]
def riser(d,g=.25):
    n=int(d*SR);tt=np.linspace(0,1,n);z=rng.normal(size=(n,2));lo=np.stack([np.convolve(z[:,c],np.ones(9)/9,'same') for c in(0,1)],1)
    return (lo*(1-tt[:,None])+z*.35*tt[:,None])*(tt**2.6)[:,None]*g
for at,gn in [(1,.85),(5.03,.75),(15.1,.4),(25.45,.5),(26.35,.5),(31.03,.75),(33.03,.85),(37,.55)]: put(fx,boom(),at,gn*.75)
for at,d in [(.0,1),(4,1),(14,.95),(30,1),(32,1),(36,.95)]: put(fx,riser(d),at,.8)
wh=[norm(g('whoosh/'+n)) for n in('swoosh-010*','swoosh-014*','simple-whoosh-38*')]
pk=[np.abs(w).max(1).argmax()/SR for w in wh]
for i,(at,gn) in enumerate([(4.85,.5),(6.7,.35),(10.75,.35),(13.2,.25),(14.95,.5),(17.8,.3),(19.65,.3),(22.1,.35),(24.95,.4),(28.65,.4),(30.85,.4),(32.8,.35),(36.6,.45),(38.6,.25)]): w=i%3;put(fx,wh[w],max(0,at-pk[w]),gn)
pop=norm(g('pop/soft-pop-sfx*'));cl=norm(g('click/confirm-tap*'));sh=norm(g('scifi/benkirb-shine*'))
for at in [11.25,11.4,11.55,11.7,11.85,13.8,22.6,22.95]+[18.5,18.63,18.76]+[19.9+i*.13 for i in range(8)]+[26.55,27.1,27.25,27.35]: put(fx,pop,at,.3)
for at in(12.95,40.12): put(fx,cl,at,.6)
put(fx,sh,36.95,.3);put(fx,sh,1.0,.18)
o=mu+fx*.8+voice*1.05;o=np.tanh(o*.95)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-af','loudnorm=I=-14:TP=-1.2:LRA=11,aresample=48000','sound.wav'],input=o.astype('f4').tobytes())
