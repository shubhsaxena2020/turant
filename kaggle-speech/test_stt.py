import json, os, re, subprocess, sys, time, urllib.request, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
SC = os.path.join(HERE, "..", "harness", "scenarios")
cfg = dict(l.strip().split("=", 1) for l in open(os.path.expanduser("~/.turant-kaggle.env")) if "=" in l)
KEY = cfg["KAGGLE_SPEECH_KEY"]
url = subprocess.run(["powershell", "-NoProfile", "-File", os.path.join(HERE, "find-url.ps1")], capture_output=True, text=True).stdout.strip()
print("url:", url)
PROMPT = "SBI HDFC ICICI Axis PhonePe Google Pay Paytm UPI KYC OTP 1930 rupees hazaar lakh"

def edit(a, b):
    a, b = list(a), list(b)
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[-1] / max(1, len(a))
def norm(t): return re.sub(r"[^\w\s]", "", t.lower().replace("।", " ")).split()
def metric(lang, ref, hyp):
    if lang == "hi": return "CER", edit(" ".join(norm(ref)).replace(" ", ""), " ".join(norm(hyp)).replace(" ", ""))
    return "WER", edit(norm(ref), norm(hyp))

def call(wav, lang, model, prompt=""):
    q = {"lang": lang, "model": model}
    if prompt: q["prompt"] = prompt
    req = urllib.request.Request(url + "/stt?" + urllib.parse.urlencode(q), data=open(wav, "rb").read(), method="POST",
                                 headers={"x-key": KEY, "Content-Type": "application/octet-stream", "User-Agent": "turant-test"})
    t = time.time(); r = json.load(urllib.request.urlopen(req, timeout=120)); return r, int((time.time() - t) * 1000)

clips = json.load(open(os.path.join(SC, "human.json"), encoding="utf-8"))
print("| clip | lang | model | prompt | rtt ms | srv ms | metric | hyp |")
for c in clips:
    wav = os.path.join(SC, c["file"])
    for model in ("turbo", "tara"):
        for pr in ("", PROMPT):
            if pr and c is not clips[0] and c is not clips[2]: continue
            call(wav, c["lang"], model, pr) if False else None
            try:
                r, rtt = call(wav, c["lang"], model, pr)
                m, v = metric(c["lang"], c["text"], r["text"])
                print(f"| {c['id'][-8:]} | {c['lang']} | {model} | {'Y' if pr else 'N'} | {rtt} | {r['ms']} | {m} {v:.3f} | {r['text'][:60]} |")
            except Exception as e:
                print(f"| {c['id'][-8:]} | {c['lang']} | {model} | {'Y' if pr else 'N'} | ERR {e} |")
