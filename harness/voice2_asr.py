"""Paired in-page Whisper replay. Run from the repo with python harness/voice2_asr.py.
Needs Chrome, Playwright, scipy, numpy, ffmpeg and the prototype dependencies.
The default evaluates phase-one synthetic stories. --dataset uses a JSON manifest
with id, lang, text and local file paths for licensed human speech."""
import argparse
import hashlib
import functools
import json
import subprocess
import tempfile
import threading
import unicodedata
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

import numpy as np
import requests
from playwright.sync_api import sync_playwright
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[1]
BASELINE = 'e1e1d3f'
FIXTURES = '93c6146'
MODEL = 'Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX'
REV = '5f3742e111fdb0ee9f6d5356e325a47bd7783b98'
FILES = ['tokenizer.json', 'tokenizer_config.json', 'config.json', 'generation_config.json',
         'preprocessor_config.json', 'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx']
SEED = 1930
RATE = 16000


def git_file(revision, path):
    return subprocess.check_output(['git', 'show', revision + ':' + path], cwd=ROOT)


def setup_page(tmp):
    cache = Path(tempfile.gettempdir()) / 'turant-whisper-eval' / REV
    for name in FILES:
        target = cache / name
        if not target.is_file():
            target.parent.mkdir(parents=True, exist_ok=True)
            with requests.get(f'https://huggingface.co/{MODEL}/resolve/{REV}/{name}', stream=True, timeout=(10, 90)) as r:
                r.raise_for_status()
                part = target.with_suffix('.part')
                with part.open('wb') as f:
                    for chunk in r.iter_content(1024 * 1024):
                        f.write(chunk)
                part.replace(target)
    esbuild = ROOT / 'prototype/node_modules/@esbuild/win32-x64/esbuild.exe'
    for version in ['before', 'after']:
        p = tmp / (version + '.ts')
        source = 'prototype/src/lib/whisper.ts'
        p.write_bytes(git_file(BASELINE, source) if version == 'before' else (ROOT / source).read_bytes())
        for dependency in ['micLevel.ts']:
            dep = ROOT / 'prototype/src/lib' / dependency
            if dep.exists():
                (tmp / dependency).write_bytes(dep.read_bytes())
        subprocess.run([esbuild, p, '--bundle', '--external:@huggingface/transformers', '--format=esm',
                        '--outfile=' + str(tmp / (version + '.js'))], check=True, capture_output=True)
    subprocess.run([esbuild, ROOT/'prototype/src/lib/micLevel.ts', '--format=esm',
                    '--outfile='+str(tmp/'level.js')], check=True, capture_output=True)
    (tmp / 'index.html').write_text('<script type="importmap">{"imports":{"@huggingface/transformers":"/vendor/transformers.min.js"}}</script>')

    class Assets(SimpleHTTPRequestHandler):
        def translate_path(self, url):
            path = urlsplit(url).path
            if path.startswith('/weights/') and path[9:] in FILES:
                return str(cache / path[9:])
            if path.startswith('/vendor/') and '/' not in path[8:]:
                return str(ROOT/'prototype/node_modules/@huggingface/transformers/dist'/Path(path).name)
            return super().translate_path(url)

        def end_headers(self):
            self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
            self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
            self.send_header('Cross-Origin-Resource-Policy', 'cross-origin')
            self.send_header('Access-Control-Allow-Origin', '*')
            super().end_headers()

        def log_message(self, *args):
            pass

    return Assets


def noise(kind, count, rng):
    t = np.arange(count) / RATE
    white = rng.standard_normal(count)
    def band(low, high):
        return sosfilt(butter(2, [low, high], 'bandpass', fs=RATE, output='sos'), white)
    if kind == 'train':
        return band(70, 1000) * (1 + 0.28 * np.cos(2 * np.pi * 3 * t)) + 0.18 * np.sin(2 * np.pi * 90 * t)
    return band(120, 2100) * (1 + 0.3 * np.sin(2 * np.pi * 0.32 * t)) + 0.16 * band(1400, 4200)


def fixtures(tmp, every_clip=False, per_language=1):
    refs = {x['id']: x['text'] for x in json.loads(git_file(FIXTURES, 'harness/scenarios/manifest.json'))}
    clips = json.loads(git_file(FIXTURES, 'harness/scenarios/transcripts.json'))
    rng = np.random.default_rng(SEED)
    selected = clips
    if not every_clip:
        selected = []
        for lang in ('en', 'hi', 'hinglish'):
            matches = [clip for clip in clips if clip['lang'] == lang]
            selected.extend(matches[:per_language])
    for clip in selected:
        lang = clip['lang']
        folder = 'human' if clip['source'] == 'human' else 'audio'
        raw = git_file(FIXTURES, f'harness/scenarios/{folder}/' + clip['audio'])
        assert hashlib.sha256(raw).hexdigest() == clip['sha256']
        decoded = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', 'pipe:0',
                                  '-ac', '1', '-ar', str(RATE), '-f', 'f32le', 'pipe:1'],
                                 input=raw, capture_output=True, timeout=30, check=True)
        speech = np.frombuffer(decoded.stdout, dtype='<f4')
        pad = RATE // 2
        clean = np.pad(speech, (pad, pad))
        variants = {'clean': clean, 'quiet-20dB': clean * .1, 'quiet-30dB': clean * 10**(-1.5)}
        for kind in ('train', 'street'):
            n = noise(kind, len(clean), rng)
            n *= np.sqrt(np.mean(speech**2) / np.mean(n[pad:-pad]**2))
            for snr in (5, 10):
                background = n * 10**(-snr/20)
                variants[f'{kind}-{snr}dB'] = clean + background
                if every_clip:
                    variants[f'{kind}-{snr}dB-noise-only'] = background
        for condition, samples in variants.items():
            filename = (clip['id'] if every_clip or per_language > 1 else lang) + '-' + condition + '.wav'
            wavfile.write(tmp / filename, RATE, samples.astype('<f4'))
            yield dict(id=clip['id'], lang=lang, source=clip['source'], text=refs[clip['id']], condition=condition, file=filename)


def words(text):
    return ''.join(' ' if unicodedata.category(c)[0] in 'PS' else c for c in text.casefold()).split()


def distance(ref, hyp):
    row = list(range(len(hyp) + 1))
    for i, word in enumerate(ref, 1):
        old, row = row, [i]
        for j, other in enumerate(hyp, 1):
            row.append(min(row[-1]+1, old[j]+1, old[j-1]+(word != other)))
    return row[-1]


# Same band filters as openMeter. Simulate the old analyser quantisation and final
# replay gate separately from the new 43-ms worklet. This is a detector replay,
# not a physical microphone, browser AGC, or an endpoint-latency measurement.
DETECT = """async file => {
  const {MicLevel} = await import('/level.js');
  const buf = await (await fetch('/'+file)).arrayBuffer();
  const decode = new OfflineAudioContext(1, 1, 48000);
  const audio = await decode.decodeAudioData(buf);
  const ctx = new OfflineAudioContext(1, audio.length, 48000), source = ctx.createBufferSource();
  source.buffer = audio;
  const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
  hp.type='highpass'; hp.frequency.value=250; lp.type='lowpass'; lp.frequency.value=3800;
  source.connect(hp).connect(lp).connect(ctx.destination); source.start();
  const x = (await ctx.startRendering()).getChannelData(0), vad = new MicLevel();
  let peak=0, floor=-1, oldVoice=false;
  for(let i=0;i+1024<=x.length;i+=2880) {
    let sum=0; for(let j=i;j<i+1024;j++){ const q=Math.max(-128,Math.min(127,Math.floor(x[j]*128)))/128; sum+=q*q; }
    const rms=Math.sqrt(sum/1024); peak=Math.max(peak,rms);
    floor=floor<0 || rms<floor ? rms : floor*.997+rms*.003;
    oldVoice ||= rms>Math.max(.008,floor*2.5);
  }
  for(let i=0;i+2048<=x.length;i+=2048) {
    let sum=0; for(let j=i;j<i+2048;j++)sum+=x[j]*x[j];
    vad.observe(Math.sqrt(sum/2048),i/48);
  }
  return {before:oldVoice && peak>Math.max(.015,floor*4),after:vad.heard};
}"""


def detect_all():
    """Run both production gate replays on every phase-one clip without model downloads."""
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as pw:
        tmp = Path(directory)
        esbuild = ROOT/'prototype/node_modules/@esbuild/win32-x64/esbuild.exe'
        subprocess.run([esbuild, ROOT/'prototype/src/lib/micLevel.ts', '--format=esm',
                        '--outfile='+str(tmp/'level.js')], check=True, capture_output=True)
        (tmp/'index.html').write_text('<title>Microphone detection replay</title>')
        class Assets(SimpleHTTPRequestHandler):
            def log_message(self, *args):
                pass
        server = ThreadingHTTPServer(('127.0.0.1', 4500), functools.partial(Assets, directory=directory))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(channel='chrome', args=['--renderer-process-limit=2'])
            page = browser.new_page(service_workers='block')
            page.goto('http://127.0.0.1:4500/')
            if page.title() != 'Microphone detection replay':
                raise RuntimeError('Port 4500 did not serve the detection harness')
            results = {}
            for row in fixtures(tmp, every_clip=True):
                clip = results.setdefault(row['id'], dict(lang=row['lang'], source=row['source'], conditions={}))
                clip['conditions'][row['condition']] = page.evaluate(DETECT, row['file'])
                (tmp/row['file']).unlink()
            report = dict(baseline=BASELINE, fixtures=FIXTURES, seed=SEED, browser=browser.version, results=results)
            (ROOT/'harness/reports/voice2-detection.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf8')
            print('Verified', len(results), 'clips and', sum(len(c['conditions']) for c in results.values()), 'conditions')
            browser.close()
        finally:
            server.shutdown()
            server.server_close()


def run(dataset, per_language=1, gates_only=False):
    mic_report = 'voice2-mic.json' if per_language == 1 else f'voice2-mic-{per_language}-per-language.json'
    output = ROOT/'harness/reports'/('voice2-dataset.json' if dataset else mic_report)
    prior = {}
    if gates_only:
        original = json.loads(output.read_text(encoding='utf8'))
        assert (original['baseline'], original['revision'], original['seed']) == (BASELINE, REV, SEED)
        prior = {(r['id'], r['condition']): r for r in original['results']}
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as pw:
        tmp = Path(directory)
        handler = setup_page(tmp)
        if dataset:
            rows = json.loads(dataset.read_text(encoding='utf8'))
            for i, row in enumerate(rows):
                file = dataset.parent/row['file']
                row['file'] = f'dataset-{i}{file.suffix}'
                data = file.read_bytes()
                if hashlib.sha256(data).hexdigest() != row['sha256']:
                    raise ValueError('Dataset audio hash mismatch: '+row['id'])
                (tmp/row['file']).write_bytes(data)
        else:
            rows = list(fixtures(tmp, per_language=per_language))
        port = 5500 if dataset or (per_language == 1 and not gates_only) else 4500
        origin = f'http://127.0.0.1:{port}'
        server = ThreadingHTTPServer(('127.0.0.1', port), functools.partial(handler, directory=directory))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel='chrome', args=['--renderer-process-limit=2', '--autoplay-policy=no-user-gesture-required'])
        try:
            with browser.new_context(service_workers='block') as ctx:
                page = ctx.new_page()
                def route(r):
                    name = urlsplit(r.request.url).path.partition('/'+MODEL+'/resolve/main/')[2]
                    if name not in FILES:
                        return r.fulfill(status=404, body='')
                    return r.fulfill(status=302, headers={'Location':origin+'/weights/'+name,
                                                          'Access-Control-Allow-Origin':'*'}, body='')
                page.route('https://huggingface.co/**', route)
                page.goto(origin+'/')
                page.evaluate("""async () => {const {env}=await import('@huggingface/transformers');
                    env.backends.onnx.wasm.wasmPaths=location.origin+'/vendor/'; env.backends.onnx.wasm.numThreads=1;}""")
                results = []
                if gates_only:
                    assert len(prior) == len(rows), 'A full paired report is required to refresh detection'
                for row in rows:
                    detected = page.evaluate(DETECT, row['file'])
                    item = {**row, 'detected': detected}
                    ref = words(row['text'])
                    for version in ('before','after'):
                        lang = ('hi' if row['lang'] == 'hinglish' else row['lang'])+'-IN'
                        # Decode even missed speech to distinguish gain/ASR from the detector.
                        if gates_only:
                            old = prior[(row['id'], row['condition'])]
                            assert old['text'] == row['text'] and old.get('sha256') == row.get('sha256')
                            assert old['detected']['before'] == detected['before'], 'Baseline detector replay changed'
                            text = old[version]['text']
                        else:
                            text = page.evaluate("""async ([version,file,lang])=>{
                                const module=await import('/'+version+'.js');
                                return module.transcribe(await (await fetch('/'+file)).blob(),lang)
                            }""", [version,row['file'],lang])
                        item[version] = dict(text=text, words=len(ref), errors=distance(ref, words(text)),
                                             gatedErrors=distance(ref, words(text) if detected[version] else []))
                    results.append(item)
                    if not gates_only or len(results) == len(rows):
                        output.write_text(json.dumps(dict(seed=SEED, model=MODEL, revision=REV, browser=browser.version,
                            baseline=BASELINE, fixtures='FLEURS / NPTEL2020' if dataset else FIXTURES, results=results), ensure_ascii=False, indent=2)+'\n',encoding='utf8')
                    print(len(results), '/', len(rows), row['id'], row['condition'], flush=True)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--dataset', type=Path)
    mode.add_argument('--detect-all', action='store_true')
    mode.add_argument('--clips-per-language', type=int, choices=range(1, 19), default=1)
    parser.add_argument('--gates-only', action='store_true', help='Replay detection using transcripts from a completed identical run')
    args = parser.parse_args()
    if args.detect_all:
        detect_all()
    else:
        run(args.dataset, args.clips_per_language, args.gates_only)
