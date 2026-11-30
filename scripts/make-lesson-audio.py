# 自動產生互動課文的語音（GitHub Actions 會執行，老師不用動）
# 讀 lessons/*/index.html 裡的單字表 V 和課文 P，用 Kokoro 語音合成，輸出同資料夾的 audio.json
import base64, glob, json, os, re, subprocess, sys
import soundfile as sf
from kokoro_onnx import Kokoro

VOICE = os.environ.get("VOICE", "af_heart")
k = Kokoro("model/kokoro.onnx", "model/voices.bin")

def clean(s):
    s = re.sub(r"\[\[([^|\]]+)\|[^\]]+\]\]", r"\1", s)
    s = re.sub(r"\{(?:if|vpp):([^}]+)\}", r"\1", s)
    return s.replace("“", '"').replace("”", '"')

def mp3(text, speed):
    samples, sr = k.create(text, voice=VOICE, speed=speed, lang="en-us")
    sf.write("/tmp/t.wav", samples, sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/t.wav", "-ac", "1", "-b:a", "48k", "/tmp/t.mp3"], check=True)
    return base64.b64encode(open("/tmp/t.mp3", "rb").read()).decode()

for page in sorted(glob.glob("lessons/*/index.html")):
    html = open(page, encoding="utf-8").read()
    if "const V = {" not in html:
        continue
    vb = html[html.index("const V = {"):html.index("};", html.index("const V = {"))]
    pb = html[html.index("const P = ["):html.index("];", html.index("const P = ["))]
    jobs = {}
    for key, w, ex in re.findall(r'^\s*"?([^":\n]+?)"?:\{w:"([^"]+)".*?ex:"([^"]+)"', vb, re.M):
        jobs["w:" + key] = (w.replace("...", " ... ").replace("(a) ", "a "), 0.88)
        jobs["x:" + key] = (ex.replace("“", '"').replace("”", '"'), 0.88)
    for i, p in enumerate(re.findall(r"\{en:`(.*?)`", pb, re.S)):
        jobs[f"p:{i}"] = (clean(p), 0.92)
    out = {key: mp3(t, sp) for key, (t, sp) in jobs.items()}
    dest = os.path.join(os.path.dirname(page), "audio.json")
    json.dump(out, open(dest, "w"))
    print(f"{dest}: {len(out)} 段語音")
