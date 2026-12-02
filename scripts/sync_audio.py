"""Fit the video timeline to the voiceover, then build the final mix.

usage: python3 scripts/sync_audio.py public/audio/voiceover.mp3

1. Whisper word timestamps → aligned to the known script.
2. Voice is cut into phrases at the quietest point between words; pauses > 0.6 s inside a phrase are shortened.
3. Every phrase is placed on the frame where its visual cue happens (visual minimum durations respected).
   The resulting scene durations / cue frames are written to src/data/timing.json.
4. Music bed (ducked ~-18 dB under voice, ~-10 dB in gaps) + SFX at visual events → loudnorm -14 LUFS
   → public/audio/final_mix.wav
"""
import difflib
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
import audio_lib as A  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
FPS = 30
SR = A.SR
T = 14  # transition frames (theme.ts)

# ───────────── script: (scene, cue key, text) ─────────────
PHRASES = [
    ('S01', 'line', 'اشتريت قطعة أرض، وگلت هاي بداية بيت العمر.'),
    ('S02', 's0', 'صبيت الهيكل،'),
    ('S02', 's1', 'سقفت،'),
    ('S02', 's2', 'مديت الكهربا،'),
    ('S02', 's3', 'لبخت،'),
    ('S02', 's4', 'وفرشت السيراميك.'),
    ('S03', 'line', 'البيت خلص، بس بلا أبواب ولا شبابيك!'),
    ('S04', 'line', 'وهنا تبدي الدوخة. هذا حداد، وذاك بلاستيك، ومواعيد ما تخلص.'),
    ('S05', 'line', 'لا تدوخ، خليها علينا.'),
    ('S05', 'brand', 'معمل حطين.'),
    ('S06', 'p0', 'نجيك لحد البيت، ناخذ القياسات بدقة،'),
    ('S06', 'p1', 'تختار التصميم اللي يعجبك،'),
    ('S06', 'p2', 'نصنع'),
    ('S06', 'p3', 'ونركب.'),
    ('S07', 'intDoors', 'أبواب داخلية'),
    ('S07', 'ironDoor', 'وخارجية،'),
    ('S07', 'windows', 'شبابيك'),
    ('S07', 'pvcDoor', 'وأبواب بلاستيك،'),
    ('S07', 'gate', 'باب الحوش،'),
    ('S07', 'wallFence', 'سياج الجدار'),
    ('S07', 'stairRail', 'وسياج الدرج.'),
    ('S07', 'finale', 'كلشي من مكان واحد.'),
    ('S08', 'main', 'موقعنا طريق موصل سنجار،'),
    ('S08', 'pin', 'مفرق مجمع حطين،'),
    ('S08', 'east', 'شرق طريق سنوني.'),
    ('S09', 'call', 'اتصل هسه:'),
    ('S09', 'g0', 'صفر، سبعة، ثمانية، ثمانية.'),
    ('S09', 'g1', 'صفر، خمسة، صفر.'),
    ('S09', 'g2', 'صفر، صفر، ستة، واحد.'),
    ('S10', 'line', 'من القياس للتركيب، بيتك علينا.'),
]
SCENE_IDS = {'S01': 'S01Land', 'S02': 'S02Build', 'S03': 'S03Problem', 'S04': 'S04Chaos', 'S05': 'S05Solution',
             'S06': 'S06Process', 'S07': 'S07Products', 'S08': 'S08Map', 'S09': 'S09Call', 'S10': 'S10Outro'}
ENTER = {'S04': 'iris', 'S05': 'sweep', 'S06': 'wipe', 'S07': 'iris', 'S08': 'wipe', 'S09': 'sweep', 'S10': 'wipe'}


def norm(w):
    w = re.sub(r'[ً-ْـ،.,!?:؟…\-–—"«»]', '', w)
    w = w.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ة', 'ه').replace('ى', 'ي').replace('گ', 'ق').replace('ڭ', 'ق')
    return w.strip()


def transcribe(path):
    from faster_whisper import WhisperModel
    aud = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'],
                                       capture_output=True, check=True).stdout, np.float32)
    m = WhisperModel('medium', device='cpu', compute_type='int8')
    segs, _ = m.transcribe(aud, language='ar', word_timestamps=True, beam_size=5,
                           initial_prompt='اشتريت قطعة أرض. معمل حطين. صفر سبعة ثمانية ثمانية صفر خمسة صفر صفر صفر ستة واحد.')
    return [(w.start, w.end, w.word.strip()) for s in segs for w in s.words]


def align(words):
    """map every script word to (start, end) in the source audio."""
    script = [(pi, w) for pi, (_, _, txt) in enumerate(PHRASES) for w in txt.split()]
    a = [norm(w) for _, w in script]
    b = [norm(w[2]) for w in words]
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    times = [None] * len(a)
    for blk in sm.get_opcodes():
        tag, i1, i2, j1, j2 = blk
        if tag == 'equal':
            for k in range(i2 - i1):
                times[i1 + k] = (words[j1 + k][0], words[j1 + k][1])
        elif tag == 'replace' and j2 > j1:  # spread unmatched span proportionally
            s, e = words[j1][0], words[j2 - 1][1]
            n = i2 - i1
            for k in range(n):
                times[i1 + k] = (s + (e - s) * k / n, s + (e - s) * (k + 1) / n)
    # fill gaps by interpolation
    for i, t in enumerate(times):
        if t is None:
            prev = next((times[j][1] for j in range(i - 1, -1, -1) if times[j]), 0.0)
            nxt = next((times[j][0] for j in range(i + 1, len(times)) if times[j]), prev + 0.4)
            times[i] = (prev, max(prev + 0.05, nxt))
    matched = sum(1 for op in sm.get_opcodes() if op[0] == 'equal' for _ in range(op[2] - op[1]))
    spans = {}
    for (pi, _), t in zip(script, times):
        s, e = spans.get(pi, (t[0], t[1]))
        spans[pi] = (min(s, t[0]), max(e, t[1]))
    return spans, matched / len(a)


def quietest(x, t0, t1):
    """time of minimum short-term energy within [t0, t1]."""
    a, b = int(max(0, t0) * SR), int(min(len(x) / SR, t1) * SR)
    if b - a < 480:
        return (t0 + t1) / 2
    seg = x[a:b] ** 2
    win = 480
    e = np.convolve(seg, np.ones(win) / win, 'same')
    return (a + int(np.argmin(e))) / SR


def shorten_pauses(clip, max_gap=0.6, keep=0.32):
    win = int(0.02 * SR)
    rms = np.sqrt(np.convolve(clip ** 2, np.ones(win) / win, 'same'))
    thr = max(1e-4, np.percentile(rms, 95) * 10 ** (-38 / 20))
    quiet = rms < thr
    out, i, n = [], 0, len(clip)
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]:
                j += 1
            if (j - i) / SR > max_gap and i > 0 and j < n:
                k = int(keep * SR) // 2
                out.append(clip[i:i + k])
                out.append(clip[j - k:j])
            else:
                out.append(clip[i:j])
            i = j
        else:
            j = i
            while j < n and not quiet[j]:
                j += 1
            out.append(clip[i:j])
            i = j
    return np.concatenate(out) if out else clip


def main(vo_path):
    vo_path = Path(vo_path)
    x, sr = sf.read(str(vo_path), always_2d=True)
    x = x.mean(1)
    if sr != SR:
        from scipy.signal import resample_poly
        x = resample_poly(x, SR, sr)
    words = transcribe(vo_path)
    (ROOT / 'out').mkdir(exist_ok=True)
    (ROOT / 'out' / 'whisper_words.txt').write_text('\n'.join(f'{s:7.2f} {e:7.2f} {w}' for s, e, w in words), encoding='utf-8')
    spans, score = align(words)
    print(f'alignment: {score:.0%} of script words matched')

    # cut points between consecutive phrases
    n = len(PHRASES)
    cuts = [max(0.0, spans[0][0] - 0.12)]
    for i in range(1, n):
        cuts.append(quietest(x, spans[i - 1][1] - 0.03, spans[i][0] + 0.03))
    cuts.append(min(len(x) / SR, spans[n - 1][1] + 0.25))
    clips = []
    for i in range(n):
        c = x[int(cuts[i] * SR):int(cuts[i + 1] * SR)].copy()
        if len(c) > SR // 10:
            c = shorten_pauses(c)
        # trim leading/trailing silence but keep a short breath
        win = int(0.01 * SR)
        idx = []
        if len(c) > SR // 10:
            rms = np.sqrt(np.convolve(c ** 2, np.ones(win) / win, 'same'))
            thr = np.percentile(rms, 95) * 10 ** (-40 / 20)
            idx = np.where(rms > thr)[0]
        if len(idx) and len(c) > SR // 10:
            c = c[max(0, idx[0] - int(0.04 * SR)):min(len(c), idx[-1] + int(0.05 * SR))]
        fade = int(0.006 * SR)
        if len(c) < 2 * fade:
            c = np.zeros(int(0.5 * SR))
        c[:fade] *= np.linspace(0, 1, fade)
        c[-fade:] *= np.linspace(1, 0, fade)
        if len(c) < int(0.2 * SR):
            print('WARNING: phrase missing/too short in audio:', PHRASES[i][2])
            c = np.zeros(int(0.5 * SR))
        clips.append(c)
    L = {(PHRASES[i][0], PHRASES[i][1]): int(np.ceil(len(clips[i]) / SR * FPS)) for i in range(n)}

    # ───────────── place phrases on visual cues (scene-local frames) ─────────────
    place = {}
    timing = json.loads((ROOT / 'src/data/timing.json').read_text())
    gap = 5
    dur = {}

    def put(sc, key, want):
        place[(sc, key)] = want
        return want + L[(sc, key)]

    # S01
    e = put('S01', 'line', 6)
    dur['S01'] = max(100, e + 8)
    # S02 — one stage per verb, ≥ 48 frames apart
    st = []
    t = 4
    for k in range(5):
        t = max(t, (st[-1] + 36) if st else 4)
        st.append(t)
        t = put('S02', f's{k}', t) + gap
    dur['S02'] = max(st[-1] + 54, t + 8)
    timing['s02Stages'] = st
    # S03
    e = put('S03', 'line', 10)
    dur['S03'] = max(120, e + 22)
    # S04 — freeze right after the line
    e = put('S04', 'line', 8)
    timing['s04Freeze'] = max(96, e + 2)
    dur['S04'] = timing['s04Freeze'] + 14
    # S05 — silence, line, then the brand lands on «معمل حطّين»
    e = put('S05', 'line', 6)
    land = max(30, e + 6)
    put('S05', 'brand', land)
    timing['s05Land'] = land
    dur['S05'] = max(land + 52, land + L[('S05', 'brand')] + 24)
    # S06 — a step per phrase, ≥ 36 frames apart
    steps, t = [], 8
    for k in range(4):
        t = max(t, (steps[-1] + 26) if steps else 8)
        steps.append(t)
        t = put('S06', f'p{k}', t) + gap
    timing['s06Steps'] = steps
    dur['S06'] = max(steps[-1] + 40, t + 8)
    # S07 — product snaps on their words, photo bursts after them
    PB = {'ironDoor': 3, 'windows': 1, 'pvcDoor': 1, 'gate': 3}
    plen = lambda k: PB[k] * (18 if PB[k] > 1 else 24) + 2  # noqa: E731
    beats, photos = {}, {}
    t = 6
    order = ['intDoors', 'ironDoor', 'windows', 'pvcDoor', 'gate', 'wallFence', 'stairRail']
    min_after = {'intDoors': 26, 'wallFence': 20, 'stairRail': 16}
    photo_off = {'ironDoor': 14, 'windows': 20, 'pvcDoor': 14, 'gate': 18}
    for k in order:
        beats[k] = t
        end_voice = put('S07', k, t) + gap
        if k in PB:
            photos[k] = max(t + photo_off[k], end_voice - 10)
            t = max(end_voice, photos[k] + plen(k))
        else:
            t = max(end_voice, t + min_after[k])
    finale = t + 4
    e = put('S07', 'finale', finale)
    timing['s07'] = {'beats': beats, 'photos': photos, 'finale': finale}
    dur['S07'] = max(finale + 40, e + 12)
    # S08 — main road, Sinuni road draws silently, pin drops on «مفرق مجمع حطّين»
    e = put('S08', 'main', 8)
    sn = max(8 + 30, e - 8)
    pn = max(sn + 24, e + 4)
    e = put('S08', 'pin', pn)
    e = put('S08', 'east', e + gap)
    timing['s08'] = {'main': 8, 'sinuni': sn, 'pin': pn}
    dur['S08'] = max(pn + 60, e + 12)
    # S09 — number groups underlined as they are read
    e = put('S09', 'call', 8)
    g = []
    t = e + 4
    for k in range(3):
        g.append(t)
        t = put('S09', f'g{k}', t) + 4
    timing['s09Groups'] = g
    dur['S09'] = max(g[-1] + 36, t + 14)
    # S10 — closing line over the static end card (≥ 2 s still after it settles)
    e = put('S10', 'line', 6)
    dur['S10'] = max(75, e + 18)

    timing['audio'] = 'audio/final_mix.wav'
    timing['scenes'] = {SCENE_IDS[k]: v for k, v in dur.items()}
    total = sum(dur.values())
    print('scene durations (s):', {k: round(v / FPS, 2) for k, v in dur.items()}, 'total', round(total / FPS, 2))
    if total > 65 * FPS:
        print('WARNING: longer than 65 s')
    (ROOT / 'src/data/timing.json').write_text(json.dumps(timing, ensure_ascii=False, indent=2))

    # ───────────── build tracks ─────────────
    starts, acc = {}, 0
    for k in SCENE_IDS:
        starts[k] = acc
        acc += dur[k]
    N = int(total / FPS * SR) + SR
    voice = np.zeros(N)
    cue_list = []
    for i, (sc, key, txt) in enumerate(PHRASES):
        f = starts[sc] + place[(sc, key)]
        a = int(f / FPS * SR)
        c = clips[i]
        voice[a:a + len(c)] += c[: max(0, N - a)]
        cue_list.append((round(f / FPS, 2), sc, key, txt))
    (ROOT / 'out' / 'cue_sheet.txt').write_text('\n'.join(f'{t:6.2f}  {sc} {k:10s} {txt}' for t, sc, k, txt in cue_list), encoding='utf-8')

    # voice: gentle level + presence
    voice = A.hp(voice, 80)
    vr = np.sqrt(np.mean(voice[np.abs(voice) > 1e-3] ** 2))
    voice *= 0.12 / vr

    # music + ducking envelope
    m = A.music(total / FPS + 0.5)[:N]
    if len(m) < N:
        m = np.vstack([m, np.zeros((N - len(m), 2))])
    win = int(0.05 * SR)
    act = np.convolve(np.abs(voice), np.ones(win) / win, 'same') > 0.01
    act = act.astype(float)
    # attack 60 ms / release 350 ms smoothing
    att, rel = 1 - np.exp(-1 / (0.06 * SR)), 1 - np.exp(-1 / (0.35 * SR))
    env = np.empty_like(act)
    y = 0.0
    for i in range(len(act)):
        y += (att if act[i] > y else rel) * (act[i] - y)
        env[i] = y
    mr = np.sqrt(np.mean(m ** 2))
    g_gap = 0.12 * 10 ** (-10 / 20) / mr
    g_voice = 0.12 * 10 ** (-18 / 20) / mr
    m *= (g_gap + (g_voice - g_gap) * env)[:, None]

    # sfx
    sfx = {k: sf.read(str(ROOT / f'public/audio/sfx/{k}.wav'))[0] for k in A.SFX}
    fx = np.zeros((N, 2))

    def add(name, frame, gain_db):
        a = int(frame / FPS * SR)
        s = sfx[name] * 10 ** (gain_db / 20) * 0.12 / 0.3
        b = min(N, a + len(s))
        if a < N:
            fx[a:b] += s[: b - a]

    for k, kind in ENTER.items():
        add('whoosh', starts[k] - 4, -16)
    s2 = starts['S02']
    add('thud', s2 + st[1] + 18, -14)
    add('thud', s2 + st[1] + 30, -16)
    for k in range(5):
        add('tick', s2 + st[k] + 28, -20)
    add('spark', s2 + st[2] + 10, -24)
    add('thud', starts['S04'] + timing['s04Freeze'], -12)
    add('impact', starts['S05'] + land, -11)
    add('spark', starts['S05'] + land + 4, -18)
    add('spark', starts['S06'] + steps[2] + 2, -20)
    add('snap', starts['S06'] + steps[3] + 8, -18)
    s7 = starts['S07']
    add('snap', s7 + beats['intDoors'] + 6, -18)
    add('clank', s7 + beats['ironDoor'] + 7, -15)
    for j in range(6):
        add('snap', s7 + beats['windows'] + 6 + j * 3, -22)
    add('snap', s7 + beats['pvcDoor'] + 7, -17)
    add('clank', s7 + beats['gate'] + 9, -14)
    add('spark', s7 + beats['gate'] + 10, -20)
    add('tick', s7 + beats['wallFence'] + 8, -20)
    add('tick', s7 + beats['stairRail'] + 8, -20)
    add('impact', s7 + finale, -16)
    add('snap', starts['S08'] + pn + 6, -15)
    add('impact', starts['S10'], -18)

    mix = voice[:, None] + m + fx
    tmp = ROOT / 'out' / 'mix_pre.wav'
    sf.write(str(tmp), mix.astype(np.float32), SR)
    out = ROOT / 'public/audio/final_mix.wav'
    # two-pass loudnorm → -14 LUFS, -1 dBTP
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(tmp), '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True)
    meas = json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
    af = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={meas['input_i']}:measured_TP={meas['input_tp']}:"
          f"measured_LRA={meas['input_lra']}:measured_thresh={meas['input_thresh']}:offset={meas['target_offset']}:linear=true")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', af, '-ar', str(SR), '-t', f'{total / FPS:.3f}', str(out)], check=True)
    print('wrote', out)


if __name__ == '__main__':
    main(sys.argv[1])
