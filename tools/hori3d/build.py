"""Hori'ning 3D modeli: shakllar formula (SDF) bilan tasvirlanadi → silliq to'r → suyaklar → src/hori/hori.glb

Ishga tushirish:  pip install numpy scikit-image fast-simplification && python3 tools/hori3d/build.py
Rang kanali (COLOR_0) niqob sifatida ishlatiladi: R — yo'l-yo'l (mo'yna) yoki hoshiya (kiyim), G — pushti yoki ip, B — yumshoq soya, A — mo'yna uzunligi.
O'lcham: bo'yi 2 birlik, Y tepaga, Z oldinga. Tashqi modelga almashtirish yo'riqnomasi: docs/HORI-3D.md
"""
import json, struct, sys
from pathlib import Path
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

OUT = Path(__file__).resolve().parents[2] / "src/hori/hori.glb"
V = lambda *a: np.array(a, dtype=np.float64)

# ---------- SDF bo'laklari
def ell(p, c, r):
    q = p - V(*c); r = V(*r)
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cap(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb; a, b = V(*a), V(*b); ba = b - a
    h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(p - a - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)
def box(p, c, b, r):
    q = np.abs(p - V(*c)) - V(*b) + r
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def torus(p, c, R, r, tilt=0.0, sx=1.0):
    q = p - V(*c); cs, sn = np.cos(tilt), np.sin(tilt)
    y = q[..., 1] * cs - q[..., 2] * sn; z = q[..., 1] * sn + q[..., 2] * cs
    return np.hypot(np.hypot(q[..., 0] / sx, z) - R, y) - r
def su(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def ss(a, b, k): return -su(-a, b, k)      # a dan b ni silliq ayirish
def si(a, b, k): return -su(-a, -b, k)
def mir(p): return np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)

# ---------- qismlar (umumiy, tinch turish holatida)
def d_head(p):
    m = mir(p)
    d = ell(p, (0, 1.39, 0), (.505, .43, .44))
    d = su(d, ell(m, (.215, 1.235, .06), (.33, .275, .34)), .13)
    d = su(d, ell(m, (.085, 1.185, .385), (.115, .095, .095)), .07)
    d = su(d, ell(p, (0, 1.10, .30), (.13, .07, .10)), .08)
    d = su(d, ell(m, (.205, 1.385, .335), (.128, .148, .088)), .03)
    for x, h, z, r in ((-.02, 1.895, .06, .035), (.055, 1.885, .03, .03), (-.085, 1.865, .03, .028)):
        d = su(d, cap(p, (x * .5, 1.79, .06), (x, h, z), r + .012, .008), .03)
    return su(d, ell(p, (0, 1.262, .487), (.062, .042, .04)), .012)
EAR = V(.385, 1.735, -.03)
def d_ear(q):      # quloqning o'z joyida (asosi pastda)
    d = ell(q, (0, .085, 0), (.195, .19, .075))
    return ss(d, ell(q, (0, .085, .085), (.135, .13, .065)), .03)
TAIL = [(0, .36, -.20), (-.13, .27, -.34), (-.29, .26, -.40), (-.43, .34, -.39), (-.50, .48, -.35), (-.49, .63, -.31), (-.42, .74, -.28)]
def d_tail(p):
    d = None
    for i in range(6):
        c = cap(p, TAIL[i], TAIL[i + 1], .066 + .004 * i, .066 + .004 * (i + 1)); d = c if d is None else su(d, c, .03)
    return d
def d_legs(p):
    m = mir(p)
    d = ell(p, (0, .45, 0), (.285, .20, .235))
    d = su(d, cap(m, (.155, .40, 0), (.185, .15, .0), .15, .155), .05)
    f = ell(m, (.20, .10, .075), (.175, .115, .215))
    for x in (-.095, 0, .095): f = su(f, ell(m, (.20 + x, .085, .235 - abs(x) * .45), (.062, .075, .07)), .022)
    return np.maximum(su(d, f, .05), -p[..., 1])
SH, EL, WR = V(.235, .875, 0), V(.405, .815, .015), V(.575, .745, .035)
def d_torso(p):
    d = su(ell(p, (0, .70, 0), (.345, .30, .285)), ell(p, (0, .90, 0), (.255, .17, .22)), .10)
    d = si(d, .505 - p[..., 1], .03)
    band = np.abs(p[..., 1] - .535) - .028
    return su(d, si(ell(p, (0, .70, 0), (.352, .33, .292)), band, .015), .012)
def d_sleeves(p, d):
    m = mir(p)
    s = su(cap(m, SH, EL, .12, .122), cap(m, EL, WR, .122, .128), .04)
    ax = (WR - EL) / np.linalg.norm(WR - EL); t = (m - WR) @ ax
    s = si(s, t - .0, .02)
    cuff = si(cap(m, EL, WR + ax * .05, .134, .134), np.maximum(t - .012, -t - .045), .012)
    return su(d, su(s, cuff, .012), .07)
def d_shirt(p): return su(d_sleeves(p, d_torso(p)), torus(p, (0, 1.0, -.01), .20, .032, -.10, 1.08), .05)
def d_hoodie(p):
    d = d_sleeves(p, d_torso(p))
    hood = su(torus(p, (0, .955, .01), .262, .074, .16, 1.06), ell(p, (0, .90, -.245), (.225, .165, .10)), .06)
    return su(d, hood, .035)
def d_string(p): return cap(mir(p), (.100, .875, .342), (.112, .765, .338), .011, .013)
def d_pack(p):
    m = mir(p); t = d_torso(p)
    strap = np.maximum(np.maximum(np.abs(t - .018) - .016, np.abs(m[..., 0] - .225 + (p[..., 1] - .75) * .08) - .036), .57 - p[..., 1])
    return su(strap + 0, su(box(p, (0, .74, -.355), (.235, .235, .115), .10), box(p, (0, .655, -.46), (.15, .10, .05), .045), .02), .02)
def d_all(p):
    d = np.minimum.reduce([d_head(p), d_legs(p), d_hoodie(p), d_tail(p)])
    return d

# ---------- qo'llar: bilak nuqtasi boshida, +Y barmoqlar, +Z kaft
def d_palm(q): return ell(q, (0, .095, 0), (.122, .115, .088))
def h_open(q):
    d = d_palm(q)
    for x, y in ((-.095, .175), (-.034, .215), (.034, .215), (.095, .175)): d = su(d, ell(q, (x, y, .005), (.044, .052, .05)), .028)
    return d
def h_fist(q):
    d = ell(q, (0, .10, 0), (.118, .112, .105))
    for x in (-.066, -.022, .022, .066): d = su(d, ell(q, (x, .155, .055), (.03, .045, .042)), .02)
    return d
def h_thumb(q): return su(h_fist(q), cap(q, (-.07, .10, .03), (-.185, .205, .03), .052, .047), .03)
def h_point(q): return su(h_fist(q), cap(q, (.02, .16, .03), (.03, .30, .03), .040, .034), .025)

# ---------- ranglar (niqoblar)
sm = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - e0) / (e1 - e0), 0, 1))
def wedge(u, v, a, b, ra, rb, soft=.012):     # tekis konus chiziq
    a, b = V(*a), V(*b); ba = b - a; q = np.stack([u, v], -1) - a
    h = np.clip((q @ ba) / (ba @ ba), 0, 1); w = ra + (rb - ra) * h
    return 1 - sm(-soft, soft, np.linalg.norm(q - h[..., None] * ba, axis=-1) - w)
def c_head(p):
    x, y, z = p.T; ax = np.abs(x); S = np.zeros(len(p)); fr = z > -.05
    f = lambda *a: np.where(fr, wedge(ax, y, *a), 0)
    marks = [((0, 1.80), (0, 1.565), .030, .020), ((0, 1.69), (.105, 1.675), .026, .008), ((0, 1.60), (.06, 1.61), .022, .008), ((.0, 1.79), (.15, 1.765), .02, .008),
             ((.50, 1.45), (.385, 1.415), .030, .006), ((.53, 1.29), (.375, 1.285), .034, .006), ((.50, 1.15), (.35, 1.175), .032, .006)]
    for m in marks: S = np.maximum(S, f(*m))
    ang = np.arctan2(ax, -z)      # orqa tomondagi halqalar
    for yy, w in ((1.72, .028), (1.54, .034), (1.35, .034), (1.17, .03)):
        S = np.maximum(S, np.where(z < .0, (1 - sm(-.012, .012, np.abs(y - yy - .03 * np.cos(ang * 3)) - w * np.clip(1.25 - ang * .75, 0, 1))), 0))
    nose = 1 - sm(.92, 1.12, np.linalg.norm((p - V(0, 1.264, .50)) / V(.064, .044, .06), axis=1))
    fur = np.ones(len(p)); fur *= sm(1.0, 1.5, np.linalg.norm((p - V(0, 1.262, .5)) / V(.064, .044, .06), axis=1))
    e = np.hypot((ax - .205) / .125, (y - 1.385) / .145); fur *= np.where(z > 0, sm(.98, 1.25, e), 1)
    mo = np.hypot(x / .16, (y - 1.135) / .085); fur *= np.where(z > .2, .25 + .75 * sm(.8, 1.5, mo), 1)
    return S, nose, fur
def c_ear(q):
    r = np.hypot(q[:, 0] / 1.03, q[:, 1] - .085); front = q[:, 2] > -.012
    pink = np.where(front, 1 - sm(.080, .105, r), 0); black = np.where(front, sm(.140, .158, r), 1.0) * sm(-.03, .05, q[:, 1])
    return black, pink, np.where(front, .35 + .65 * sm(.08, .13, r), .9)
def c_legs(p):
    x, y, z = p.T; ax = np.abs(x); S = np.zeros(len(p)); ang = np.arctan2(z, ax - .17)
    for yy, w, a0 in ((.445, .026, .15), (.335, .028, -.1), (.235, .026, .2)):
        S = np.maximum(S, (1 - sm(-.012, .012, np.abs(y - yy - .035 * (ang - a0)) - w * np.clip(1.2 - np.abs(ang - a0) * .75, 0, 1))) * (ax > .12))
    pad = np.where(y < .02, 1 - sm(.06, .085, np.hypot(ax - .2, z - .04)), 0)
    return S, pad, np.where(y < .02, .1, 1.0)
def c_tail(p):
    pts = np.array(TAIL); best = np.full(len(p), 9.); s = np.zeros(len(p))
    for i in range(6):
        a, ba = pts[i], pts[i + 1] - pts[i]; h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1); d = np.linalg.norm(p - a - h[:, None] * ba, axis=1)
        s = np.where(d < best, i + h, s); best = np.minimum(best, d)
    S = sm(5.0, 5.15, s)
    for c, w in ((1.3, .24), (2.45, .26), (3.6, .28)): S = np.maximum(S, 1 - sm(-.06, .06, np.abs(s - c) - w))
    return S, np.zeros(len(p)), np.ones(len(p))
def c_hand(kind):
    def f(q):
        x, y, z = q.T; S = np.zeros(len(q)); P = np.zeros(len(q))
        if kind == 'open':
            P = 1 - sm(.85, 1.05, np.hypot(x / .062, (y - .085) / .05))
            for cx, cy in ((-.095, .178), (-.034, .220), (.034, .220), (.095, .178)): P = np.maximum(P, 1 - sm(.85, 1.1, np.hypot((x - cx) / .025, (y - cy) / .03)))
            P = np.where(z > .02, P, 0)
        return S, P, 1 - .85 * P
    return f
def c_hoodie(p):
    x, y, z = p.T; m = mir(p); ax = (WR - EL) / np.linalg.norm(WR - EL); t = (m - WR) @ ax
    trim = np.maximum(1 - sm(.566, .574, y), 0)
    trim = np.where(np.abs(x) > .40, sm(-.052, -.046, t), trim)
    return trim, np.zeros(len(p)), np.zeros(len(p))
flat = lambda r, g, a=0.: lambda p: (np.full(len(p), r), np.full(len(p), g), np.full(len(p), a))

# ---------- to'r
def grid(sdf, lo, hi, h):
    ax = [np.arange(a, b + h, h) for a, b in zip(lo, hi)]; sh = tuple(map(len, ax)); vol = np.empty(sh)
    for i, xx in enumerate(ax[0]):
        Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij'); vol[i] = sdf(np.stack([np.full_like(Y, xx), Y, Z], -1))
    v, f, _, _ = marching_cubes(vol, 0, spacing=(h, h, h)); return v + V(*lo), f[:, ::-1]
def normal(sdf, p, e=.004):
    n = np.stack([sdf(p + V(*(e * np.eye(3)[i]))) - sdf(p - V(*(e * np.eye(3)[i]))) for i in range(3)], -1)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def ao(scene, p, n):
    o = np.zeros(len(p))
    for d, w in ((.04, .30), (.09, .30), (.18, .25), (.32, .15)): o += w * np.clip((d - scene(p + n * (d + .006))) / d, 0, 1)
    return np.clip(1 - o * 1.15, 0, 1)
def part(name, sdf, lo, hi, h, color, target=None, scene=None, weights=None, origin=(0, 0, 0)):
    v, f = grid(sdf, lo, hi, h)
    if target and len(f) > target: v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_reduction=1 - target / len(f)); v = v.astype(np.float64)
    n = normal(sdf, v)
    for _ in range(2): v = v - n * sdf(v)[:, None]            # nuqtalarni aniq yuzaga o'tkazish
    n = normal(sdf, v)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]             # uchburchaklar tashqariga qarasin
    if (np.einsum('ij,ij->i', np.cross(b - a, c - a), n[f[:, 0]]) < 0).mean() > .5: f = f[:, ::-1]
    r, g, fl = color(v); o = ao(scene or sdf, v, n)
    col = np.clip(np.stack([r, g, o, fl], -1), 0, 1)
    print(f'{name:9s} nuqta {len(v):6d}  uchburchak {len(f):6d}')
    return dict(name=name, v=v - V(*origin), n=n, f=f, c=col, w=weights(v) if weights else None)

# ---------- suyaklar (tinch holat): nom, ota, joy
BONES = [('hips', None, (0, .50, 0)), ('chest', 'hips', (0, .68, 0)), ('head', 'chest', (0, 1.02, -.02)),
         ('earL', 'head', tuple(EAR)), ('earR', 'head', (-EAR[0], EAR[1], EAR[2]))]
for s, k in (('L', 1), ('R', -1)):
    f = lambda q: (q[0] * k, q[1], q[2])
    BONES += [('arm' + s, 'chest', f(SH)), ('fore' + s, 'arm' + s, f(EL)), ('hand' + s, 'fore' + s, f(WR)), ('leg' + s, 'hips', f((.165, .42, 0))), ('foot' + s, 'leg' + s, f((.20, .10, .03)))]
BONES += [(f'tail{i}', 'hips' if i == 0 else f'tail{i-1}', TAIL[i]) for i in range(6)]
IDX = {b[0]: i for i, b in enumerate(BONES)}
def blend(infl):       # infl: [(suyak, og'irlik massivi)] → 4 tagacha suyak
    W = np.stack([w for _, w in infl], -1); J = np.array([IDX[b] for b, _ in infl])
    o = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, o, 1); j = J[o]
    if w.shape[1] < 4: w = np.pad(w, ((0, 0), (0, 4 - w.shape[1]))); j = np.pad(j, ((0, 0), (0, 4 - j.shape[1])))
    j = np.where(w > 1e-4, j, 0); return j, w / w.sum(1, keepdims=True)
def w_hoodie(p):
    m = mir(p); k = np.where(p[:, 0] >= 0, 1, 0); ax1 = (EL - SH) / np.linalg.norm(EL - SH); ax2 = (WR - EL) / np.linalg.norm(WR - EL)
    arm = sm(-.03, .10, (m - SH) @ ax1 + (m[:, 0] - SH[0]) * .25) * sm(.20, .30, m[:, 0]) * (1 - sm(.135, .20, np.minimum(cap(m, SH, EL, 0), cap(m, EL, WR, 0)))); fore = sm(-.06, .06, (m - EL) @ ax2) * arm; body = 1 - arm
    ch = sm(.52, .80, p[:, 1])
    out = [('hips', body * (1 - ch)), ('chest', body * ch)]
    for s, q in (('L', k), ('R', 1 - k)): out += [('arm' + s, (arm - fore) * q), ('fore' + s, fore * q)]
    return blend(out)
def w_legs(p):
    k = sm(-.05, .05, p[:, 0]); leg = 1 - sm(.30, .50, p[:, 1]); foot = (1 - sm(.09, .22, p[:, 1])) * leg
    return blend([('hips', 1 - leg), ('legL', (leg - foot) * k), ('legR', (leg - foot) * (1 - k)), ('footL', foot * k), ('footR', foot * (1 - k))])
def w_tail(p):
    pts = np.array(TAIL); best = np.full(len(p), 9.); s = np.zeros(len(p))
    for i in range(6):
        a, ba = pts[i], pts[i + 1] - pts[i]; h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1); d = np.linalg.norm(p - a - h[:, None] * ba, axis=1)
        s = np.where(d < best, i + h, s); best = np.minimum(best, d)
    return blend([(f'tail{i}', np.clip(1 - np.abs(s - .5 - i), 0, 1) if 0 < i < 5 else (np.clip(1.5 - s, 0, 1) if i == 0 else np.clip(s - 4.5, 0, 1))) for i in range(6)])
def w_one(b): return lambda p: blend([(b, np.ones(len(p)))])

head_o, ear_o = BONES[2][2], tuple(EAR)
def scene_head(p): return np.minimum(d_all(p), 9)
parts = [
    part('head', d_head, (-.62, .92, -.5), (.62, 1.95, .62), .0225, c_head, None, scene_head, None, head_o),
    part('ear', d_ear, (-.23, -.14, -.12), (.23, .32, .12), .02, c_ear, 2600),
    part('legs', d_legs, (-.45, -.03, -.3), (.45, .72, .4), .024, c_legs, 9000, d_all, w_legs),
    part('tail', d_tail, (-.62, .14, -.52), (.12, .86, -.1), .022, c_tail, None, d_all, w_tail),
    part('hoodie', d_hoodie, (-.75, .44, -.42), (.75, 1.13, .4), .024, c_hoodie, 11000, d_all, w_hoodie),
    part('shirt', d_shirt, (-.75, .44, -.42), (.75, 1.13, .4), .024, c_hoodie, 7500, d_all, w_hoodie),
    part('strings', d_string, (-.12, .75, .2), (.12, .97, .36), .012, flat(0, 1), 500, None, w_one('chest')),
    part('pack', d_pack, (-.34, .5, -.52), (.34, 1.05, .36), .02, flat(0, 0), 5000, None, w_one('chest')),
    part('handOpen', h_open, (-.18, -.05, -.13), (.18, .3, .13), .016, c_hand('open'), 2600),
    part('handFist', h_fist, (-.18, -.05, -.15), (.18, .3, .15), .018, c_hand('fist'), 1700),
    part('handThumb', h_thumb, (-.26, -.05, -.15), (.18, .3, .15), .018, c_hand('fist'), 2000),
    part('handPoint', h_point, (-.18, -.05, -.15), (.18, .38, .15), .018, c_hand('fist'), 2000),
]

# ---------- GLB (KHR_mesh_quantization: kichik fayl)
buf = bytearray(); views, accs, meshes, nodes = [], [], [], []
def add(arr, ctype, typ, target, norm=False, mm=False):
    while len(buf) % 4: buf.append(0)
    stride = arr.dtype.itemsize * arr.shape[1] if arr.ndim > 1 else 0; pad = (-stride) % 4
    if pad: arr = np.concatenate([arr, np.zeros((len(arr), pad // arr.dtype.itemsize), arr.dtype)], 1)
    vw = dict(buffer=0, byteOffset=len(buf), byteLength=arr.nbytes, target=target)
    if target == 34962: vw['byteStride'] = stride + pad
    views.append(vw); buf.extend(arr.tobytes())
    a = dict(bufferView=len(views) - 1, componentType=ctype, count=len(arr), type=typ)
    if norm: a['normalized'] = True
    if mm: k = {'VEC3': 3}[typ]; a['min'] = arr[:, :k].min(0).tolist(); a['max'] = arr[:, :k].max(0).tolist()
    accs.append(a); return len(accs) - 1
for i, (b, par, pos) in enumerate(BONES):
    pp = V(*BONES[IDX[par]][2]) if par else V(0, 0, 0)
    nodes.append(dict(name=b, translation=[round(float(x), 5) for x in V(*pos) - pp]))
for i, (b, par, _) in enumerate(BONES):
    if par: nodes[IDX[par]].setdefault('children', []).append(i)
ibm = np.stack([np.array([[2, 0, 0, 0], [0, 2, 0, 0], [0, 0, 2, 0], [-q[0], -q[1], -q[2], 1]], np.float32).reshape(16) for _, _, q in BONES])
skin = dict(joints=list(range(len(BONES))), inverseBindMatrices=None)
tops = [0]
for m in parts:
    at = dict(POSITION=add(np.round(m['v'] / 2 * 32767).astype(np.int16), 5122, 'VEC3', 34962, True, True),
              NORMAL=add(np.round(m['n'] * 127).astype(np.int8), 5120, 'VEC3', 34962, True), COLOR_0=add(np.round(m['c'] * 255).astype(np.uint8), 5121, 'VEC4', 34962, True))
    if m['w']:
        at['JOINTS_0'] = add(m['w'][0].astype(np.uint8), 5121, 'VEC4', 34962)
        w = np.floor(m['w'][1] * 255).astype(int); w[:, 0] += 255 - w.sum(1); at['WEIGHTS_0'] = add(w.astype(np.uint8), 5121, 'VEC4', 34962, True)
    idx = add(m['f'].astype(np.uint16).reshape(-1), 5123, 'SCALAR', 34963)
    assert len(m['v']) < 65536
    meshes.append(dict(name='g_' + m['name'], primitives=[dict(attributes=at, indices=idx)]))
    # joylashuv 2 ga bo'lib saqlangan (int16): qattiq qismlarda tugun, suyakli qismlarda teskari matritsa 2 barobar kattalashtiradi
    nodes.append(dict(name='g_' + m['name'], mesh=len(meshes) - 1, **({'skin': 0} if m['w'] else {'scale': [2, 2, 2]}))); tops.append(len(nodes) - 1)
while len(buf) % 4: buf.append(0)
views.append(dict(buffer=0, byteOffset=len(buf), byteLength=ibm.nbytes)); buf.extend(ibm.tobytes()); accs.append(dict(bufferView=len(views) - 1, componentType=5126, count=len(BONES), type='MAT4')); skin['inverseBindMatrices'] = len(accs) - 1
g = dict(asset=dict(version='2.0', generator='tools/hori3d/build.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=tops)],
         nodes=nodes, meshes=meshes, skins=[skin], accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(buf))])
j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
OUT.write_bytes(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(buf)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
import gzip; print('jami nuqta', sum(len(m['v']) for m in parts), 'fayl', OUT.stat().st_size, 'gzip', len(gzip.compress(OUT.read_bytes(), 9)))
