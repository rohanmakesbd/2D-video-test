"""Turns the recorded narration take into the files the timeline expects.

The take is one continuous read of the six script lines.  This script finds
where each line begins and ends (the long silences between them), cuts one WAV
per line into audio/voice/, and writes audio/voice/timing.json with the start of
every spoken word.

No speech recogniser is used: the line boundaries come from the silences, and
the words inside a line are placed by counting syllables (written script) against
the syllable onsets actually detected in the audio, so a line that is read faster
in the middle still keeps its captions on the voice.

    python3 src/voice.py [take.wav]      (default: newest file in audio/source)
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import find_peaks

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "audio" / "voice"

# The narration, exactly as recorded (one entry per line), with the spoken
# syllable count of every word (hand counted: Google/Whisper checks are not
# available offline, and an orthographic count over-reads words like
# "অপশনগুলো").  The counts only set the relative length of the words in a line.
SCRIPT = [
    [("এআই-এর", 4), ("ভুলে", 2), ("বিজ্ঞাপনে", 4), ("দুই", 2), ("সেট", 1), ("হ্যান্ডেল!", 2)],
    [("আমেরিকার", 4), ("একটা", 2), ("দোকান", 2), ("বলছে,", 2), ("ছবিটা", 3),
     ("বদলেছে", 4), ("মেটার", 2), ("টুল!", 1)],
    [("বুস্টে", 2), ("অ্যাডভান্টেজ", 3), ("প্লাস", 1), ("ক্রিয়েটিভ", 3), ("চালু", 2),
     ("থাকলে,", 2), ("এআই", 3), ("ছবি-লেখা", 4), ("বদলাতে", 4), ("পারে!", 2)],
    [("ভুল", 1), ("গেলে...", 2), ("দায়", 1), ("কিন্তু", 2), ("আপনার!", 3)],
    [("যে", 1), ("বদল", 2), ("চান", 1), ("না,", 1), ("বন্ধ", 2), ("করুন।", 2),
     ("প্রিভিউটা", 3), ("দেখে", 2), ("নিন।", 1)],
    [("আচ্ছা,", 2), ("এই", 2), ("অপশনগুলো", 4), ("কখনো", 3), ("খেয়াল", 2), ("করেছেন?", 3)],
]

PRE, TAIL = 0.04, 0.09  # kept around the speech of each line

# Where each line sits in a take, when it has been listened to once.  The
# automatic split is the fallback for a new recording; for the take of
# 23 Dec 2026 these are the confirmed spans (the pauses are 0.55 s, 0.59 s,
# 0.91 s, 0.62 s and 0.55 s wide, and each one lands on a full stop or a comma).
TAKE_SPANS = {
    "take-1223-2224.wav": [
        (0.00, 2.68), (3.23, 6.49), (7.08, 12.12),
        (13.03, 15.40), (16.02, 19.20), (19.75, 22.08),
    ],
}

def envelope_db(x, sr, hop=0.005, win=0.030):
    h, w = int(hop * sr), int(win * sr)
    n = max(0, (len(x) - w) // h)
    idx = np.arange(w)[None, :] + h * np.arange(n)[:, None]
    rms = np.sqrt((x[idx] ** 2).mean(1) + 1e-12)
    return 20 * np.log10(rms), np.arange(n) * hop


def voiced_mask(x, sr, db):
    """Speech = loud enough *and* periodic (breaths are loud but noisy)."""
    win, hop = int(0.030 * sr), int(0.005 * sr)
    n = len(db)
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    idx = np.clip(idx, 0, len(x) - 1)
    fr = x[idx] * np.hanning(win)
    spec = np.fft.rfft(fr, n=2048, axis=1)
    ac = np.fft.irfft(spec * np.conj(spec), n=2048, axis=1)[:, :1200]
    ac = ac / (ac[:, :1] + 1e-12)
    lo, hi = int(sr / 500), int(sr / 60)
    return (ac[:, lo:hi].max(1) > 0.5) & (db > db.max() - 40)


def speech_segments(mask, t, min_len=0.08, join=0.08):
    runs, i, n = [], 0, len(mask)
    while i < n:
        if mask[i]:
            j = i
            while j < n and mask[j]:
                j += 1
            runs.append([t[i], t[min(j, n - 1)] + 0.03])
            i = j
        else:
            i += 1
    merged = []
    for a, b in runs:
        if merged and a - merged[-1][1] < join:
            merged[-1][1] = b
        else:
            merged.append([a, b])
    return [s for s in merged if s[1] - s[0] >= min_len]


def break_points(line):
    """Cumulative syllables up to each place the script has punctuation."""
    out, cum = [], 0
    for word, n in line:
        cum += n
        if word[-1] in ",।!?….":
            out.append(cum)
    return out


def pause_fit(line, syl_of_line, nuclei, pauses, ratio):
    """How well the long pauses inside a line line up with its punctuation: a
    long pause sits where the script has a comma or a full stop, and the number
    of syllables spoken before it must match the number of onsets heard."""
    breaks = break_points(line)
    long_pauses = [p for p in pauses if p[1] - p[0] >= 0.40]
    if not long_pauses:
        return 0.0
    cost = 1.0 * max(0, len(long_pauses) - len(breaks))
    for a, b in long_pauses:
        heard = int(((nuclei >= a - 0.25) & (nuclei <= b + 0.05)).sum() + ((nuclei > min(p[0] for p in pauses)) & (nuclei < a)).sum())
        # onsets heard before this pause, counted from the line start
        cost += 0.15 * min(abs(heard - c * ratio) for c in breaks)
    return cost


def split_lines(segs, syl, nuclei, pauses, verbose=True):
    """Find where each script line starts and ends: five of the silences between
    speech runs.  A line is a stretch of speech, so the tie-breaker is the count
    of syllable onsets in it against the syllables the line really has; longer
    silences are preferred when two choices are equally consistent."""
    import itertools
    import statistics

    sil = [[segs[k][1], segs[k + 1][0]] for k in range(len(segs) - 1)
           if segs[k + 1][0] - segs[k][1] >= 0.18]
    if len(sil) < len(SCRIPT) - 1:
        raise SystemExit(f"only {len(sil) + 1} speech groups found, expected {len(SCRIPT)}")
    best = None
    for combo in itertools.combinations(range(len(sil)), len(SCRIPT) - 1):
        starts = [segs[0][0]] + [sil[k][1] for k in combo]
        ends = [sil[k][0] for k in combo] + [segs[-1][1]]
        if any(e - s < 0.7 for s, e in zip(starts, ends)):
            continue
        found = [int(((nuclei >= s - 0.02) & (nuclei <= e + 0.02)).sum())
                 for s, e in zip(starts, ends)]
        ratios = [found[i] / syl[i] for i in range(len(SCRIPT))]
        if min(ratios) < 0.6 or max(ratios) > 1.7:
            continue
        ratio = sum(found) / sum(syl)
        inner = [p for p in pauses if starts[0] < p[0] and p[1] < ends[-1]]
        cost = 0.0
        for i in range(len(SCRIPT)):
            mine = [p for p in inner if starts[i] <= p[0] and p[1] <= ends[i]]
            if not mine:
                continue
            breaks = break_points(SCRIPT[i])
            if not breaks:
                cost += 1.0 * len(mine)
                continue
            cost += 1.0 * max(0, len([p for p in mine if p[1] - p[0] >= 0.40]) - len(breaks))
            for a, b in mine:
                if b - a < 0.40:
                    continue
                heard = int(((nuclei >= starts[i]) & (nuclei <= a)).sum())
                cost += 0.15 * min(abs(heard - c * ratio) for c in breaks)
        score = statistics.pstdev(ratios) + cost - 0.15 * sum(sil[k][1] - sil[k][0] for k in combo)
        if best is None or score < best[0]:
            best = (score, starts, ends, ratios)
    if best is None:
        raise SystemExit("no line split fits the script; check the take")
    if verbose:
        print("silences:", " ".join(f"{a:.2f}-{b:.2f}" for a, b in sil))
    return best[1], best[2], best[3]


def warp(nuclei, weights, start, end, pauses=()):
    """Word boundaries: cumulative syllable weight mapped through the detected
    syllable onsets, so the local speaking rate is followed.  A boundary that
    falls in (or just before) a pause is moved to the far side of it, which is
    where the next word actually starts."""
    total = sum(weights)
    m = len(nuclei)
    out = [start]
    cum = 0
    for w in weights[:-1]:
        cum += w
        p = cum / total * m
        i = min(int(p), m - 1)
        if i + 1 < m:
            out.append(nuclei[i] + (nuclei[i + 1] - nuclei[i]) * (p - i))
        else:
            out.append(nuclei[i] + (end - nuclei[i]) * (p - i))
    out.append(end)
    inner = out[1:-1]
    out[1:-1] = [max(a + 0.05, b - 0.03) if a - 0.10 <= t <= b else t
                 for t in inner
                 for a, b in [next(((a, b) for a, b in pauses if a - 0.10 <= t <= b), (t, t))]]
    for i in range(1, len(out)):
        if out[i] - out[i - 1] < 0.05:
            out[i] = out[i - 1] + 0.05
    return [min(v, end) for v in out]


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if src is None:
        takes = sorted((ROOT / "audio" / "source").glob("*.wav"), key=lambda p: p.stat().st_mtime)
        if not takes:
            raise SystemExit("no take in audio/source")
        src = takes[-1]
    x, sr = sf.read(src, dtype="float64")
    if x.ndim > 1:
        x = x.mean(1)
    print(f"take: {src.relative_to(ROOT)}  {len(x) / sr:.2f} s  {sr} Hz")

    db, t = envelope_db(x, sr)
    segs = speech_segments(voiced_mask(x, sr, db), t)
    syl = [sum(n for _, n in line) for line in SCRIPT]

    # syllable onsets over the whole take
    env = np.sqrt(np.convolve(x ** 2, np.ones(int(0.02 * sr)) / int(0.02 * sr), "same"))
    peaks, _ = find_peaks(env, distance=int(0.085 * sr), prominence=0.012 * env.max(),
                          height=0.05 * env.max())
    nuc_all = peaks / sr

    pauses = [[segs[k][1], segs[k + 1][0]] for k in range(len(segs) - 1)
              if segs[k + 1][0] - segs[k][1] >= 0.14]
    known = TAKE_SPANS.get(src.name) if "--auto" not in sys.argv else None
    if known:
        starts, ends, rates = [k[0] for k in known], [k[1] for k in known], [0.0] * len(known)
        print("line spans: confirmed for this take")
    else:
        starts, ends, rates = split_lines(segs, syl, nuc_all, pauses)

    OUT.mkdir(parents=True, exist_ok=True)
    lines, gaps = [], []
    for i, line in enumerate(SCRIPT):
        words = [w for w, _ in line]
        weights = [n for _, n in line]
        a, b = starts[i], ends[i]
        nuc = nuc_all[(nuc_all >= a - 0.02) & (nuc_all <= b + 0.02)]
        if len(nuc) < 3:
            raise SystemExit(f"line {i + 1}: only {len(nuc)} syllable onsets found")
        edges = warp(nuc, weights, a, b, pauses)
        cut_a, cut_b = max(0.0, a - PRE), min(len(x) / sr, b + TAIL)
        name = f"line{i + 1}.wav"
        sf.write(OUT / name, x[int(cut_a * sr):int(cut_b * sr)], sr, subtype="PCM_16")
        lines.append({
            "file": name,
            "duration": round(cut_b - cut_a, 3),
            "words": [{"text": w,
                       "start": round(edges[k] - cut_a, 3),
                       "end": round(edges[k + 1] - cut_a, 3)}
                      for k, w in enumerate(words)],
        })
        print(f"line {i + 1}: {b - a:5.2f} s  {len(nuc):2d} onsets for {syl[i]:2d} syllables"
              f"  ({(len(nuc) / syl[i]):.2f}×)  \"{' '.join(words)[:34]}\"")
        if i:
            silence = a - ends[i - 1]
            gaps.append(round(float(np.clip(silence * 0.45, 0.18, 0.30)), 2))

    timing = {
        "source": str(src.relative_to(ROOT)),
        "lines": lines,
        "gaps": gaps,
    }
    (OUT / "timing.json").write_text(json.dumps(timing, ensure_ascii=False, indent=1))
    total = sum(l["duration"] for l in lines) + sum(gaps)
    print(f"wrote audio/voice/timing.json  ({len(lines)} lines, {total:.2f} s + lead/tail)")


if __name__ == "__main__":
    main()
