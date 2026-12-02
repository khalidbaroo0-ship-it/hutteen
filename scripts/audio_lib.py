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


# ───────────────── winter ad: score + weather ─────────────────
def pink(n, seed=0):
    r = np.random.default_rng(seed)
    w = r.standard_normal(n)
    b, a = [0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400]
    return signal.lfilter(b, a, w)


def music_tense(dur):
    """low D drone + slow minor-2nd cluster + heartbeat pulse; dark, unresolved."""
    t = t_axis(dur)
    out = np.zeros((len(t), 2))
    for f, a, pan in [(midi(38), 0.22, 0.5), (midi(50), 0.10, 0.35), (midi(51), 0.06, 0.65), (midi(57), 0.05, 0.4), (midi(45), 0.08, 0.6)]:
        lfo = 0.7 + 0.3 * np.sin(2 * np.pi * (0.11 + f % 7 * 0.01) * t)
        w = signal.sawtooth(2 * np.pi * f * t + rng.uniform(0, 6)) * 0.6 + np.sin(2 * np.pi * f * 1.003 * t)
        w = w * a * lfo
        out[:, 0] += w * (1 - pan)
        out[:, 1] += w * pan
    out = lp(out, 900, 2)
    # heartbeat-like low pulse every 1.25 s
    for k in np.arange(0.4, dur, 1.25):
        p0 = int(k * SR)
        L = min(int(0.5 * SR), len(t) - p0)
        if L <= 0:
            break
        tp = np.arange(L) / SR
        h = np.sin(2 * np.pi * 52 * tp) * np.exp(-tp * 9) * 0.5
        out[p0:p0 + L] += h[:, None]
    out = reverb(hp(out, 30), 3.5, 0.45)
    return out / (np.abs(out).max() + 1e-9) * 0.7


CHORDS_WARM = [  # D major, open & warm: D(add9) – Bm7 – G(maj7) – A(sus4→)
    [50, 57, 62, 64, 66],
    [47, 54, 59, 62, 66],
    [43, 55, 59, 62, 66],
    [45, 57, 61, 62, 64],
]


def music_warm(dur):
    global CHORDS
    keep = CHORDS
    CHORDS = CHORDS_WARM
    try:
        return music(dur, bar=3.2)
    finally:
        CHORDS = keep


def rain_bed(dur, seed=1):
    n = int(dur * SR)
    x = np.stack([pink(n, seed), pink(n, seed + 1)], 1)
    x = bp(x, 400, 9000) * 0.6 + hp(np.stack([rng.standard_normal(n), rng.standard_normal(n)], 1), 5000) * 0.05
    # droplet ticks
    for _ in range(int(dur * 60)):
        p = int(rng.uniform(0, n - 400))
        L = 200
        d = np.sin(2 * np.pi * rng.uniform(2500, 6000) * np.arange(L) / SR) * np.exp(-np.arange(L) / 30) * rng.uniform(0.05, 0.2)
        x[p:p + L, int(rng.integers(0, 2))] += d
    return x / (np.abs(x).max() + 1e-9) * 0.6


def wind_bed(dur, seed=4):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.stack([pink(n, seed), pink(n, seed + 7)], 1)
    gust = 0.45 + 0.55 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.13 * t + 1)) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.37 * t))
    # moving band-pass = howl
    out = np.zeros_like(x)
    hop = 2400
    for i in range(0, n, hop):
        c = 300 + 500 * gust[i]
        sos = signal.butter(2, [c * 0.6, c * 1.5], 'band', fs=SR, output='sos')
        out[i:i + hop] = signal.sosfilt(sos, x[i:i + hop], axis=0)
    out *= gust[:, None]
    return out / (np.abs(out).max() + 1e-9) * 0.6


def thunder(d=4.5, seed=0):
    r = np.random.default_rng(seed)
    n = int(d * SR)
    t = np.arange(n) / SR
    crack = hp(r.standard_normal(n), 1500) * np.exp(-t * 18) * 0.7
    rumble = lp(pink(n, seed + 3), 180) * (np.clip(t / 0.08, 0, 1) * np.exp(-t * 0.9)) * 6
    rumble *= 0.7 + 0.3 * np.abs(np.sin(2 * np.pi * 1.7 * t + r.uniform(0, 3)))
    x = crack + rumble
    st = np.stack([x, np.roll(x, 300)], 1)
    st = reverb(st, 2.5, 0.35)
    return st / (np.abs(st).max() + 1e-9) * 0.95


def rattle(d=1.2, seed=2):
    """old steel casement knocking in its loose frame."""
    r = np.random.default_rng(seed)
    n = int(d * SR)
    x = np.zeros(n)
    tcur = 0.0
    while tcur < d - 0.05:
        p = int(tcur * SR)
        L = int(0.05 * SR)
        tp = np.arange(L) / SR
        f = r.uniform(700, 1400)
        x[p:p + L] += (np.sin(2 * np.pi * f * tp) * 0.6 + r.standard_normal(L) * 0.4) * np.exp(-tp * 90) * r.uniform(0.4, 1)
        tcur += r.uniform(0.05, 0.16)
    return reverb(_st(x), 0.6, 0.2) / (np.abs(x).max() + 1e-9) * 0.6


def seal_close(d=1.4):
    """solid, premium shut: soft low thump + damped click + tiny rubber squeeze."""
    tt = t_axis(d)
    thump = np.sin(2 * np.pi * (70 * np.exp(-tt * 6) + 45) * tt) * np.exp(-tt * 12)
    click = hp(rng.standard_normal(len(tt)), 2500) * np.exp(-np.maximum(tt - 0.03, 0) * 400) * (tt > 0.03) * 0.25
    squeeze = bp(rng.standard_normal(len(tt)), 300, 900) * np.exp(-tt * 20) * 0.15
    x = thump + click + squeeze
    x *= np.clip(tt / 0.003, 0, 1)
    return reverb(_st(x), 0.9, 0.12) / (np.abs(x).max() + 1e-9) * 0.85


def tape(d=0.7):
    """tape measure pulled out: ratchety zip."""
    tt = t_axis(d)
    x = np.zeros(len(tt))
    for k in np.arange(0, d * 0.8, 0.012):
        p = int(k * SR)
        L = 120
        x[p:p + L] += hp(rng.standard_normal(L), 3000) * np.exp(-np.arange(L) / 25)
    x *= np.clip(tt / 0.02, 0, 1) * np.clip((d * 0.85 - tt) / 0.1, 0, 1)
    return _st(x) / (np.abs(x).max() + 1e-9) * 0.5


SFX.update({'thunder': thunder, 'rattle': rattle, 'seal': seal_close, 'tape': tape})
