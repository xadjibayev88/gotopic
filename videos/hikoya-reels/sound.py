"""Reels ovozi: python3 videos/hikoya-reels/sound.py <papka>. Musiqa noldan sintez qilinadi (huquqsiz), SFX — media/sfx, so'zlar ovozi — voice/*.mp3 (ElevenLabs, JiYoung). 112,5 BPM, sahna = 4 zarb."""
import subprocess, sys, wave
from pathlib import Path
import numpy as np
R = 48000; B = 16 / 30; N = int(R * 640 / 30); SFX = Path(__file__).parents[2] / 'media/sfx'
rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(R * d)) / R
def put(mix, s, at, g=1.0, pan=0.0):
    i = max(0, int(at * R)); s = s[: max(0, N - i)]
    mix[i:i + len(s), 0] += s * g * (1 - max(0, pan)); mix[i:i + len(s), 1] += s * g * (1 + min(0, pan))
def kick(): t = T(.32); return np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 28)))) * np.exp(-t * 11)
def clap(): t = T(.18); n = np.diff(rng.standard_normal(len(t) + 1)); return n * np.exp(-t * 26) * .5
def hat(): t = T(.05); return np.diff(rng.standard_normal(len(t) + 1), prepend=0)[: len(t)] * np.exp(-t * 90) * .4
def pluck(m, d=.9, soft=0): t = T(d); f = hz(m); e = np.exp(-t * (4 if soft else 6)) * np.minimum(1, t / .004); return e * (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 9) + .12 * np.sin(8 * np.pi * f * t) * np.exp(-t * 18))
def pad(ms, d): t = T(d); e = np.minimum(1, t / .35) * np.minimum(1, (d - t) / .4); return e * sum(np.sin(2 * np.pi * hz(m) * k * t + i) for i, m in enumerate(ms) for k in (.998, 1.003)) / len(ms) / 2
def bass(m, d): t = T(d); p = 2 * np.pi * hz(m) * t; return np.tanh(1.5 * np.sin(p) + .3 * np.sin(2 * p)) * np.minimum(1, t / .008) * np.exp(-t * 2.2) * np.minimum(1, (d - t) / .03)
def riser(d): t = T(d); n = rng.standard_normal(len(t)); k = np.cumsum(n); hi = np.diff(n, prepend=0); q = t / d; return (hi * q + np.sin(2 * np.pi * (220 * t + 330 * t * t / d)) * .25 * q) * q ** 2 * .3
def sfx(f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SFX / f), '-t', '1.6', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(b, np.float32).copy(); a = a[np.argmax(np.abs(a) > .02):]; a[-2400:] *= np.linspace(1, 0, min(2400, len(a))); return a / max(1e-6, np.abs(a).max())
WH = [sfx('whoosh/simple-whoosh-382724.mp3'), sfx('whoosh/swoosh-06-351021.mp3')]; POP = sfx('pop/soft-pop-sfx-433612.mp3'); WIN = sfx('success/success-340660.mp3')
# akkordlar (har sahnaga bittadan), kuy pentatonikasi, kayfiyat
S = {
  'quyosh-va-oy': ([[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]] * 2 + [[57, 60, 64], [60, 64, 67]], [69, 72, 74, 76, 79], 'dark'),
  'hinbu-va-nolbu': ([[55, 59, 62], [52, 55, 59], [48, 52, 55], [50, 54, 57]] * 2 + [[55, 59, 62], [55, 59, 62]], [67, 69, 71, 74, 76], 'folk'),
  'kafedagi-ish': ([[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]] * 2 + [[53, 57, 60, 64], [48, 52, 55, 59]], [72, 74, 76, 79, 81], 'pop'),
  'bosh-soz': ([[57, 60, 64, 71], [53, 57, 60, 67], [48, 55, 60, 64], [55, 59, 62, 69]] * 2 + [[57, 60, 64], [48, 55, 60, 64]], [69, 72, 74, 76, 79], 'calm'),
}
def words(n):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(Path(__file__).parent / f'voice/{n}.mp3'), '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(b, np.float32); out = []
    # So'zlar orasidagi sukunat ≥ 0,3 s — o'rtasidan kesiladi; 9 ta so'z chiqishi shart
    env = np.sqrt(np.convolve(a ** 2, np.ones(960) / 960, 'same')); on = np.flatnonzero(env > env.max() * .035); gap = np.flatnonzero(np.diff(on) > .3 * R)
    cut = [0, *((on[gap] + on[gap + 1]) // 2), len(a)]; assert len(cut) == 10, (n, len(cut) - 1)
    for x, y in zip(cut, cut[1:]):
        w = a[x:y].copy(); e = np.sqrt(np.convolve(w ** 2, np.ones(960) / 960, 'same')); on = np.flatnonzero(e > e.max() * .04)
        i, j = max(0, on[0] - 1200), min(len(w), on[-1] + 2400); w = w[i:j]; k = np.minimum(1, np.arange(len(w)) / 240) * np.minimum(1, np.arange(len(w))[::-1] / 1200)
        w = w * k; loud = np.sqrt(np.mean(np.sort(w ** 2)[-len(w) // 2:])); w *= .2 / loud; out.append(np.tanh(w * 1.4) / 1.4)
    print(n, [round(len(w) / R, 2) for w in out]); return out
for n, (ch, sc, mood) in S.items():
    m = np.zeros((N, 2)); duck = np.ones(N); calm = mood == 'calm'
    for s in range(10):
        a = s * 4 * B; c = ch[s]
        put(m, pad([x + 12 for x in c] if calm else c, 4 * B + .3), a, .26 if calm else .17)
        for b in range(4):
            at = a + b * B
            if (not calm and s < 9) or b == 0:
                put(m, kick(), at, .5 if calm else .85); i = int(at * R); d = T(.25); duck[i:i + len(d)] = np.minimum(duck[i:i + len(d)], .45 + .55 * d / .25)[: N - i]
            if not calm and 0 < s < 9:
                if b % 2: put(m, clap(), at, .34, .1)
                for h in (0, .5): put(m, hat(), at + h * B, .3 if h else .16, -.25)
            if not calm: put(m, bass(c[0] - 12, B * .8), at, .3); 
        steps = [0, 2, 3, 5, 6] if mood != 'calm' else [0, 3, 5]
        if s == 9: steps = [0, 1, 2, 3]
        for k, e in enumerate(steps):
            note = sc[(k * 2 + s * 3) % 5] if s < 9 else sc[k]
            for r in range(3): put(m, pluck(note, 1.1, calm), a + e * B / 2 + r * B * .75, (.3 if calm else .24) * .38 ** r, (-.35, .35, 0)[(k + r) % 3])
    m *= duck[:, None]
    put(m, riser(3 * B), 33 * B, .5 if calm else .8)
    for s in range(1, 10): put(m, WH[s % 2], s * 4 * B - .06, .2 if calm else .32); put(m, POP, s * 4 * B + .32, .12 if calm else .22) if s < 9 else None
    put(m, WIN, 36 * B + .4, .2 if calm else .3)
    m = np.tanh(m * 1.15); m *= .89 / np.abs(m).max(); v = np.zeros((N, 2)); low = np.zeros(N)
    for i, w in enumerate(words(n)):
        for at, g in ([(.45, 1)] if i == 0 else [(.16, 1), (.16 + 2 * B, .85)]):
            q = i * 4 * B + at; put(v, w, q, g); low[int((q - .04) * R):int(q * R) + len(w)] = 1
    low = np.convolve(low, np.hanning(4801) / np.hanning(4801).sum(), 'same')
    m = m * (.5 * (1 - .62 * low))[:, None] + v * 1.55; m = np.where(np.abs(m) > .7, np.sign(m) * (.7 + .12 * np.tanh((np.abs(m) - .7) / .12)), m); f = int(.35 * R); m[-f:] *= np.linspace(1, 0, f)[:, None]
    with wave.open(f'{sys.argv[1]}/{n}.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((m * 32767).astype('<i2').tobytes())
    print(n, len(m) / R)
