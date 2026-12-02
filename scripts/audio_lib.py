"""Procedural music bed + sound effects (48 kHz, float32). No external samples needed."""
import numpy as np
from scipy import signal

SR = 48000
rng = np.random.default_rng(7)


def t_axis(d):
    return np.arange(int(d * SR)) / SR


def lp(x, hz, order=4):
    return signal.sosfilt(signal.butter(order, hz, 'low', fs=SR, output='sos'), x, axis=0)


def hp(x, hz, order=2):
    return signal.sosfilt(signal.butter(order, hz, 'high', fs=SR, output='sos'), x, axis=0)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def reverb(x, secs=2.8, wet=0.35, damp=5000):
    n = int(secs * SR)
    env = np.exp(-np.linspace(0, 7, n))
    irs = []
    for _ in range(2):
        ir = rng.standard_normal(n) * env
        irs.append(lp(ir, damp, 2))
    st = np.stack(irs, 1)
    st /= np.sqrt((st ** 2).sum(0))
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    out = np.stack([signal.fftconvolve(x[:, c], st[:, c])[: len(x)] for c in range(2)], 1)
    return x * (1 - wet) + out * wet


# ───────────────── music ─────────────────
CHORDS = [  # D minor, slow & noble: Dm(add9) – B♭maj7 – F(add9) – C(sus2)
    [50, 57, 62, 64, 65],
    [46, 53, 57, 62, 65],
    [41, 53, 57, 60, 67],
    [48, 55, 60, 62, 67],
]


def music(dur, bar=4.0):
    t = t_axis(dur)
    out = np.zeros((len(t), 2))
    nb = int(np.ceil(dur / bar)) + 1
    for b in range(nb):
        ch = CHORDS[b % len(CHORDS)]
        t0 = b * bar - 0.6
        s0 = max(0, int(t0 * SR))
        s1 = min(len(t), int((t0 + bar + 2.0) * SR))
        if s1 <= s0:
            continue
        tt = t[s0:s1] - t0
        env = np.clip(tt / 1.4, 0, 1) * np.clip((bar + 2.0 - tt) / 1.8, 0, 1)
        env = env ** 1.5
        pad = np.zeros((len(tt), 2))
        for i, n in enumerate(ch[1:]):
            f = midi(n)
            for k, det in enumerate([-0.11, -0.04, 0.03, 0.09]):
                w = signal.sawtooth(2 * np.pi * f * (1 + det / 100 * 3) * tt + rng.uniform(0, 6.28))
                pan = 0.5 + (k - 1.5) * 0.18
                pad[:, 0] += w * (1 - pan)
                pad[:, 1] += w * pan
        pad = lp(pad, 1500, 2) * 0.085
        root = midi(ch[0] - 12)
        sub = (np.sin(2 * np.pi * root * tt) * 0.07 + np.sin(2 * np.pi * root * 2 * tt) * 0.05)[:, None]
        out[s0:s1] += (pad + sub) * env[:, None]
        # soft pluck arpeggio (quiet motion), 8th notes
        if b * bar < dur:
            tones = ch[1:] + [ch[2] + 12]
            for k in range(8):
                ts = b * bar + k * (bar / 8)
                p0 = int(ts * SR)
                if p0 >= len(t):
                    break
                n = tones[(k * 3) % len(tones)] + 12
                L = min(int(1.1 * SR), len(t) - p0)
                tp = np.arange(L) / SR
                f = midi(n)
                pl = (np.sin(2 * np.pi * f * tp) + 0.35 * np.sin(4 * np.pi * f * tp) + 0.1 * np.sin(6 * np.pi * f * tp)) * np.exp(-tp * 4.2)
                pl *= np.clip(tp / 0.004, 0, 1) * 0.09 * (0.8 + 0.2 * (k % 2 == 0))
                pan = 0.3 + 0.4 * ((k * 5) % 8) / 7
                out[p0:p0 + L, 0] += pl * (1 - pan)
                out[p0:p0 + L, 1] += pl * pan
    out = hp(out, 45)
    out = reverb(out, 3.2, 0.42)
    fade = np.minimum(1, np.minimum(t / 1.5, (dur - t) / 2.2)).clip(0, 1)
    out *= fade[:, None]
    return out / (np.abs(out).max() + 1e-9) * 0.7


# ───────────────── sfx ─────────────────
def _st(x, pan=0.5):
    return np.stack([x * (1 - pan) * 1.4, x * pan * 1.4], 1)


def whoosh(d=0.65, rtl=True):
    n = int(d * SR)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    hop = 480
    zi = None
    for i in range(0, n, hop):
        k = i / n
        c = 350 + 2600 * np.sin(np.pi * k) ** 1.5
        sos = signal.butter(2, [c * 0.6, c * 1.6], 'band', fs=SR, output='sos')
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        seg, zi = signal.sosfilt(sos, noise[i:i + hop], zi=zi)
        out[i:i + hop] = seg
    tt = np.arange(n) / n
    env = (tt ** 1.6) * np.exp(-((tt - 0.62) ** 2) / 0.05)
    out *= env
    pans = np.linspace(0.85, 0.15, n) if rtl else np.linspace(0.15, 0.85, n)
    st = np.stack([out * (1 - pans), out * pans], 1)
    return reverb(st, 1.2, 0.25) / (np.abs(st).max() + 1e-9) * 0.8


def spark(d=0.7):
    n = int(d * SR)
    out = np.zeros(n)
    tcur = 0.0
    while tcur < d * 0.85:
        dens = 220 * np.exp(-tcur * 4)
        tcur += rng.exponential(1 / max(dens, 15))
        p = int(tcur * SR)
        L = int(rng.uniform(0.001, 0.004) * SR)
        if p + L >= n:
            break
        out[p:p + L] += rng.standard_normal(L) * np.exp(-np.linspace(0, 6, L)) * rng.uniform(0.3, 1)
    out = hp(out, 2500, 2)
    tt = np.arange(n) / SR
    out += hp(rng.standard_normal(n), 4000) * 0.04 * np.exp(-tt * 5)
    return reverb(_st(out, rng.uniform(0.35, 0.65)), 0.8, 0.2) / (np.abs(out).max() + 1e-9) * 0.7


def clank(d=1.4, pitch=1.0):
    tt = t_axis(d)
    parts = [(410, 0.9, 1.0), (987, 0.65, 0.6), (1630, 0.45, 0.45), (2410, 0.3, 0.3), (3290, 0.22, 0.2)]
    x = sum(a * np.sin(2 * np.pi * f * pitch * tt + rng.uniform(0, 6)) * np.exp(-tt / dec) for f, dec, a in parts)
    x += rng.standard_normal(len(tt)) * np.exp(-tt * 300) * 0.8
    x += np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * 14) * 0.9
    x *= np.clip(tt / 0.0015, 0, 1)
    return reverb(_st(x), 1.6, 0.3) / (np.abs(x).max() + 1e-9) * 0.75


def snap(d=0.35):
    tt = t_axis(d)
    x = hp(rng.standard_normal(len(tt)), 1500) * np.exp(-tt * 260) * 0.9
    x += np.sin(2 * np.pi * 1250 * tt) * np.exp(-tt * 90) * 0.5
    x += np.sin(2 * np.pi * 110 * tt) * np.exp(-tt * 30) * 0.6
    return reverb(_st(x), 0.7, 0.18) / (np.abs(x).max() + 1e-9) * 0.7


def thud(d=0.9, deep=1.0):
    tt = t_axis(d)
    f = 58 * deep * np.exp(-tt * 2.2) + 34 * deep
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-tt * 5.5)
    x += lp(rng.standard_normal(len(tt)), 600) * np.exp(-tt * 25) * 0.6
    x *= np.clip(tt / 0.002, 0, 1)
    return reverb(_st(x), 1.4, 0.22) / (np.abs(x).max() + 1e-9) * 0.85


def tick(d=0.12):
    tt = t_axis(d)
    x = np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt * 120) + hp(rng.standard_normal(len(tt)), 3000) * np.exp(-tt * 500) * 0.4
    return _st(x) / (np.abs(x).max() + 1e-9) * 0.5


def impact(d=2.6):
    a = thud(d, 0.8)
    tt = t_axis(d)
    shimmer = sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * k) for f, k in [(1318, 1.6), (1975, 2.0), (2637, 2.6)]) * 0.12
    shimmer *= np.clip(tt / 0.01, 0, 1)
    b = reverb(_st(shimmer), 2.4, 0.5)
    return (a + b) / (np.abs(a + b).max() + 1e-9) * 0.9


SFX = {'whoosh': whoosh, 'spark': spark, 'clank': clank, 'snap': snap, 'thud': thud, 'tick': tick, 'impact': impact}
