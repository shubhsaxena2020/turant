"""Turant speech-to-text on this laptop: Whisper large-v3-turbo (int8, OpenVINO) on the Intel Arc GPU.

    <clipping .venv-asr python> brain/local_stt.py            # 127.0.0.1:8792, model from TURANT_STT_MODEL
GET  /health                     -> {ok, device, model}
POST /stt?lang=en|hi|auto&prompt=...   body: WAV (16 kHz mono preferred)   header x-key   -> {text, ms}
Loopback only; the brain forwards audio from any phone or laptop that uses the site. One request at a time on the GPU.
"""
import hmac, io, json, os, sys, threading, time, wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import numpy as np
import openvino_genai as og

MODEL = os.environ.get("TURANT_STT_MODEL") or r"C:\Users\shubh\Projects\clipping\models\whisper-large-v3-turbo-int8-ov"
KEY = os.environ.get("KAGGLE_SPEECH_KEY", "")
PORT = int(os.environ.get("TURANT_STT_PORT", "8792"))

lock = threading.Lock()


def pcm16k(body: bytes) -> np.ndarray:
    with wave.open(io.BytesIO(body), "rb") as w:
        sr, ch, width, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    if width == 2:
        x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768
    elif width == 4:
        x = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648
    else:
        raise ValueError("unsupported sample width")
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    if sr != 16000:
        x = np.interp(np.linspace(0, len(x) - 1, int(len(x) * 16000 / sr)), np.arange(len(x)), x).astype(np.float32)
    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    if 0 < peak < 0.5:  # a far or quiet microphone: bring speech up to a normal level
        x = x * min(0.5 / peak, 20.0)
    return x.astype(np.float32)


SUPPORTED = {"en", "hi", "bn", "mr", "ta", "te", "kn"}


def transcribe(audio: np.ndarray, lang: str, prompt: str, langs=()):
    cfg = pipe.get_generation_config()
    cfg.task = "transcribe"
    if langs:
        # GenAI's detector takes the argmax over exactly these token IDs.
        tokens = cfg.lang_to_id
        cfg.lang_to_id = {f"<|{code}|>": tokens[f"<|{code}|>"] for code in langs}
        lang = langs[0] if len(langs) == 1 else "auto"
    cfg.language = f"<|{lang}|>" if lang in (SUPPORTED if langs else {"hi", "en"}) else None
    cfg.return_timestamps = False
    cfg.max_new_tokens = 220
    cfg.num_beams = 1
    cfg.initial_prompt = prompt[:400] if prompt else None
    with lock:
        out = pipe.generate(audio, cfg)
    text = " ".join(str(t) for t in out.texts).strip()
    if len(langs) == 2 and "hi" in langs and any("\u0600" <= c <= "\u06ff" for c in text):
        return transcribe(audio, "hi", prompt, ("hi",))
    return text, out.language


NOISE = {"", "you", "thank you", "thanks for watching", "bye", "."}


class H(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *a):
        pass

    def do_GET(self):
        if urlparse(self.path).path == "/health":
            return self._send(200, {"ok": True, "device": DEVICE, "model": os.path.basename(MODEL)})
        self._send(404, {"error": "not found"})

    def do_POST(self):
        u = urlparse(self.path)
        if u.path != "/stt":
            return self._send(404, {"error": "not found"})
        if not KEY or not hmac.compare_digest(self.headers.get("x-key", ""), KEY):
            return self._send(401, {"error": "unauthorised"})
        n = int(self.headers.get("content-length") or 0)
        if n <= 0 or n > 3_000_000:
            return self._send(413, {"error": "size"})
        q = parse_qs(u.query)
        langs = q["langs"][0].split(",") if "langs" in q else []
        if len(langs) > 2 or len(langs) != len(set(langs)) or any(code not in SUPPORTED for code in langs):
            return self._send(400, {"error": "invalid speech languages"})
        t = time.time()
        try:
            audio = pcm16k(self.rfile.read(n))
            text, language = transcribe(audio, q.get("lang", ["auto"])[0], q.get("prompt", [""])[0], langs) if len(audio) > 4000 else ("", "")
        except Exception as e:
            print("stt error:", e, flush=True)
            return self._send(400, {"error": "bad audio"})
        if text.lower().strip(" .!") in NOISE:
            text = ""
        ms = int((time.time() - t) * 1000)
        print(f"{time.strftime('%H:%M:%S')} {q.get('lang', ['auto'])[0]} {len(audio) / 16000:.1f}s audio -> {ms} ms", flush=True)
        self._send(200, {"text": text, "lang": language, "ms": ms})


def load_model():
    try:
        return og.WhisperPipeline(MODEL, "GPU"), "GPU"
    except Exception as e:  # no usable GPU driver: slower, still correct
        print("GPU failed:", e, "- using CPU", flush=True)
        return og.WhisperPipeline(MODEL, "CPU"), "CPU"


if __name__ == "__main__":
    pipe, DEVICE = load_model()
    transcribe(np.zeros(16000, dtype=np.float32), "en", "")  # warm-up: first GPU compile
    print(f"Turant speech-to-text on {DEVICE}, http://127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
