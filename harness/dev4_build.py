"""Dev set 4 (development only; never blind set 3): corpus stories spoken by six Microsoft multilingual voices the
harness has never used, each clip also put through one channel condition.

  analysis half A: Emma (en-US), William (en-AU)      check half B: Brian, Ava (en-US), Hyunsu (ko-KR)
  conditions (one per clip; each half gets all four across its cases): phone8k = G.711 mu-law at 8 kHz, 300-3400 Hz band (a phone call);
                                       fast = 1.15x tempo; slow = 0.88x tempo; pink10 = pink noise at 10 dB SNR
Writes plan_dev4.json and audio/{clean,noisy}/ files; re-running renders only what is missing.

  python dev4_build.py            then   HARNESS_PLAN=plan_dev4.json <venv python> asr_alt.py --model models/whisper-large-v3-int8-ov --name dev4lv3 --tiers all
"""
import asyncio
import json
import os
import subprocess

import edge_tts
from common import CLEAN_DIR, HERE, NOISY_DIR
from noise import mix, read_wav, rng_for, write_wav  # same noise model as the main harness

A = ["en-US-EmmaMultilingualNeural", "en-AU-WilliamMultilingualNeural"]  # Andrew returns no audio for Indian scripts
B = ["en-US-BrianMultilingualNeural", "en-US-AvaMultilingualNeural", "ko-KR-HyunsuMultilingualNeural"]
CONDITIONS = ["phone8k", "fast", "slow", "pink10"]
PER_LANG = 8
ASR_LANG = {"hi": "<|hi|>", "en": "<|en|>", "bn": "<|bn|>", "ta": "<|ta|>", "te": "<|te|>", "mr": "<|mr|>", "kn": "<|kn|>"}


def short(v):
    return v.split("-")[2].replace("MultilingualNeural", "")


def pick_cases():
    cases = [json.loads(l) for l in open(os.path.join(HERE, "corpus", "cases.jsonl"), encoding="utf-8")]
    out = []
    for lang in ASR_LANG:
        stories = [c for c in cases if c["lang"] == lang and c.get("kind") == "story"]
        step = max(1, len(stories) // PER_LANG)
        out += stories[1::step][:PER_LANG]  # spread across the corpus, deterministic
    return out


def ff(args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True, timeout=120)


async def tts(text, voice, dst):
    if os.path.exists(dst):
        return
    mp3 = dst + ".mp3"
    await edge_tts.Communicate(text, voice).save(mp3)
    ff(["-i", mp3, "-af", "adelay=400:all=1,apad=pad_dur=0.6", "-ac", "1", "-ar", "16000", dst])
    os.remove(mp3)


def condition(src, cond, dst):
    if os.path.exists(dst):
        return
    if cond == "phone8k":
        tmp = dst + ".mulaw.wav"
        ff(["-i", src, "-af", "highpass=f=300,lowpass=f=3400", "-ar", "8000", "-ac", "1", "-c:a", "pcm_mulaw", tmp])
        ff(["-i", tmp, "-ar", "16000", "-c:a", "pcm_s16le", dst])
        os.remove(tmp)
    elif cond in ("fast", "slow"):
        ff(["-i", src, "-af", f"atempo={1.15 if cond == 'fast' else 0.88}", "-ar", "16000", "-ac", "1", dst])
    else:  # pink noise at 10 dB SNR against active speech, deterministic per file
        write_wav(dst, mix(read_wav(src), "pink", 10, rng_for(os.path.basename(dst))))


async def main():
    clips, audios, jobs = [], [], []
    for i, c in enumerate(pick_cases()):
        for half, voices in (("A", A), ("B", B)):
            voice = voices[i % len(voices)]
            clip = f"{c['id']}__{short(voice)}Dev4__r0"
            await tts(c["text"], voice, os.path.join(CLEAN_DIR, clip + ".wav"))
            # each half sees all four conditions across its cases (A: case i -> i % 4, B: shifted by 2)
            cond = CONDITIONS[(i + (0 if half == "A" else 2)) % len(CONDITIONS)]
            condition(os.path.join(CLEAN_DIR, clip + ".wav"), cond, os.path.join(NOISY_DIR, f"{clip}__{cond}.wav"))
            clips.append({"clip": clip, "case": c["id"], "lang": c["lang"], "voice": voice, "rate": "r0", "half": half})
            audios.append({"audio": clip, "clip": clip, "noise": "clean", "snr": None})
            audios.append({"audio": f"{clip}__{cond}", "clip": clip, "noise": cond, "snr": 10 if cond == "pink10" else None})
            for a in (clip, f"{clip}__{cond}"):
                jobs.append({"tid": f"{a}__{c['lang']}", "audio": a, "case": c["id"], "lang": c["lang"], "asr_lang": ASR_LANG[c["lang"]], "tier": "dev4", "half": half})
    json.dump({"clips": clips, "audios": audios, "jobs": jobs}, open(os.path.join(HERE, "plan_dev4.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(clips)} clips, {len(jobs)} jobs -> plan_dev4.json")


if __name__ == "__main__":
    asyncio.run(main())
