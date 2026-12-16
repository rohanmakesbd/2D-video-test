#!/usr/bin/env python3
"""Add voice + self-made music bed to the 'দাম কত?' draft.

Voice = 5 TTS lines (voice-00, Bangla), Music = synthesized original beds (no samples, no copyright risk).

Usage:
  .venv/bin/python motion_graphics_poc/mix_damkoto_tts.py                     # voice only
  .venv/bin/python motion_graphics_poc/mix_damkoto_tts.py --previews          # all 3 tracks
  .venv/bin/python motion_graphics_poc/mix_damkoto_tts.py --music assets/music/damkoto_track2_lofi.wav

Inputs: outputs/tts_damkoto_line*.mp3 (voice-00)
        outputs/short_damkoto_draft.mp4 (22.0s, no audio)
        assets/music/damkoto_track*.wav (make_music_damkoto.py)
Outputs: outputs/short_damkoto_voice.mp4 (voice only)
         outputs/short_damkoto_music{k}.mp4 (voice+track)
         outputs/short_damkoto_music{k}_only.mp4 (track alone -16 LUFS)
"""
import argparse, subprocess, wave
from pathlib import Path
import imageio_ffmpeg, numpy as np
from timeline_damkoto import DURATION, MUSIC_HIT, VOICE_START, MAX_PAUSE

FF=imageio_ffmpeg.get_ffmpeg_exe()
SR=44100
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/"outputs"
TMP=Path("/tmp/tts_damkoto_build")
TMP.mkdir(exist_ok=True)

SOURCE=OUT/"short_damkoto_draft.mp4"

VOICE_FILES=("tts_damkoto_line1.mp3","tts_damkoto_line2.mp3","tts_damkoto_line3.mp3","tts_damkoto_line4.mp3","tts_damkoto_line5.mp3")
PAD=0.03
MIN_GAP=0.12
VOICE_MONO_LUFS=-17.0
MIX_LUFS=-14.0
CEILING=0.89
MUSIC_SPEECH_DB=-13.0
MUSIC_GAP_DB=-6.0
ALONE_LUFS=-16.0
DUCK_ATTACK=0.12
DUCK_RELEASE=0.25
END_EARLY=0.18
TRACKS={1:"damkoto_track1_upbeat.wav",2:"damkoto_track2_lofi.wav",3:"damkoto_track3_playful.wav"}

def decode(path,ch=1):
    p=subprocess.run([FF,"-hide_banner","-loglevel","error","-i",str(path),"-f","f32le","-ac",str(ch),"-ar",str(SR),"-"],capture_output=True,check=True)
    a=np.frombuffer(p.stdout,dtype="<f4")
    return a.reshape(-1,ch).copy() if ch>1 else a.copy()
def ff_filter(x,af,ch):
    x=np.asarray(x,dtype=np.float32)
    if x.ndim==1: x=x[:,None]
    p=subprocess.run([FF,"-hide_banner","-loglevel","error","-f","f32le","-ar",str(SR),"-ac",str(ch),"-i","-","-af",af,"-f","f32le","-ar",str(SR),"-ac",str(ch),"-"],input=x.tobytes(),capture_output=True,check=True)
    a=np.frombuffer(p.stdout,dtype="<f4")
    return a.reshape(-1,ch).copy() if ch>1 else a.copy()
def write_wav16(path,x):
    x=np.asarray(x,dtype=np.float32)
    if x.ndim==1: x=x[:,None]
    pcm=(np.clip(x,-1,1)*32767).astype("<i2")
    import wave
    with wave.open(str(path),"wb") as f: f.setnchannels(pcm.shape[1]); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())
def write_wav32(path,x):
    x=np.asarray(x,dtype=np.float32)
    if x.ndim==1: x=x[:,None]
    subprocess.run([FF,"-hide_banner","-loglevel","error","-y","-f","f32le","-ar",str(SR),"-ac",str(x.shape[1]),"-i","-","-c:a","pcm_f32le",str(path)],input=x.tobytes(),check=True)
def loudness(path):
    p=subprocess.run([FF,"-hide_banner","-nostats","-i",str(path),"-af","ebur128=peak=true","-f","null","-"],capture_output=True,text=True)
    integrated=peak=None
    for line in p.stderr.splitlines():
        line=line.strip()
        if line.startswith("I:"): integrated=float(line.split()[1])
        elif line.startswith("Peak:"): peak=float(line.split()[1])
    return integrated,peak
def trim(x,thr_db=-42,pad=PAD):
    hop=SR//100; n=len(x)//hop
    rms=np.sqrt((x[:n*hop].reshape(n,hop)**2).mean(axis=1))
    idx=np.where(rms>10**(thr_db/20))[0]
    if len(idx)==0: return x
    a=max(0, int(idx[0])*hop - int(pad*SR)); b=min(len(x), (int(idx[-1])+1)*hop + int(pad*SR))
    return x[a:b]
def tighten(x,max_gap=0.20,thr_db=-42):
    hop=SR//100; n=len(x)//hop; rms=np.sqrt((x[:n*hop].reshape(n,hop)**2).mean(axis=1)); loud=rms>10**(thr_db/20)
    out,pos,removed=[],0,0.0; i=0
    while i<n:
        if loud[i]: i+=1; continue
        j=i
        while j<n and not loud[j]: j+=1
        gap=(j-i)*hop/SR
        if i>0 and j<n and gap>max_gap:
            a=i*hop+int(max_gap*SR/2); b=j*hop-int(max_gap*SR/2)
            out.append(x[pos:a]); pos=b; removed+=(b-a)/SR
        i=j
    out.append(x[pos:])
    if len(out)==1: return x
    k=int(SR*0.003); ramp=np.linspace(0,1,k,dtype=np.float32)
    for n,seg in enumerate(out):
        seg=seg.copy()
        if n>0: seg[:k]*=ramp
        if n<len(out)-1: seg[-k:]*=ramp[::-1]
        out[n]=seg
    return np.concatenate(out)
def dbfs(x): return 20*np.log10(np.sqrt(np.mean(np.square(x,dtype=np.float64)))+1e-12)

def build_voice(n):
    voice=np.zeros(n,dtype=np.float32); place=[]
    for i,start in enumerate(VOICE_START,1):
        max_pause=MAX_PAUSE[i-1] if isinstance(MAX_PAUSE,(tuple,list)) else MAX_PAUSE
        clip=tighten(trim(decode(OUT/VOICE_FILES[i-1])), max_gap=max_pause)
        a=int(start*SR); b=a+len(clip)
        if place and a/SR - place[-1][1] < MIN_GAP:
            raise SystemExit(f"line {i} starts {a/SR-place[-1][1]:.2f}s after line {i-1} ends (need {MIN_GAP}s)")
        if b>n: raise SystemExit(f"line {i} runs past end ({b/SR:.2f}s > {n/SR:.2f}s)")
        voice[a:b]+=clip
        place.append((a/SR,b/SR))
        gap=f" | pause before {a/SR-place[-2][1]:.2f}s" if len(place)>1 else ""
        print(f"line{i}: voice {a/SR:5.2f}-{b/SR:5.2f}s ({len(clip)/SR:.2f}s){gap}")
    if place[-1][1] > MUSIC_HIT:
        raise SystemExit(f"last line ends {place[-1][1]:.2f}s after hit {MUSIC_HIT}s")
    write_wav32(TMP/"voice_raw.wav", voice)
    i_raw,tp_raw=loudness(TMP/"voice_raw.wav")
    gain=VOICE_MONO_LUFS - i_raw
    voice=ff_filter(voice, f"highpass=f=60,volume={gain:.2f}dB,alimiter=limit=0.84:level=0:attack=4:release=60",1)
    print(f"\nvoice: I={i_raw} LUFS peak={tp_raw} dBFS -> gain {gain:+.2f} dB")
    write_wav32(TMP/"stem_voice.wav", voice)
    return voice,place

def duck_curve(n,place,speech_db=MUSIC_SPEECH_DB,gap_db=MUSIC_GAP_DB):
    t=np.arange(n)/SR; w=np.zeros(n)
    for k,(a,b) in enumerate(place):
        if k==len(place)-1: b=min(b-END_EARLY, MUSIC_HIT-DUCK_RELEASE)
        up=np.clip((t-(a-DUCK_ATTACK))/DUCK_ATTACK,0,1); down=np.clip(1-(t-b)/DUCK_RELEASE,0,1)
        w=np.maximum(w, np.minimum(up,down))
    w=0.5-0.5*np.cos(np.pi*w)
    return (10**((gap_db+(speech_db-gap_db)*w)/20)).astype(np.float32)

def build_music(path,n,place,duck=True,speech_db=MUSIC_SPEECH_DB,gap_db=MUSIC_GAP_DB):
    music=decode(path,ch=2)
    if len(music)<n: music=np.vstack([music, np.zeros((n-len(music),2),np.float32)])
    music=music[:n]
    write_wav32(TMP/"music_raw.wav", music)
    i_raw,_=loudness(TMP/"music_raw.wav")
    target=MIX_LUFS+gap_db
    music=music*np.float32(10**((target-i_raw)/20))
    if not duck: return music
    music=music*duck_curve(n,place,speech_db,gap_db)[:,None]
    speaking=np.zeros(n,dtype=bool)
    for a,b in place: speaking[int(a*SR):int(b*SR)]=True
    write_wav32(TMP/f"stem_{Path(path).stem}.wav", music)
    print(f"music {Path(path).name}: I={i_raw} LUFS -> gain {target-i_raw:+.2f} dB; under speech {dbfs(music[speaking]):.1f} dBFS, pauses {dbfs(music[~speaking]):.1f} dBFS")
    return music

def write_mix(voice,music,target,label,lufs=MIX_LUFS):
    mix=np.repeat(voice[:,None],2,axis=1) if voice is not None else np.zeros_like(music)
    if music is not None: mix=mix+music
    write_wav32(TMP/"mix_raw.wav", mix)
    i_mix,tp_mix=loudness(TMP/"mix_raw.wav")
    final_gain=lufs - i_mix
    final=ff_filter(mix, f"volume={final_gain:.2f}dB,alimiter=limit={CEILING}:level=0:attack=4:release=60",2)
    write_wav16(TMP/"mix.wav", final)
    i_fin,tp_fin=loudness(TMP/"mix.wav")
    print(f"{label}: raw I={i_mix} LUFS peak={tp_mix} dBFS -> gain {final_gain:+.2f} dB; final I={i_fin} LUFS peak={tp_fin} dBFS")
    subprocess.run([FF,"-hide_banner","-loglevel","error","-y","-i",str(SOURCE),"-i",str(TMP/"mix.wav"),"-map","0:v","-map","1:a","-c:v","copy","-c:a","aac","-b:a","128k","-ar",str(SR),"-t",str(DURATION),"-movflags","+faststart",str(target)],check=True)
    print(f"wrote {target.relative_to(ROOT)} ({target.stat().st_size:,} bytes)")
    def video_md5(path):
        r=subprocess.run([FF,"-hide_banner","-loglevel","error","-i",str(path),"-map","0:v","-c","copy","-f","md5","-"],capture_output=True,text=True)
        return r.stdout.strip()
    if video_md5(SOURCE)!=video_md5(target): raise SystemExit("video stream changed")

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--music",type=Path,default=None)
    ap.add_argument("--output",type=Path,default=None)
    ap.add_argument("--music-only",action="store_true")
    ap.add_argument("--speech-db",type=float,default=MUSIC_SPEECH_DB)
    ap.add_argument("--gap-db",type=float,default=MUSIC_GAP_DB)
    ap.add_argument("--previews",action="store_true")
    args=ap.parse_args()
    levels={"speech_db":args.speech_db,"gap_db":args.gap_db}
    n=int(SR*DURATION)
    voice,place=build_voice(n)
    print(f"voice level: {dbfs(voice):.1f} dBFS rms")
    if args.previews:
        for k,name in TRACKS.items():
            music=build_music(ROOT/"assets"/"music"/name, n, place, **levels)
            write_mix(voice,music, OUT/f"short_damkoto_music{k}.mp4", f"track {k} + voice")
            alone=build_music(ROOT/"assets"/"music"/name, n, place, duck=False, **levels)
            write_mix(None,alone, OUT/f"short_damkoto_music{k}_only.mp4", f"track {k} alone", lufs=ALONE_LUFS)
        return
    if args.music is None:
        write_mix(voice,None, args.output or OUT/"short_damkoto_voice.mp4", "voice only"); return
    music=build_music(args.music.resolve(), n, place, duck=not args.music_only, **levels)
    default=OUT/("short_damkoto_music_only.mp4" if args.music_only else "short_damkoto_music.mp4")
    write_mix(None if args.music_only else voice, music, args.output or default, "music only" if args.music_only else "voice+music", lufs=ALONE_LUFS if args.music_only else MIX_LUFS)

if __name__=="__main__": main()
