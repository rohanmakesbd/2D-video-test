#!/usr/bin/env python3
"""Cut the AI Studio take into 6 lines, tighten the long TTS pauses, and write
audio/voice-cut.wav plus video/timeline.json (exact line in/out times)."""
import wave, array, json, os

SRC = 'audio/chatgpt-voice.wav'
OUT = 'audio/voice-cut.wav'
TL = 'video/timeline.json'

# speech windows measured from the take (seconds)
LINES = [
    # (segments, gaps between them)
    ([(0.08, 1.17), (1.76, 3.29), (3.64, 4.42)], [0.26, 0.22]),
    ([(5.45, 7.37), (8.39, 9.71), (10.52, 12.26)], [0.30, 0.34]),
    ([(13.44, 16.27)], []),
    ([(17.13, 18.32), (18.98, 21.03)], [0.30]),
    ([(22.35, 25.27), (25.90, 26.98)], [0.36]),
    ([(27.57, 28.27), (29.34, 30.61), (31.36, 31.85)], [0.38, 0.26]),
]
LINE_GAP = 0.24
LEAD = 0.12
TAIL = 0.35
PAD = 0.02

w = wave.open(SRC)
n, sr, ch, sw = w.getnframes(), w.getframerate(), w.getnchannels(), w.getsampwidth()
assert ch == 1 and sw == 2, (ch, sw, 'expect mono 16-bit')
a = array.array('h'); a.frombytes(w.readframes(n))

def sil(sec):
    return array.array('h', bytes(int(sr * sec) * 2))

out = sil(LEAD)
timing = []
for i, (segs, gaps) in enumerate(LINES):
    line_start = len(out) / sr
    for j, (s, e) in enumerate(segs):
        out.extend(a[int((s - PAD) * sr):int((e + PAD) * sr)])
        if j < len(gaps):
            out.extend(sil(gaps[j]))
        elif i < len(LINES) - 1:
            out.extend(sil(LINE_GAP))
    timing.append({'i': i + 1, 'start': round(line_start, 3), 'end': round(len(out) / sr, 3)})
out.extend(sil(TAIL))

peak = max(abs(x) for x in out)
gain = 0.891 * 32767 / peak  # about -1 dBFS
print('peak before', peak, 'gain', round(gain, 4))
scaled = array.array('h', (max(-32767, min(32767, int(x * gain))) for x in out))

o = wave.open(OUT, 'wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr)
o.writeframes(scaled.tobytes()); o.close()

total = len(scaled) / sr
json.dump({'duration': round(total, 3), 'lines': timing, 'sr': sr}, open(TL, 'w'), indent=1)
for t in timing:
    print(f"line {t['i']}: {t['start']:6.2f} → {t['end']:6.2f}   ({t['end']-t['start']:.2f}s)")
print('total', round(total, 3), 's')
