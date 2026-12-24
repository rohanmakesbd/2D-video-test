"""Builds the soundtrack from build/events.json: the voice lines plus music and
sound effects synthesized here (no sampled or third-party audio).  The music
ducks under the voice; the result is mastered to -14 LUFS, -1 dBTP.  Without
voice files (a draft) the bed is kept quiet.  Writes build/audio.wav."""
import json
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
EV = json.loads((ROOT / "build" / "events.json").read_text())
N = int(round(EV["duration"] * SR))
rng = np.random.default_rng(11)


# ------------------------------------------------------------ building blocks
def tt(d):
    return np.arange(int(d * SR)) / SR


def noise(d):
    return rng.uniform(-1, 1, int(d * SR))


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output="sos"), x)


def decay(d, rate, attack=0.003):
    t = tt(d)
    return np.minimum(1, t / attack) * np.exp(-t * rate)


def sine(f, d):
    return np.sin(2 * np.pi * f * tt(d))


def sweep(f0, f1, d):
    f = f0 * (f1 / f0) ** (tt(d) / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def fade(x, a=0.005, r=0.02):
    y = x.copy()
    na, nr = min(int(a * SR), len(y)), min(int(r * SR), len(y))
    if na:
        y[:na] *= np.linspace(0, 1, na)
    if nr:
        y[-nr:] *= np.linspace(1, 0, nr)
    return y


def hz(semitones_from_a4):
    return 440 * 2 ** (semitones_from_a4 / 12)


def add(bus, at, x, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i < 0:
        x, i = x[-i:], 0
    n = min(len(x), bus.shape[0] - i)
    if n <= 0:
        return
    bus[i:i + n, 0] += x[:n] * gain * np.sqrt((1 - pan) / 2) * 1.414
    bus[i:i + n, 1] += x[:n] * gain * np.sqrt((1 + pan) / 2) * 1.414


# ------------------------------------------------------------ instruments
def marimba(f, d=0.5, rate=9):
    return (sine(f, d) + 0.28 * sine(f * 3.93, d) * np.exp(-tt(d) * 24) + 0.12 * sine(f * 2, d)) * decay(d, rate, 0.004)


def bell(f, d=0.8, rate=5):
    out = 0
    for mult, amp, r in ((1, 1.0, 1), (2.0, 0.3, 1.6), (3.01, 0.16, 2.4)):
        out = out + amp * sine(f * mult, d) * decay(d, rate * r, 0.004)
    return out / 1.46


def pad(freqs, d):
    t = tt(d)
    x = 0
    for f in freqs:
        for detune in (0.997, 1.0, 1.003):
            x = x + np.sin(2 * np.pi * f * detune * t) + 0.18 * np.sin(4 * np.pi * f * detune * t)
    return fade(filt(x / (len(freqs) * 3.2), "lowpass", 2200), min(0.22, d / 3), min(0.3, d / 3))


def bass(f, d):
    t = tt(d)
    return fade((np.sin(2 * np.pi * f * t) + 0.22 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 3), 0.006, 0.03)


def kick():
    return sweep(115, 46, 0.2) * decay(0.2, 18, 0.004)


def rim():
    return filt(noise(0.05), "bandpass", [1400, 3800]) * decay(0.05, 90) + 0.4 * sine(820, 0.05) * decay(0.05, 80)


def shaker():
    return filt(noise(0.07), "highpass", 6500) * decay(0.07, 55, 0.012)


# ------------------------------------------------------------ music
BEAT = 60 / 104
# chords in semitones from A4
AM, F, C, G = (-12, -9, -5), (-16, -12, -9), (-9, -5, -2), (-14, -10, -7)


def section(bus, a, b, mood):
    """One part of the story; its beat grid starts at `a`, so cuts land on beats."""
    eighth = BEAT / 2
    local = np.zeros((int((b - a) * SR) + SR * 2, 2))
    for i in range(int(np.ceil((b - a) / eighth))):
        t, beat, off = i * eighth, i // 2, i % 2 == 1
        if mood == "hook":
            if i % 4 == 0:
                add(local, t, kick(), 0.42)
            add(local, t, shaker(), 0.07 if off else 0.035, 0.3)
            if i % 8 == 0:
                add(local, t, pad([hz(n) for n in AM], BEAT * 4), 0.2)
                add(local, t, bass(hz(-36), BEAT * 1.5), 0.26)
            note = [0, None, 3, None, 7, 3, None, 5][i % 8]
            if note is not None:
                add(local, t, marimba(hz(note - 12)), 0.2, -0.25)
        elif mood == "story":
            chord = [F, G][(beat // 4) % 2]
            if i % 8 == 0:
                add(local, t, pad([hz(n) for n in chord], BEAT * 4), 0.24)
            if i % 4 == 0:
                add(local, t, kick(), 0.3)
                add(local, t, bass(hz(chord[0] - 24), BEAT * 1.4), 0.24)
            if i % 4 == 2:
                add(local, t, rim(), 0.11, 0.2)
            add(local, t, shaker(), 0.05 if off else 0.03, 0.35)
            note = [chord[0], chord[2], chord[1], chord[2]][i % 4] + 12
            add(local, t, marimba(hz(note), 0.35, 13), 0.1, -0.3 if off else 0.3)
        elif mood == "build":
            chord = [AM, F, C, G][(beat // 2) % 4]
            if i % 4 == 0:
                add(local, t, pad([hz(n) for n in chord], BEAT * 2), 0.22)
                add(local, t, bass(hz(chord[0] - 24), BEAT * 1.6), 0.26)
            if not off:
                add(local, t, kick(), 0.34)
            add(local, t, shaker(), 0.06, 0.3)
            for k in range(2):
                note = chord[(i * 2 + k) % 3] + (12 if (i + k) % 4 else 24)
                add(local, t + k * eighth / 2, marimba(hz(note), 0.22, 20), 0.075, -0.4 if k else 0.4)
        elif mood == "hush":
            if i == 0:
                add(local, t, pad([hz(-24), hz(-17), hz(-12)], b - a + 0.3), 0.34)
            if not off:
                add(local, t, rim(), 0.08)
        elif mood == "weight":
            if i == 0:
                add(local, t, pad([hz(-24), hz(-21), hz(-17)], b - a + 0.2), 0.3)
            if i % 4 == 0:
                add(local, t, bass(hz(-36), BEAT * 1.8), 0.34)
        elif mood == "bright":
            chord = [C, G, AM, F][(beat // 2) % 4]
            if i % 4 == 0:
                add(local, t, kick(), 0.4)
                add(local, t, pad([hz(n) for n in chord], BEAT * 2), 0.18)
                add(local, t, bass(hz(chord[0] - 24), BEAT * 1.2), 0.26)
            if i % 4 == 2:
                add(local, t, rim(), 0.18)
            add(local, t, shaker(), 0.07 if off else 0.04, -0.3)
            note = [chord[0], chord[1], chord[2], chord[1], chord[0] + 12, chord[2], chord[1], chord[2]][i % 8] + 12
            add(local, t, marimba(hz(note), 0.4, 11), 0.13, 0.25 if off else -0.25)
    n = int((b - a) * SR)
    ring = int(0.25 * SR)  # let notes ring a little past the cut
    local[n:n + ring] *= np.linspace(1, 0, ring)[:, None]
    local[n + ring:] = 0
    i = int(a * SR)
    m = min(n + ring, bus.shape[0] - i, local.shape[0])
    bus[i:i + m] += local[:m]


# ------------------------------------------------------------ sound effects
def effect(name):
    if name == "thud":
        return sweep(130, 46, 0.3) * decay(0.3, 12) + 0.25 * filt(noise(0.3), "lowpass", 800) * decay(0.3, 40)
    if name == "pop":
        return sweep(320, 780, 0.09) * decay(0.09, 30)
    if name == "blip":
        return (sweep(620, 940, 0.11) + 0.3 * sweep(1240, 1880, 0.11)) * decay(0.11, 26)
    if name == "tick":
        return filt(noise(0.03), "highpass", 2500) * decay(0.03, 180) + 0.5 * sine(1700, 0.03) * decay(0.03, 150)
    if name == "click":
        x = np.zeros(int(0.09 * SR))
        for at, f in ((0.0, 2300), (0.045, 1500)):
            b = (sine(f, 0.025) + filt(noise(0.025), "bandpass", [2000, 6000])) * decay(0.025, 220, 0.001)
            x[int(at * SR):int(at * SR) + len(b)] += b
        return x
    if name in ("whoosh", "suck"):
        d = 0.42 if name == "whoosh" else 0.34
        p = tt(d) / d
        x = noise(d)
        low = filt(x, "bandpass", [220, 1100])
        high = filt(x, "bandpass", [1300, 5200])
        shape = np.sin(np.pi * p) ** 2 if name == "whoosh" else p ** 2.5 * np.minimum(1, (1 - p) * 30)
        return (low * (1 - p) + high * p) * shape
    if name == "zoom":
        return sweep(200, 760, 0.3) * decay(0.3, 7, 0.08) * 0.5 + 0.8 * effect("whoosh")[: int(0.3 * SR)]
    if name == "scan":
        d = 0.7
        p = tt(d) / d
        x = sweep(500, 1900, d) * 0.3 + filt(noise(d), "bandpass", [3000, 8000]) * 0.5
        return x * np.sin(np.pi * p) ** 1.5 * (0.7 + 0.3 * np.sin(2 * np.pi * 26 * tt(d)))
    if name == "glitch":
        d = 0.09
        x = np.zeros(int(d * SR))
        step = int(0.011 * SR)
        for i in range(0, len(x), step):
            f = rng.choice([240, 520, 900, 1500, 2400])
            seg = sine(f, 0.011) + 0.3 * sine(3 * f, 0.011)
            x[i:i + step] = seg[: len(x[i:i + step])] * rng.uniform(0.35, 0.9)
        return fade(x, 0.002, 0.012)
    if name == "sparkle":
        x = np.zeros(int(0.8 * SR))
        for k in range(10):
            b = bell(float(rng.choice([2093, 2349, 2637, 3136, 3520])), 0.3, 14)
            i = int(k * 0.04 * SR)
            x[i:i + len(b)] += b * 0.4
        return x
    if name == "riser":
        d = 0.56
        p = tt(d) / d
        x = sweep(180, 900, d) * 0.35 + filt(noise(d), "bandpass", [700, 5000]) * 0.6
        return fade(x * p ** 2, r=0.012)
    if name == "boom":
        d = 1.1
        return (sweep(92, 34, d) * decay(d, 3.4) + 0.5 * filt(noise(d), "lowpass", 1600) * decay(d, 12)
                + 0.18 * bell(220, d, 4))
    if name == "chime":
        x = np.zeros(int(1.2 * SR))
        for k, f in enumerate((1046.5, 1318.5, 1568.0)):
            b = bell(f, 0.9, 4.5)
            x[int(k * 0.09 * SR):int(k * 0.09 * SR) + len(b)] += b * 0.6
        return x
    if name == "question":
        x = np.zeros(int(0.6 * SR))
        for at, f in ((0.0, 659.3), (0.14, 987.8)):
            b = marimba(f, 0.45, 8)
            x[int(at * SR):int(at * SR) + len(b)] += b
        return x
    raise KeyError(name)


# Peak level (linear) of each effect before the event's own gain.
LEVEL = {
    "thud": 0.34, "pop": 0.16, "blip": 0.13, "tick": 0.1, "click": 0.22, "whoosh": 0.2, "suck": 0.17,
    "zoom": 0.16, "scan": 0.11, "glitch": 0.1, "sparkle": 0.1, "riser": 0.12, "boom": 0.36,
    "chime": 0.15, "question": 0.18,
}


# ------------------------------------------------------------ mix
def voice_track():
    bus = np.zeros(N)
    for v in EV["voice"]:
        x, sr = sf.read(ROOT / "audio" / "voice" / v["file"], dtype="float64")
        if x.ndim > 1:
            x = x.mean(axis=1)
        x = resample_poly(x, SR, sr)
        i = int(round(v["start"] * SR))
        n = min(len(x), N - i)
        bus[i:i + n] += x[:n]
    if not EV["voice"]:
        return bus
    bus = filt(bus, "highpass", 75)
    bus = bus + 0.18 * filt(bus, "bandpass", [2500, 5500])  # presence for phone speakers
    level = np.sqrt(uniform_filter1d(bus ** 2, int(0.012 * SR)) + 1e-9)
    target = np.percentile(level[level > 0.02], 70)
    gain = np.where(level > target, (target / level) ** 0.45, 1.0)  # gentle compression
    bus = bus * uniform_filter1d(gain, int(0.01 * SR))
    return bus * (0.78 / np.max(np.abs(bus)))


def envelope():
    """1 while a line is being spoken, with soft edges, for ducking."""
    env = np.zeros(N)
    for line in EV["spoken"]:
        env[int(line["start"] * SR):int(line["end"] * SR)] = 1
    return np.clip(uniform_filter1d(env, int(0.28 * SR)) * 1.4, 0, 1)


def room(bus, seconds=0.6, wet=0.12):
    t = tt(seconds)
    out = bus.copy()
    for c in range(2):
        ir = filt(noise(seconds), "lowpass", 5500) * np.exp(-t * 8)
        ir[: int(0.012 * SR)] = 0
        ir /= np.sqrt(np.sum(ir ** 2))
        out[:, c] += wet * fftconvolve(bus[:, c], ir)[: len(bus)]
    return out


def limit(x, ceiling):
    need = np.minimum(1.0, ceiling / np.maximum(np.max(np.abs(x), axis=1), 1e-9))
    window = int(0.004 * SR)
    return x * uniform_filter1d(minimum_filter1d(need, window * 2), window)[:, None]


def true_peak_db(x):
    return 20 * np.log10(max(np.max(np.abs(resample_poly(x[:, c], 4, 1))) for c in range(2)))


def main():
    voice = voice_track()
    env = envelope()

    music = np.zeros((N, 2))
    for m in EV["music"]:
        section(music, m["from"], min(m["to"], EV["duration"]), m["mood"])
    music = room(music, 0.6, 0.14)
    music *= (1 - 0.55 * env)[:, None] * 0.42
    # a breath of near-silence just before the key word lands
    hush = EV.get("hush")
    if hush:
        i, j = int((hush - 0.16) * SR), int(hush * SR)
        music[i:j] *= np.linspace(1, 0.15, j - i)[:, None]
    end = int(0.2 * SR)
    music[-end:] *= np.linspace(1, 0.35, end)[:, None]  # soft seam for the loop

    effects = np.zeros((N, 2))
    for e in EV["sfx"]:
        x = effect(e["name"])
        add(effects, e["t"], x / np.max(np.abs(x)), LEVEL[e["name"]] * e["gain"], float(rng.uniform(-0.2, 0.2)))
    effects = room(effects, 0.7, 0.1) * (1 - 0.35 * env)[:, None]

    bed = music + effects
    if EV["voice"]:
        margins = []
        for v in EV["voice"]:
            i, j = int(v["start"] * SR), int(v["end"] * SR)
            sel = np.abs(voice[i:j]) > 0.02
            margins.append(10 * np.log10(np.mean(voice[i:j][sel] ** 2) / np.mean(bed[i:j][sel] ** 2)))
        print("voice above music+effects, per line (dB):", " ".join(f"{m:.1f}" for m in margins))
    mix = bed + np.stack([voice, voice], axis=1)
    mix = np.stack([filt(mix[:, c], "highpass", 30) for c in range(2)], axis=1)
    meter = pyloudnorm.Meter(SR)
    loudness = -14 if EV["voice"] else -23
    out = mix
    for _ in range(3):
        out = limit(out * 10 ** ((loudness - meter.integrated_loudness(out)) / 20), 10 ** (-1.6 / 20))
    tp = true_peak_db(out)
    if tp > -1.1:
        out *= 10 ** ((-1.1 - tp) / 20)
    out[: int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))[:, None]  # no click on the hook
    out[-int(0.008 * SR):] *= np.linspace(1, 0, int(0.008 * SR))[:, None]
    sf.write(ROOT / "build" / "audio.wav", out, SR, subtype="PCM_24")
    print(f"audio: {len(out) / SR:.2f}s  {meter.integrated_loudness(out):.1f} LUFS  true peak {true_peak_db(out):.1f} dBTP")


if __name__ == "__main__":
    main()
