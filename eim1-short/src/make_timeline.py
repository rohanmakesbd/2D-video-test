"""Build the timeline that both the renderer and the audio mixer read.

Word times are relative to each voice file (measured with Whisper-small word timestamps and
checked against the pauses in the waveform). The global time of a word is its file time plus
the line's start offset, so subtitles, visual cues and sound effects stay locked to the voice.

Writes build/timeline.json and output/subtitles.srt
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DURATION = 19.3

LINES = {
    "l1": [("চিপের", .05, .42), ("কাজ", .42, .66), ("করতে", .66, 1.02), ("গিয়ে", 1.02, 1.42),
           ("AI", 1.42, 1.82), ("বানাল", 1.82, 2.24), ("বিয়ের", 2.24, 2.78), ("জগৎ!", 2.78, 3.36)],
    "l2": [("OpenAI-এর", .05, .76), ("পরীক্ষায়,", .76, 1.48), ("চিপ", 1.85, 2.12), ("নিয়ে", 2.12, 2.38),
           ("কাজের", 2.38, 2.74), ("সময়", 2.74, 3.28), ("এজেন্টরা", 3.28, 3.82), ("গান-কবিতা", 3.82, 4.54),
           ("লিখতে", 4.54, 4.80), ("শুরু", 4.80, 5.06), ("করে।", 5.06, 5.35)],
    "l3": [("মার্কেটিং", .02, .68), ("শিক্ষা?", .68, 1.14), ("কঠিন", 1.65, 2.00), ("বিষয়কে", 2.00, 2.52),
           ("গল্পে", 2.52, 3.04), ("বলুন,", 3.04, 3.30), ("যেন", 3.63, 3.92), ("মানুষ", 3.92, 4.28),
           ("মনে", 4.28, 4.70), ("রাখে!", 4.70, 5.05)],
    "l4": [("আপনার", .02, .42), ("পণ্যকে", .42, 1.10), ("কোন", 1.10, 1.42), ("গল্পে", 1.42, 1.78),
           ("বোঝাবেন?", 1.78, 2.37)],
}

# subtitle chunks: (first word, last word) per line, and the words to highlight
CHUNKS = {
    "l1": [(0, 3), (4, 5), (6, 7)],
    "l2": [(0, 1), (2, 5), (6, 7), (8, 10)],
    "l3": [(0, 1), (2, 5), (6, 9)],
    "l4": [(0, 1), (2, 4)],
}
HIGHLIGHT = {"AI", "বিয়ের", "জগৎ!", "গান-কবিতা", "গল্পে", "মনে", "রাখে!"}

FILES = {"l1": "1ST", "l2": "2ST", "l3": "3RD", "l4": "4RTH"}
STARTS = {"l1": 0.12, "l2": 3.70, "l3": 9.38, "l4": 15.15}


def build():
    words, vo, subs = {}, [], []
    for key in ("l1", "l2", "l3", "l4"):
        base = STARTS[key]
        words[key] = [{"w": w, "t0": round(base + a, 3), "t1": round(base + b, 3)} for w, a, b in LINES[key]]
        vo.append({"file": f"audio/source/{FILES[key]}.mp3", "start": base, "line": key})
        spans = CHUNKS[key]
        for i, (a, b) in enumerate(spans):
            t0 = max(0.0, words[key][a]["t0"] - 0.06)
            t1 = words[key][spans[i + 1][0]]["t0"] - 0.06 if i + 1 < len(spans) else words[key][b]["t1"] + 0.35
            chunk = words[key][a : b + 1]
            subs.append({"t0": round(t0, 3), "t1": round(t1, 3), "text": " ".join(w["w"] for w in chunk),
                         "words": chunk, "hl": [w["w"] for w in chunk if w["w"] in HIGHLIGHT]})
    # a subtitle must leave the screen before the next one arrives
    for a, b in zip(subs, subs[1:]):
        a["t1"] = round(min(a["t1"], b["t0"]), 3)

    def w(line, i, key="t0"):
        return words[line][i][key]

    gaan = w("l2", 7)
    cues = {
        "ai": w("l1", 4), "wedding": round(w("l1", 6) - 0.12, 3),
        "chip": w("l2", 2), "gaan": gaan, "kobita": round(gaan + 0.34, 3), "biye": round(w("l2", -1) - 0.30, 3),
        "card": w("l3", 0), "feat1": round(w("l3", 0) + 0.34, 3), "feat2": round(w("l3", 0) + 0.62, 3),
        "feat3": round(w("l3", 0) + 0.90, 3), "price": round(w("l3", 0) + 1.18, 3),
        "powercut": w("l3", 2), "lampon": w("l3", 4), "story": w("l3", 5),
        "memory": w("l3", 8), "pin": w("l3", 9),
        "toPhone": 14.72, "swap": w("l4", 1), "bubble": w("l4", 2), "question": round(w("l4", 4, "t1") - 0.1, 3),
        "comment": round(w("l4", 4, "t1") + 0.22, 3), "bot": 18.35,
    }
    tl = {"duration": DURATION,
          "scenes": {"s1": [0, 3.56], "s2": [3.56, 9.22], "s3": [9.22, 14.72], "s4": [14.72, DURATION]},
          "vo": vo, "words": words, "subs": subs, "cues": cues}
    (ROOT / "build").mkdir(exist_ok=True)
    (ROOT / "build/timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1))
    (ROOT / "output").mkdir(exist_ok=True)
    (ROOT / "output/subtitles.srt").write_text(srt(subs), encoding="utf-8")
    return tl


def stamp(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def srt(subs):
    return "".join(f"{i}\n{stamp(s['t0'])} --> {stamp(s['t1'])}\n{s['text']}\n\n" for i, s in enumerate(subs, 1))


if __name__ == "__main__":
    tl = build()
    print("cues:", tl["cues"])
    for sub in tl["subs"]:
        print(f"  {sub['t0']:6.2f}-{sub['t1']:6.2f} {sub['text']}")
