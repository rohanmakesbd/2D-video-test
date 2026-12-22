#!/usr/bin/env python3
"""Voice track, original music and sound effects, and the final mix for the Short.

Everything except the voice is synthesized here from sine waves and noise, so there is no
third-party audio and nothing to license. Voice lines are the user's own TTS files; the
silence cuts and speed listed in the timeline are applied to them here.

  python src/make_audio.py            -> output/voiceover.wav, build/music.wav,
                                         build/sfx.wav, build/mix.wav
Set FFMPEG=/path/to/ffmpeg if ffmpeg is not on PATH.
Requires: numpy scipy soundfile pyloudnorm
"""
import json
import os
import subprocess
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
TL = json.loads((ROOT / "build/timeline.json").read_text())
Q = TL["cues"]
N = int(round(TL["duration"] * SR))
S2, S3 = TL["scenes"]["s2"][0], TL["scenes"]["s3"][0]
FFMPEG = os.environ.get("FFMPEG", "ffmpeg")
RNG = np.random.default_rng(7)

VOICE_LUFS = -16.0
TARGET_LUFS = -14.0


# ------------------------------------------------------------------ helpers
def db(x):
    return 10 ** (x / 20)


def decode(path):
    raw = subprocess.run([FFMPEG, "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def filt(x, kind, freq, order=2):
    return sosfilt(butter(order, freq, btype=kind, fs=SR, output="sos"), x)


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def env(n, attack=0.005, decay=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-np.maximum(0, t - attack) / decay)


def fade(x, ms=4):
    k = int(SR * ms / 1000)
    if len(x) > 2 * k:
        x[:k] *= np.linspace(0, 1, k)
        x[-k:] *= np.linspace(1, 0, k)
    return x


def add(bus, at, sig, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= len(bus) or i + len(sig) <= 0:
        return
    j0 = max(0, -i)
    sig = sig[j0 : min(len(sig), len(bus) - i)]
    left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    bus[i + j0 : i + j0 + len(sig), 0] += sig * gain * left * 1.414
    bus[i + j0 : i + j0 + len(sig), 1] += sig * gain * right * 1.414


def sweep(f0, f1, dur):
    t = tt(dur)
    k = (f1 / f0) ** (t / dur)
    return np.sin(2 * np.pi * np.cumsum(f0 * k) / SR)


# ------------------------------------------------------------------ voice
def compress(x, threshold=-19.0, ratio=2.2, attack=0.004, release=0.09):
    a, r = np.exp(-1 / (SR * attack)), np.exp(-1 / (SR * release))
    level = np.abs(x)
    envv = np.empty_like(level)
    e = 0.0
    for i, v in enumerate(level):
        c = a if v > e else r
        e = c * e + (1 - c) * v
        envv[i] = e
    over = np.maximum(0, 20 * np.log10(envv + 1e-9) - threshold)
    return x * db(-over * (1 - 1 / ratio))


def edit_voice(x, cuts=(), tempo=1.0):
    """Remove the listed silent stretches (10 ms crossfade), then speed up without changing pitch."""
    k = int(0.01 * SR)
    ramp = np.linspace(0, 1, k)
    for a, b in sorted(cuts, reverse=True):
        i, j = int(a * SR), int(b * SR)
        x = np.concatenate([x[:i], x[i : i + k] * (1 - ramp) + x[j : j + k] * ramp, x[j + k :]])
    if tempo != 1.0:
        raw = subprocess.run([FFMPEG, "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "pipe:0",
                              "-af", f"atempo={tempo}", "-f", "f32le", "pipe:1"],
                             input=x.astype(np.float32).tobytes(), check=True, capture_output=True).stdout
        x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return x


def voice_track():
    meter = pyln.Meter(SR)
    bus = np.zeros(N)
    report = []
    for line in TL["vo"]:
        x = edit_voice(decode(ROOT / line["file"]), line.get("cuts", []), line.get("tempo", 1.0))
        x = filt(x, "highpass", 75)
        x = x * db(VOICE_LUFS - meter.integrated_loudness(x))
        x = compress(x)
        # tame the loudest consonants here, so the final limiter hardly has to work
        for _ in range(2):
            x = x * db(VOICE_LUFS - meter.integrated_loudness(x))
            x = limit(x[:, None], ceiling=db(-4.0), lookahead=0.003, release=0.05)[:, 0]
        i = int(round(line["start"] * SR))
        x = fade(x[: N - i], 6)
        bus[i : i + len(x)] += x
        report.append((line["file"], round(meter.integrated_loudness(x), 1), round(20 * np.log10(np.abs(x).max()), 1)))
    return bus, report


# ------------------------------------------------------------------ music
def note_hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def pluck(midi, dur=0.5, bright=1.0):
    t = tt(dur)
    f = note_hz(midi)
    x = np.sin(2 * np.pi * f * t) + 0.35 * bright * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.08)
    x += 0.12 * bright * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t / 0.05)
    return fade(x * env(len(t), 0.006, 0.16))


def pad(midis, dur):
    t = tt(dur)
    x = np.zeros_like(t)
    for m in midis:
        f = note_hz(m)
        for det in (-0.12, 0.12):
            ph = 2 * np.pi * (f + det) * t
            x += sum(np.sin(k * ph) / k ** 1.8 for k in range(1, 6))
    x = filt(x, "lowpass", 1700)
    a = np.minimum(1, t / 0.35) * np.minimum(1, (dur - t) / 0.45)
    return x * np.clip(a, 0, 1) / (len(midis) * 2)


def bass(midi, dur=0.42):
    t = tt(dur)
    f = note_hz(midi)
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    return fade(x * env(len(t), 0.008, 0.2))


def kick():
    t = tt(0.22)
    return fade(sweep(120, 46, 0.22) * env(len(t), 0.002, 0.07))


def shaker(dur=0.07):
    x = filt(RNG.standard_normal(int(dur * SR)), "highpass", 6500)
    return fade(x * env(len(x), 0.012, 0.022))


def music():
    bus = np.zeros((N, 2))
    beat = S3 / 14  # about 103 BPM; the lesson lands on a downbeat
    lesson, cta = S3, 24 * beat

    def arp(chord, t0, t1, octave=0, gain=0.11, step=beat / 2, bright=1.0):
        pattern = [0, 1, 2, 1, 3, 2, 1, 2]
        k, t = 0, t0
        while t < t1 - 0.02:
            m = chord[pattern[k % 8] % len(chord)] + octave
            add(bus, t, pluck(m, 0.45, bright), gain * (1.0 if k % 2 == 0 else 0.72), pan=0.28 if k % 2 else -0.28)
            t += step
            k += 1

    # hook: tense pulse on A minor, then a riser into the glitch
    for k in range(4):
        add(bus, k * beat, bass(45, 0.4), 0.2)
        add(bus, k * beat + beat / 2, pluck(69 if k % 2 else 64, 0.3), 0.07, pan=0.3)
    add(bus, 0.0, pad([57, 60, 64], 2.3), 0.09)
    riser = filt(RNG.standard_normal(int(1.0 * SR)), "bandpass", [700, 4200])
    riser *= np.linspace(0, 1, len(riser)) ** 2.4
    add(bus, Q["wedding"] - 1.02, fade(riser), 0.055)
    # virtual world: bright F major
    add(bus, Q["wedding"], pad([53, 60, 64, 69], S2 - Q["wedding"] + 0.25), 0.19)
    arp([65, 69, 72, 76], Q["wedding"] + 0.05, S2 - 0.06, gain=0.085, step=beat / 3)
    # story: Am F C G
    chords = [([57, 60, 64], 45), ([53, 57, 60], 41), ([55, 60, 64], 48), ([55, 59, 62], 43)]
    t, k = 5.5 * beat, 0
    while t < lesson - 0.05:
        chord, root = chords[k % 4]
        dur = min(2.5 * beat, lesson - t)
        add(bus, t, pad(chord, dur + 0.15), 0.1)
        arp([m + 12 for m in chord], t, t + dur, gain=0.085)
        for b in range(int(round(dur / beat)) + 1):
            if t + b * beat < t + dur - 0.1:
                add(bus, t + b * beat, bass(root, 0.34), 0.17)
                add(bus, t + b * beat + beat / 2, shaker(), 0.035)
        t += dur
        k += 1
    # lesson: warmer C G Am F with a soft beat, "music changes slightly"
    warm = [([60, 64, 67], 48), ([59, 62, 67], 43), ([57, 60, 64], 45), ([57, 60, 65], 41)]
    for i, (chord, root) in enumerate(warm):
        t = lesson + i * 2.5 * beat
        dur = min(2.5 * beat, cta - t)
        if dur <= 0:
            break
        add(bus, t, pad(chord, dur + 0.2), 0.17)
        arp([m + 12 for m in chord], t, t + dur, gain=0.065, bright=0.6)
    t = lesson
    k = 0
    while t < cta - 0.1:
        add(bus, t, kick(), 0.17 if k % 2 == 0 else 0.08)
        add(bus, t, bass([48, 43, 45, 41][min(3, int((t - lesson) / (2.5 * beat)))], 0.4), 0.15)
        add(bus, t + beat / 2, shaker(), 0.05)
        t += beat
        k += 1
    # CTA: thinner, then a resolved C chord
    add(bus, cta, pad([53, 57, 60], 1.5), 0.13)
    arp([65, 69, 72], cta, cta + 1.4, gain=0.07)
    add(bus, cta + 1.4, pad([48, 55, 60, 64], TL["duration"] - cta - 1.4), 0.15)
    arp([72, 76, 79], cta + 1.4, TL["duration"] - 0.6, gain=0.055)
    # a small rising answer once the closing question has been asked
    for i, m in enumerate([60, 64, 67, 72]):
        add(bus, Q["question"] + 0.2 + i * 0.09, pluck(m + 12, 1.0, 0.5), 0.07, pan=-0.3 + 0.2 * i)

    # the music "loses power" with the lamp and comes back with the light
    a, b = int(Q["powercut"] * SR), int(Q["lampon"] * SR)
    for ch in range(2):
        dull = filt(bus[a:b, ch], "lowpass", 320)
        ramp = np.minimum(1, np.arange(b - a) / (0.08 * SR))
        bus[a:b, ch] = bus[a:b, ch] * (1 - ramp) + dull * 0.45 * ramp
    tail = int(0.45 * SR)
    bus[-tail:] *= np.linspace(1, 0, tail)[:, None] ** 1.5
    return bus


# ------------------------------------------------------------------ sound effects
def whoosh(dur=0.42, lo=350, hi=3800):
    n = int(dur * SR)
    x = RNG.standard_normal(n)
    parts = []
    steps = 24
    for i in range(steps):
        a, b = i * n // steps, (i + 1) * n // steps
        fc = lo * (hi / lo) ** np.sin(np.pi * (i + 0.5) / steps)
        parts.append(filt(x[max(0, a - 400):b], "bandpass", [fc * 0.6, min(fc * 1.7, 20000)])[-(b - a):])
    y = np.concatenate(parts)
    return fade(y * np.sin(np.pi * np.arange(n) / n) ** 2, 8)


def pop_sfx(f=520, dur=0.11):
    t = tt(dur)
    return fade(sweep(f, f * 1.9, dur) * env(len(t), 0.004, 0.035))


def click(f=2600):
    t = tt(0.045)
    x = np.sin(2 * np.pi * f * t) * env(len(t), 0.0008, 0.006)
    x += 0.5 * filt(RNG.standard_normal(len(t)), "highpass", 3000) * env(len(t), 0.0005, 0.004)
    return fade(x, 1)


def bell(f, dur=1.3):
    t = tt(dur)
    x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d)
            for r, a, d in ((1, 1.0, 0.55), (2.76, 0.42, 0.28), (5.4, 0.2, 0.14), (8.9, 0.08, 0.08)))
    return fade(x * np.minimum(1, t / 0.002))


def impact():
    t = tt(0.8)
    low = sweep(150, 38, 0.8) * env(len(t), 0.003, 0.2)
    burst = filt(RNG.standard_normal(len(t)), "lowpass", 2400) * env(len(t), 0.001, 0.07)
    return fade(np.tanh(1.6 * (low + 0.55 * burst)))


def glitch_sfx(dur=0.22):
    n = int(dur * SR)
    y = np.zeros(n)
    i = 0
    while i < n:
        seg = int(RNG.uniform(0.008, 0.03) * SR)
        t = np.arange(seg) / SR
        kind = RNG.integers(3)
        if kind == 0:
            s = np.sign(np.sin(2 * np.pi * RNG.uniform(200, 2400) * t))
        elif kind == 1:
            s = np.repeat(RNG.uniform(-1, 1, seg // 24 + 1), 24)[:seg]
        else:
            s = np.zeros(seg)
        y[i : i + seg] = s[: n - i] * 0.6
        i += seg
    return fade(filt(y, "lowpass", 7000), 3)


def scratch():
    # a short record-scratch like swoop
    a = sweep(900, 180, 0.09)
    b = sweep(220, 1300, 0.08)
    x = np.concatenate([a, b])
    x += 0.6 * filt(RNG.standard_normal(len(x)), "bandpass", [600, 3000])
    return fade(x * np.sin(np.pi * np.arange(len(x)) / len(x)) ** 0.6, 3)


def power_down():
    t = tt(0.55)
    return fade((sweep(620, 55, 0.55) + 0.3 * sweep(1240, 110, 0.55)) * env(len(t), 0.004, 0.3))


def shimmer():
    out = np.zeros(int(1.3 * SR))
    for i, f in enumerate((1046.5, 1318.5, 1568, 2093)):
        s = bell(f, 1.1)
        j = int(i * 0.045 * SR)
        out[j : j + len(s)] += s[: len(out) - j] * (0.8 - 0.12 * i)
    return out


def thud():
    t = tt(0.18)
    return fade(sweep(260, 70, 0.18) * env(len(t), 0.002, 0.05))


def effects():
    bus = np.zeros((N, 2))
    add(bus, 0.0, thud(), 0.55)
    add(bus, 0.0, whoosh(0.34, 500, 3000), 0.09)
    add(bus, 0.14, pop_sfx(430, 0.16), 0.16)
    add(bus, 0.92, pop_sfx(760, 0.09), 0.13)
    add(bus, 0.95, bell(2637, 0.5), 0.035, 0.3)
    for k, t in enumerate(np.arange(0.8, Q["ai"] - 0.06, 0.17)):
        add(bus, t, click(3400 + 400 * (k % 3)), 0.05, pan=-0.4)
    for k, d in enumerate((0, 0.14, 0.3, 0.42)):
        add(bus, Q["ai"] + d, bell(1180 * (1.19 ** k), 0.45), 0.05, pan=(-0.5, 0.5, 0.6, -0.6)[k])
    # the turn: scratch + digital glitch, then impact
    add(bus, Q["wedding"] - 0.19, scratch(), 0.15)
    add(bus, Q["wedding"] - 0.17, glitch_sfx(0.24), 0.1)
    add(bus, Q["wedding"], impact(), 0.42)
    # very light wedding bells
    add(bus, Q["wedding"] + 0.22, bell(1568, 1.4), 0.075, pan=-0.3)
    add(bus, Q["wedding"] + 0.62, bell(2093, 1.2), 0.05, pan=0.3)
    # transitions
    add(bus, S2 - 0.21, whoosh(), 0.17)
    for t, f in ((S2 + 0.06, 480), (S2 + 0.14, 560), (S2 + 0.22, 660)):
        add(bus, t, pop_sfx(f), 0.09)
    for t, f, pan in ((Q["chip"], 520, -0.6), (Q["gaan"], 660, -0.2), (Q["kobita"], 780, 0.2), (Q["biye"], 920, 0.6)):
        add(bus, t, pop_sfx(f), 0.19, pan)
        add(bus, t, click(2400), 0.09, pan)
    add(bus, Q["job"], pop_sfx(420), 0.08)
    add(bus, Q["gaan"] + 0.02, click(800), 0.14)
    for i, m in enumerate((76, 79, 84)):
        add(bus, Q["gaan"] + 0.12 + i * 0.1, pluck(m, 0.35), 0.065, pan=-0.5)
    add(bus, Q["biye"] + 0.08, bell(1568, 1.0), 0.06, pan=0.2)
    add(bus, S3 - 0.21, whoosh(), 0.17)
    add(bus, S3 + 0.1, bell(880, 0.7), 0.07)
    for k in ("feat1", "feat2", "feat3"):
        add(bus, Q[k], click(1700), 0.12)
    add(bus, Q["price"], click(1200), 0.16)
    add(bus, Q["feature"], pop_sfx(640, 0.12), 0.14)
    add(bus, Q["lift"], whoosh(0.34, 600, 3200), 0.1)
    # load shedding, then the lamp
    add(bus, Q["powercut"] - 0.01, click(900), 0.3)
    add(bus, Q["powercut"], power_down(), 0.14)
    add(bus, Q["lampon"] - 0.02, click(2100), 0.33)
    add(bus, Q["lampon"] + 0.02, shimmer(), 0.05)
    add(bus, Q["story"] - 0.04, pop_sfx(600), 0.12)
    add(bus, Q["memory"], pop_sfx(740, 0.13), 0.13, -0.5)
    add(bus, Q["pin"], thud(), 0.3, 0.4)
    add(bus, Q["pin"] + 0.03, click(3000), 0.12, 0.4)
    # into the phone
    add(bus, Q["toPhone"] - 0.04, whoosh(0.5, 300, 2600), 0.15)
    add(bus, Q["bubble"], pop_sfx(560, 0.13), 0.15, 0.4)
    add(bus, Q["question"], bell(1318.5, 0.9), 0.055)
    add(bus, Q["comment"], pop_sfx(820, 0.12), 0.18, 0.35)
    add(bus, Q["comment"] + 0.1, bell(1760, 1.1), 0.075, 0.35)
    add(bus, Q["bot"], pop_sfx(700), 0.09, 0.6)
    add(bus, Q["bot"] + 0.12, pop_sfx(930, 0.09), 0.07, 0.6)
    return bus


# ------------------------------------------------------------------ mix
def follow(x, attack=0.02, release=0.28):
    a, r = np.exp(-1 / (SR * attack)), np.exp(-1 / (SR * release))
    out = np.empty_like(x)
    e = 0.0
    for i, v in enumerate(np.abs(x)):
        c = a if v > e else r
        e = c * e + (1 - c) * v
        out[i] = e
    return out


def limit(x, ceiling=db(-1.6), lookahead=0.004, release=0.06):
    peak = np.max(np.abs(x), axis=1)
    need = np.minimum(1, ceiling / np.maximum(peak, 1e-9))
    k = int(lookahead * SR)
    ahead = need.copy()
    for s in range(1, k + 1):
        ahead[:-s] = np.minimum(ahead[:-s], need[s:])
    rel = np.exp(-1 / (SR * release))
    g = np.empty_like(ahead)
    cur = 1.0
    for i, v in enumerate(ahead):
        cur = v if v < cur else rel * cur + (1 - rel) * v
        g[i] = cur
    return x * g[:, None]


def true_peak_db(x):
    return 20 * np.log10(max(np.abs(resample_poly(x[:, ch], 4, 1)).max() for ch in range(x.shape[1])) + 1e-12)


def main():
    meter = pyln.Meter(SR)
    voice, report = voice_track()
    mus = music()
    fx = effects()

    talk = np.clip(follow(voice) / db(-24), 0, 1)
    mus_bed = mus * db(-25.5 - meter.integrated_loudness(mus))
    mus_duck = mus_bed * (1 - talk * (1 - db(-6.5)))[:, None]
    fx_duck = fx * (1 - talk * (1 - db(-3.5)))[:, None]
    mix = np.stack([voice, voice], axis=1) + mus_duck + fx_duck

    gain = db(TARGET_LUFS - meter.integrated_loudness(mix))
    out = limit(mix * gain)
    out *= db(TARGET_LUFS - meter.integrated_loudness(out))
    out = limit(out)

    (ROOT / "output").mkdir(exist_ok=True)
    (ROOT / "build").mkdir(exist_ok=True)
    vo = np.stack([voice, voice], axis=1)
    vo = limit(vo * db(TARGET_LUFS - meter.integrated_loudness(vo)))
    sf.write(ROOT / "output/voiceover.wav", vo, SR, subtype="PCM_16")
    sf.write(ROOT / "build/music.wav", mus_bed, SR, subtype="PCM_24")
    sf.write(ROOT / "build/sfx.wav", np.clip(fx, -1, 1), SR, subtype="PCM_24")
    sf.write(ROOT / "build/mix.wav", out, SR, subtype="PCM_24")

    for name, lufs, peak in report:
        print(f"voice {name}: {lufs} LUFS, peak {peak} dBFS")
    print(f"mix: {meter.integrated_loudness(out):.2f} LUFS, true peak {true_peak_db(out):.2f} dBTP")
    print(f"voiceover: {meter.integrated_loudness(vo):.2f} LUFS, true peak {true_peak_db(vo):.2f} dBTP")
    # how far the voice sits above everything else while someone is speaking
    speaking = talk > 0.6
    bed = (mus_duck + fx_duck)[speaking] * gain
    v = vo[speaking]
    rms = lambda a: 20 * np.log10(np.sqrt(np.mean(a ** 2)) + 1e-12)
    print(f"while speaking: voice RMS {rms(v):.1f} dB, music+sfx RMS {rms(bed):.1f} dB")


if __name__ == "__main__":
    main()
