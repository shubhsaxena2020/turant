"""Real human speech (Google FLEURS hi/en clips from the voice2 dataset) -> Kaggle GPU speech server -> WER / CER + latency.

Each clip is sent clean and mixed with airport-style babble (three other speakers summed) at 5 dB SNR.
    python harness/kaggle_stt_bench.py --models turbo,tara --n 40
Reads KAGGLE_SPEECH_KEY / KAGGLE_SPEECH_TOPIC from %USERPROFILE%\\.turant-kaggle.env (never printed).
"""
import argparse, io, json, os, random, statistics, sys, time, unicodedata, urllib.parse, urllib.request, wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get("VOICE2_DATA") or os.path.join(HERE, "..", "..", "bfb-voice2", "harness", "audio", "voice2-dataset")
PROMPT = "Cyber fraud helpline call in India. SBI, HDFC, ICICI, Axis Bank, PhonePe, Google Pay, Paytm, UPI, KYC, OTP, 1930, rupees, hazaar, lakh."


def env():
    out = {}
    with open(os.path.join(os.path.expanduser("~"), ".turant-kaggle.env"), encoding="utf-8") as fh:
        for line in fh:
            if "=" in line:
                k, v = line.strip().split("=", 1)
                out[k] = v
    return out


def tunnel(topic):
    with urllib.request.urlopen(f"https://ntfy.sh/{topic}/json?poll=1&since=6h", timeout=10) as r:
        urls = [json.loads(l).get("message", "").strip() for l in r.read().decode().splitlines() if l.strip()]
    urls = [u for u in urls if u.startswith("https://") and u.endswith("trycloudflare.com")]
    if not urls:
        sys.exit("no tunnel address announced yet")
    return urls[-1]


def read_wav(path):
    with wave.open(path, "rb") as w:
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    if sr != 16000:  # linear resample is enough for a benchmark
        x = np.interp(np.linspace(0, len(x) - 1, int(len(x) * 16000 / sr)), np.arange(len(x)), x).astype(np.float32)
    return x


def to_wav(x):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
    return buf.getvalue()


def babble(x, others, snr_db, rng):
    noise = np.zeros_like(x)
    for o in others:
        start = rng.randrange(0, max(1, len(o) - len(x))) if len(o) > len(x) else 0
        seg = np.resize(o[start:start + len(x)], len(x))
        noise += seg / (np.sqrt(np.mean(seg ** 2)) + 1e-9)
    p_sig = np.mean(x ** 2) + 1e-12
    noise *= np.sqrt(p_sig / (np.mean(noise ** 2) + 1e-12) / (10 ** (snr_db / 10)))
    return x + noise


def norm(s):
    s = unicodedata.normalize("NFC", s.lower())
    s = "".join(" " if unicodedata.category(c).startswith(("P", "S")) else c for c in s)
    return " ".join(s.split())


def edits(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", default="turbo,tara")
    ap.add_argument("--n", type=int, default=40, help="clips per language")
    ap.add_argument("--snr", type=float, default=5)
    ap.add_argument("--out", default=os.path.join(HERE, "reports", "kaggle-stt.json"))
    a = ap.parse_args()
    e = env()
    url = tunnel(e["KAGGLE_SPEECH_TOPIC"])
    man = json.load(open(os.path.join(DATA, "manifest.json"), encoding="utf-8"))
    rng = random.Random(1930)
    rows = []
    for lang in ("en", "hi"):
        clips = [c for c in man if c["lang"] == lang][: a.n]
        audio = {c["id"]: read_wav(os.path.join(DATA, c["file"])) for c in clips}
        for c in clips:
            others = [audio[o["id"]] for o in rng.sample([o for o in clips if o["id"] != c["id"]], 3)]
            for cond, x in (("clean", audio[c["id"]]), (f"babble{a.snr:g}dB", babble(audio[c["id"]], others, a.snr, rng))):
                body = to_wav(x)
                for model in a.models.split(","):
                    qs = urllib.parse.urlencode({"lang": lang, "prompt": PROMPT, "model": model})
                    req = urllib.request.Request(f"{url}/stt?{qs}", data=body, headers={"x-key": e["KAGGLE_SPEECH_KEY"], "content-type": "audio/wav"})
                    t = time.time()
                    try:
                        with urllib.request.urlopen(req, timeout=30) as r:
                            got = json.loads(r.read()).get("text", "")
                    except Exception as ex:
                        got = ""
                        print("ERR", model, c["id"], str(ex)[:80], file=sys.stderr)
                    ms = (time.time() - t) * 1000
                    ref, hyp = norm(c["text"]), norm(got)
                    rows.append({"id": c["id"], "lang": lang, "cond": cond, "model": model, "ms": round(ms),
                                 "w_err": edits(ref.split(), hyp.split()), "w_n": len(ref.split()),
                                 "c_err": edits(ref.replace(" ", ""), hyp.replace(" ", "")), "c_n": len(ref.replace(" ", "")),
                                 "ref": c["text"], "hyp": got})
        print(f"{lang}: {len(clips)} clips done", flush=True)
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    json.dump(rows, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("| model | lang | condition | WER % | CER % | median ms | p90 ms |")
    print("|---|---|---|---|---|---|---|")
    for model in a.models.split(","):
        for lang in ("en", "hi"):
            for cond in sorted({r["cond"] for r in rows}):
                rs = [r for r in rows if r["model"] == model and r["lang"] == lang and r["cond"] == cond]
                if not rs:
                    continue
                ms = sorted(r["ms"] for r in rs)
                print(f"| {model} | {lang} | {cond} | {100 * sum(r['w_err'] for r in rs) / sum(r['w_n'] for r in rs):.1f} | "
                      f"{100 * sum(r['c_err'] for r in rs) / sum(r['c_n'] for r in rs):.1f} | {statistics.median(ms):.0f} | {ms[int(0.9 * (len(ms) - 1))]:.0f} |")


if __name__ == "__main__":
    main()
