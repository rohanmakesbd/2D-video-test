#!/usr/bin/env python3
"""Render the 'দাম কত?' Short — QA fixes Dec 16 (hook, AI accuracy, overlap, icons, bitrate, safe-margin).

Timeline 21.0 s (1080x1920, 30 fps, H.264 8 Mbps, AAC):
  0.0-2.5  Hook : ১ বাবল + বড় হুক "কাস্টমার শুধু ‘দাম কত?’ লিখেছে? / এই ৩ভাবে উত্তর দিন।"
  2.5-5.5  Problem : দাম একা বললে চলে যায় — পণ্যসহ দেখানো
  5.5-11.0 AI : সঠিক প্রম্পট (পণ্য/দাম/ডেলিভারি/অফার) + ৩ সত্য উত্তর দ্রুত
  11.0-16.5 Cards : ৩ কার্ড আলাদা-আলাদা হাইলাইট, overlap ঠিক
  16.5-21.0 Ask : সংক্ষিপ্ত CTA + "১ — ভ্যালু | ২ — অফার | ৩ — প্রশ্ন"

Audio: voice -14 LUFS, music -13 dB under speech, hit at 20 s (see timeline_damkoto.py)
"""
from __future__ import annotations
import argparse, math, subprocess, sys
from pathlib import Path
import random
import imageio_ffmpeg, numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sprites import ease_out, pill_sprite, text_sprite
from render_short import BG, CORAL, CYAN, LIME, MUTED, PANEL2, WHITE, draw_text, pop, shaped_mask, smooth
ROOT = Path(__file__).resolve().parent
W, H, FPS = 1080, 1920, 30
CAPTION_SIZE, CAPTION_Y = 48, 1450  # +15% size, lifted to avoid card overlap (gap >70px)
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
    out=sprite.copy(); out.putalpha(out.getchannel("A").point(lambda v: int(v*alpha))); return out
def put(img, sprite, cx, cy, alpha=1.0):
    if alpha <= 0.004: return
    s=faded(sprite, alpha); img.alpha_composite(s, (round(cx - s.width/2), round(cy - s.height/2)))
def new_layer():
    layer=Image.new("RGBA",(W,H),(0,0,0,0)); return layer, ImageDraw.Draw(layer)
_rng=random.Random(7)
SPARKLES=[(_rng.uniform(80,W-80), _rng.uniform(0,H), _rng.uniform(40,110), _rng.uniform(0,math.tau), _rng.uniform(3,7), _rng.choice((LIME,CYAN,WHITE))) for _ in range(18)]
def make_bubble(text, bg=(45,55,75,255), fg=WHITE, size=52, pad_x=28, pad_y=14):
    mask=shaped_mask(text, size); w,h=mask.width+pad_x*2, mask.height+pad_y*2
    s=Image.new("RGBA",(w,h),(0,0,0,0)); d=ImageDraw.Draw(s)
    d.rounded_rectangle((0,0,w-1,h-10), radius=22, fill=bg)
    d.polygon([(18,h-10),(28,h),(36,h-10)], fill=bg)
    s.paste(Image.new("RGBA", mask.size, fg+(255,)), (pad_x, pad_y), mask); return s
def make_chat_bubble(text, is_user=False, size=42):
    if is_user: bg=(14,30,46,235); border=(46,77,91,255); fg=CYAN
    else: bg=(19,39,59,255); border=None; fg=WHITE
    mask=shaped_mask(text, size); px,py=20,14; w,h=mask.width+px*2, mask.height+py*2
    s=Image.new("RGBA",(w,h),(0,0,0,0)); d=ImageDraw.Draw(s)
    d.rounded_rectangle((0,0,w-1,h-1), radius=18, fill=bg, outline=border, width=2 if border else 0)
    s.paste(Image.new("RGBA", mask.size, fg+(255,)), (px,py), mask); return s

# ---- Hook: single bubble + strong hook from frame 0 (QA #1, #2)
HOOK_BUBBLE = make_bubble("দাম কত?", size=58)
HOOK_TITLE = text_sprite("কাস্টমার শুধু\n‘দাম কত?’ লিখেছে?", 78, WHITE)[0]
HOOK_SUB = text_sprite("এই ৩ভাবে উত্তর দিন।", 56, LIME)[0]
HOOK_BADGE = pill_sprite("এক কথায় দাম → হারায়", 38, CORAL, (40,20,20,255))

# Problem scene — show product context (QA: 250 Taka unclear)
PROBLEM_PROD = pill_sprite("চকলেট কেক · ১ কেজি", 40, WHITE, (19,39,59,255), CYAN)
PROBLEM_BAD_BUB = make_chat_bubble("২৫০ টাকা", is_user=False, size=48)
PROBLEM_ARROW = pill_sprite("→ চলে গেল", 36, CORAL, (60,20,20,255))
PROBLEM_GOOD_MASK_TXT = "২৫০ টাকা — ১ কেজি ফ্রেশ ক্রিম\nআজ সকালে বানানো + মিরপুরে ডেলিভারি"
PROBLEM_STAY = pill_sprite("✓ থেকে গেল", 36, LIME, (14,30,16,255))

# AI scene — corrected prompt with real data, no hallucination (QA #4)
AI_LABEL = pill_sprite("AI চ্যাট · সঠিক তথ্য দিয়ে", 38, CYAN, (14,30,46,235), (46,77,91))
AI_PROMPT_LINES = [
    "পণ্য: চকলেট কেক (১ কেজি)",
    "দাম: ২৫০ টাকা",
    "ডেলিভারি: মিরপুরে আজ",
    "অফার: ২টা নিলে ফ্রি ডেলিভারি",
]
AI_PROMPT_NOTE = "→ এই তথ্য দিয়েই ৩ উত্তর বানাও, বাইরে কিছু বানাবে না"
AI_REPLIES = [
    "১. ভ্যালু: ২৫০ টাকা — ১ কেজি\nআজ সকালে বানানো ফ্রেশ ক্রিম",
    "২. অফার: ২৫০ টাকা, ২টা নিলে\nফ্রি ডেলিভারি (মিরপুর)",
    "৩. প্রশ্ন: কবে লাগবে? ফ্লেভার\nবা সাইজ কনফার্ম করি?",
]
AI_REPLIES_ICON = ["✓", "✓", "✓"]  # simple check, font-safe

# Cards — sequential, safe icons, larger text (QA #5, #6)
CARD_Y = [320, 650, 980]  # lifted 40px, gap to caption 1450 > 150px
CARD_COL = [LIME, CYAN, CORAL]
CARD_TITLE = ["ভ্যালু", "অফার", "প্রশ্ন"]
CARD_ICON_TXT = ["৳", "%", "?"]  # font-safe: Taka sign, percent, question
CARD_BODY = [
    "দাম + বাস্তব সুবিধা\n(ফ্রেশ / আজ বানানো)",
    "দাম + সত্য অফার\n(২টায় ফ্রি ডেলিভারি)",
    "দাম + প্রয়োজন বোঝার\nপ্রশ্ন (কবে/কত পিস)",
]
def draw_card_icon(d, cx, cy, col, txt):
    r=34; d.ellipse((cx-r, cy-r, cx+r, cy+r), fill=col+(255,))
    mask=shaped_mask(txt, 44)
    tmp=Image.new("RGBA",(r*2,r*2),(0,0,0,0))
    # use dark BG for contrast inside circle
    fg_col = (7,15,28) if col != CORAL else WHITE
    # adjust fg
    c = BG if col==LIME else (7,15,28)
    if col==CORAL: c=(255,255,255)
    tmp.paste(Image.new("RGBA", mask.size, c+(255,)), ((r*2-mask.width)//2, (r*2-mask.height)//2), mask)
    d._image.alpha_composite(tmp, (cx-r, cy-r))

# Ask — short CTA with meanings
ASK_Q1 = text_sprite("আপনি কোনটা\nব্যবহার করেন?", 72, WHITE)[0]
ASK_Q2 = text_sprite("কমেন্টে ১ / ২ / ৩ লিখুন", 42, LIME)[0]
ASK_MEANINGS = text_sprite("১ — ভ্যালু  |  ২ — অফার  |  ৩ — প্রশ্ন", 36, MUTED)[0]
ASK_PILLS = [pill_sprite(f"{i}", 60, WHITE, col+(255,)) for i,col in zip((1,2,3), (LIME,CYAN,CORAL))]

CAP_HOOK = "কাস্টমার শুধু ‘দাম কত?’ লিখেছে?\nএই ৩ভাবে উত্তর দিন"
CAP_PROBLEM = "এক কথায় দাম বললে\nদরদাম করেই চলে যায়"
CAP_AI = "সঠিক তথ্য দিন, AI বানাবে না\nদাম/অফার নিজে বানানো যাবে না"
CAP_CARDS = "ভ্যালু · অফার · প্রশ্ন\nএকটায় আটকে থাকে"
# -------- scenes
def scene_hook(t):
    img=background(t)
    fx,fd=new_layer()
    for x0,y0,speed,phase,size,col in SPARKLES:
        y=(y0 - speed*t) % H; a=0.28+0.22*math.sin(t*4+phase); r=size*(0.8+0.3*math.sin(t*5+phase))
        fd.ellipse((x0-r, y-r, x0+r, y+r), fill=col+(int(255*max(0,a)),))
    img.alpha_composite(fx)
    # single bubble pops quickly (0.2s), no repetition
    k=pop(clamp01((t-0.15)/0.28))
    if k>0:
        y= 520 + 6*math.sin(math.tau*t/1.1)
        put(img, scaled(HOOK_BUBBLE, k), W/2, y)
        # badge fades after 1.8s
        if t<1.9:
            put(img, HOOK_BADGE, W/2, y+90, smooth((t-0.5)/0.3)*(1-clamp01((t-1.6)/0.3)))
    # big hook from first frame (no delay)
    if t>=0:
        k1=smooth(clamp01(t/0.35))
        put(img, scaled(HOOK_TITLE, 0.92+0.08*pop(k1)), W/2, 880, k1)
        k2=smooth(clamp01((t-0.25)/0.35))
        put(img, scaled(HOOK_SUB, 0.95+0.05*pop(k2)), W/2, 1080, k2)
    return img

def scene_problem(t):
    img=background(t); d=ImageDraw.Draw(img)
    # top product badge
    put(img, PROBLEM_PROD, 540, 380, smooth(clamp01(t/0.3)))
    # bad example
    d.rounded_rectangle((110, 460, 970, 680), radius=28, fill=(19,39,59,255), outline=(60,70,90,255), width=2)
    k1=smooth(clamp01((t-0.15)/0.3))
    if k1>0:
        put(img, PROBLEM_BAD_BUB, 540, 570, k1)
        a2=smooth(clamp01((t-0.5)/0.3))
        if a2>0:
            put(img, PROBLEM_ARROW, 540, 740, a2)
    # good example — show value
    k3=smooth(clamp01((t-1.0)/0.35))
    if k3>0:
        d.rounded_rectangle((110, 830, 970, 1100), radius=28, fill=(12,30,20,255), outline=LIME+(255,), width=3)
        mask=shaped_mask(PROBLEM_GOOD_MASK_TXT, 40)
        tmp=Image.new("RGBA",(mask.width+40, mask.height+40),(0,0,0,0))
        tmp.paste(Image.new("RGBA", mask.size, WHITE+(255,)), (20,20), mask)
        put(img, tmp, 540, 940, k3)
        put(img, PROBLEM_STAY, 540, 1155, k3)
    return img

def scene_ai(t):
    img=background(t); d=ImageDraw.Draw(img)
    # panel with safe margin: left 70, right 1010 (was 40/1040) → +30px left, 70px right for Shorts icons
    d.rounded_rectangle((70, 280, 1010, 1240), radius=32, fill=(15,25,35,255), outline=CYAN+(255,), width=3)
    put(img, AI_LABEL, 300, 330)
    # prompt lines — type quickly, no empty gap
    base_y=420
    for i,line in enumerate(AI_PROMPT_LINES):
        t0=0.12+i*0.18
        k=clamp01((t-t0)/0.22)
        if k<=0: continue
        bub=make_chat_bubble(line, is_user=True, size=38)
        x= 980 - bub.width//2  # right aligned inside new panel
        y= base_y + i*76
        x2= x + 70*(1-ease_out(k))
        put(img, bub, x2, y, smooth(k))
    # note line
    t_note=0.12+len(AI_PROMPT_LINES)*0.18+0.12
    if t>t_note:
        k=smooth(clamp01((t-t_note)/0.25))
        note=shaped_mask(AI_PROMPT_NOTE, 30)
        tmp=Image.new("RGBA",(note.width+30, note.height+20),(0,0,0,0))
        tmp.paste(Image.new("RGBA", note.size, MUTED+(255,)), (15,10), note)
        put(img, tmp, 540, base_y+len(AI_PROMPT_LINES)*76+30, k)
    # replies — start ~1.0s after prompt, no large empty (QA 00:07–00:09)
    reply_start=1.15
    for i,reply in enumerate(AI_REPLIES):
        t0=reply_start+i*0.38
        k=pop(clamp01((t-t0)/0.28))
        if k<=0: continue
        bub=make_chat_bubble(reply, is_user=False, size=38)
        x= 100 + bub.width//2
        y= 760 + i*145
        y2= y + 16*(1-ease_out(k))
        put(img, scaled(bub, k), x, y2)
        # small check — font-safe dot, not yellow square
        if t>t0+0.45:
            put(img, pill_sprite("✓", 26, LIME, (0,0,0,0)), x+ bub.width//2 + 22, y, smooth((t-t0-0.45)/0.18))
    return img

def scene_cards(t):
    img=background(t); d=ImageDraw.Draw(img)
    for i in range(3):
        y=CARD_Y[i]; col=CARD_COL[i]
        # sequential: each card starts 0.55s after previous
        t0=i*0.55
        if t < t0: continue
        # slide + fade
        prog=smooth(clamp01((t - t0)/0.38))
        dx= int((1-ease_out(clamp01((t - t0)/0.38)))*700)
        alpha=prog
        # card bg with alpha
        # draw with translated x
        x1,y1,x2,y2=70+dx, y, 1010+dx, y+280
        # use layer for alpha? draw directly
        d.rounded_rectangle((x1, y1, x2, y2), radius=26, fill=PANEL2+(int(255*alpha),), outline=col+(int(255*alpha),), width=3)
        if alpha>0.1:
            draw_card_icon(d, 150+dx, y+70, col, CARD_ICON_TXT[i])
            # title — larger (+12%)
            mask=shaped_mask(CARD_TITLE[i], 52)
            tmp=Image.new("RGBA",(mask.width+20, mask.height+20),(0,0,0,0))
            tmp.paste(Image.new("RGBA", mask.size, col+(255,)), (10,10), mask)
            img.alpha_composite(tmp, (230+dx, y+28))
            # body larger
            body_mask=shaped_mask(CARD_BODY[i], 40)
            tmp2=Image.new("RGBA",(body_mask.width+20, body_mask.height+20),(0,0,0,0))
            tmp2.paste(Image.new("RGBA", body_mask.size, WHITE+(255,)), (10,10), body_mask)
            img.alpha_composite(tmp2, (230+dx, y+100))
            badge=pill_sprite(f"{i+1}", 44, WHITE, col+(255,))
            put(img, badge, 950+dx, y+40, alpha)
        # glow when active (focus one at a time)
        active_start=0.6+i*0.55; active_end=active_start+0.9
        if active_start < t < active_end:
            glow=0.5+0.5*math.sin(math.tau*t/0.7)
            d.rounded_rectangle((68+dx, y-2, 1012+dx, y+282), radius=28, outline=col+(int(140+90*glow),), width=4)
        # hearts after highlight
        if t> active_end:
            for n in range(2):
                u=(t - (active_end+0.1+n*0.25))/1.0
                if 0<u<1:
                    hx= 680+dx + n*50; hy= y+190 - 50*u; a=int(200*(1-u))
                    d.ellipse((hx-7, hy-7, hx+7, hy+7), fill=CORAL+(a,))
    return img

def scene_ask(t):
    img=background(t); fx,fd=new_layer()
    bob= math.sin(t*3.0)*10
    put(img, scaled(ASK_Q1, 1+0.04*math.sin(math.tau*t/1.0)), W/2, 680+bob)
    put(img, ASK_Q2, W/2, 860+bob)
    # meanings line under Q2 (QA CTA must show 1/2/3 meaning)
    put(img, ASK_MEANINGS, W/2, 930+bob, smooth(clamp01((t-0.35)/0.3)))
    for i,pill in enumerate(ASK_PILLS):
        x= 300 + i*240; y= 1020 + 8*math.sin(math.tau*t/0.9 + i)
        k=pop(clamp01((t - 0.3 - i*0.12)/0.25))
        put(img, scaled(pill, k), x, y)
    for n in range(5):
        u=(t - (1.0+n*0.35))/1.0
        if 0<u<1:
            bx= 260 + (n%3)*260; by= 1320 - 80*ease_out(u)
            a=int(240*smooth(u/0.2)*(1-smooth((u-0.7)/0.3)))
            if a>5:
                fd.rounded_rectangle((bx-80, by-30, bx+80, by+30), radius=20, fill=PANEL2+(a,), outline=CYAN+(a,), width=2)
                fd.rounded_rectangle((bx-50, by-10, bx+30, by+4), radius=5, fill=MUTED+(a,))
                fd.rounded_rectangle((bx-50, by+10, bx+50, by+22), radius=5, fill=(96,122,142,a))
    img.alpha_composite(fx)
    return img

def draw_caption(img, text):
    img=img.convert("RGBA"); mask=shaped_mask(text, CAPTION_SIZE)
    x=(W-mask.width)//2; d=ImageDraw.Draw(img)
    d.rounded_rectangle((x-28, CAPTION_Y-18, x+mask.width+28, CAPTION_Y+mask.height+18), radius=28, fill=(3,10,19,232), outline=(59,81,99,200), width=3)
    draw_text(img, text, W//2, CAPTION_Y, CAPTION_SIZE, WHITE, 900)
    return img

def frames(mode):
    if mode=="hook":
        plan=[("hook",3.0, None)]
    elif mode=="2d":
        plan=[("problem",2.5, None),("cards",4.5, None),("ask",2.5, None)]
    else:
        # QA timeline: 0-2.5 hook, 2.5-5.5 problem(3.0), 5.5-11.0 ai(5.5), 11.0-16.5 cards(5.5), 16.5-21.0 ask(4.5) =21s
        plan=[("hook",2.5, CAP_HOOK),("problem",3.0, CAP_PROBLEM),("ai",5.5, CAP_AI),("cards",5.5, CAP_CARDS),("ask",4.5, None)]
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
    # QA: 8 Mbps for 1080p motion graphics
    cmd=[ffmpeg,"-hide_banner","-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","pipe:","-an","-c:v","libx264","-preset","medium","-b:v","8000k","-maxrate","8000k","-bufsize","16000k","-pix_fmt","yuv420p","-r",str(FPS),"-movflags","+faststart",str(output)]
    proc=subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n=0
    try:
        for frame in frame_iter:
            proc.stdin.write(frame.tobytes()); n+=1
    except BrokenPipeError:
        proc.stdin.close(); raise RuntimeError("FFmpeg বন্ধ হয়ে গেছে।")
    finally:
        if proc.stdin and not proc.stdin.closed: proc.stdin.close()
    code=proc.wait()
    if code: raise RuntimeError(f"FFmpeg exit {code}")
    print(f"Rendered {output} ({W}x{H}, {FPS} fps, {n} frames, {n/FPS:.1f}s) bitrate 8M")

def main():
    p=argparse.ArgumentParser(); p.add_argument("--only-2d", action="store_true"); p.add_argument("--only-hook", action="store_true"); p.add_argument("--output", type=Path, default=None)
    args=p.parse_args(); out_dir=ROOT.parent/"outputs"
    if args.only_hook:
        output=args.output or out_dir/"hook_damkoto_2d.mp4"; encode(frames("hook"), output.resolve())
    elif args.only_2d:
        output=args.output or out_dir/"short_damkoto_2d.mp4"; encode(frames("2d"), output.resolve())
    else:
        output=args.output or out_dir/"short_damkoto_draft.mp4"; encode(frames("draft"), output.resolve())
if __name__=="__main__": main()
