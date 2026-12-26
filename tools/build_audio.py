#!/usr/bin/env python3
"""Cut the AI Studio take into 6 lines, shorten the long TTS pauses, and write
audio/voice-cut.wav plus video/timeline.json (exact line in/out times)."""
import wave, array, json

SRC = 'audio/raw.wav'
OUT = 'audio/voice-cut.wav'
TL = 'video/timeline.json'

# sentence windows measured from the take (seconds), with the pause to keep after each
LINES = [
    ([(0.01, 0.92), (1.14, 1.76), (2.46, 4.22)], [0.20, 0.30]),          # 1 hook
    ([(5.42, 6.58), (6.76, 7.84), (8.43, 8.86), (9.32, 9.87), (10.18, 10.45)],
     [0.16, 0.24, 0.22, 0.20]),                                          # 2 three rules
    ([(11.51, 13.22), (13.94, 15.06), (15.51, 16.06)], [0.28, 0.28]),    # 3 prompt + answer
    ([(17.32, 18.18), (18.34, 19.50), (20.18, 21.75)], [0.14, 0.28]),    # 4 five templates
    ([(22.78, 25.96)], []),                                              # 5 warning
    ([(26.89, 29.00), (29.62, 30.20)], [0.30]),                          # 6 CTA
]
LINE_GAP = 0.22
LEAD = 0.12
TAIL = 0.40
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
gain = 0.891 * 32767 / peak
scaled = array.array('h', (max(-32767, min(32767, int(x * gain))) for x in out))

o = wave.open(OUT, 'wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr)
o.writeframes(scaled.tobytes()); o.close()

total = len(scaled) / sr
json.dump({'duration': round(total, 3), 'lines': timing, 'sr': sr}, open(TL, 'w'), indent=1)
for t in timing:
    print(f"line {t['i']}: {t['start']:6.2f} → {t['end']:6.2f}   ({t['end']-t['start']:.2f}s)")
print('total', round(total, 3), 's  (raw was', round(n / sr, 2), 's)')
