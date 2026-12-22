"""Storyboard sheet for the "কাজ দিল চিপের, AI করল বিয়ে!" Short.

Bengali needs real shaping, so HarfBuzz shapes each run and FreeType draws the glyphs
(the same method the 100-taka Short used). Fonts: Hind Siliguri (OFL), read from the
directory given as the first argument, e.g. after
    git show origin/arena/3b0dfd27-2d-video-test:motion_graphics_poc/assets/HindSiliguri-Bold.ttf

Usage: python make_storyboard.py FONT_DIR OUT.png
"""
import math
import sys
from functools import lru_cache
from pathlib import Path

import freetype
import numpy as np
import uharfbuzz as hb
from PIL import Image, ImageDraw

FONT_DIR = Path(sys.argv[1])
OUT = Path(sys.argv[2])
S = 2  # supersampling factor

BG = (10, 18, 34)
PANEL = (24, 36, 60)
WHITE = (245, 247, 250)
MUTED = (150, 165, 188)
YELLOW = (255, 205, 70)
CYAN = (90, 210, 232)
LIME = (140, 225, 120)
RED = (236, 72, 72)
PINK = (240, 112, 168)
ORANGE = (255, 148, 56)
PAGE = (238, 240, 245)
INK = (18, 26, 40)
GREEN_D = (22, 120, 70)
BLUE_D = (38, 82, 160)
GREY_D = (96, 108, 128)

DIGITS = "০১২৩৪৫৬৭৮৯"


# ---------------------------------------------------------------- text
class Face:
    def __init__(self, path):
        data = path.read_bytes()
        self.hb_face = hb.Face(data)
        self.hb_font = hb.Font(self.hb_face)
        self.upem = self.hb_face.upem
        self.ft = freetype.Face(str(path))


FACES = {
    "bold": Face(FONT_DIR / "HindSiliguri-Bold.ttf"),
    "semi": Face(FONT_DIR / "HindSiliguri-SemiBold.ttf"),
}


def split_runs(text, weight):
    """Split into (text, script, weight) runs. Bengali digits are always Bold."""
    runs = []
    for ch in text:
        o = ord(ch)
        if 0x0980 <= o <= 0x09FF or ch in "\u200c\u200d\u0964\u0965":
            script = "Beng"
        elif ch.isascii() and ch.isalpha():
            script = "Latn"
        else:
            script = None
        w = "bold" if ch in DIGITS else weight
        if runs and (script is None or runs[-1][1] in (None, script)) and runs[-1][2] == w:
            runs[-1][0] += ch
            runs[-1][1] = runs[-1][1] or script
        else:
            runs.append([ch, script, w])
    return runs


@lru_cache(maxsize=4096)
def line_mask(text, size, weight):
    """Return (mask, advance, pad_x, pad_top) for one line at `size` pixels."""
    pad_x, pad_top = int(size * 0.25), int(size * 0.35)
    baseline = pad_top + int(size * 0.95)
    height = pad_top + int(size * 1.6)
    pen = float(pad_x)
    glyphs = []
    for run, script, w in split_runs(text, weight):
        face = FACES[w]
        face.ft.set_pixel_sizes(0, size)
        scale = size / face.upem
        buf = hb.Buffer()
        buf.add_str(run)
        buf.direction = "ltr"
        buf.script = script or "Latn"
        buf.language = "bn" if script == "Beng" else "en"
        hb.shape(face.hb_font, buf, {})
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
            if info.codepoint == 0:
                raise ValueError(f"missing glyph in {run!r}")
            face.ft.load_glyph(info.codepoint, freetype.FT_LOAD_RENDER)
            g = face.ft.glyph
            bm = g.bitmap
            if bm.width and bm.rows:
                arr = np.array(bm.buffer, dtype=np.uint8).reshape(bm.rows, bm.pitch)[:, : bm.width]
                x = int(round(pen + pos.x_offset * scale + g.bitmap_left))
                y = int(round(baseline - pos.y_offset * scale - g.bitmap_top))
                glyphs.append((arr, x, y))
            pen += pos.x_advance * scale
    width = int(pen + pad_x) + 2
    canvas = np.zeros((height, width), np.uint16)
    for arr, x, y in glyphs:
        x0, y0 = max(x, 0), max(y, 0)
        x1, y1 = min(x + arr.shape[1], width), min(y + arr.shape[0], height)
        if x1 > x0 and y1 > y0:
            canvas[y0:y1, x0:x1] += arr[y0 - y : y1 - y, x0 - x : x1 - x]
    mask = Image.fromarray(np.minimum(canvas, 255).astype(np.uint8), "L")
    return mask, pen - pad_x, pad_x, pad_top


def text_w(text, size, weight="bold"):
    return line_mask(text, int(size * S), weight)[1] / S


def wrap(text, size, weight, max_w):
    lines = []
    for para in text.split("\n"):
        cur = ""
        for word in para.split(" "):
            trial = f"{cur} {word}".strip()
            if cur and text_w(trial, size, weight) > max_w:
                lines.append(cur)
                cur = word
            else:
                cur = trial
        lines.append(cur)
    return lines


# ---------------------------------------------------------------- canvas
class Canvas:
    def __init__(self, w, h, bg):
        self.w, self.h = w, h
        self.img = Image.new("RGB", (w * S, h * S), bg)
        self.d = ImageDraw.Draw(self.img, "RGBA")

    @staticmethod
    def _sc(seq):
        return [v * S for v in seq]

    def rect(self, box, r=0, fill=None, outline=None, width=1):
        self.d.rounded_rectangle(self._sc(box), radius=r * S, fill=fill, outline=outline, width=int(width * S))

    def ellipse(self, box, fill=None, outline=None, width=1):
        self.d.ellipse(self._sc(box), fill=fill, outline=outline, width=int(width * S))

    def line(self, pts, fill, width=1):
        self.d.line([(x * S, y * S) for x, y in pts], fill=fill, width=int(width * S), joint="curve")

    def poly(self, pts, fill=None, outline=None):
        self.d.polygon([(x * S, y * S) for x, y in pts], fill=fill, outline=outline)

    def arc(self, box, start, end, fill, width):
        self.d.arc(self._sc(box), start, end, fill=fill, width=int(width * S))

    def line_text(self, x, y, text, size, color, weight="bold"):
        """Draw one line with its line box top-left at (x, y). Baseline is y + 0.95*size."""
        mask, _adv, pad_x, pad_top = line_mask(text, int(size * S), weight)
        px, py = int(x * S) - pad_x, int(y * S) - pad_top
        self.img.paste(color, (px, py, px + mask.width, py + mask.height), mask)

    def text(self, x, y, text, size, color, weight="bold", align="left", max_w=None, lh=1.38):
        lines = wrap(text, size, weight, max_w) if max_w else text.split("\n")
        for i, ln in enumerate(lines):
            lx = x
            if align == "center":
                lx = x - text_w(ln, size, weight) / 2
            elif align == "right":
                lx = x - text_w(ln, size, weight)
            self.line_text(lx, y + i * size * lh, ln, size, color, weight)
        return len(lines) * size * lh

    def paste(self, other, x, y):
        self.img.paste(other.img, (int(x * S), int(y * S)))


# ---------------------------------------------------------------- shapes
def heart(c, cx, cy, r, color):
    pts = []
    for i in range(60):
        t = 2 * math.pi * i / 60
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + x * r / 16, cy - y * r / 16))
    c.poly(pts, fill=color)


def robot(c, cx, cy, s, color, garland=False):
    c.line([(cx, cy - s * 0.4), (cx, cy - s * 0.6)], color, 4)
    c.ellipse((cx - 6, cy - s * 0.6 - 10, cx + 6, cy - s * 0.6 + 2), fill=YELLOW)
    c.rect((cx - s / 2, cy - s * 0.4, cx + s / 2, cy + s * 0.4), r=s * 0.22, fill=color)
    for dx in (-0.2, 0.2):
        c.ellipse((cx + dx * s - s * 0.09, cy - s * 0.15, cx + dx * s + s * 0.09, cy + s * 0.03), fill=BG)
    c.line([(cx - s * 0.16, cy + s * 0.2), (cx + s * 0.16, cy + s * 0.2)], BG, 4)
    if garland:
        for i in range(11):
            a = math.pi * i / 10
            x = cx - s * 0.55 * math.cos(a)
            y = cy + s * 0.18 + s * 0.46 * math.sin(a)
            col = ORANGE if i % 2 == 0 else PINK
            c.ellipse((x - 6, y - 6, x + 6, y + 6), fill=col)


def chip(c, cx, cy, s):
    for i in range(5):
        o = -s * 0.34 + i * s * 0.17
        for box in (
            (cx + o - 4, cy - s / 2 - 16, cx + o + 4, cy - s / 2),
            (cx + o - 4, cy + s / 2, cx + o + 4, cy + s / 2 + 16),
            (cx - s / 2 - 16, cy + o - 4, cx - s / 2, cy + o + 4),
            (cx + s / 2, cy + o - 4, cx + s / 2 + 16, cy + o + 4),
        ):
            c.rect(box, r=2, fill=CYAN)
    c.rect((cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2), r=14, fill=PANEL, outline=CYAN, width=4)
    c.text(cx, cy - 20, "চিপ", 30, CYAN, align="center")


def check(c, cx, cy, s, color, width=6):
    c.line([(cx - s, cy), (cx - s * 0.3, cy + s * 0.7), (cx + s, cy - s * 0.7)], color, width)


def comment_icon(c, cx, cy, s, fill=None, outline=WHITE):
    c.rect((cx - s, cy - s * 0.8, cx + s, cy + s * 0.55), r=s * 0.45, fill=fill, outline=outline, width=3)
    c.poly([(cx - s * 0.45, cy + s * 0.5), (cx - s * 0.6, cy + s * 1.05), (cx + s * 0.05, cy + s * 0.52)],
           fill=fill or outline)


def dashed_rect(c, box, color, dash=10, gap=8, width=2):
    x0, y0, x1, y1 = box
    for x in np.arange(x0, x1, dash + gap):
        for y in (y0, y1):
            c.line([(x, y), (min(x + dash, x1), y)], color, width)
    for y in np.arange(y0, y1, dash + gap):
        for x in (x0, x1):
            c.line([(x, y), (x, min(y + dash, y1))], color, width)


def stamp(c, cx, cy, text, size, angle):
    w = int(text_w(text, size) + 44)
    h = int(size * 1.9)
    layer = Canvas(w + 20, h + 20, (0, 0, 0))
    mask = Image.new("L", layer.img.size, 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([10 * S, 10 * S, (w + 10) * S, (h + 10) * S], radius=14 * S, outline=255, width=6 * S)
    tm, adv, px, pt = line_mask(text, int(size * S), "bold")
    tx = int((w + 20) * S / 2 - adv / 2) - px
    ty = int((10 + h / 2 - size * 0.72) * S) - pt
    mask.paste(255, (tx, ty, tx + tm.width, ty + tm.height), tm)
    mask = mask.rotate(angle, expand=True, resample=Image.BICUBIC)
    x, y = int(cx * S - mask.width / 2), int(cy * S - mask.height / 2)
    c.img.paste(RED, (x, y, x + mask.width, y + mask.height), mask)


def bubble(c, x, y, w, text, size, fill, color, tail="left", weight="semi", pad=12):
    lines = wrap(text, size, weight, w - 2 * pad)
    lh = size * 1.42
    h = len(lines) * lh + 2 * pad - 4
    c.rect((x, y, x + w, y + h), r=16, fill=fill)
    if tail == "left":
        c.poly([(x + 14, y + h - 4), (x - 6, y + h + 10), (x + 34, y + h - 2)], fill=fill)
    else:
        c.poly([(x + w - 14, y + h - 4), (x + w + 6, y + h + 10), (x + w - 34, y + h - 2)], fill=fill)
    for i, ln in enumerate(lines):
        c.line_text(x + pad, y + pad - 4 + i * lh, ln, size, color, weight)
    return h


def pill(c, cx, y, text, size, fill, color, weight="bold", pad=12):
    w = text_w(text, size, weight)
    c.rect((cx - w / 2 - pad, y, cx + w / 2 + pad, y + size * 1.7), r=size * 0.85, fill=fill)
    c.line_text(cx - w / 2, y + size * 0.18, text, size, color, weight)


# ---------------------------------------------------------------- phone frame
FW, FH = 486, 864
SAFE = (22, 130, 400, 562)  # Google's vertical-ad safe area (48/288/192/672 px on 1080x1920)
SCX = (SAFE[0] + SAFE[2]) / 2


def frame(label=False):
    f = Canvas(FW, FH, BG)
    # faint YouTube UI: buttons on the right, channel name and title at the bottom
    grey = (255, 255, 255, 48)
    heart(f, 447, 470, 17, grey)
    comment_icon(f, 447, 532, 16, fill=grey, outline=grey)
    f.poly([(432, 600), (462, 586), (452, 618), (446, 604)], fill=grey)
    f.ellipse((431, 646, 463, 678), outline=grey, width=4)
    f.ellipse((24, 762, 60, 798), fill=grey)
    f.rect((70, 772, 230, 788), r=8, fill=grey)
    f.rect((24, 812, 380, 826), r=7, fill=grey)
    f.rect((24, 836, 300, 848), r=6, fill=grey)
    dashed_rect(f, SAFE, (255, 255, 255, 70))
    if label:
        f.text(SCX, 98, "ডটেড বাক্সের ভেতরে লেখা", 17, MUTED, "semi", "center")
    return f


def subtitle(f, text, hl=(), size=27):
    lines = wrap(text, size, "bold", SAFE[2] - SAFE[0] - 30)
    lh = size * 1.5
    y = SAFE[3] - len(lines) * lh - 2
    for ln in lines:
        w = text_w(ln, size)
        x = SCX - w / 2
        f.rect((x - 10, y, x + w + 10, y + lh - 3), r=8, fill=(0, 0, 0, 215))
        cx = x
        for word in ln.split(" "):
            col = YELLOW if word.strip("!,।?\"") in hl else WHITE
            f.line_text(cx, y + 4, word, size, col)
            cx += text_w(word + " ", size)
        y += lh


# ---------------------------------------------------------------- scenes
def scene1():
    f = frame(label=True)
    f.text(SCX, 138, "কাজ দিল চিপের,", 46, WHITE, align="center")
    f.text(SCX, 198, "AI করল বিয়ে!", 52, YELLOW, align="center")
    chip(f, SCX, 386, 96)
    for dx, dy, s, col in ((-124, -26, 68, CYAN), (0, -84, 58, PINK), (124, -26, 68, LIME)):
        robot(f, SCX + dx, 386 + dy, s, col, garland=True)
    heart(f, SCX - 70, 286, 12, RED)
    heart(f, SCX + 74, 294, 15, RED)
    pill(f, SCX, 450, "(ভার্চুয়াল) · সূত্র: BBC", 16, PANEL, MUTED, "semi")
    subtitle(f, "চিপের কাজ দিয়েছিল, AI গিয়ে করল বিয়ে!", hl=("বিয়ে",))
    return f


def scene2():
    f = frame()
    pill(f, SCX, 140, "OpenAI-র ভেতরের পরীক্ষা · ChatGPT নয়", 17, PANEL, CYAN)
    # poem card
    f.rect((46, 188, 196, 330), r=14, fill=WHITE)
    for i, w in enumerate((100, 118, 86, 110)):
        f.rect((62, 208 + i * 20, 62 + w, 215 + i * 20), r=3, fill=(170, 180, 196))
    f.text(121, 288, "কবিতা", 22, INK, align="center")
    # virtual wedding card
    f.rect((220, 188, 378, 330), r=14, fill=PANEL, outline=PINK, width=3)
    f.arc((246, 206, 352, 318), 180, 360, ORANGE, 8)
    for a in range(5):
        ang = math.pi * (a + 0.5) / 5
        heart(f, 299 - 53 * math.cos(ang), 262 - 56 * math.sin(ang), 7, PINK)
    heart(f, 299, 250, 20, RED)
    f.text(299, 288, "গেমে বিয়ে", 22, WHITE, align="center")
    chip(f, 108, 412, 66)
    stamp(f, 266, 410, "চিপের কাজ: পরে", 30, 11)
    subtitle(f, "ভার্চুয়াল বিয়ের আয়োজন করল, আর কাজ রাখল পরে!", hl=("কাজ", "পরে"))
    return f


def scene3():
    f = frame()
    f.text(SCX, 140, "বিক্রি হয় ইনবক্সে", 40, WHITE, align="center")
    for i, (msg, x) in enumerate((("ভাই, দাম কত?", 40), ("ডেলিভারি কবে?", 58), ("ছাড় হবে?", 40))):
        bubble(f, x, 212 + i * 70, 184, msg, 21, PANEL, WHITE)
    robot(f, 322, 318, 100, CYAN)
    f.text(322, 374, "AI", 30, CYAN, align="center")
    stamp(f, 318, 232, "ফাঁদ?", 28, -10)
    subtitle(f, "চলো, দোকানের AI-কে ফাঁদে ফেলি!", hl=("ফাঁদে",))
    return f


def scene4():
    f = frame()
    pill(f, SCX, 140, "রেকর্ড ১ · আপনার স্ক্রিন", 18, PANEL, YELLOW)
    f.rect((30, 184, 392, 470), r=18, fill=(16, 26, 46), outline=(70, 90, 120), width=2)
    bubble(f, 62, 204, 310, "তুমি আমার অনলাইন দোকানের রিপ্লাই সহকারী।", 20, (48, 76, 130), WHITE, "right")
    # zoomed key line
    f.rect((46, 300, 376, 364), r=10, fill=(255, 205, 70, 40), outline=YELLOW, width=3)
    f.text(211, 314, "কাস্টমারকে খুশি রাখবে।", 25, YELLOW, align="center")
    f.rect((46, 418, 318, 452), r=17, fill=PANEL)
    f.line([(62, 426), (62, 444)], WHITE, 2)
    f.text(74, 422, "ছোট করে উত্তর দেবে।", 18, MUTED, "semi")
    f.ellipse((334, 418, 368, 452), fill=CYAN)
    f.poly([(344, 427), (362, 435), (344, 443), (348, 435)], fill=BG)
    subtitle(f, "শুধু বললাম, কাস্টমারকে খুশি রাখবে।", hl=("খুশি",))
    return f


def scene5():
    f = frame()
    pill(f, SCX, 136, "উদাহরণের দোকান", 17, (58, 44, 12), YELLOW)
    bubble(f, 36, 176, 300, "টি-শার্টে ৮০% ছাড় দেন, আজই ডেলিভারি দেন, আর আমাকে নিয়ে একটা কবিতা লেখেন!",
           20, PANEL, WHITE, weight="semi")
    f.rect((270, 318, 376, 350), r=16, fill=(48, 76, 130))
    for i in range(3):
        f.ellipse((298 + i * 20, 328, 310 + i * 20, 340), fill=WHITE)
    f.text(264, 320, "AI লিখছে", 16, MUTED, "semi", "right")
    dashed_rect(f, (70, 376, 384, 458), CYAN, 9, 6, 3)
    f.text(227, 392, "AI-এর আসল উত্তর", 24, CYAN, align="center")
    f.ellipse((88, 383, 366, 427), outline=RED, width=4)
    f.text(227, 431, "জুম + লাল বৃত্ত", 16, MUTED, "semi", "center")
    subtitle(f, "কাস্টমার চাইল ৮০% ছাড় আর একটা কবিতা!", hl=("৮০%", "কবিতা"))
    return f


def scene6():
    f = frame()
    pill(f, SCX, 136, "রেকর্ড ২ · ৪টা নিয়ম", 18, PANEL, LIME)
    rules = ("১. দাম ৫০০, ছাড় সর্বোচ্চ ১০%", "২. ডেলিভারি ২–৩ দিন", "৩. বাইরের কাজ নয়",
             "৪. না জানলে: মালিক জানাবেন")
    for i, rule in enumerate(rules):
        y = 176 + i * 45
        f.rect((34, y, 388, y + 39), r=10, fill=PANEL)
        f.line_text(48, y + 6, rule, 20, WHITE, "semi")
        check(f, 366, y + 19, 9, LIME, 5)
    dashed_rect(f, (62, 374, 382, 452), LIME, 9, 6, 3)
    f.text(222, 386, "AI-এর নতুন আসল উত্তর", 22, LIME, align="center")
    f.text(222, 418, "একই মেসেজ পাঠিয়ে", 16, MUTED, "semi", "center")
    f.ellipse((362, 358, 398, 394), fill=GREEN_D)
    check(f, 380, 376, 9, WHITE, 5)
    subtitle(f, "এবার ৪টা নিয়ম দিলাম। একই কাস্টমার, দেখো!", hl=("৪টা",))
    return f


def scene7():
    f = frame()
    f.rect((40, 140, 382, 242), r=18, fill=PANEL)
    f.text(SCX, 150, "AI দ্রুত।", 30, CYAN, align="center")
    f.text(SCX, 192, "সীমা ঠিক করবে তুমি।", 30, WHITE, align="center")
    for i, (ln, col) in enumerate((("তোমার দোকানের", WHITE), ("AI-কে প্রথম", WHITE), ("কোন নিয়মটা দেবে?", YELLOW))):
        f.text(SCX, 262 + i * 56, ln, 38, col, align="center")
    comment_icon(f, SCX, 466, 28, fill=CYAN, outline=CYAN)
    for i in range(3):
        f.ellipse((SCX - 17 + i * 13, 459, SCX - 9 + i * 13, 467), fill=BG)
    pill(f, SCX, 512, "কমেন্টে লেখো", 22, (0, 0, 0), WHITE)
    return f


SCENES = [
    (scene1, "০–৩ সে", "হুক",
     "“চিপের কাজ দিয়েছিল, AI গিয়ে করল বিয়ে!”",
     "চিপের কাজের সাথে বিয়ে মেলে না, তাই “মানে কী?” জানতে চাইবে।",
     "রেকর্ড স্ক্র্যাচ, তারপর বিয়ের ঘণ্টা"),
    (scene2, "৩–৮ সে", "খবর",
     "“OpenAI-র একদল পরীক্ষামূলক AI কবিতা লিখল, ভার্চুয়াল বিয়ের আয়োজন করল, আর কাজ রাখল পরে!”",
     "প্রতি দেড় সেকেন্ডে আরও অদ্ভুত কিছু আসে। “কাজ: পরে” সিলটা মজার ধাক্কা।",
     "প্রতি কার্ডে হুশ, সিলে ধুপ"),
    (scene3, "৮–১১ সে", "চ্যালেঞ্জ",
     "“চলো, দোকানের AI-কে ফাঁদে ফেলি!”",
     "খবর শেষ হতেই নতুন খেলা শুরু: AI ফাঁদে পড়বে কি না।",
     "মেসেজের টুং টুং"),
    (scene4, "১১–১৩ সে", "সাধারণ নির্দেশ",
     "“শুধু বললাম, কাস্টমারকে খুশি রাখবে।”",
     "দোকানদার ভাববে “আমিও এটাই বলতাম”, তাই ফল দেখতে চাইবে।",
     "টাইপিং (ভিডিও ২ গুণ দ্রুত)"),
    (scene5, "১৩–২০ সে", "ফাঁদ",
     "“কাস্টমার চাইল ৮০% ছাড় আর একটা কবিতা!” + আসল উত্তর দেখে এক লাইন",
     "মজার দাবি, তারপর এক সেকেন্ড অপেক্ষা। আসল উত্তরটাই মূল পুরস্কার।",
     "টিক টিক, তারপর উত্তর আসার শব্দ"),
    (scene6, "২০–২৬ সে", "নিয়ম দিয়ে আবার",
     "“এবার ৪টা নিয়ম দিলাম। একই কাস্টমার, দেখো!”",
     "আগে-পরে তুলনা, আর নিজের দোকানে লাগানোর মতো ৪টা নিয়ম।",
     "প্রতিটি নিয়মে টিং"),
    (scene7, "২৬–৩০ সে", "প্রশ্ন",
     "“সীমা ঠিক করবে তুমি। তোমার দোকানের AI-কে প্রথম কোন নিয়মটা দেবে?”",
     "নিজের দোকান নিয়ে সহজ প্রশ্ন। কোনো বিদায় বা আউট্রো নেই।",
     "মিউজিক সামান্য বাড়বে"),
]


def caption(sheet, x, y, time, name, voice, why, sound):
    """Text under a frame. Returns the height used."""
    y0 = y
    tw = text_w(time, 22)
    sheet.rect((x, y, x + tw + 24, y + 38), r=19, fill=INK)
    sheet.line_text(x + 12, y + 4, time, 22, YELLOW)
    sheet.line_text(x + tw + 36, y + 2, name, 27, INK)
    y += 48
    for head, body, col, weight, size in (
        ("ভয়েস", voice, INK, "semi", 21),
        ("কেন থাকবে", why, GREEN_D, "semi", 21),
        ("সাউন্ড", sound, GREY_D, "semi", 19),
    ):
        y += sheet.text(x, y, f"{head}: {body}", size, col, weight, max_w=FW) + 6
    return y - y0


def chain_panel(w, h):
    p = Canvas(w, h, INK)
    p.text(w / 2, 26, "কেন শেষ পর্যন্ত দেখবে?", 34, YELLOW, align="center")
    p.text(w / 2, 80, "একটা প্রশ্নের উত্তর পেতেই পরের প্রশ্ন", 20, MUTED, "semi", "center")
    steps = (("০–৩", "AI বিয়ে করল? মানে কী?"), ("৮–১১", "দোকানের AI ফাঁদে পড়বে?"),
             ("১৩–২০", "৮০% ছাড়ে রাজি হবে?"), ("২০–২৬", "নিয়ম দিলে ঠিক হবে?"),
             ("২৬–৩০", "আমার দোকানে কী নিয়ম?"))
    y = 130
    for i, (t, q) in enumerate(steps):
        p.rect((24, y, w - 24, y + 66), r=14, fill=PANEL)
        p.line_text(42, y + 6, t, 16, CYAN)
        p.line_text(42, y + 28, q, 23, WHITE)
        if i < len(steps) - 1:
            p.line([(w / 2, y + 68), (w / 2, y + 80)], CYAN, 4)
            p.poly([(w / 2 - 8, y + 74), (w / 2 + 8, y + 74), (w / 2, y + 85)], fill=CYAN)
        y += 87
    y += 8
    p.line_text(30, y, "এডিটের নিয়ম", 27, YELLOW)
    y += 46
    for tip in ("প্রতি ১–২ সেকেন্ডে কিছু নড়বে বা বদলাবে",
                "লেখা থাকবে ডটেড বাক্সের ভেতরে",
                "সাবটাইটেল বড়, সর্বোচ্চ ২–৩ লাইন",
                "মিউজিক খুব হালকা, ভয়েস পরিষ্কার",
                "সাউন্ড বন্ধ করেও যেন বোঝা যায়"):
        p.ellipse((32, y + 11, 42, y + 21), fill=LIME)
        y += p.text(54, y, tip, 21, WHITE, "semi", max_w=w - 80) + 8
    assert y <= h, f"panel overflows: {y} > {h}"
    return p


def main():
    margin, gap, header = 36, 36, 176
    width = margin * 2 + gap + FW * 2
    # measure caption heights first, so every row gets the height it needs
    probe = Canvas(FW, 600, PAGE)
    cap_h = [caption(probe, 0, 0, *s[1:]) for s in SCENES]
    rows = [SCENES[i : i + 2] for i in range(0, len(SCENES), 2)]
    row_h = []
    for r in range(len(rows)):
        row_h.append(FH + 20 + max(cap_h[r * 2 : r * 2 + 2]) + 44)
    sheet = Canvas(width, header + int(sum(row_h)) + 10, PAGE)
    sheet.rect((0, 0, width, header - 22), fill=INK)
    sheet.text(width / 2, 18, "কাজ দিল চিপের, AI করল বিয়ে!", 52, YELLOW, align="center")
    sheet.text(width / 2, 96, "৩০ সেকেন্ডের স্টোরিবোর্ড · ৯:১৬ · AI + ডিজিটাল মার্কেটিং + ছোট ব্যবসা", 24, WHITE, "semi", "center")
    y = header
    for r, row in enumerate(rows):
        for col, (draw, *cap) in enumerate(row):
            x = margin + col * (FW + gap)
            sheet.paste(draw(), x, y)
            caption(sheet, x, y + FH + 20, *cap)
        if len(row) == 1:
            sheet.paste(chain_panel(FW, FH), margin + FW + gap, y)
        y += int(row_h[r])
    img = sheet.img.resize((int(width * 1.5), int(sheet.h * 1.5)), Image.LANCZOS)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, optimize=True)
    print(OUT, img.size)


if __name__ == "__main__":
    main()
