"""Sequential Edge TTS and OpenVINO Whisper replay. Input is a JSON list of clips.
Every clip has id, lang and text. Optional voice, spoken (TTS input) and file (supplied human audio).
The manifest order, references and model directory are shared between both decoder conditions.
"""
import argparse
import asyncio
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time

import edge_tts
import numpy as np
import openvino_genai as ov

VOICES = dict(en="en-IN-NeerjaNeural", hi="hi-IN-SwaraNeural", hinglish="hi-IN-MadhurNeural",
              bn="bn-IN-TanishaaNeural", mr="mr-IN-AarohiNeural", ta="ta-IN-PallaviNeural",
              te="te-IN-ShrutiNeural", kn="kn-IN-SapnaNeural")
DOMAIN = "UPI, UTR, SBI, HDFC, ICICI, Axis Bank, OTP, 1930, rupees, paanch hazaar, डेढ़ लाख, पाँच हज़ार."


async def render(text, voice, path):
    import tempfile
    for attempt in range(3):
        try:
            with tempfile.NamedTemporaryFile(dir=path.parent, suffix=".mp3", delete=False) as tmp:
                temp = Path(tmp.name)
            await asyncio.wait_for(edge_tts.Communicate(text, voice).save(str(temp)), 30)
            if temp.stat().st_size < 500:
                raise ValueError("empty synthesis")
            temp.replace(path)
            return
        except Exception:
            if attempt == 2:
                raise
            await asyncio.sleep(2 ** attempt)
        finally:
            temp.unlink(missing_ok=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("manifest", type=Path)
    ap.add_argument("output", type=Path)
    ap.add_argument("--model", default=os.getenv("VOICE_OV_MODEL"), required=not os.getenv("VOICE_OV_MODEL"))
    ap.add_argument("--prompt-test", action="store_true")
    args = ap.parse_args()
    rows = json.loads(args.manifest.read_text(encoding="utf-8"))
    cache = args.output.parent / "audio"
    cache.mkdir(exist_ok=True, parents=True)
    pipe = ov.WhisperPipeline(str(args.model), "GPU")
    out = []
    for row in rows:
        lang = row["lang"]
        human = bool(row.get("file"))
        voice = row.get("voice", VOICES.get(lang))
        spoken = row.get("spoken", row["text"])
        if human:
            path = args.manifest.parent / row["file"]
        else:
            key = hashlib.sha256((voice + "\0" + spoken).encode()).hexdigest()[:20]
            path = cache / (key + ".mp3")
            if not path.exists():
                asyncio.run(render(spoken, voice, path))
        data = subprocess.run(["ffmpeg", "-v", "error", "-threads", "1", "-i", str(path),
                               "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                              capture_output=True, check=True, timeout=60).stdout
        samples = np.frombuffer(data, dtype=np.float32).tolist()
        result = dict(id=row["id"], lang=lang, source="human" if human else "synthetic",
                      voice=None if human else voice, sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                      audio=path.name, model=Path(args.model).name, seconds=len(samples) / 16000)
        for mode in (["plain", "domain"] if args.prompt_test else ["plain"]):
            cfg = pipe.get_generation_config()
            cfg.language = "<|" + ("hi" if lang == "hinglish" else lang) + "|>"
            cfg.task = "transcribe"
            if mode == "domain":
                cfg.initial_prompt = DOMAIN
            start = time.perf_counter()
            transcript = pipe.generate(samples, cfg).texts[0].strip()
            result[mode] = dict(text=transcript, ms=round(1000 * (time.perf_counter() - start)))
        out.append(result)
    args.output.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
