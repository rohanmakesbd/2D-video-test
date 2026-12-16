#!/usr/bin/env python3
"""Render the 'দাম কত?' Short for small business + AI + Digital Marketing.

Idea 3 : ‘দাম কত?’ লিখলেই কাস্টমার হারাচ্ছেন? AI দিয়ে ৩ ধরনের উত্তর।

Timeline 20.5 s (1080x1920, 30 fps, H.264, no audio):
  Hook 0-3.6s : ৩টা "দাম কত?" বুদবুদ → ধূসর + হারানো
  Problem 3.6-6.6s : "২৫০ টাকা" এক কথায় → চলে যায়
  AI 6.6-11.0s : 2D চ্যাট UI টাইপিং + ৩ উত্তর জেনারেট
  Boost 11.0-17.0s : ৩টা কার্ড — ভ্যালু / অফার / প্রশ্ন
  Ask 17.0-20.5s : কোনটা ব্যবহার করেন? ১/২/৩

Usage:
  python motion_graphics_poc/render_damkoto.py
  python motion_graphics_poc/render_damkoto.py --only-2d
  python motion_graphics_poc/render_damkoto.py --only-hook
"""
from __future__ import annotations
import argparse
import math
import subprocess
import sys
from pathlib import Path
import random

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sprites import ease_out, pill_sprite, text_sprite
from render_short import BG, CORAL, CYAN, LIME, MUTED, PANEL2, WHITE, draw_text, pop, shaped_mask, smooth

ROOT = Path(__file__).resolve().parent
W, H, FPS = 1080, 1920, 30
CAPTION_SIZE, CAPTION_Y = 44, 1280

CAP_HOOK = "‘দাম কত?’ লিখলেই কাস্টমার\nহারাচ্ছেন?"
CAP_PROBLEM = "এক কথায় দাম বললে\nদরদাম করেই চলে যায়।"
CAP_AI = "আমি AI-কে দিয়ে ৩ ধরনের\nউত্তর বানিয়ে নিলাম।"
CAP_CARDS = "একটায় ভ্যালু, একটায় অফার,\nএকটায় প্রশ্ন — আটকে থাকে।"

_TOP = np.array((9, 20, 35), dtype=float)
_BOTTOM = np.array((5, 11, 22), dtype=float)
_RAMP = np.linspace(0, 1, H)[:, None, None]
_GRADIENT = np.repeat((_TOP * (1 - _RAMP) + _BOTTOM * _RAMP).astype(np.uint8), W, axis=1)

def clamp01(x): return max(0.0, min(1.0, x))

def background(t):
    img = Image.fromarray(_GRADIENT, "RGB").convert("RGBA")
    d = ImageDraw.Draw(img, "RGBA")
    offset = int((t * 30) % 84)
    for y in range(180 + offset, H, 84):
        for x in range(40, W, 84):
            d.ellipse((x-2, y-2, x+2, y+2), fill=(19,36,54,255))
    return img

def scaled(sprite, s):
    if abs(s-1) < 1e-3: return sprite
    return sprite.resize((max(1, round(sprite.width*s)), max(1, round(sprite.height*s))), Image.LANCZOS)
def rotated(sprite, deg):
    if abs(deg) < 0.05: return sprite
    return sprite.rotate(deg, resample=Image.BICUBIC, expand=True)
def faded(sprite, alpha):
    if alpha >= 0.999: return sprite
    out=sprite.copy()
    out.putalpha(out.getchannel("A").point(lambda v: int(v*alpha)))
    return out
def put(img, sprite, cx, cy, alpha=1.0):
    if alpha <= 0.004: return
    s=faded(sprite, alpha)
    img.alpha_composite(s, (round(cx - s.width/2), round(cy - s.height/2)))
def new_layer():
    layer=Image.new("RGBA",(W,H),(0,0,0,0))
    return layer, ImageDraw.Draw(layer)

# ---- reusable sprites
_rng=random.Random(7)
SPARKLES=[(_rng.uniform(40,W-40), _rng.uniform(0,H), _rng.uniform(40,110), _rng.uniform(0,math.tau), _rng.uniform(3,7), _rng.choice((LIME,CYAN,WHITE))) for _ in range(18)]

def make_bubble(text, bg=(45,55,75,255), fg=WHITE, size=52, pad_x=28, pad_y=14):
    mask=shaped_mask(text, size)
    w,h=mask.width+pad_x*2, mask.height+pad_y*2
    s=Image.new("RGBA",(w,h),(0,0,0,0))
    d=ImageDraw.Draw(s)
    # tail
    d.rounded_rectangle((0,0,w-1,h-10), radius=22, fill=bg)
    # small tail triangle
    d.polygon([(18,h-10),(28,h),(36,h-10)], fill=bg)
    s.paste(Image.new("RGBA", mask.size, fg+(255,)), (pad_x, pad_y), mask)
    return s

def make_chat_bubble(text, is_user=False, size=42):
    # user = cyan, ai = dark panel
    if is_user:
        bg=(14,30,46,235)
        border=(46,77,91,255)
        fg=CYAN
    else:
        bg=(19,39,59,255)
        border=None
        fg=WHITE
    mask=shaped_mask(text, size)
    px,py=20,14
    w,h=mask.width+px*2, mask.height+py*2
    s=Image.new("RGBA",(w,h),(0,0,0,0))
    d=ImageDraw.Draw(s)
    d.rounded_rectangle((0,0,w-1,h-1), radius=18, fill=bg, outline=border, width=2 if border else 0)
    s.paste(Image.new("RGBA", mask.size, fg+(255,)), (px,py), mask)
    return s

HOOK_BUBBLES=[make_bubble("দাম কত?", size=56) for _ in range(3)]
HOOK_BUBBLE_POS=[(280,520),(760,620),(520,720)]
HOOK_BUBBLE_T=[0.3,0.6,0.9]
HOOK_COUNTER_LBL=pill_sprite("হারানো", 40, CORAL, (40,20,20,255))
HOOK_QUESTION=text_sprite("‘দাম কত?’ লিখলেই\nকাস্টমার হারাচ্ছেন?", 72, WHITE)[0]
HOOK_SUB=pill_sprite("ছোট দোকানের বাস্তব সমস্যা", 36, MUTED, (14,30,46,200))

# Problem scene
PROBLEM_BAD=make_chat_bubble("২৫০ টাকা", is_user=False, size=48)
PROBLEM_GOOD_TXT=text_sprite("২৫০ টাকা\n+ ভ্যালু", 44, LIME)[0]
PROBLEM_ARROW=pill_sprite("→ চলে গেল", 36, CORAL, (60,20,20,255))
PROBLEM_STAY=pill_sprite("✓ থেকে গেল", 36, LIME, (14,30,16,255))

# AI scene
AI_PROMPT="আমার কেকের দোকানের জন্য\n‘দাম কত?’ এর ৩টা সুন্দর\nউত্তর লিখে দাও"
AI_REPLIES=[
    "১. ভ্যালু: ২৫০ টাকা — ১ কেজি\nফ্রেশ ক্রিম, আজ বানানো",
    "২. অফার: ২৫০ টাকা + ফ্রি\nডেলিভারি আজ রাত ৮টার মধ্যে",
    "৩. প্রশ্ন: কত পিস লাগবে?\nবড় অর্ডারে ছাড় আছে",
]
AI_LABEL=pill_sprite("AI চ্যাট : উদাহরণ", 38, CYAN, (14,30,46,235), (46,77,91))

# Cards
CARD_Y=[360, 700, 1040]
CARD_COL=[LIME, CYAN, CORAL]
CARD_TITLE=["ভ্যালু","অফার","প্রশ্ন"]
CARD_ICON_TXT=["✓","%","?"]
CARD_BODY=[
    "দাম + কেন দামি\nবুঝিয়ে বলা",
    "দাম + ফ্রি ডেলিভারি\nসীমিত সময়",
    "দাম + উল্টো প্রশ্ন\nকথা চালু রাখা",
]

def draw_card_icon(d, cx, cy, col, txt):
    r=34
    d.ellipse((cx-r, cy-r, cx+r, cy+r), fill=col+(255,))
    # text inside
    mask=shaped_mask(txt, 44)
    # crude center: paste via temp image
    tmp=Image.new("RGBA",(r*2,r*2),(0,0,0,0))
    tmp.paste(Image.new("RGBA", mask.size, BG+(255,)), ((r*2-mask.width)//2, (r*2-mask.height)//2), mask)
    d._image.alpha_composite(tmp, (cx-r, cy-r))

# Ask
ASK_Q1=text_sprite("আপনি কোনটা\nব্যবহার করেন?", 72, WHITE)[0]
ASK_Q2=text_sprite("কমেন্টে ১, ২ না ৩ লিখুন।", 54, LIME)[0]
ASK_PILLS=[pill_sprite(f"{i}", 60, WHITE, col+(255,)) for i,col in zip((1,2,3), (LIME,CYAN,CORAL))]

# ---------------- scenes

def scene_hook(t):
    img=background(t)
    fx,fd=new_layer()
    for x0,y0,speed,phase,size,col in SPARKLES:
        y=(y0 - speed*t) % H
        a=0.28+0.22*math.sin(t*4+phase)
        r=size*(0.8+0.3*math.sin(t*5+phase))
        fd.ellipse((x0-r, y-r, x0+r, y+r), fill=col+(int(255*max(0,a)),))
    img.alpha_composite(fx)
    # bubbles appear
    for i,bub in enumerate(HOOK_BUBBLES):
        k=pop(clamp01((t-HOOK_BUBBLE_T[i])/0.28))
        if k<=0: continue
        x,y=HOOK_BUBBLE_POS[i]
        # after 2.0s they turn grey and fall
        if t>2.0:
            prog=clamp01((t-2.0)/0.6)
            y2=y+ 80*prog
            alpha=1-prog*0.6
            # grey version
            grey=make_bubble("দাম কত?", bg=(50,50,60,200), fg=(180,180,190), size=56)
            put(img, scaled(grey, k*(1-prog*0.2)), x, y2, alpha)
            # cross
            if prog>0.4:
                put(img, pill_sprite("✕", 40, CORAL, (0,0,0,0)), x, y2-40, (prog-0.4)/0.6)
        else:
            y2=y+ 6*math.sin(math.tau*t/1.1 + i)
            put(img, scaled(bub, k), x, y2)
    # main question
    if t>1.2:
        k=smooth((t-1.2)/0.4)
        put(img, scaled(HOOK_QUESTION, 0.9+0.1*pop(k)), W/2, 1020, k)
        put(img, HOOK_SUB, W/2, 1180, k*0.9)
        # counter badge
        if t>2.2:
            k2=pop(clamp01((t-2.2)/0.3))
            put(img, scaled(HOOK_COUNTER_LBL, k2), W/2, 1320, k2)
    # shake on appearance
    if 0.9 < t < 1.3:
        amp=8*(1-clamp01((t-0.9)/0.4))**2
        img=img.transform(img.size, Image.AFFINE, (1,0, -amp*math.sin(t*40), 0,1, -amp*math.cos(t*33)), resample=Image.BILINEAR)
    return img

def scene_problem(t):
    img=background(t)
    # bad example top
    k1=smooth((t-0.2)/0.3)
    d=ImageDraw.Draw(img)
    # card for bad
    d.rounded_rectangle((120, 420, 960, 640), radius=28, fill=(19,39,59,255), outline=(60,70,90,255), width=2)
    if k1>0:
        put(img, PROBLEM_BAD, 540, 530, k1)
        # arrow away
        a2=smooth((t-0.6)/0.3)
        if a2>0:
            put(img, PROBLEM_ARROW, 540, 700, a2)
            # ghost customer walking away
            x= 540 + 300*a2
            y= 760 - 10*math.sin(a2*6)
            d.ellipse((x-18, y-18, x+18, y+18), fill=(180,180,190, int(255*a2)))
    # good example bottom
    k3=smooth((t-1.1)/0.35)
    if k3>0:
        d.rounded_rectangle((120, 860, 960, 1100), radius=28, fill=(12,30,20,255), outline=LIME+(255,), width=3)
        # two lines text
        mask=shaped_mask("২৫০ টাকা — ১ কেজি ফ্রেশ ক্রিম\nআজ সকালে বানানো, ফ্রি টেস্ট", 40)
        # manual paste via put
        tmp=Image.new("RGBA",(mask.width+40, mask.height+40),(0,0,0,0))
        tmp.paste(Image.new("RGBA", mask.size, WHITE+(255,)), (20,20), mask)
        put(img, tmp, 540, 960, k3)
        put(img, PROBLEM_STAY, 540, 1150, k3)
    return img

def scene_ai(t):
    img=background(t)
    d=ImageDraw.Draw(img)
    # panel
    d.rounded_rectangle((40, 260, 1040, 1220), radius=32, fill=(15,25,35,255), outline=CYAN+(255,), width=3)
    put(img, AI_LABEL, 280, 310)
    # user prompt typing
    # simulate typing: reveal lines
    lines=AI_PROMPT.split("\n")
    base_y=420
    for i,line in enumerate(lines):
        t0=0.2+i*0.25
        k=clamp01((t-t0)/0.3)
        if k<=0: continue
        # bubble width
        mask=shaped_mask(line, 40)
        # create bubble
        bub=make_chat_bubble(line, is_user=True, size=40)
        # position right aligned
        x= 1000 - bub.width//2
        y= base_y + i*88
        # slide in
        x2= x + 80*(1-ease_out(k))
        put(img, bub, x2, y, smooth(k))
    # AI replies after 1.6s
    if t>1.6:
        for i,reply in enumerate(AI_REPLIES):
            t0=1.7+i*0.55
            k=pop(clamp01((t-t0)/0.3))
            if k<=0: continue
            # split reply into lines
            parts=reply.split("\n")
            txt="\n".join(parts)
            mask=shaped_mask(txt, 36)
            bub=make_chat_bubble(txt, is_user=False, size=36)
            x= 80 + bub.width//2
            y= 780 + i*150
            y2= y + 20*(1-ease_out(k))
            put(img, scaled(bub, k), x, y2)
            # check mark for delivered
            if t>t0+0.6:
                put(img, pill_sprite("✓", 28, LIME, (0,0,0,0)), x+ bub.width//2 + 20, y, smooth((t-t0-0.6)/0.2))
    return img

def scene_cards(t):
    img=background(t)
    d=ImageDraw.Draw(img)
    for i in range(3):
        y=CARD_Y[i]
        col=CARD_COL[i]
        # slide in
        dx= int((1-ease_out((t - i*0.15)/0.4))*900)
        if t < i*0.15: continue
        # card bg
        d.rounded_rectangle((80+dx, y, 1000+dx, y+300), radius=26, fill=PANEL2+(255,), outline=col+(255,), width=3)
        # icon
        draw_card_icon(d, 160+dx, y+70, col, CARD_ICON_TXT[i])
        # title
        mask=shaped_mask(CARD_TITLE[i], 48)
        tmp=Image.new("RGBA",(mask.width+20, mask.height+20),(0,0,0,0))
        tmp.paste(Image.new("RGBA", mask.size, col+(255,)), (10,10), mask)
        img.alpha_composite(tmp, (240+dx, y+28))
        # body
        body_mask=shaped_mask(CARD_BODY[i], 36)
        tmp2=Image.new("RGBA",(body_mask.width+20, body_mask.height+20),(0,0,0,0))
        tmp2.paste(Image.new("RGBA", body_mask.size, WHITE+(255,)), (10,10), body_mask)
        img.alpha_composite(tmp2, (240+dx, y+100))
        # number badge
        badge=pill_sprite(f"{i+1}", 44, WHITE, col+(255,))
        put(img, badge, 940+dx, y+40)
        # highlight current
        if 0.8 + i*0.9 < t < 1.6 + i*0.9:
            glow= 0.5+0.5*math.sin(math.tau*t/0.8)
            d.rounded_rectangle((78+dx, y-2, 1002+dx, y+302), radius=28, outline=col+(int(180+75*glow),), width=4)
        # hearts for chosen
        if t> 1.6 + i*0.9:
            # small hearts floating
            for n in range(2):
                u=(t - (1.8+i*0.9+n*0.3))/1.0
                if 0<u<1:
                    hx= 700+dx + n*60
                    hy= y+200 - 60*u
                    a=int(200*(1-u))
                    d.ellipse((hx-8, hy-8, hx+8, hy+8), fill=CORAL+(a,))
    # underline selected after
    return img

def scene_ask(t):
    img=background(t)
    fx,fd=new_layer()
    # floating notes
    bob= math.sin(t*3.0)*10
    # big question
    put(img, scaled(ASK_Q1, 1+0.04*math.sin(math.tau*t/1.0)), W/2, 720+bob)
    put(img, ASK_Q2, W/2, 880+bob)
    # 3 pills
    for i,pill in enumerate(ASK_PILLS):
        x= 300 + i*240
        y= 1020 + 8*math.sin(math.tau*t/0.9 + i)
        k=pop(clamp01((t - 0.3 - i*0.12)/0.25))
        put(img, scaled(pill, k), x, y)
        # label under
        txt=shaped_mask(f"{CARD_TITLE[i]}", 34)
        # use put for text
        # we will draw manually after
    # comment bubbles popping
    for n in range(5):
        u=(t - (1.0+n*0.4))/1.2
        if 0<u<1:
            bx= 260 + (n%3)*260
            by= 1350 - 90*ease_out(u)
            a=int(240*smooth(u/0.2)*(1-smooth((u-0.7)/0.3)))
            if a>5:
                fd.rounded_rectangle((bx-80, by-30, bx+80, by+30), radius=20, fill=PANEL2+(a,), outline=CYAN+(a,), width=2)
                fd.rounded_rectangle((bx-50, by-10, bx+30, by+4), radius=5, fill=MUTED+(a,))
                fd.rounded_rectangle((bx-50, by+10, bx+50, by+22), radius=5, fill=(96,122,142,a))
    img.alpha_composite(fx)
    return img

# ---- assembly
def draw_caption(img, text):
    img=img.convert("RGBA")
    mask=shaped_mask(text, CAPTION_SIZE)
    x=(W-mask.width)//2
    d=ImageDraw.Draw(img)
    d.rounded_rectangle((x-28, CAPTION_Y-18, x+mask.width+28, CAPTION_Y+mask.height+18), radius=28, fill=(3,10,19,232), outline=(59,81,99,200), width=3)
    draw_text(img, text, W//2, CAPTION_Y, CAPTION_SIZE, WHITE, 900)
    return img

def frames(mode):
    if mode=="hook":
        plan=[("hook",3.6, None)]
    elif mode=="2d":
        plan=[("problem",3.0, None),("cards",6.0, None),("ask",3.5, None)]
    else:
        plan=[("hook",3.6, CAP_HOOK),("problem",3.0, CAP_PROBLEM),("ai",4.4, CAP_AI),("cards",6.0, CAP_CARDS),("ask",3.5, None)]
    for name,dur,cap in plan:
        for i in range(round(FPS*dur)):
            t=i/FPS
            if name=="hook": img=scene_hook(t)
            elif name=="problem": img=scene_problem(t)
            elif name=="ai": img=scene_ai(t)
            elif name=="cards": img=scene_cards(t)
            elif name=="ask": img=scene_ask(t)
            else: img=background(t)
            if cap: img=draw_caption(img, cap)
            yield img.convert("RGB")

def encode(frame_iter, output: Path):
    output.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
    cmd=[ffmpeg,"-hide_banner","-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","pipe:","-an","-c:v","libx264","-preset","medium","-crf","18","-pix_fmt","yuv420p","-r",str(FPS),"-movflags","+faststart",str(output)]
    proc=subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n=0
    try:
        for frame in frame_iter:
            proc.stdin.write(frame.tobytes())
            n+=1
    except BrokenPipeError:
        proc.stdin.close()
        raise RuntimeError("FFmpeg বন্ধ হয়ে গেছে।")
    finally:
        if proc.stdin and not proc.stdin.closed: proc.stdin.close()
    code=proc.wait()
    if code: raise RuntimeError(f"FFmpeg exit {code}")
    print(f"Rendered {output} ({W}x{H}, {FPS} fps, {n} frames, {n/FPS:.1f}s)")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--only-2d", action="store_true")
    p.add_argument("--only-hook", action="store_true")
    p.add_argument("--output", type=Path, default=None)
    args=p.parse_args()
    out_dir=ROOT.parent/"outputs"
    if args.only_hook:
        output=args.output or out_dir/"hook_damkoto_2d.mp4"
        encode(frames("hook"), output.resolve())
    elif args.only_2d:
        output=args.output or out_dir/"short_damkoto_2d.mp4"
        encode(frames("2d"), output.resolve())
    else:
        output=args.output or out_dir/"short_damkoto_draft.mp4"
        encode(frames("draft"), output.resolve())

if __name__=="__main__":
    main()
