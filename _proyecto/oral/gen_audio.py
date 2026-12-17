"""Genera el audio de las 11 conversaciones (Kokoro, voces if_sara / im_nicola) y los tiempos de cada línea."""
import sys, json, re, subprocess, numpy as np, soundfile as sf
sys.path.insert(0, "/home/claude/work/oral")
import oral_data as od
from kokoro_onnx import Kokoro
k = Kokoro("/home/claude/voices/kokoro.onnx", "/home/claude/voices/voices.bin")
V = {"f": "if_sara", "m": "im_nicola"}
out = {}
only = sys.argv[1:]
for t in od.TOPICS:
    if only and t["id"] not in only: continue
    parts, offs, pos, sr, prev = [], [], 0.0, 24000, None
    for who, it, es in t["lines"]:
        txt = re.sub(r"[«»]", "", it)
        s, sr = k.create(txt, voice=V[t["sp"][who][1]], speed=0.95, lang="it")
        gap = 0.0 if prev is None else (0.55 if who != prev else 0.3)
        if gap: parts.append(np.zeros(int(gap * sr), dtype=np.float32)); pos += gap
        offs.append(round(pos, 2)); parts.append(s.astype(np.float32)); pos += len(s) / sr; prev = who
    audio = np.concatenate(parts + [np.zeros(int(0.6 * sr), dtype=np.float32)])
    wav = f"/home/claude/work/oral/audio/{t['id']}.wav"; sf.write(wav, audio, sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-b:a", "56k", f"/home/claude/work/oral/audio/{t['id']}.mp3"], check=True)
    out[t["id"]] = {"offs": offs, "dur": round(len(audio) / sr, 1)}
    json.dump(out, open(f"/home/claude/work/oral/audio/times-{'-'.join(only) or 'all'}.json", "w"))
    print(t["id"], out[t["id"]]["dur"], "s", flush=True)
