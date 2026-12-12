# Turant GPU speech server (Kaggle kernel). Placeholders are filled by push.ps1 at push time.
import os, sys, time, re, subprocess, threading, hmac, io, glob, ctypes, urllib.request, traceback

KEY = "__KEY__"
TOPIC = "__TOPIC__"
MODEL_REPOS = ["deepdml/faster-whisper-large-v3-turbo-ct2", "mobiuslabsgmbh/faster-whisper-large-v3-turbo"]
PORT = 8000
MAX_SECONDS = 5 * 3600
T0 = time.time()

def ntfy(msg):
    try:
        req = urllib.request.Request("https://ntfy.sh/" + TOPIC, data=msg.encode()[:3500], method="POST")
        urllib.request.urlopen(req, timeout=15).read()
    except Exception as e:
        print("ntfy fail", e, flush=True)

def sh(cmd):
    print("$", cmd, flush=True)
    return subprocess.run(cmd, shell=True, capture_output=True, text=True)

try:
    r = sh(f"{sys.executable} -m pip install -q faster-whisper fastapi uvicorn python-multipart")
    print(r.stdout[-1500:], r.stderr[-1500:], flush=True)
    # make sure cuBLAS / cuDNN (CUDA 12) are loadable by ctranslate2
    r = sh(f"{sys.executable} -m pip install -q nvidia-cublas-cu12 'nvidia-cudnn-cu12>=9,<10'")
    print(r.stdout[-800:], r.stderr[-800:], flush=True)
    import site
    for sp in site.getsitepackages():
        for pat in ("nvidia/cublas/lib/libcublas.so*", "nvidia/cublas/lib/libcublasLt.so*", "nvidia/cudnn/lib/libcudnn*.so*"):
            for f in sorted(glob.glob(os.path.join(sp, pat))):
                try: ctypes.CDLL(f, mode=ctypes.RTLD_GLOBAL)
                except OSError as e: print("preload fail", f, e, flush=True)

    from faster_whisper import WhisperModel
    import numpy as np
    model = None; model_name = None
    for repo in MODEL_REPOS:
        try:
            model = WhisperModel(repo, device="cuda", compute_type="float16")
            model_name = repo; break
        except Exception as e:
            print("model load fail", repo, e, flush=True); ntfy(f"ERR: model {repo}: {e}"[:500])
    if model is None:
        raise RuntimeError("no model loaded")
    list(model.transcribe(np.zeros(16000 * 2, dtype=np.float32), language="en", beam_size=1)[0])  # warmup

    # ---- Trelis/tara (Whisper large-v3 FT for Hindi/Hinglish), transformers fp16, resident next to turbo ----
    tara = None
    try:
        import torch
        from transformers import WhisperProcessor, WhisperForConditionalGeneration
        from faster_whisper import decode_audio
        tara_proc = WhisperProcessor.from_pretrained("Trelis/tara")
        tara_model = WhisperForConditionalGeneration.from_pretrained("Trelis/tara", torch_dtype=torch.float16).to("cuda").eval()
        tara = True
        print("tara loaded", flush=True)
    except Exception as e:
        print("tara load fail", e, flush=True); ntfy(f"ERR: tara load: {e}"[:500])

    def tara_transcribe(body, lang, prompt):
        tok = tara_proc.tokenizer
        audio = decode_audio(io.BytesIO(body), sampling_rate=16000)
        feats = tara_proc(audio, sampling_rate=16000, return_tensors="pt").input_features.to("cuda", torch.float16)
        l = "<|en|>" if lang == "en" else "<|hi|>"
        toks = ["<|startoftranscript|>", l] + ([] if lang == "en" else ["<|mixedcode|>"]) + ["<|transcribe|>", "<|notimestamps|>"]
        ids = tok.convert_tokens_to_ids(toks)
        pre = []
        if prompt:
            pre = [tok.convert_tokens_to_ids("<|startofprev|>")] + tok.encode(" " + prompt, add_special_tokens=False)
        dec = torch.tensor([pre + ids], device="cuda")
        with torch.no_grad():
            try:
                out = tara_model.generate(input_features=feats, decoder_input_ids=dec, do_sample=False, num_beams=1, max_new_tokens=128)
                out = out[:, dec.shape[1]:] if out.shape[1] > dec.shape[1] and torch.equal(out[0, :dec.shape[1]], dec[0]) else out
            except Exception as e:
                print("tara token-order path failed, fallback:", e, flush=True)
                out = tara_model.generate(input_features=feats, language=("en" if lang == "en" else "hi"), task="transcribe", do_sample=False, num_beams=1, max_new_tokens=128)
        return tok.batch_decode(out, skip_special_tokens=True)[0].strip()

    from fastapi import FastAPI, Request, HTTPException, Header, Query
    import uvicorn
    app = FastAPI()
    GPU = sh("nvidia-smi --query-gpu=name --format=csv,noheader").stdout.strip()
    lock = threading.Lock()  # one GPU job at a time

    def auth(k):
        if not k or not hmac.compare_digest(k.encode(), KEY.encode()):
            raise HTTPException(401, "bad key")

    @app.get("/health")
    def health(x_key: str = Header(None)):
        auth(x_key)
        return {"ok": True, "model": model_name, "tara": bool(tara), "gpu": GPU, "uptime_s": int(time.time() - T0)}

    @app.post("/stt")
    async def stt(request: Request, lang: str = "auto", prompt: str = "", mdl: str = Query("turbo", alias="model"), x_key: str = Header(None)):
        auth(x_key)
        t = time.time()
        body = await request.body()
        if not body: raise HTTPException(400, "empty body")
        language = None if lang == "auto" else lang
        def run():
            with lock:
                if mdl == "tara":
                    if not tara: raise HTTPException(503, "tara not loaded")
                    return tara_transcribe(body, "en" if lang == "en" else "hi", prompt[:400]), ("en" if lang == "en" else "hi")
                segs, info = model.transcribe(
                    io.BytesIO(body), language=language, beam_size=2, vad_filter=True,
                    condition_on_previous_text=False, temperature=0.0,
                    initial_prompt=(prompt[:400] or None))
                return " ".join(s.text.strip() for s in segs).strip(), info.language
        import asyncio
        text, det = await asyncio.get_event_loop().run_in_executor(None, run)
        return {"text": text, "lang": det, "ms": int((time.time() - t) * 1000)}

    # ---- TTS hook: add a model loader above and a POST /tts endpoint here (same auth(), same `lock`). ----

    threading.Thread(target=lambda: uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning"), daemon=True).start()
    time.sleep(3)

    sh("curl -sL -o /tmp/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 && chmod +x /tmp/cloudflared")
    cf = subprocess.Popen(["/tmp/cloudflared", "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{PORT}"],
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    url_box = {}
    def reader():
        for line in cf.stdout:
            m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
            if m and "url" not in url_box: url_box["url"] = m.group(0)
    threading.Thread(target=reader, daemon=True).start()
    for _ in range(60):
        if "url" in url_box: break
        time.sleep(1)
    if "url" not in url_box: raise RuntimeError("no tunnel url")
    print("tunnel up", flush=True)
    while time.time() - T0 < MAX_SECONDS:
        ntfy(url_box["url"])
        time.sleep(120)
    cf.terminate()
except Exception:
    tb = traceback.format_exc()
    print(tb, flush=True)
    ntfy("ERR: " + tb[-1500:])
    sys.exit(1)
