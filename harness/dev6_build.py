"""Dev set 6, a CHECK set (not tuned on; never blind set 3): 42 more new stories (corpus/dev6.jsonl) with plots dev set 5
does not have (online-sale QR, part-time job deposit, refund customer care, wrong transfer, a read-out transaction ID,
card points + OTP), spoken by Vivienne (half A) and Remy (half B). Built like dev set 5, whose notes follow:

42 NEW stories (corpus/dev5.jsonl, 6 per language) written to widen
coverage: short amounts (300-999), long ones (1.5-4.2 lakh), code-mixed English (OTP, debit, account, task, link), new
time / bank / app combinations. Spoken by the two Indian voices of each language, each clip also put through one
channel condition (the same four as dev set 4).

  half A = the female voice, half B = the male voice
  conditions (one per clip; each half gets all four across its cases): phone8k = G.711 mu-law at 8 kHz, 300-3400 Hz band (a phone call);
                                       fast = 1.15x tempo; slow = 0.88x tempo; pink10 = pink noise at 10 dB SNR
Writes plan_dev6.json (+ plan_dev6_<model group>.json for the in-page models) and audio/{clean,noisy}/ files; re-running renders only what is missing.

  python dev6_build.py            then   bash dev6_inpage.sh
"""
import asyncio
import json
import os
import subprocess

import edge_tts
from common import CLEAN_DIR, HERE, NOISY_DIR
from noise import mix, read_wav, rng_for, write_wav  # same noise model as the main harness

VOICES = {l: ("fr-FR-VivienneMultilingualNeural", "fr-FR-RemyMultilingualNeural") for l in ["hi", "en", "bn", "ta", "te", "mr", "kn"]}
GROUP = {"hi": "hienmr", "en": "hienmr", "mr": "hienmr", "bn": "bn", "te": "te", "kn": "kn", "ta": "ta"}
CONDITIONS = ["phone8k", "fast", "slow", "pink10"]
ASR_LANG = {"hi": "<|hi|>", "en": "<|en|>", "bn": "<|bn|>", "ta": "<|ta|>", "te": "<|te|>", "mr": "<|mr|>", "kn": "<|kn|>"}


def short(v):
    return v.split("-")[2].replace("MultilingualNeural", "").replace("Neural", "")


def pick_cases():
    return [json.loads(l) for l in open(os.path.join(HERE, "corpus", "dev6.jsonl"), encoding="utf-8")]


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
        for half, voice in zip("AB", VOICES[c["lang"]]):
            clip = f"{c['id']}__{short(voice)}Dev6__r0"
            await tts(c["text"], voice, os.path.join(CLEAN_DIR, clip + ".wav"))
            # each half sees all four conditions across its cases (A: case i -> i % 4, B: shifted by 2)
            cond = CONDITIONS[(i + (0 if half == "A" else 2)) % len(CONDITIONS)]
            condition(os.path.join(CLEAN_DIR, clip + ".wav"), cond, os.path.join(NOISY_DIR, f"{clip}__{cond}.wav"))
            clips.append({"clip": clip, "case": c["id"], "lang": c["lang"], "voice": voice, "rate": "r0", "half": half})
            audios.append({"audio": clip, "clip": clip, "noise": "clean", "snr": None})
            audios.append({"audio": f"{clip}__{cond}", "clip": clip, "noise": cond, "snr": 10 if cond == "pink10" else None})
            for a in (clip, f"{clip}__{cond}"):
                jobs.append({"tid": f"{a}__{c['lang']}", "audio": a, "case": c["id"], "lang": c["lang"], "asr_lang": ASR_LANG[c["lang"]], "tier": "dev6", "half": half})
    plan = {"clips": clips, "audios": audios, "jobs": jobs}
    json.dump(plan, open(os.path.join(HERE, "plan_dev6.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for g in sorted(set(GROUP.values())):
        js = [j for j in jobs if GROUP[j["lang"]] == g]
        used = {j["audio"] for j in js}
        sub = {"clips": [c for c in clips if GROUP[c["lang"]] == g], "audios": [a for a in audios if a["audio"] in used], "jobs": js}
        json.dump(sub, open(os.path.join(HERE, f"plan_dev6_{g}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(clips)} clips, {len(jobs)} jobs -> plan_dev6.json")


if __name__ == "__main__":
    asyncio.run(main())
