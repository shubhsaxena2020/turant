"""Prepare fake microphone WAVs from real FLEURS clips and Edge TTS fraud reports."""
import argparse
import asyncio
import json
import random
import subprocess
from pathlib import Path

import edge_tts
import numpy as np

from kaggle_stt_bench import DATA, HERE, babble, far, read_wav, to_wav

RATE = 16000
VOICES = ['en-IN-NeerjaNeural', 'en-IN-PrabhatNeural', 'hi-IN-SwaraNeural', 'hi-IN-MadhurNeural']
# Blank expectations mean that the clip is for transcription or robustness scoring only.
CASES = [
    (0, 'I lost five thousand, no sorry, four thousand five hundred rupees from my Axis Bank account through PhonePe yesterday at eight PM.', {'amount': '4500', 'bank': 'Axis', 'app': 'PhonePe'}),
    (1, 'A caller said my KYC expired. Then twelve thousand rupees left my HDFC account through Google Pay.', {'amount': '12000', 'bank': 'HDFC', 'app': 'Google Pay'}),
    (2, 'मेरे एसबीआई अकाउंट से पाँच हज़ार रुपये कट गए, केवाईसी अपडेट के नाम पे कॉल आया था।', {'amount': '5000', 'bank': 'SBI'}),
    (3, 'कल शाम Paytm से मेरे आईसीआईसीआई बैंक खाते के नौ सौ रुपये चले गए।', {'amount': '900', 'bank': 'ICICI', 'app': 'Paytm'}),
    (0, 'I lost one thousand rupees from my SBI account. | Actually it was one thousand five hundred, paid through Google Pay.', {'amount': '1500', 'bank': 'SBI', 'app': 'Google Pay'}),
    (1, 'The shopkeeper sent me a QR code on WhatsApp and my Kotak account was debited for seven hundred rupees.', {'amount': '700', 'bank': 'Kotak'}),
    (2, 'मेरे पंजाब नेशनल बैंक से ढाई हज़ार रुपये निकल गए। उन्होंने बोला ये रिफंड है।', {'amount': '2500', 'bank': 'PNB'}),
    (3, 'मुझे WhatsApp पर लिंक मिला और मेरे Axis Bank से दो हज़ार रुपये कट गए।', {'amount': '2000', 'bank': 'Axis'}),
    (0, 'I received a fake courier call. It was not Paytm, it was PhonePe. I lost six thousand rupees from SBI.', {'amount': '6000', 'bank': 'SBI', 'app': 'PhonePe'}),
    (1, 'My transaction ID is seven two one four nine three eight six. The scammer took three thousand rupees from my Bank of Baroda account.', {'amount': '3000', 'bank': 'Baroda'}),
    (2, 'सुबह दस बजे Google Pay से पाँच सौ रुपये गए। मेरा बैंक एचडीएफसी है।', {'amount': '500', 'bank': 'HDFC', 'app': 'Google Pay'}),
    (3, 'पहले लगा तीन हज़ार रुपये थे, नहीं, असल में चार हज़ार रुपये गए।', {'amount': '4000'}),
    (0, 'Nobody took any money yet. A caller is asking for my OTP. What should I do?', {}),
    (1, 'My SBI account was debited by ten thousand rupees, and separately there was another charge of two hundred rupees.', {'bank': 'SBI'}),
    (2, 'क्या मुझे अभी १९३० पर कॉल करना चाहिए, या पहले बैंक में शिकायत करनी चाहिए?', {}),
    (3, 'भैया, PhonePe पर एक collect request आया था। मैंने approve किया और मेरे SBI से आठ हज़ार रुपये चले गए।', {'amount': '8000', 'bank': 'SBI', 'app': 'PhonePe'}),
    (0, 'The caller said they were from the police and made me install an app. I transferred twenty five thousand rupees by UPI.', {'amount': '25000'}),
    (1, 'I thought the money went from HDFC. Sorry, the debited account is with ICICI. I used Paytm.', {'bank': 'ICICI', 'app': 'Paytm'}),
    (2, 'मुझे refund का message आया। Link खोलते ही मेरे Kotak खाते से साढ़े तीन हज़ार रुपये कट गए।', {'amount': '3500', 'bank': 'Kotak'}),
    (3, 'मेरे बैंक ऑफ बड़ौदा खाते से एक लाख बीस हज़ार रुपये निकल गए, कल रात नौ बजे।', {'amount': '120000', 'bank': 'Baroda'}),
]


def trim(x):
    voice = np.flatnonzero(abs(x) > max(0.001, np.max(abs(x)) * 0.02))
    return x[max(0, voice[0] - 400):voice[-1] + 401] if len(voice) else x


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '1', *map(str, args)], check=True,
                   creationflags=getattr(subprocess, 'BELOW_NORMAL_PRIORITY_CLASS', 0))


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--human', type=Path, default=Path(DATA))
    parser.add_argument('--human-per-lang', type=int, default=4)
    parser.add_argument('--out', type=Path, default=Path(HERE) / '.voice-e2e' / 'audio')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    args_manifest = json.loads((args.human / 'manifest.json').read_text(encoding='utf-8'))
    human = [(c, trim(read_wav(args.human / c['file']))) for lang in ('en', 'hi')
             for c in [r for r in args_manifest if r['lang'] == lang][:max(4, args.human_per_lang)]]
    inputs = [(c['id'], c['lang'], 'human', c['text'], {}, x) for i, (c, x) in enumerate(human)
              if i % max(4, args.human_per_lang) < args.human_per_lang]
    for i, (voice, sentence, fields) in enumerate(CASES, start=1):
        name = f'fraud-{i:02}'
        wavs = []
        for j, part in enumerate(sentence.split(' | ')):
            mp3 = args.out / f'{name}-{j}.mp3'
            wav = mp3.with_suffix('.source.wav')
            if not wav.exists():
                if not mp3.exists():
                    for attempt in range(3):
                        try:
                            await asyncio.wait_for(edge_tts.Communicate(part, VOICES[voice]).save(str(mp3)), 25)
                            break
                        except Exception:
                            mp3.unlink(missing_ok=True)
                            if attempt == 2:
                                raise
                            await asyncio.sleep(1)
                ffmpeg('-i', mp3, '-ar', RATE, '-ac', 1, wav)
            if j:
                wavs.append(np.zeros(round(2.1 * RATE), dtype=np.float32))
            wavs.append(trim(read_wav(wav)))
        inputs.append((name, 'en' if voice < 2 else 'hi', 'synthetic', sentence.replace(' | ', ' '), fields, np.concatenate(wavs)))
        print(name, flush=True)

    rows = []

    def save(name, lang, source, sentence, fields, condition, x, no_speech=False):
        # Digital silence after the clip allows noloop and the endpoint timer to run independently.
        lead = np.zeros(RATE, dtype=np.float32)
        padded = np.concatenate((lead, x, np.zeros(3 * RATE, dtype=np.float32)))
        name = f'{name}__{condition}'
        path = args.out / f'{name}.wav'
        path.write_bytes(to_wav(padded))
        rows.append(dict(id=name, lang=lang, source=source, text=sentence, fields=fields, condition=condition,
                         file=path.name, speechStartMs=1000, speechEndMs=round((len(lead) + len(x)) / 16), noSpeech=no_speech))

    rng = random.Random(1930)
    for name, lang, source, sentence, fields, x in inputs:
        others = rng.sample([y for c, y in human if c['id'] != name], 3)
        save(name, lang, source, sentence, fields, 'clean', x)
        save(name, lang, source, sentence, fields, 'far', far(x, rng))
        save(name, lang, source, sentence, fields, 'babble5', babble(x, others, 5, rng))
        fast = args.out / '.fast.wav'
        ffmpeg('-i', args.out / f'{name}__clean.wav', '-af',
               f'atrim=start=1:end={1 + len(x) / RATE},asetpts=PTS-STARTPTS,atempo=1.2', fast)
        save(name, lang, source, sentence, fields, 'fast', trim(read_wav(fast)))

    long = [r for r in inputs if r[2] == 'synthetic' and r[1] == 'en']
    x = np.concatenate([np.concatenate((r[-1], np.zeros(RATE // 3, dtype=np.float32))) for r in long])
    save('long', 'en', 'edge', ' '.join(r[3] for r in long), {}, 'clean', x)
    save('silence', 'en', 'edge', '', {}, 'clean', np.zeros(10 * RATE, dtype=np.float32), True)
    noise = np.random.default_rng(1930).normal(0, 0.006, 10 * RATE).astype(np.float32)
    save('room-noise', 'en', 'edge', '', {}, 'clean', noise, True)
    (args.out / 'manifest.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'{len(rows)} WAVs', flush=True)


if __name__ == '__main__':
    asyncio.run(main())
