"""Builds the soundtrack from build/events.json: the voice lines, music and
sound effects synthesized here (no sampled or third-party audio), ducking,
and mastering to -14 LUFS with a -1 dBTP ceiling.  Writes build/audio.wav."""
import json
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
EV = json.loads((ROOT / "build" / "events.json").read_text())
N = int(round(EV["duration"] * SR))
rng = np.random.default_rng(7)


# ------------------------------------------------------------ building blocks
def tt(d):
    return np.arange(int(d * SR)) / SR


def noise(d):
    return rng.uniform(-1, 1, int(d * SR))


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output="sos"), x)


def decay(d, rate, attack=0.002):
    t = tt(d)
    return np.minimum(1, t / attack) * np.exp(-t * rate)


def sine(f, d):
    return np.sin(2 * np.pi * f * tt(d))


def sweep(f0, f1, d):
    t = tt(d)
    f = f0 * (f1 / f0) ** (t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def fade(x, a=0.005, r=0.02):
    n, na, nr = len(x), int(a * SR), int(r * SR)
    y = x.copy()
    if na:
        y[:na] *= np.linspace(0, 1, na)[: min(na, n)]
    if nr:
        y[-nr:] *= np.linspace(1, 0, nr)[-min(nr, n):]
    return y


def bell(f, d=0.7, rate=6):
    out = 0
    for mult, amp, r in ((1, 1.0, 1), (2.76, 0.45, 1.8), (5.4, 0.2, 2.8), (8.9, 0.08, 4)):
        out = out + amp * sine(f * mult, d) * decay(d, rate * r)
    return out / 1.7


def pluck(f, d=0.35, rate=11):
    t = tt(d)
    wave = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) + 0.2 * np.sin(6 * np.pi * f * t)
    return wave * decay(d, rate) / 1.65


def add(bus, at, x, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i < 0:
        x, i = x[-i:], 0
    n = min(len(x), bus.shape[0] - i)
    if n <= 0:
        return
    bus[i:i + n, 0] += x[:n] * gain * np.sqrt((1 - pan) / 2) * 1.414
    bus[i:i + n, 1] += x[:n] * gain * np.sqrt((1 + pan) / 2) * 1.414


# ------------------------------------------------------------ sound effects
def sfx(name):
    if name == "thud":
        return sweep(140, 45, 0.3) * decay(0.3, 12) + 0.3 * filt(noise(0.3), "lowpass", 900) * decay(0.3, 40)
    if name == "tick":
        return filt(noise(0.03), "highpass", 2500) * decay(0.03, 180) + 0.5 * sine(1900, 0.03) * decay(0.03, 150)
    if name == "ding":
        return bell(1567.98, 0.8, 5)
    if name == "flutter":
        out = np.zeros(int(1.3 * SR))
        for k in range(26):
            at = 1.25 * (k / 26) ** 0.8
            b = filt(noise(0.05), "bandpass", [1500 + 120 * k, 4500 + 150 * k]) * decay(0.05, 70)
            i = int(at * SR)
            out[i:i + len(b)] += b * (0.35 + 0.025 * k)
        return out
    if name == "suck":
        d = 0.24
        ramp = (tt(d) / d) ** 2.5
        return fade((filt(noise(d), "bandpass", [600, 5000]) + 0.4 * sweep(200, 1400, d)) * ramp, r=0.008)
    if name == "pop":
        return sweep(300, 900, 0.09) * decay(0.09, 30)
    if name == "stamp":
        return (sweep(180, 40, 0.4) * decay(0.4, 9)
                + 0.9 * filt(noise(0.4), "bandpass", [300, 3500]) * decay(0.4, 28))
    if name == "blip":
        return sweep(700, 1300, 0.08) * decay(0.08, 28)
    if name in ("whoosh", "wipe"):
        d = 0.36 if name == "whoosh" else 0.5
        t = tt(d)
        x = noise(d)
        low = filt(x, "bandpass", [250, 1200])
        high = filt(x, "bandpass", [1500, 6500])
        p = t / d
        return (low * (1 - p) + high * p) * np.sin(np.pi * p) ** 2 * 1.6
    if name == "engine":
        d = 1.25
        t = tt(d)
        saw = 2 * ((t * (52 + 9 * t)) % 1) - 1
        x = filt(saw + 0.6 * filt(noise(d), "lowpass", 300), "lowpass", 420)
        return fade(x * (0.8 + 0.2 * np.sin(2 * np.pi * 17 * t)), 0.12, 0.35)
    if name == "zoom":
        return sweep(220, 1100, 0.22) * decay(0.22, 8, 0.05) * 0.8 + 0.5 * sfx("whoosh")[: int(0.22 * SR)]
    if name == "glitch":
        d = 0.075
        x = np.zeros(int(d * SR))
        step = int(0.009 * SR)
        for i in range(0, len(x), step):
            f = rng.choice([180, 420, 900, 1600, 2800, 5200])
            seg = np.sign(np.sin(2 * np.pi * f * tt(0.009)))
            x[i:i + step] = seg[: len(x[i:i + step])] * rng.uniform(0.3, 0.9)
        return fade(0.55 * x + 0.3 * filt(noise(d), "highpass", 3000), 0.001, 0.01)
    if name.startswith("count"):
        scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16]
        return pluck(523.25 * 2 ** (scale[int(name[5:])] / 12), 0.22, 16)
    if name == "flip":
        x = np.zeros(int(0.22 * SR))
        for k, at in enumerate((0.0, 0.09)):
            b = filt(noise(0.09), "bandpass", [1200, 7000]) * decay(0.09, 40, 0.012)
            x[int(at * SR):int(at * SR) + len(b)] += b * (1 - 0.3 * k)
        return x
    if name == "chime":
        x = np.zeros(int(1.3 * SR))
        for k, f in enumerate((1046.5, 1318.5, 1568.0, 2093.0)):
            b = bell(f, 1.0, 4.5)
            x[int(k * 0.085 * SR):int(k * 0.085 * SR) + len(b)] += b * 0.6
        return x
    if name == "slash":
        d = 0.14
        return filt(noise(d), "bandpass", [2500, 9000]) * np.sin(np.pi * tt(d) / d) ** 3 * 1.5
    if name == "sparkle":
        x = np.zeros(int(0.9 * SR))
        for k in range(14):
            b = bell(float(rng.choice([2093, 2637, 3136, 3520, 4186])), 0.3, 14)
            i = int(k * 0.035 * SR)
            x[i:i + len(b)] += b * 0.35
        return x
    if name == "clap":
        x = filt(noise(0.16), "bandpass", [900, 5000]) * decay(0.16, 45)
        return x + 0.6 * sine(1100, 0.16) * decay(0.16, 90)
    if name == "step":
        return sweep(220, 90, 0.08) * decay(0.08, 45) + 0.3 * filt(noise(0.08), "lowpass", 1500) * decay(0.08, 60)
    if name == "stop":
        d = 0.42
        t = tt(d)
        f = 900 * np.exp(-t * 7) + 60
        saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
        return fade(filt(saw, "lowpass", 3000) * (1 - t / d), 0.002, 0.05)
    if name == "riser":
        d = 0.86
        p = tt(d) / d
        x = sweep(160, 1500, d) * 0.4 + filt(noise(d), "bandpass", [800, 7000]) * 0.6
        trem = 0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(6 + 22 * p) / SR)
        return fade(x * p ** 2 * trem, r=0.004)
    if name == "boom":
        d = 1.2
        return (sweep(95, 32, d) * decay(d, 3.2)
                + 0.7 * filt(noise(d), "lowpass", 2200) * decay(d, 11)
                + 0.25 * bell(220, d, 4))
    if name == "crash":
        d = 1.3
        return filt(noise(d), "highpass", 4000) * decay(d, 3.5)
    if name == "bell":
        x = np.zeros(int(1.0 * SR))
        for at, f in ((0.0, 2349.3), (0.14, 1760.0)):
            b = bell(f, 0.8, 6)
            x[int(at * SR):int(at * SR) + len(b)] += b
        return x
    if name == "focus":
        x = np.zeros(int(0.2 * SR))
        b = sine(2400, 0.05) * fade(np.ones(int(0.05 * SR)), 0.004, 0.01)
        x[: len(b)] += b
        x[int(0.09 * SR):int(0.09 * SR) + len(b)] += b
        return x * 0.6
    if name == "shutter":
        x = np.zeros(int(0.2 * SR))
        for at, amp in ((0.0, 1.0), (0.075, 0.8)):
            b = filt(noise(0.035), "bandpass", [1500, 9000]) * decay(0.035, 110)
            x[int(at * SR):int(at * SR) + len(b)] += b * amp * 1.6
        return x
    if name == "key":
        return filt(noise(0.025), "bandpass", [1800, 6000]) * decay(0.025, 200) * rng.uniform(0.6, 1.0)
    if name == "question":
        x = np.zeros(int(0.5 * SR))
        for at, f in ((0.0, 659.3), (0.13, 987.8)):
            b = pluck(f, 0.35, 9)
            x[int(at * SR):int(at * SR) + len(b)] += b
        return x
    raise KeyError(name)


# Peak level (linear) for each effect in the mix.
LEVEL = {
    "thud": 0.5, "tick": 0.12, "ding": 0.2, "flutter": 0.14, "suck": 0.24, "pop": 0.24, "stamp": 0.55,
    "blip": 0.13, "whoosh": 0.3, "wipe": 0.3, "engine": 0.13, "zoom": 0.2, "glitch": 0.17, "flip": 0.22,
    "chime": 0.18, "slash": 0.22, "sparkle": 0.14, "clap": 0.26, "step": 0.18, "stop": 0.16, "riser": 0.15,
    "boom": 0.4, "crash": 0.1, "bell": 0.14, "focus": 0.12, "shutter": 0.42, "key": 0.09, "question": 0.2,
}


# ------------------------------------------------------------ music
BEAT = 60 / 116


def hz(semitones_from_a4):
    return 440 * 2 ** (semitones_from_a4 / 12)


def kick():
    return sweep(130, 45, 0.16) * decay(0.16, 22)


def snare():
    return filt(noise(0.14), "bandpass", [700, 6000]) * decay(0.14, 32) + 0.4 * sine(190, 0.14) * decay(0.14, 35)


def hat(open_=False):
    d = 0.14 if open_ else 0.045
    return filt(noise(d), "highpass", 7500) * decay(d, 22 if open_ else 90)


def jingle():
    d = 0.12
    x = filt(noise(d), "bandpass", [5500, 11000]) * decay(d, 30, 0.006)
    return x + 0.25 * sine(6200, d) * decay(d, 40) + 0.2 * sine(7900, d) * decay(d, 45)


def pad(freqs, d):
    t = tt(d)
    x = 0
    for f in freqs:
        for detune in (0.997, 1.0, 1.004):
            x = x + np.sin(2 * np.pi * f * detune * t) + 0.25 * np.sin(4 * np.pi * f * detune * t)
    return fade(x / (len(freqs) * 3.2), 0.06, 0.12)


def bass(f, d):
    t = tt(d)
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t)
    return fade(x * np.exp(-t * 4), 0.004, 0.02)


def section(bus, a, b, mood):
    """Write one section; its bar grid starts at `a`, so each cut lands on a downbeat."""
    eighth = BEAT / 2
    steps = int(np.ceil((b - a) / eighth))
    local = np.zeros((int((b - a) * SR) + SR, 2))
    for i in range(steps):
        t, beat, bar = i * eighth, i // 2, i // 8
        off = i % 2 == 1
        if mood == "tense":
            if not off:
                add(local, t, kick(), 0.5)
            add(local, t, hat(), 0.09 if off else 0.05, 0.25)
            root = [-36, -36, -40, -38][bar % 4]
            add(local, t, bass(hz(root + (12 if i % 8 == 6 else 0)), eighth * 0.95), 0.34)
            for k in range(2):
                note = [-12, -9, -5, -9, -12, -9, -4, -5][(i * 2 + k) % 8]
                add(local, t + k * eighth / 2, pluck(hz(note), 0.16, 24), 0.07, -0.35 if k else 0.35)
        elif mood == "warm":
            chord = [[-9, -5, -2], [-12, -9, -5], [-16, -12, -9], [-14, -10, -7]][beat // 2 % 4]
            if i % 4 == 0:
                add(local, t, pad([hz(n) for n in chord], BEAT * 2), 0.3)
                add(local, t, bass(hz(chord[0] - 24), BEAT * 1.6), 0.26)
            add(local, t, jingle(), 0.1 if off else 0.16, 0.3)
            melody = [7, None, 10, 15, 14, None, 12, 10, 7, None, 8, 12, 10, None, 5, None]
            note = melody[i % 16]
            if note is not None:
                add(local, t, bell(hz(note), 0.6, 7), 0.13, -0.25)
        elif mood == "sparse":
            if i % 8 == 0:
                add(local, t, pad([hz(-24), hz(-17)], BEAT * 4), 0.28)
            if not off:
                add(local, t, sfx("tick"), 0.12 if beat % 2 else 0.18)
        elif mood == "hit":
            if i == 0:
                add(local, t, pad([hz(-19), hz(-12), hz(-7), hz(-4)], 0.9), 0.3)
            if not off:
                add(local, t, kick() if beat % 2 == 0 else snare(), 0.45)
            add(local, t, hat(off), 0.08, 0.25)
            add(local, t, bass(hz(-31 + (12 if off else 0)), eighth * 0.9), 0.3)
        elif mood == "bright":
            chord = [[-14, -10, -7], [-9, -5, -2], [-7, -3, 0], [-9, -5, -2]][beat // 2 % 4]
            if i % 4 == 0:
                add(local, t, kick(), 0.5)
            if i % 4 == 2:
                add(local, t, snare(), 0.24)
            add(local, t, hat(), 0.07 if off else 0.04, -0.3)
            add(local, t, jingle(), 0.05, 0.4)
            if i % 8 in (0, 3, 5, 6):
                for k, n in enumerate(chord):
                    add(local, t, pluck(hz(n + 12), 0.3, 13), 0.09, (k - 1) * 0.35)
            add(local, t, bass(hz(chord[0] - 24 + (7 if off else 0)), eighth * 0.85), 0.26)
    n = int((b - a) * SR)
    tail = int(0.04 * SR)
    local[n - tail:n] *= np.linspace(1, 0, tail)[:, None]
    i = int(a * SR)
    m = min(n, bus.shape[0] - i)
    bus[i:i + m] += local[:m]


# ------------------------------------------------------------ mix
def voice_track():
    bus = np.zeros(N)
    for v in EV["voice"]:
        x, sr = sf.read(ROOT / "audio" / "voice" / v["file"], dtype="float64")
        x = resample_poly(x, SR, sr)
        i = int(round(v["start"] * SR))
        n = min(len(x), N - i)
        bus[i:i + n] += x[:n]
    bus = filt(bus, "highpass", 75)
    # presence lift, then gentle compression so quiet syllables stay up
    bus = bus + 0.22 * filt(bus, "bandpass", [2200, 5500])
    level = np.sqrt(uniform_filter1d(bus ** 2, int(0.012 * SR)) + 1e-9)
    target = np.percentile(level[level > 0.02], 70)
    gain = np.where(level > target, (target / level) ** 0.45, 1.0)
    gain = uniform_filter1d(gain, int(0.01 * SR))
    bus = bus * gain
    return bus * (0.78 / np.max(np.abs(bus)))


def follower(x, attack=0.012, release=0.22):
    level = uniform_filter1d(np.abs(x), int(attack * SR))
    k = np.exp(-1 / (release * SR))
    # peak-hold with exponential release
    out = np.empty_like(level)
    prev = 0.0
    for i, v in enumerate(level):
        prev = v if v > prev * k else prev * k
        out[i] = prev
    return out


def room(bus, seconds=0.7, wet=0.16):
    ir_t = tt(seconds)
    out = bus.copy()
    for c in range(2):
        ir = filt(noise(seconds), "lowpass", 6000) * np.exp(-ir_t * 7)
        ir[: int(0.012 * SR)] = 0
        ir /= np.sqrt(np.sum(ir ** 2))
        out[:, c] += wet * fftconvolve(bus[:, c], ir)[: len(bus)]
    return out


def limit(x, ceiling):
    peak = np.max(np.abs(x), axis=1)
    need = np.minimum(1.0, ceiling / np.maximum(peak, 1e-9))
    window = int(0.004 * SR)
    gain = minimum_filter1d(need, window * 2)
    gain = uniform_filter1d(gain, window)
    return x * gain[:, None]


def true_peak_db(x):
    return 20 * np.log10(max(np.max(np.abs(resample_poly(x[:, c], 4, 1))) for c in range(2)))


def main():
    voice = voice_track()
    env = np.clip(follower(voice) / 0.06, 0, 1)

    music = np.zeros((N, 2))
    for m in EV["music"]:
        section(music, m["from"], min(m["to"], EV["duration"]), m["mood"])
    music = room(music, 0.5, 0.1) * (1 - 0.72 * env)[:, None] * 0.45
    # a touch quieter at the very end so the loop back to the start is clean
    end = int(0.25 * SR)
    music[-end:] *= np.linspace(1, 0.15, end)[:, None]

    effects = np.zeros((N, 2))
    for e in EV["sfx"]:
        x = sfx(e["name"])
        level = LEVEL.get(e["name"], 0.2) * e["gain"]
        add(effects, e["t"], x / np.max(np.abs(x)), level, float(rng.uniform(-0.2, 0.2)))
    effects = room(effects, 0.8, 0.14) * (1 - 0.45 * env)[:, None]

    for name, stem in (("music", music), ("effects", effects)):
        sf.write(ROOT / "build" / f"stem-{name}.wav", stem, SR)
    bed = music + effects
    speaking = env > 0.6
    margins = []
    for v in EV["voice"]:
        i, j = int(v["start"] * SR), int((v["start"] + sf.info(ROOT / "audio" / "voice" / v["file"]).duration) * SR)
        sel = speaking[i:j]
        margins.append(10 * np.log10(np.mean(voice[i:j][sel] ** 2) / np.mean(bed[i:j][sel] ** 2)))
    print("voice above music+effects, per line (dB):", " ".join(f"{m:.1f}" for m in margins))
    mix = bed + np.stack([voice, voice], axis=1)
    mix = np.stack([filt(mix[:, c], "highpass", 30) for c in range(2)], axis=1)
    meter = pyloudnorm.Meter(SR)
    out = mix
    for _ in range(3):
        out = limit(out * 10 ** ((-14 - meter.integrated_loudness(out)) / 20), 10 ** (-1.6 / 20))
    tp = true_peak_db(out)
    if tp > -1.1:
        out *= 10 ** ((-1.1 - tp) / 20)
    out[-int(0.008 * SR):] *= np.linspace(1, 0, int(0.008 * SR))[:, None]
    sf.write(ROOT / "build" / "audio.wav", out, SR, subtype="PCM_24")
    sf.write(ROOT / "build" / "voice-only.wav", voice, SR)
    print(f"audio: {len(out) / SR:.2f}s  {meter.integrated_loudness(out):.1f} LUFS  true peak {true_peak_db(out):.1f} dBTP")


if __name__ == "__main__":
    main()
