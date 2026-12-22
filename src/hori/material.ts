// Hori'ning yuzasi: mo'yna qatlamlari, chiziqlar, ko'z, og'iz va mato — bitta shader'da.
// COLOR_0: R — chiziq yoki hoshiya, G — pushti yoki ip, B — yumshoq soya, A — mo'yna uzunligi (tools/hori3d/build.py).
import { ColorManagement, DoubleSide, ShaderMaterial, Vector2, Vector4, Color, type Texture } from 'three';

// Ranglar ekrandagi qiymatda ishlatiladi: shader yorug'likni o'zi hisoblaydi.
ColorManagement.enabled = false;

export const KIND = { fur: 0, head: 1, cloth: 2, plain: 3 } as const;

const vert = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute vec4 color;
uniform float uShells, uFur;
varying vec4 vC; varying vec3 vR, vN, vP; varying float vS;
void main() {
  vC = color; vR = position * 2.0;
  vS = uShells > 0.0 ? float(gl_InstanceID) / uShells : 0.0;
  vec3 objectNormal = normalize(normal);
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vec3 n = normalize(normalMatrix * objectNormal);
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  float len = uFur * vS * color.a;
  mv.xyz += (n + vec3(0.0, -0.45, 0.0) * vS * vS) * len;
  vN = n; vP = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const frag = /* glsl */ `
precision highp float;
varying vec4 vC; varying vec3 vR, vN, vP; varying float vS;
uniform int uKind, uEyeType;
uniform float uShells, uDim, uFine;
uniform vec3 uBase, uTrim, uString;
uniform sampler2D uFront; uniform float uHasFront;
uniform vec4 uEyeL, uEyeR;      // yopilish, egrilik (+ tabassum, − uyqu), kattalik, qovoq qiyaligi
uniform vec4 uBrow;             // chap balandlik, chap burchak, o'ng balandlik, o'ng burchak
uniform vec4 uMouth;            // ochilish, tabassum, kenglik, yumaloqlik
uniform vec2 uGaze; uniform float uPupil, uBlush, uTear, uTongue;

float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float aa(float d) { float w = max(fwidth(d), 1e-4); return 1. - smoothstep(-w, w, d); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float heart(vec2 p) { p.y -= .05; p.x = abs(p.x); p *= 1.05; p.y += .55; if (p.y + p.x > 1.) return sqrt(dot(p - vec2(.25, .75), p - vec2(.25, .75))) - .3535; vec2 a = p - vec2(0., 1.); vec2 b = p - .5 * max(p.x + p.y, 0.); return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y); }
float star(vec2 p) { float a = atan(p.x, p.y), k = 1.2566; float r = length(p); a = mod(a + k * .5, k) - k * .5; vec2 q = r * vec2(abs(sin(a)), cos(a)); vec2 v0 = vec2(0., .82), v1 = .40 * vec2(.5878, .8090); vec2 e = v1 - v0; return dot(q - v0, normalize(vec2(-e.y, e.x))) ; }

// Ko'z: qaytadi (rang, qoplash). Yaltiroqlik gl ichida
vec4 eye(vec2 p, float side, vec4 k, out float gloss) {
  gloss = 0.;
  vec2 c = vec2(.205 * side, .365), r = vec2(.122, .143) * k.z;
  vec2 e = (p - c) / r; float x = e.x, o2 = 1. - x * x;
  if (abs(x) > 1.25 || abs(e.y) > 1.5) return vec4(0.);
  float half_ = sqrt(max(o2, 0.));
  float mid = k.y * (.42 - .95 * x * x) - .02;
  float yu = mix(half_, mid, k.x) - (k.w * x * side) * .42 * (1. - k.x) * step(.001, abs(k.w)) - abs(k.w) * .16;
  yu = min(yu, half_);
  float yl = mix(-half_, mid, k.x);
  float px = max(fwidth(e.y), 1e-3), pw = 2.2 * px;
  vec3 dark = vec3(.075, .055, .13);
  float inside = smoothstep(-px, px, yu - e.y) * smoothstep(-px, px, e.y - yl) * step(0., o2);
  // atrofidagi qora hoshiya: tepada qalin, pastda ingichka
  float lash = mix(.135, .055, smoothstep(.35, -.7, e.y / max(half_, .45)));
  float ring = max(length(e) - 1. - lash, -(e.y - yl) - lash); ring = max(ring, e.y - yu - .105);
  float rim = aa(ring);
  float line = aa(abs(e.y - mid) - (.085 + .02 * k.x) * smoothstep(1.06, .8, abs(x))) * step(abs(x), 1.04) * smoothstep(.75, .95, k.x);
  if (k.x > .93) return vec4(dark, line);
  vec3 col = mix(vec3(.80, .81, .93), vec3(1.), smoothstep(1.0, .1, e.y));
  vec2 g = e - vec2(uGaze.x, uGaze.y) * vec2(.24, .2);
  float d = length(g * vec2(1., .93));
  if (uEyeType == 0) {
    float ir = .90;
    vec3 iris = mix(vec3(.22, .52, .93), vec3(.035, .09, .40), smoothstep(-.80, .35, g.y));
    iris += .10 * noise(vec3(atan(g.x, g.y) * 9., d * 3., 1.)) * vec3(.5, .8, 1.);
    iris = mix(iris, vec3(.03, .05, .20), smoothstep(ir - .16, ir, d));
    col = mix(col, iris, aa(d - ir));
    col = mix(col, vec3(.02, .02, .06), aa(d - uPupil));
    col = mix(col, vec3(.35, .66, 1.), .50 * smoothstep(.30, .0, length((g - vec2(0., -.56)) * vec2(.55, 1.4))) );
  } else if (uEyeType == 1) { col = mix(col, vec3(1., .22, .42), aa(heart(e * .78 + vec2(0., .02)))); }
  else if (uEyeType == 2) { col = mix(vec3(.16, .10, .42), vec3(1., .80, .18), aa(star(e))); }
  else { float a = atan(g.y, g.x); col = mix(col, vec3(.29, .19, .62), smoothstep(.35, .65, .5 + .5 * sin(a + d * 13.))); }
  col = mix(col, col * vec3(.55, .54, .74), .75 * smoothstep(.42, 0., yu - e.y));   // qovoq soyasi
  if (uEyeType != 1) { col = mix(col, vec3(1.), aa(length((e - vec2(-.30, .36)) * vec2(1., .9)) - .215)); col = mix(col, vec3(1.), .92 * aa(length(e - vec2(.32, -.34)) - .095)); }
  if (uTear > 0.) col = mix(col, vec3(.86, .95, 1.), uTear * .8 * smoothstep(.16, 0., abs(e.y - yl - .1)));
  gloss = inside;
  return vec4(mix(dark, col, inside), max(inside, rim));
}

vec4 mouth(vec2 p) {
  float w = .150 * uMouth.z, x = (p.x) / w, y = p.y - .143;
  float open = uMouth.x, sml = uMouth.y;
  vec3 ink = vec3(.17, .08, .14);
  // yopiq og'iz: burundan tushgan chiziq va ikki yoy
  float ax = abs(p.x);
  float q0 = min(ax / .052, 1.), q1 = clamp((ax - .040) / max(w - .040, .02), 0., 1.3);
  float up = .004 - .026 * sin(q0 * 1.5708) * (1. - uMouth.w) + sml * .062 * q1 * sqrt(q1);
  float lineW = .0085;
  float cl = max(abs(y - up) - lineW * smoothstep(1.08, .7, abs(x)), abs(x) - 1.0);
  float stem = max(abs(p.x) - .0055, abs(y - .036) - .026);
  float a = max(aa(cl), aa(stem) * .85);
  vec4 r = vec4(ink, a);
  if (open > .03) {
    float ow = mix(.90, .52, uMouth.w), xx = x / ow;
    float lo = up - open * .150 * pow(max(1. - pow(abs(xx), 2.3), 0.), .55);
    float in_ = max(max(lo - y, y - up), (abs(xx) - 1.) * w);
    if (uMouth.w > .5) in_ = (length(vec2(p.x / (.055 + .02 * open), (y + .035 + open * .03) / (.03 + open * .075))) - 1.) * .05;
    float m = aa(in_), edge = aa(in_ - .009);
    vec3 c = mix(vec3(.26, .035, .11), vec3(.50, .09, .18), smoothstep(-.02, -.16 * open, y - up));
    float tng = length(vec2(p.x / (w * .56), (y - lo - .012 - .022 * open + uTongue * .03) / (.052 + .05 * open))) - 1.;
    c = mix(c, mix(vec3(.98, .45, .50), vec3(1., .62, .64), smoothstep(-.6, .4, -tng)), aa(tng * .05) * step(.2, open));
    c *= .72 + .28 * smoothstep(0., .035, up - y);
    float tooth = max(abs(ax - .062) - .013 + (up - y) * .32, (up - y) - .026);
    if (uMouth.w < .5) c = mix(c, vec3(1., .99, .97), aa(tooth) * smoothstep(.25, .4, open));
    r = mix(r, vec4(ink, 1.), max(edge, 0.) ); r = mix(r, vec4(c, 1.), m);
  }
  return r;
}

void main() {
  vec3 N = normalize(vN), V = normalize(-vP);
  if (!gl_FrontFacing) N = -N;
  bool fur = uKind < 2;
  float coat = vC.a;
  if (vS > 0.) {
    if (coat < .05) discard;
    vec3 q = vR * uFine; float h = hash(floor(q)) * .42 + noise(vR * uFine * .42) * .62;
    if (h < vS * 1.0 + .06) discard;
    if (uKind == 1 && vR.z > .1) {          // ko'z va og'iz ustida mo'yna o'smaydi
      vec2 e = (vec2(abs(vR.x), vR.y) - vec2(.205, .365)) / (vec2(.136, .162) * max(vR.x > 0. ? uEyeL.z : uEyeR.z, 1.));
      float k = vR.x > 0. ? uEyeL.x : uEyeR.x;
      if (dot(e, e) < 1. && (k < .6 || vS < .5 * abs(e.y + .1) )) discard;
      if (abs(vR.x) < .2 && vR.y < .22 && mouth(vR.xy).a > .3) discard;
    }
  }
  vec3 col; float gloss = 0., spec = 0., rimK = 1.;
  if (fur) {
    float n = noise(vR * 38.) - .5;
    float s = smoothstep(.42, .58, vC.r + n * .22);
    vec3 white = mix(vec3(.985, .975, 1.), vec3(.93, .91, .985), smoothstep(.3, -.3, n) * .5);
    col = mix(white, vec3(.135, .115, .20), s);
    vec3 pink = uKind == 1 ? vec3(.97, .45, .52) : vec3(1., .60, .62);
    col = mix(col, pink, smoothstep(.35, .65, vC.g));
    spec = uKind == 1 ? smoothstep(.5, .8, vC.g) * .5 : smoothstep(.5, .8, vC.g) * .12;
    if (uKind == 1 && vR.z > 0.) {
      vec2 p = vR.xy;
      float bl = uBlush * smoothstep(.10, .02, length((vec2(abs(p.x), p.y) - vec2(.315, .185)) * vec2(.85, 1.25)));
      col = mix(col, vec3(1., .52, .62), bl * .75);
      // qoshlar
      for (int i = 0; i < 2; i++) {
        float sd = i == 0 ? 1. : -1.; vec2 k = i == 0 ? uBrow.xy : uBrow.zw;
        vec2 b = p - vec2(.19 * sd, .580 + k.x * .055); float an = k.y * .55 * -sd; b = mat2(cos(an), -sin(an), sin(an), cos(an)) * b; b.y += b.x * b.x * 2.2;
        col = mix(col, vec3(.12, .10, .18), smoothstep(.007, -.007, seg(b, vec2(-.045, 0.), vec2(.045, 0.)) - .021 + abs(b.x) * .10 + n * .008));
      }
      if (vS == 0.) {
        float g1, g2; vec4 el = eye(p, 1., uEyeL, g1), er = eye(p, -1., uEyeR, g2);
        col = mix(col, el.rgb, el.a); col = mix(col, er.rgb, er.a); gloss = max(g1, g2);
        if (vR.z > .2 && vC.g < .5) { vec4 m = mouth(p); col = mix(col, m.rgb, m.a); if (m.a > .5) rimK = 0.; }
      }
    }
  } else if (uKind == 2) {
    col = mix(uBase, uTrim, smoothstep(.4, .6, vC.r)); col = mix(col, uString, step(.5, vC.g));
    if (uHasFront > 0. && abs(vR.x) < .355 && vR.y > .48 && vR.y < 1.03) {
      vec2 uv = vec2((vR.x + .36) / .72, (vR.y - .48) / .55); uv.x = vR.z > 0. ? uv.x * .5 : 1. - uv.x * .5;
      vec4 t = texture2D(uFront, uv); float fade = smoothstep(.355, .33, abs(vR.x)); col = mix(col, t.rgb / max(t.a, .001), t.a * fade);
    }
    col *= .97 + .06 * noise(vR * vec3(150., 90., 150.));
  } else col = uBase;

  // yorug'lik: iliq asosiy nur, binafsha to'ldiruvchi, orqadan hoshiya nuri
  vec3 L = normalize(vec3(-.45, .75, .75));
  float nl = dot(N, L), wrap = clamp((nl + .55) / 1.55, 0., 1.);
  float ao = mix(.42, 1., vC.b); if (uKind == 3) ao = 1.;
  if (vS > 0. || (fur && uShells > 0.)) ao *= mix(.80, 1.06, vS);
  vec3 shade = fur ? vec3(.70, .64, .88) : vec3(.50, .44, .66);
  vec3 light = mix(shade, vec3(1.05, 1.03, 1.02), smoothstep(.12, .92, wrap)) * mix(vec3(.66, .58, .82), vec3(1.), ao);
  light += vec3(.13, .11, .22) * clamp(-N.y, 0., 1.) * ao;
  float fr = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
  vec3 outc = col * light;
  vec3 H = normalize(L + V);
  if (gloss > 0.) outc = mix(outc, col * (.86 + .16 * wrap), gloss) + gloss * pow(max(dot(N, H), 0.), 60.) * .25;
  outc += rimK * fr * (fur ? vec3(.40, .32, .62) : vec3(.30, .24, .48)) * (.45 + .55 * clamp(N.y + .5, 0., 1.)) * (1. - gloss);
  outc += spec * pow(max(dot(N, H), 0.), 28.);
  if (uKind == 3) outc += .22 * pow(max(dot(N, H), 0.), 30.);
  gl_FragColor = vec4(outc * uDim, 1.);
}`;

export function horiMaterial(kind: number): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, side: DoubleSide,
    uniforms: {
      uKind: { value: kind }, uShells: { value: 0 }, uFur: { value: 0.042 }, uDim: { value: 1 }, uFine: { value: 150 },
      uBase: { value: new Color('#5B2FE0') }, uTrim: { value: new Color('#4A21C4') }, uString: { value: new Color('#EDE8FF') }, uFront: { value: null as Texture | null }, uHasFront: { value: 0 },
      uEyeL: { value: new Vector4(0, 0, 1, 0) }, uEyeR: { value: new Vector4(0, 0, 1, 0) }, uBrow: { value: new Vector4() }, uMouth: { value: new Vector4(0, 0.5, 1, 0) },
      uGaze: { value: new Vector2() }, uPupil: { value: 0.6 }, uBlush: { value: 0 }, uTear: { value: 0 }, uTongue: { value: 0 }, uEyeType: { value: 0 },
    },
  });
}
