const $=(s,r=document)=>r.querySelector(s),W=$('#w');
const el=(h,p=W)=>{const d=document.createElement('div');d.innerHTML=h.trim();const e=d.firstChild;p.appendChild(e);return e};
const OUT='expo.out',IN='expo.in',IO='expo.inOut',DUR=42;
const tl=gsap.timeline({paused:true});const F=(e,a,b,at,d=.6,ease=OUT)=>tl.fromTo(e,a,{...b,duration:d,ease,immediateRender:false},at);const T=(e,b,at,d=.6,ease=OUT)=>tl.to(e,{...b,duration:d,ease},at);
const S=(e,v)=>gsap.set(e,v);
// ---------- telefon
function phone(pages){
  const r=el('<div class="p3"><div class="sw" style="position:absolute;transform-style:preserve-3d"><div class="ph"><div class="halo"></div></div></div></div>');const p=$('.ph',r);
  for(let i=14;i>=1;i--){const e=el(`<div class="e"></div>`,p);e.style.transform=`translateZ(${-i*3}px)`}
  el('<div class="e f"></div>',p);el('<div class="bz"></div>',p);el('<div class="bk"><img src="a/logo.png"></div>',p);
  const sc=el('<div class="sc"><div class="ui"></div></div>',p),ui=$('.ui',sc),pg={};
  pages.forEach((n,i)=>{pg[n]=el(`<div class="pg" style="z-index:${i}"><img src="a/${n}.png"></div>`,ui)});
  el('<div class="tb" style="z-index:20"><i></i></div>',ui);el('<div class="dk" style="z-index:20"></div>',ui);el('<div class="st" style="z-index:21"><b>9:41</b><i></i></div>',ui);el('<div class="isl" style="z-index:21"></div>',ui);
  const sh=el('<div class="sh"></div>',sc);
  const dim=el('<div style="position:absolute;inset:0;z-index:30;background:#12153A;opacity:0"></div>',ui);return {r,p,ui,pg,sh,dim,sw:$('.sw',r),img:n=>$('img',pg[n])};
}
// UI parchasi: haqiqiy ekran rasmidan kesiladi (css px), k — masshtab
const crop=(src,x,y,w,h,r,k,p=W)=>el(`<div class="cr" style="width:${w*k}px;height:${h*k}px;left:${-w*k/2}px;top:${-h*k/2}px;border-radius:${r*k}px;background-image:url(a/${src}.png);background-size:${360*k}px auto;background-position:${-x*k}px ${-y*k}px;box-shadow:0 0 0 2px rgba(180,156,255,.55),0 24px 70px rgba(40,20,120,.55)"></div>`,p);
const at3=(c)=>{const r=el('<div class="p3" style="top:960px"></div>');r.appendChild(c);return r};

const A=phone(['L-drama','L-clip','L-books','L-read','L-clipw']);
const B=phone(['L-books']);
// filmlar va kitoblar
const films=[...Array(10)].map((_,i)=>{const r=el('<div class="p3"></div>');el(`<div class="card" style="left:-150px;top:-84px;width:300px;height:169px;background-image:url(a/film${i}.png)"></div>`,r);return r});
const books=[...Array(8)].map((_,i)=>{const r=el('<div class="p3"></div>');const w=210,h=280,d=36;const b=el(`<div class="bk3" style="left:${-w/2}px;top:${-h/2}px;width:${w}px;height:${h}px"></div>`,r);
  el(`<div style="inset:0;background:#241a5c;border-radius:6px 26px 26px 6px;transform:translateZ(${-d/2}px);box-shadow:0 0 70px rgba(123,92,240,.75)"></div>`,b);
  for(let z=-d/2+3;z<d/2-2;z+=3)el(`<div style="inset:5px 6px 5px 3px;background:${(z/3|0)%2?'#efeafe':'#cfc6f3'};border-radius:4px 24px 24px 4px;transform:translateZ(${z}px)"></div>`,b);
  el(`<div style="left:${-d/2}px;top:0;width:${d}px;height:${h}px;background:linear-gradient(90deg,#1a1245,#5a43c0);transform:rotateY(-90deg)"></div>`,b);
  el(`<div style="inset:0;background:url(a/book${i}.png) center/100% 100%;border-radius:14px 38px 38px 14px;transform:translateZ(${d/2}px)"></div>`,b);return r});
// logo tangasi
const L=el('<div class="p3" style="top:900px"></div>');for(let i=12;i>=0;i--)el(`<div class="disc" style="left:-230px;top:-230px;width:460px;height:460px;background:linear-gradient(120deg,#cfc4ff,#4a3aa0 40%,#b49cff 70%,#3a2c86);transform:translateZ(${-i*3}px)"></div>`,L);
el('<img class="disc" src="a/logo.png" style="left:-222px;top:-222px;width:444px;height:444px;transform:translateZ(1.5px)">',L);
el('<div class="disc" style="left:-520px;top:-520px;width:1040px;height:1040px;background:radial-gradient(closest-side,rgba(123,92,240,.8),transparent);transform:translateZ(-60px)"></div>',L);
// ---------- nurlar
const rays=[...Array(14)].map((_,i)=>{const a=(i<7?-1:1)*(12+((i%7)*10.5)),k=.75+((i*37)%10)/16;const e=el(`<img src="a/ray.png" style="position:absolute;left:-180px;top:-1200px;width:360px;height:1200px;transform-origin:50% 100%">`,$('#rays'));return{e,a,k,ph:i*1.7}});
[['b1','rgba(109,74,255,.5)'],['b2','rgba(224,71,158,.3)'],['b3','rgba(123,92,240,.4)']].forEach(([i,c])=>$('#'+i).style.background=`radial-gradient(closest-side,${c},transparent)`);
const dx=$('#dust').getContext('2d'),R=(n)=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
// ---------- holat (funksiya bilan chiziladi)
const st={ray:0,stage:0,bg:0,sway:1,fs:0,fr:0,fy:0,fR:560,fsc:1,fz:0,bs:0,br:0,bR:520,by:0,bsc:1,bm:0,fm:0,dive:0};
// ---------- matn
function text(y,at,out,lines,{max=112,wdt=960,small=0}={}){const t=el(`<div class="t" style="top:${y}px"></div>`,$('#tx'));let k=0;
  lines.forEach(([words,tm,g])=>{const ln=el('<span class="ln"></span>',t);if(small)ln.style.font=`600 ${small}px/1.3 O`,ln.style.letterSpacing='0';words.split(' ').forEach((w,i)=>{const s=el(`<span class="wd ${g?'g':''}"><span>${w}</span></span>`,ln);if(i<words.split(' ').length-1)ln.appendChild(document.createTextNode(' '));
      F(s.firstChild,{yPercent:118,rotate:5},{yPercent:0,rotate:0},tm+i*.07,.55);T(s.firstChild,{yPercent:-118},out+k*.025,.3,'power3.in');k++;S(s.firstChild,{yPercent:118})});
    ln.dataset.max=small?0:max;ln.dataset.w=wdt});return t}
const fit=()=>document.querySelectorAll('.ln').forEach(l=>{if(+l.dataset.max){l.style.fontSize='100px';l.style.display='inline-block';const w=l.getBoundingClientRect().width;l.style.display='block';l.style.fontSize=Math.min(+l.dataset.max,100*l.dataset.w/w)+'px'}});

// ================= 1. OCHILISH 0–5
S([A.r,B.r,L],{autoAlpha:0});
F('#slit',{opacity:0,scaleX:.05},{opacity:1,scaleX:1},.15,.8,'power2.inOut');T('#slit',{opacity:0,scaleY:14},.98,.3);
F('#flash',{opacity:.75},{opacity:0},1,.55,'power2.out');
T(st,{bg:1},.5,1.2,'power2.out');T(st,{ray:.75},1,.7);
tl.set(L,{autoAlpha:1},.95);F(L,{rotateY:-200,scale:.25,z:-900},{rotateY:-16,scale:1,z:0},.95,1.35);T(L,{rotateY:14,scale:1.09},2.3,2.1,'sine.inOut');
text(1270,1,4.3,[['SIZ KUTGAN',1.45],['YANGILANISH!',2.05,1]]);
// logo telefon ekraniga sho'ng'iydi
T(L,{y:120,scale:.2,rotateY:360,z:60},4.45,.6,'expo.in');tl.set(L,{autoAlpha:0},5.05);
// ================= 2. K-DRAMA 5–15
tl.set(A.r,{autoAlpha:1},4.6);F(A.r,{y:1500,rotateY:-50,rotateX:14,scale:.86},{y:0,rotateY:-24,rotateX:4,scale:.86},4.6,.75);
F('#flash',{opacity:.55},{opacity:0},5.03,.5,'power2.out');T(st,{ray:1.15,stage:1},4.7,.5);T(st,{ray:.7},5.5,1.2,'sine.inOut');
T(A.r,{rotateY:12,rotateX:3,scale:.8,y:130},5.4,2.4,'sine.inOut');
T('#scrim',{opacity:.55},6.7,.5);
text(150,6.9,10.35,[['KOREYS TILINI',7],['FILM VA SERIAL',8.25,1],['ORQALI O‘RGANING!',9.42]],{max:108});
F(st,{fs:0,fr:-1.2},{fs:1},6.5,1.1);tl.fromTo(st,{fr:-1.6},{fr:1.5,duration:4.4,ease:'power1.out',immediateRender:false},6.5);
T(A.r,{rotateY:-10,rotateX:2},7.9,2.4,'sine.inOut');
// kartalar ekranga qaytadi, kamera filtrlarga yaqinlashadi
T(st,{fs:0},10.2,.6,IN);T('#scrim',{opacity:0},10.4,.4);
T(A.r,{rotateY:16,rotateX:5,rotateZ:-3,scale:1.5,y:120},10.35,.95,IO);T(st,{ray:.25,stage:0},10.4,.6,IO);
T(A.img('L-drama'),{y:-300},10.45,.95,IO);
const lift=[['L-drama',133,514,98,42,21],['L-drama',237,514,100,42,21],['L-drama',150,577,97,40,20],['L-drama',255,577,49,40,20],['L-drama',313,577,47,40,20]].map(([s,x,y,w,h,r])=>{const c=crop(s,x,y,w,h,r,1.6667,A.p);c.style.left=20+x*1.6667+'px';c.style.top=20+(y+34-300)*1.6667+'px';if(y<570)c.style.background='none',c.style.boxShadow='0 0 0 3px #7B5CF0,0 0 40px rgba(123,92,240,.7)';S(c,{autoAlpha:0});return c});
lift.forEach((c,i)=>{const t=11.25+i*.15;tl.set(c,{autoAlpha:1},t);F(c,{z:3,scale:1},{z:70,scale:1.12},t,.35);T(c,{z:3,scale:1},t+.45,.35,IO);tl.set(c,{autoAlpha:0},t+.8)});
// hero kartaga qaytish va Play
T(A.img('L-drama'),{y:-40},12.3,.6,IO);T(A.r,{rotateY:-12,rotateZ:2,rotateX:3,scale:1.36,y:0},12.3,.7,IO);
const tap=(p,x,y,t)=>{const e=el(`<div class="tap" style="left:${20+x*1.6667}px;top:${20+y*1.6667}px"></div>`,p);F(e,{opacity:1,scale:.35,z:6},{opacity:0,scale:1.5,z:6},t,.6)};
tap(A.p,295,440,12.95);
const slideIn=(ph,n,t)=>{S(ph.pg[n],{xPercent:101});T(ph.pg[n],{xPercent:0},t,.5)};
slideIn(A,'L-clip',13.05);T(A.img('L-clip'),{y:-560},13.35,.8,IO);T(A.r,{rotateY:10,rotateZ:0,scale:1.1,y:60},13.3,1.2,IO);
const s1=at3(crop('L-clip',16,843,328,126,24,2.75));S(s1,{autoAlpha:0});tl.set(s1,{autoAlpha:1},13.75);F(s1,{y:250,z:60,scale:.45,rotateY:20},{y:40,z:330,scale:.92,rotateY:-7},13.75,.6);T(s1,{rotateY:3,scale:.95},14.35,.45,'sine.inOut');
T(s1,{x:1500,rotateY:60},14.72,.4,IN);
// ================= 3. KUTUBXONA 15–25
F('#curtain',{x:0},{x:3000},14.72,.75,'power2.inOut');
T(A.r,{rotateY:'-=0'},14.6,.01);F(A.r,{rotateY:10},{rotateY:-374},14.65,1.15,'power3.inOut');T(A.r,{scale:.8,y:140,rotateX:3},14.65,1,IO);T(st,{stage:1,ray:.9},14.9,.6);
S(A.pg['L-books'],{autoAlpha:0});tl.set(A.pg['L-books'],{autoAlpha:1},15.1);
T('#scrim',{opacity:.55},15.6,.4);
text(170,15.9,17.5,[['YANGI',15.95],['KUTUBXONA',16.5,1]],{max:128});
tl.fromTo(st,{br:-.5},{br:1.25,duration:4.1,ease:'power1.out',immediateRender:false},15.8);T(st,{bs:1},15.9,1.5);
T(A.r,{rotateY:-352},15.8,1.9,'sine.inOut');
// O'QING
slideIn(A,'L-read',17.62);T(A.r,{rotateY:-372,rotateX:5,scale:1.02,y:210},17.6,.8,IO);T(A.img('L-read'),{y:-330},17.9,.8,IO);T(st,{bs:1.35},17.6,.8,IO);
text(200,17.7,18.22,[['O‘QING,',17.8]],{max:150});
text(200,18.5,19.4,[['TINGLANG',18.6,1]],{max:150});
const lines=[0,1,2].map(i=>{const e=at3(crop('L-read',16,542+i*136.2,328,126,24,2.6));S(e,{autoAlpha:0});tl.set(e,{autoAlpha:1},18.45+i*.13);F(e,{y:900,z:150,scale:.6,rotateX:-50},{y:-150+i*350,z:220,scale:.82,rotateX:0,rotateY:i%2?6:-6},18.45+i*.13,.6);T(e,{x:i%2?1500:-1500,rotateY:i%2?50:-50},19.45+i*.05,.4,IN);
  [0,.32,.64].forEach(d=>{const q=el('<div class="tap" style="border-color:#7B5CF0;border-width:6px"></div>',e);q.style.left=(-328/2+36.7)*2.6+'px';q.style.top=(-126/2+37)*2.6+'px';F(q,{opacity:.95,scale:.7,z:2},{opacity:0,scale:1.75,z:2},18.85+i*.12+d,.55,'power2.out')});return e});
T(st,{bs:0},18.2,.5,IN);
// SO'Z
T(A.dim,{opacity:.55},18.4,.4);T(A.dim,{opacity:0},21.55,.35);T(A.dim,{opacity:.4},13.8,.4);T(A.dim,{opacity:0},14.72,.3);
tl.set(A.pg['L-clipw'],{autoAlpha:1},0);slideIn(A,'L-clipw',19.55);S(A.img('L-clipw'),{y:-470});T(A.r,{rotateY:-346,scale:.98},19.6,1.6,'sine.inOut');
text(150,19.6,21.7,[['SO‘Z',19.75],['BOYLIGINGIZNI',20.05],['OSHIRING!',20.6,1]],{max:112});
[...Array(8)].forEach((_,i)=>{const e=at3(crop('L-clipw',16,622+i*71.9,328,63,22,2.05));S(e,{autoAlpha:0});const t=19.85+i*.13,sx=i%2?1:-1;tl.set(e,{autoAlpha:1},t);F(e,{x:0,y:300,z:40,scale:.5,rotateY:0},{x:sx*(105+((i*53)%50)),y:-190+i*150,z:200+((i*71)%110),scale:.76,rotateY:-sx*14},t,.7);T(e,{y:'-=60'},t+.7,1.5,'sine.inOut');T(e,{x:0,y:200,z:20,scale:.2,autoAlpha:0},21.6+i*.03,.45,IN)});
// kutubxona yaqindan
F(A.pg['L-clipw'],{xPercent:0},{xPercent:-101},21.7,.45,IO);F(A.pg['L-read'],{autoAlpha:1},{autoAlpha:0},21.6,.01);T('#scrim',{opacity:0},21.7,.3);
T(A.r,{rotateY:-374,rotateX:6,rotateZ:3,scale:1.5,y:60},21.75,.85,IO);T(st,{stage:0,ray:.25},21.8,.5,IO);T(A.img('L-books'),{y:-190},21.85,.8,IO);
const l2=[[16,327,328,56,28],[224,399,132,40,20]].map(([x,y,w,h,r])=>{const c=crop('L-books',x,y,w,h,r,1.6667,A.p);c.style.left=20+x*1.6667+'px';c.style.top=20+(y+34-190)*1.6667+'px';S(c,{autoAlpha:0});return c});
l2.forEach((c,i)=>{const t=22.55+i*.35;tl.set(c,{autoAlpha:1},t);F(c,{z:3,scale:1},{z:80,scale:1.1},t,.35);T(c,{z:3,scale:1},t+.4,.25,IO);tl.set(c,{autoAlpha:0},t+.65)});
T(A.img('L-books'),{y:-900},23.35,1.7,'power2.inOut');T(A.r,{rotateY:-346,rotateZ:-2,scale:1.36},23.35,1.6,'sine.inOut');
// ================= 4. BIR ILOVADA 25–33
T(A.r,{y:1900,rotateX:-30},24.75,.45,IN);
const lv=['A1','A2','B1','B2'].map((n,i)=>{const r=at3(el(`<div class="lv" style="left:-190px;top:-130px;width:380px;height:260px;background:${['linear-gradient(120deg,#7B5CF0,#B49CFF)','linear-gradient(120deg,#7B5CF0,#E0479E)','#1c1c56','#1c1c56'][i]};box-shadow:0 0 0 3px rgba(200,185,255,.6),0 0 36px rgba(123,92,240,.6)">${n}</div>`));S(r,{autoAlpha:0});const t=[25.45,26.35,27.05,27.25][i],X=-275+i*55,Y=470-i*300;tl.set(r,{autoAlpha:1},t);
  if(i<2){F(r,{x:0,y:0,z:1500,scale:1.5,rotateX:0,rotateY:i?-40:40},{x:0,y:0,z:300,scale:1.5,rotateY:0},t,.5);T(r,{x:X,y:Y,z:0,scale:.92,rotateY:14},i?26.95:26.2,.6,IO)}
  else F(r,{x:-1000,y:Y,z:0,scale:.92,rotateY:-60},{x:X,rotateY:14},t,.6);
  const q=el(`<div class="p3" style="top:960px"><div class="card" style="left:-200px;top:-113px;width:400px;height:225px;border-radius:76px;background-image:url(a/film${[0,2,5,8][i]}.png)"></div></div>`);S(q,{autoAlpha:0});const u=[26.5,27.2,27.3,27.45][i];tl.set(q,{autoAlpha:1},u);F(q,{x:1100,y:Y,rotateY:-70,scale:.95},{x:X+400,rotateY:-12},u,.65);
  [r,q].forEach((e,j)=>T(e,{y:'-=1900',rotateX:40},27.95+i*.03+j*.02,.45,IN));return r});
text(300,27.1,28.4,[],{});
// ikki telefon
S(A.pg['L-books'],{autoAlpha:0});
tl.set(A.pg['L-books'],{autoAlpha:0},25.3).set(A.pg['L-clip'],{autoAlpha:0},25.3).set(A.img('L-drama'),{y:0},25.3);
F(A.r,{x:-250,y:1900,z:-100,rotateX:-20,rotateY:40,rotateZ:-4,scale:.62},{x:-235,y:190,z:0,rotateX:4,rotateY:26,rotateZ:-4,scale:.66},28.35,.85);
tl.set(B.r,{autoAlpha:1},28.3);F(B.r,{x:250,y:1900,rotateX:-20,rotateY:-40,rotateZ:4,scale:.62},{x:235,y:190,rotateX:4,rotateY:-26,rotateZ:4,scale:.66},28.5,.85);
T(A.img('L-drama'),{y:-420},29,2,'sine.inOut');T(B.img('L-books'),{y:-420},29,2,'sine.inOut');
T(st,{stage:1,ray:.9},28.5,.6);T('#scrim',{opacity:.5},28.5,.4);
text(170,28.7,30.62,[['TA’LIM VA',28.8],['KO‘NGILOCHARLIK',29.45,1]],{max:112});
T([A.r],{rotateY:18},29.2,1.4,'sine.inOut');T([B.r],{rotateY:-18},29.2,1.4,'sine.inOut');
// birlashuv
T(A.r,{x:0,rotateY:0,rotateZ:0,scale:.8,y:140},30.55,.5,IN);T(B.r,{x:0,rotateY:0,rotateZ:0,scale:.79,y:140,z:-60},30.55,.5,IN);tl.set(B.r,{autoAlpha:0},31.05);
F('#flash',{opacity:.6},{opacity:0},31.03,.5,'power2.out');T(st,{ray:1.2},31,.3);T(st,{ray:.8},31.4,1);
text(170,31,32.75,[['BIR',31.05],['ILOVADA!',31.2,1]],{max:150});
tl.fromTo(st,{fr:.2},{fr:1.6,duration:2.4,ease:'power1.out',immediateRender:false},31);tl.fromTo(st,{br:.2},{br:1.6,duration:2.4,ease:'power1.out',immediateRender:false},31);
T(st,{fm:1,bm:1},30.9,.01);T(st,{fs:1.0,bs:1.0},31.02,.9);
F(A.r,{rotateY:0},{rotateY:-14},31.05,1.8,'sine.inOut');
// ================= 5. YAKUN 33–42
T(st,{fs:0,bs:0},32.45,.55,IN);F('#flash',{opacity:.5},{opacity:0},33.03,.5,'power2.out');T(st,{ray:1.3},33,.35);T(st,{ray:.85},33.5,1.2);
F(A.r,{rotateY:-14},{rotateY:-388},32.75,3.6,'power2.inOut');T(A.r,{scale:.84,y:130,rotateX:4},32.8,1);T(A.img('L-drama'),{y:0},33.6,.6,IO);
text(170,33.6,36.35,[['GOTOPIC',33.7,1],['YANGILANDI!',34.2]],{max:140});
// logo ekrandan chiqadi, telefon chuqurga ketadi
T(A.r,{z:-1500,y:420,autoAlpha:0},36.35,.65,IO);T(st,{stage:0},36.4,.6,IO);T('#scrim',{opacity:0},36.4,.3);
tl.set(L,{autoAlpha:1},36.5);F(L,{scale:.15,rotateY:-180,y:200,z:0},{scale:.95,rotateY:0,y:-290,z:0},36.5,1.05);T(L,{rotateY:16,scale:1},37.6,1.7,'sine.inOut');T(L,{rotateY:-10},39.3,2.6,'sine.inOut');
text(905,37,99,[['GOTOPIC',37]],{max:150});
text(1100,37.3,99,[['Koreys tilini o‘rganishning',37.45],['yangi usulini kashf eting.',37.75]],{small:54});
const btn=el('<div class="ab" style="left:120px;top:1300px;width:840px;height:150px;border-radius:75px;background:linear-gradient(100deg,#7B5CF0,#E0479E);box-shadow:0 24px 90px rgba(224,71,158,.55);font:900 50px/150px U;text-align:center;letter-spacing:-.02em;overflow:hidden">HOZIROQ YANGILANG!<div id="gl" style="position:absolute;top:-20%;left:0;width:220px;height:140%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.45),transparent)"></div></div>',$('#tx'));
S(btn,{autoAlpha:0});tl.set(btn,{autoAlpha:1},38.5);F(btn,{clipPath:'inset(0 50% 0 50% round 75px)',y:40},{clipPath:'inset(0 0% 0 0% round 75px)',y:0},38.5,.6);F('#gl',{x:-300},{x:950},39.2,.8,'power2.inOut');F('#gl',{x:-300},{x:950},40.8,.8,'power2.inOut');
T(btn,{scale:.95},40.1,.1,'power2.out');T(btn,{scale:1},40.2,.4);
{const e=el('<div class="tap" style="left:540px;top:1375px;border-color:#fff"></div>',$('#tx'));F(e,{opacity:.95,scale:.5},{opacity:0,scale:3},40.12,.7)}
text(1500,39.3,99,[['Telegram: @GoTopicUz_bot',39.4],['gotopic.up.railway.app',39.6]],{small:44});

// ---------- har kadr
window.seek=t=>{tl.seek(Math.min(t,DUR),false);
  const sw=st.sway;[A,B].forEach((p,i)=>{p.sw.style.transform=`translateY(${Math.sin(t*1.5+i*2)*9}px) rotateY(${Math.sin(t*.9+i)*2.2}deg) rotateX(${Math.cos(t*.8+i)*1.3}deg)`;const ry=(+gsap.getProperty(p.r,'rotationY')%360+540)%360-180;p.sh.style.transform=`translateX(${-ry*9+Math.sin(t*.6)*60}px)`;$('.halo',p.p).style.opacity=.75+.25*Math.sin(t*2.1)});
  // kamera nafasi
  W.style.transform=`scale(${1+.012*Math.sin(t*.7)}) translateY(${6*Math.sin(t*.5)}px)`;
  films.forEach((e,i)=>{const n=st.fm?5:10,on=st.fs>.004&&i<n;e.style.visibility=on?'visible':'hidden';if(!on)return;const s=st.fs;let x,y,z,ry;
    if(st.fm){const v=((i/5+st.fr*.12)%1);x=-s*(395);y=-520*s+v*1500*s;z=-60+90*Math.sin(i*2);ry=26;}
    else{const a=i/n*6.283+st.fr;x=Math.sin(a)*500*s;z=Math.cos(a)*560*s-40;y=(-330+((i*7)%10)*95)*s+60;ry=Math.sin(a)*-22}
    e.style.transform=`translate3d(${x}px,${y+130}px,${z}px) rotateY(${ry}deg) rotateZ(${Math.sin(i*3+t)*3}deg) scale(${(.35+.65*Math.min(s,1))*(st.fm?.82:1)})`});
  books.forEach((e,i)=>{const n=st.bm?4:8,on=st.bs>.004&&i<n;e.style.visibility=on?'visible':'hidden';if(!on)return;const d=gsap.utils.clamp(0,1,st.bs>=1?1:st.bs*1.9-i*.11),s=(st.bs>1?st.bs:1)*(d*d*(3-2*d));let x,y,z,ry;
    if(st.bm){const v=((i/4+st.br*.12)%1);x=s*400;y=(-480+v*1500)*s;z=-60+80*Math.cos(i*2);ry=-30}
    else{const a=i/n*6.283+st.br;x=Math.sin(a)*440*s;z=Math.cos(a)*540*s-40;y=(-240+((i*5)%8)*110)*s;ry=Math.sin(a)*-26+14*Math.sin(t+i)}
    e.style.transform=`translate3d(${x}px,${y+130}px,${z}px) rotateY(${ry}deg) rotateX(${6*Math.cos(t*1.1+i)}deg) rotateZ(${4*Math.sin(i*2+t*.8)}deg) scale(${.001+s/Math.max(1,st.bs)*(st.bm?.8:1)})`});
  rays.forEach(r=>{r.e.style.transform=`rotate(${r.a+Math.sin(t*.5+r.ph)*3.5}deg) scale(${.8+r.k*.3},${(r.k*.95+.12*Math.sin(t*1.3+r.ph))*(.35+.65*Math.min(st.ray,1.3))})`;r.e.style.opacity=Math.max(0,Math.min(1,st.ray*(.8+.3*Math.sin(t*1.1+r.ph*2))))});
  $('#rays').style.top=(1960-st.stage*340)+'px';$('#stage').children[1].style.opacity=.35+.65*st.stage;$('#stage').style.opacity=st.bg;
  $('#pod').style.transform=`translateY(${(1-st.stage)*520}px)`;
  $('#bg').style.opacity=st.bg;[['b1',180,420,.31,0],['b2',980,900,.27,2],['b3',420,1700,.23,4]].forEach(([i,x,y,f,p])=>$('#'+i).style.transform=`translate(${x+170*Math.sin(t*f*1.7+p)}px,${y+150*Math.cos(t*f*1.4+p)}px)`);
  dx.clearRect(0,0,1080,1920);for(let i=0;i<70;i++){const z=.3+R(i)*.7,x=(R(i+99)*1080+Math.sin(t*.4+i)*30),y=((R(i+7)*2000-t*46*z)%2000+2000)%2000-40;dx.globalAlpha=st.bg*(.18+.5*z*(.5+.5*Math.sin(t*1.8+i*3)));dx.fillStyle=i%5?'#B49CFF':'#FF8FD0';dx.beginPath();dx.arc(x,y,1.2+2.6*z,0,7);dx.fill()}
};
window.ready=(async()=>{await document.fonts.load('900 50px U');await document.fonts.load('600 50px O');await document.fonts.load('700 50px O');await document.fonts.ready;fit();await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));seek(0)})();
