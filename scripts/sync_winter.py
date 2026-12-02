"""WinterAd: fit the 3D timeline to the voiceover, then build the final mix.

usage: python3 scripts/sync_winter.py public/audio/winter/voiceover.mp3

Same method as sync_audio.py (first ad): Whisper word timestamps → aligned to the known script → phrases cut
at the quietest point → every phrase placed on the frame of its visual cue → src/winter/data/wtiming.json.
Mix: tense score (storm) → warm score (from the logo on), rain/wind beds with per-scene levels, SFX on visual
events, two-pass loudnorm → -14 LUFS → public/audio/winter/final_mix.wav
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
import audio_lib as A  # noqa: E402
import sync_audio as S1  # noqa: E402  (reuse norm / quietest / shorten_pauses)

ROOT = Path(__file__).resolve().parent.parent
FPS = 30
SR = A.SR

PHRASES = [
    ('W01', 'a', 'نفس العاصفة... نفس البيت...'),
    ('W01', 'bas', 'بس'),
    ('W02', 'diff', 'الفرق بالشباك.'),
    ('W02', 'cold', 'هنا الهوا يدخل، والماي يتسرب، والبرد ما يطلع...'),
    ('W02', 'warm', 'وهنا، دفو وهدوء.'),
    ('W03', 'brand', 'معمل حطين.'),
    ('W04', 'a', 'شبابيك وأبواب بلاستيك،'),
    ('W04', 'b', 'تصميم أنيق وصناعة متقنة.'),
    ('W05', 'seal', 'محكمة بالربل...'),
    ('W05', 'tight', 'لا هوا يدخل، ولا ماي يتسرب.'),
    ('W06', 'pick', 'وتختار لونك:'),
    ('W06', 'c0', 'ساج،'),
    ('W06', 'c1', 'أبيض،'),
    ('W06', 'c2', 'كلاسيك،'),
    ('W06', 'c3', 'رصاصي،'),
    ('W06', 'c4', 'أو أسود.'),
    ('W07', 'm0', 'نجيك لحد البيت،'),
    ('W07', 'm1', 'ناخذ القياسات،'),
    ('W07', 'm2', 'تختار،'),
    ('W07', 'm3', 'ونصنع'),
    ('W07', 'm4', 'ونركب.'),
    ('W09', 'main', 'موقعنا طريق موصل سنجار،'),
    ('W09', 'pin', 'مفرق مجمع حطين،'),
    ('W09', 'east', 'شرق طريق سنوني.'),
    ('W10', 'call', 'اتصل هسه:'),
    ('W10', 'g0', 'صفر سبعة ثمانية ثمانية...'),
    ('W10', 'g1', 'صفر خمسة صفر...'),
    ('W10', 'g2', 'صفر صفر ستة واحد.'),
    ('W10', 'close', 'هالشتا... خلي بيتك محكم.'),
]
SCENES = ['W01', 'W02', 'W03', 'W04', 'W05', 'W06', 'W07', 'W08', 'W09', 'W10']


def transcribe(path):
    from faster_whisper import WhisperModel
    aud = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'],
                                       capture_output=True, check=True).stdout, np.float32)
    m = WhisperModel('medium', device='cpu', compute_type='int8')
    segs, _ = m.transcribe(aud, language='ar', word_timestamps=True, beam_size=5,
                           initial_prompt='نفس العاصفة. معمل حطين. محكمة بالربل. ساج، أبيض، كلاسيك، رصاصي، أسود. صفر سبعة ثمانية ثمانية صفر خمسة صفر صفر صفر ستة واحد.')
    return [(w.start, w.end, w.word.strip()) for s in segs for w in s.words]


def main(vo_path):
    S1.PHRASES = PHRASES  # align() reads the module-level script
    vo_path = Path(vo_path)
    x, sr = sf.read(str(vo_path), always_2d=True)
    x = x.mean(1)
    if sr != SR:
        from scipy.signal import resample_poly
        x = resample_poly(x, SR, sr)
    words = transcribe(vo_path)
    (ROOT / 'out').mkdir(exist_ok=True)
    (ROOT / 'out' / 'winter_whisper_words.txt').write_text('\n'.join(f'{s:7.2f} {e:7.2f} {w}' for s, e, w in words), encoding='utf-8')
    spans, score = S1.align(words)
    print(f'alignment: {score:.0%} of script words matched')

    n = len(PHRASES)
    cuts = [max(0.0, spans[0][0] - 0.12)]
    for i in range(1, n):
        cuts.append(S1.quietest(x, spans[i - 1][1] - 0.03, spans[i][0] + 0.03))
    cuts.append(min(len(x) / SR, spans[n - 1][1] + 0.3))
    clips = []
    for i in range(n):
        c = x[int(cuts[i] * SR):int(cuts[i + 1] * SR)].copy()
        if len(c) > SR // 5:
            c = S1.shorten_pauses(c)
        win = int(0.01 * SR)
        rms = np.sqrt(np.convolve(c ** 2, np.ones(win) / win, 'same'))
        idx = np.where(rms > np.percentile(rms, 95) * 10 ** (-40 / 20))[0]
        if len(idx):
            c = c[max(0, idx[0] - int(0.03 * SR)):min(len(c), idx[-1] + int(0.06 * SR))]
        fade = int(0.006 * SR)
        c[:fade] *= np.linspace(0, 1, fade)
        c[-fade:] *= np.linspace(1, 0, fade)
        if len(c) < int(0.12 * SR):
            print('WARNING: phrase too short:', PHRASES[i][2])
        clips.append(c)
    L = {(PHRASES[i][0], PHRASES[i][1]): int(np.ceil(len(clips[i]) / SR * FPS)) for i in range(n)}

    place, dur, T = {}, {}, {}

    def put(sc, key, want):
        place[(sc, key)] = want
        return want + L[(sc, key)]

    # W01 — 0.3 s black, thunder + first flash, line, push in to the old window; «بس» right before the cut
    e = put('W01', 'a', 16)
    bas_at = max(e + 8, 118)
    e = put('W01', 'bas', bas_at)
    dur['W01'] = e + 1  # hard match cut lands on «الفرق»
    T['w01'] = {'flash': [9, 52], 'bas': bas_at}
    # W02 — PVC window (match cut) → cold room → match cut → warm room
    e = put('W02', 'diff', 1)
    cold_room = e + 8  # lightning flash carries us inside
    e = put('W02', 'cold', cold_room + 6)
    warm_cut = max(e + 4, cold_room + 96)
    e = put('W02', 'warm', warm_cut)
    dur['W02'] = max(e + 16, warm_cut + 60)
    T['w02'] = {'coldRoom': cold_room, 'warmCut': warm_cut, 'coldFlash': cold_room + 40}
    # W03 — flash, silence, the logo lands on «معمل حطّين»
    land = 20
    e = put('W03', 'brand', land)
    dur['W03'] = max(e + 26, land + 54)
    T['w03'] = {'land': land}
    # W04 — studio orbit; the door slides in on «وأبواب»
    e = put('W04', 'a', 8)
    door = 8 + int(L[('W04', 'a')] * 0.35)
    e = put('W04', 'b', e + 4)
    dur['W04'] = max(e + 10, 140)
    T['w04'] = {'door': door, 'b': place[('W04', 'b')]}
    # W05 — macro: sash closes and the rubber squeezes on «بالربل»; then rain on glass → inside, dry
    e = put('W05', 'seal', 10)
    close_at = 10 + int(L[('W05', 'seal')] * 0.55)
    part_b = max(e + 10, close_at + 40)
    e = put('W05', 'tight', part_b + 14)
    dur['W05'] = max(e + 22, part_b + 120)
    T['w05'] = {'close': close_at, 'partB': part_b, 'tight': place[('W05', 'tight')]}
    # W06 — colour per word, light sweep on each
    e = put('W06', 'pick', 8)
    cs, t = [], e + 4
    for k in range(5):
        if cs:
            t = max(t, cs[-1] + 17)
        cs.append(t)
        t = put('W06', f'c{k}', t) + 2
    door_run = t + 4
    dur['W06'] = door_run + 44
    T['w06'] = {'colors': cs, 'doorRun': door_run}
    # W07 — arrive / tape / cards / workshop / install, each ≥ 26 frames
    beats, t = [], 6
    for k in range(5):
        if beats:
            t = max(t, beats[-1] + 26)
        beats.append(t)
        t = put('W07', f'm{k}', t) + 3
    dur['W07'] = beats[-1] + 44
    T['w07'] = {'beats': beats, 'snap': beats[-1] + 18}
    # W08 — silence & calm: pull back, storm eases, real photos float
    dur['W08'] = 96
    # W09 — 3D map: fly along the road from Mosul; pin drops on «مفرق مجمع حطّين»
    e = put('W09', 'main', 10)
    pin = max(e + 4, 84)
    e = put('W09', 'pin', pin)
    e = put('W09', 'east', e + 4)
    dur['W09'] = max(pin + 78, e + 16)
    T['w09'] = {'main': 10, 'pin': pin, 'east': place[('W09', 'east')]}
    # W10 — number groups underlined as read, closing line, ≥ 2 s still end card
    e = put('W10', 'call', 8)
    g, t = [], e + 4
    for k in range(3):
        g.append(t)
        t = put('W10', f'g{k}', t) + 4
    close = t + 6
    e = put('W10', 'close', close)
    settle = e + 6
    dur['W10'] = settle + 61
    T['w10'] = {'groups': g, 'close': close, 'still': settle}

    total = sum(dur.values())
    print('scene durations (s):', {k: round(v / FPS, 2) for k, v in dur.items()}, 'total', round(total / FPS, 2))
    if total > 60 * FPS:
        print('WARNING: longer than 60 s')
    T['scenes'] = dur
    T['total'] = total
    T['audio'] = 'audio/winter/final_mix.wav'
    out_t = ROOT / 'src/winter/data/wtiming.json'
    out_t.parent.mkdir(parents=True, exist_ok=True)
    out_t.write_text(json.dumps(T, ensure_ascii=False, indent=2))

    # ───────────── tracks ─────────────
    starts, acc = {}, 0
    for k in SCENES:
        starts[k] = acc
        acc += dur[k]
    N = int(total / FPS * SR) + SR
    voice = np.zeros(N)
    cue = []
    for i, (sc, key, txt) in enumerate(PHRASES):
        f = starts[sc] + place[(sc, key)]
        a = int(f / FPS * SR)
        c = clips[i]
        voice[a:a + len(c)] += c[: max(0, N - a)]
        cue.append(f'{f / FPS:6.2f}  {sc} {key:6s} {txt}')
    (ROOT / 'out' / 'winter_cue_sheet.txt').write_text('\n'.join(cue), encoding='utf-8')
    voice = A.hp(voice, 80)
    vr = np.sqrt(np.mean(voice[np.abs(voice) > 1e-3] ** 2))
    voice *= 0.12 / vr

    # score: tense → crossfade to warm on the logo
    xf = (starts['W03'] + land) / FPS
    tense = A.music_tense(xf + 2.0)
    warm = A.music_warm(total / FPS - xf + 2.0)
    m = np.zeros((N, 2))
    a = len(tense)
    m[:a] += tense[:N]
    w0 = int((xf - 0.4) * SR)
    m[w0:w0 + len(warm)] += warm[: N - w0]
    fo = np.ones(N)
    fo[int((xf - 0.6) * SR):int((xf + 0.6) * SR)] = np.linspace(1, 0, int(1.2 * SR))[: len(fo[int((xf - 0.6) * SR):int((xf + 0.6) * SR)])]
    fo[int((xf + 0.6) * SR):] = 0
    m = m * 1.0
    m[: min(N, len(tense))] *= 1  # tense part already shaped; fade handled below
    tense_full = np.zeros((N, 2))
    tense_full[: min(N, len(tense))] = tense[:N]
    warm_full = m - tense_full
    m = tense_full * fo[:, None] + warm_full
    # «كل شي يسكت»: score dips right before the logo lands
    sil0, sil1 = int((starts['W03'] + 2) / FPS * SR), int((starts['W03'] + land) / FPS * SR)
    m[sil0:sil1] *= np.linspace(1, 0.08, sil1 - sil0)[:, None]

    # ducking
    win = int(0.05 * SR)
    act = (np.convolve(np.abs(voice), np.ones(win) / win, 'same') > 0.01).astype(float)
    att, rel = 1 - np.exp(-1 / (0.06 * SR)), 1 - np.exp(-1 / (0.35 * SR))
    env = np.empty_like(act)
    y = 0.0
    for i in range(len(act)):
        y += (att if act[i] > y else rel) * (act[i] - y)
        env[i] = y
    mr = np.sqrt(np.mean(m[np.abs(m).sum(1) > 1e-4] ** 2))
    g_gap = 0.12 * 10 ** (-11 / 20) / mr
    g_voice = 0.12 * 10 ** (-19 / 20) / mr
    m *= (g_gap + (g_voice - g_gap) * env)[:, None]

    # weather beds with per-scene level automation (dB; None = off)
    rain = A.rain_bed(total / FPS + 1)[:N]
    wind = A.wind_bed(total / FPS + 1)[:N]
    lvl_r = np.full(N, -80.0)
    lvl_w = np.full(N, -80.0)

    def seg(sc, f0, f1, r_db, w_db):
        a, b = int((starts[sc] + f0) / FPS * SR), int((starts[sc] + f1) / FPS * SR)
        lvl_r[a:b] = r_db
        lvl_w[a:b] = w_db

    seg('W01', 0, dur['W01'], -20, -22)
    seg('W02', 0, T['w02']['coldRoom'], -21, -26)
    seg('W02', T['w02']['coldRoom'], T['w02']['warmCut'], -20, -19)  # cold room: wind howls in
    seg('W02', T['w02']['warmCut'], dur['W02'], -36, -60)  # warm room: rain muffled outside
    seg('W05', T['w05']['partB'], T['w05']['partB'] + 50, -24, -40)
    seg('W05', T['w05']['partB'] + 50, dur['W05'], -40, -70)
    seg('W07', 0, dur['W07'], -40, -70)
    seg('W08', 0, dur['W08'], -30, -60)
    seg('W09', 0, dur['W09'], -34, -70)
    k = int(0.25 * SR)
    sm = lambda v: np.convolve(np.pad(v, (k, k), mode='edge'), np.ones(k) / k, 'same')[k:-k]  # noqa: E731
    gr = 10 ** (sm(lvl_r) / 20)
    gw = 10 ** (sm(lvl_w) / 20)
    beds = rain * (gr * 0.12 / 0.3)[:, None] + wind * (gw * 0.12 / 0.3)[:, None]
    # W08: the storm calms — rain fades to nothing across the scene
    a, b = int(starts['W08'] / FPS * SR), int((starts['W08'] + dur['W08']) / FPS * SR)
    beds[a:b] *= np.linspace(1, 0.25, b - a)[:, None]

    sfx = {k: sf.read(str(ROOT / f'public/audio/sfx/{k}.wav'))[0] for k in A.SFX}
    fx = np.zeros((N, 2))

    def add(name, frame, gain_db):
        a = int(frame / FPS * SR)
        s = sfx[name] * 10 ** (gain_db / 20) * 0.12 / 0.3
        b = min(N, a + len(s))
        if 0 <= a < N:
            fx[a:b] += s[: b - a]

    s = starts
    add('thunder', s['W01'] + 9, -6)
    add('thunder', s['W01'] + 52, -13)
    for j in range(4):
        add('rattle', s['W01'] + 70 + j * 24, -17)
    add('seal', s['W02'] + 0, -20)  # the PVC window shot: a quiet, solid world
    add('thunder', s['W02'] + T['w02']['coldFlash'], -11)
    for j in range(5):
        add('rattle', s['W02'] + T['w02']['coldRoom'] + 4 + j * 20, -13)
    add('whoosh', s['W02'] + T['w02']['coldRoom'] - 4, -18)
    add('thunder', s['W03'] + 0, -10)
    add('impact', s['W03'] + land, -10)
    add('whoosh', s['W04'] - 4, -17)
    add('whoosh', s['W04'] + door - 2, -22)
    add('seal', s['W05'] + T['w05']['close'], -7)
    add('whoosh', s['W05'] + T['w05']['partB'] - 6, -19)
    for j, c in enumerate(T['w06']['colors']):
        add('whoosh', s['W06'] + c - 6, -23)
        add('tick', s['W06'] + c + 1, -24)
    for j in range(5):
        add('tick', s['W06'] + T['w06']['doorRun'] + j * 6, -26)
    bt = T['w07']['beats']
    add('whoosh', s['W07'] + bt[0] - 6, -20)
    add('tape', s['W07'] + bt[1] + 2, -16)
    add('snap', s['W07'] + bt[2] + 4, -20)
    add('spark', s['W07'] + bt[3] + 2, -14)
    add('clank', s['W07'] + bt[3] + 8, -20)
    add('whoosh', s['W07'] + bt[4], -18)
    add('seal', s['W07'] + T['w07']['snap'], -8)
    add('whoosh', s['W09'] - 4, -17)
    add('snap', s['W09'] + pin + 6, -15)
    add('whoosh', s['W10'] - 4, -19)
    add('impact', s['W10'] + T['w10']['still'] - 4, -18)

    mix = voice[:, None] + m + beds + fx
    tmp = ROOT / 'out' / 'winter_mix_pre.wav'
    sf.write(str(tmp), mix.astype(np.float32), SR)
    out = ROOT / 'public/audio/winter/final_mix.wav'
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(tmp), '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True)
    meas = json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
    af = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={meas['input_i']}:measured_TP={meas['input_tp']}:"
          f"measured_LRA={meas['input_lra']}:measured_thresh={meas['input_thresh']}:offset={meas['target_offset']}:linear=true")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', af, '-ar', str(SR), '-t', f'{total / FPS:.3f}', str(out)], check=True)
    print('wrote', out)


if __name__ == '__main__':
    main(sys.argv[1])
