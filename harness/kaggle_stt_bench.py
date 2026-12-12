"""Real human speech (Google FLEURS hi/en clips from the voice2 dataset) -> Kaggle GPU speech server -> WER / CER + latency.

Each clip is sent clean and mixed with airport-style babble (three other speakers summed) at 5 dB SNR.
    python harness/kaggle_stt_bench.py --models turbo,tara --n 40
Reads KAGGLE_SPEECH_KEY / KAGGLE_SPEECH_TOPIC from %USERPROFILE%\\.turant-kaggle.env (never printed).
"""
import argparse, io, json, os, random, statistics, sys, time, unicodedata, urllib.parse, urllib.request, wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get("VOICE2_DATA") or os.path.join(HERE, "..", "..", "bfb-voice2", "harness", "audio", "voice2-dataset")
PROMPT = "Cyber fraud helpline call in India. SBI, HDFC, ICICI, Axis Bank, Kotak, PNB, Bank of Baroda, PhonePe, Google Pay, Paytm, UPI, KYC, OTP, 1930, rupees, hazaar, lakh."
SHORT_PROMPT = "Indian English, Hindi and Hinglish. SBI, HDFC, ICICI, Axis Bank, Kotak, PNB, Bank of Baroda, PhonePe, Google Pay, Paytm, UPI, KYC, OTP, UTR, rupees."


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
    import soundfile as sf
    x, sr = sf.read(path, dtype="float32", always_2d=True)
    x = x.mean(axis=1)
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


def far(x, rng):
    """Phone held away from the mouth: room echo (0.4 s decay), voice 20 dB quieter, fan/room noise at 10 dB SNR."""
    r = np.random.default_rng(rng.randrange(1 << 30))
    t = np.arange(int(0.4 * 16000)) / 16000
    ir = r.standard_normal(len(t)) * np.exp(-t / 0.08)
    ir[0] = 1.0
    y = np.convolve(x, ir)[: len(x)]
    y = y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x)) * 0.1
    n = np.cumsum(r.standard_normal(len(y))) ; n -= np.convolve(n, np.ones(400) / 400, "same")  # low rumble + hiss
    n = n / (np.sqrt(np.mean(n ** 2)) + 1e-9) * np.sqrt(np.mean(y ** 2)) / (10 ** 0.5)
    return (y + n).astype(np.float32)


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
    ap.add_argument("--url", default="", help="server base URL (default: the Kaggle tunnel from ntfy)")
    ap.add_argument("--prepared", help="voice_e2e_audio.py manifest with pre-rendered conditions")
    ap.add_argument("--only", help="comma-separated IDs from the prepared manifest")
    a = ap.parse_args()
    e = env()
    url = a.url or tunnel(e["KAGGLE_SPEECH_TOPIC"])
    rng = random.Random(1930)
    rows = []
    if a.prepared:
        with open(a.prepared, encoding="utf-8") as fh:
            prepared = json.load(fh)
        only = set(a.only.split(",")) if a.only else None
        cases = ((c, c["condition"], read_wav(os.path.join(os.path.dirname(a.prepared), c["file"])))
                 for c in prepared if c["source"] != "edge" and (only is None or c["id"] in only))
    else:
        with open(os.path.join(DATA, "manifest.json"), encoding="utf-8") as fh:
            man = json.load(fh)
        cases = human_cases(man, a.n, a.snr, rng)
    for c, cond, x in cases:
        body = to_wav(x)
        for model in a.models.split(","):
            language = "auto" if model.endswith("-auto") else "en" if model.endswith("-en") else c["lang"]
            prompt = "" if model.endswith("-noprompt") else SHORT_PROMPT if model.endswith("-short") else PROMPT
            model_name = model.removesuffix("-noprompt").removesuffix("-auto").removesuffix("-en").removesuffix("-short")
            qs = urllib.parse.urlencode({"lang": language, "prompt": prompt, "model": model_name})
            req = urllib.request.Request(f"{url}/stt?{qs}", data=body, headers={"x-key": e["KAGGLE_SPEECH_KEY"], "content-type": "audio/wav"})
            t = time.perf_counter()
            got, error, model_ms = "", None, None
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    result = json.loads(r.read())
                    got, model_ms = result.get("text", ""), result.get("ms")
            except Exception as ex:
                error = str(ex)[:80]
                print("ERR", model, c["id"], error, file=sys.stderr)
            ms = (time.perf_counter() - t) * 1000
            ref, hyp = norm(c["text"]), norm(got)
            rows.append({"id": c["id"], "lang": c["lang"], "cond": cond, "model": model, "ms": round(ms),
                         "model_ms": model_ms, "error": error, "source": c.get("source"),
                         "w_err": edits(ref.split(), hyp.split()), "w_n": len(ref.split()),
                         "c_err": edits(ref.replace(" ", ""), hyp.replace(" ", "")), "c_n": len(ref.replace(" ", "")),
                         "ref": c["text"], "hyp": got})
    if not rows:
        ap.error("no cases match the manifest and selection")
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "w", encoding="utf-8") as fh:
        json.dump(rows, fh, ensure_ascii=False, indent=1)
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


def human_cases(man, count, snr, rng):
    for lang in ("en", "hi"):
        pool = [c for c in man if c["lang"] == lang]
        clips = pool[:count]
        audio = {c["id"]: read_wav(os.path.join(DATA, c["file"])) for c in pool[:max(4, count)]}
        for c in clips:
            others = rng.sample([x for key, x in audio.items() if key != c["id"]], 3)
            x0 = audio[c["id"]]
            for cond, x in (("clean", x0), (f"babble{snr:g}dB", babble(x0, others, snr, rng)),
                            ("far-mic", far(x0, rng)), ("fast1.2x", np.interp(np.arange(0, len(x0) - 1, 1.2), np.arange(len(x0)), x0).astype(np.float32))):
                yield c, cond, x


if __name__ == "__main__":
    main()
