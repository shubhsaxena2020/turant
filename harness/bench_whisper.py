"""Decode eight packaged clips with each revision's actual in-page transcribe() in Chrome/WASM."""
import hashlib
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import threading
from pathlib import Path
import subprocess
import tempfile
import time
from urllib.parse import urlsplit

import requests
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DIST = ROOT/'prototype/node_modules/@huggingface/transformers/dist'
MODEL = 'Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX'
REV = '5f3742e111fdb0ee9f6d5356e325a47bd7783b98'
FILES = ['tokenizer.json','tokenizer_config.json','config.json','generation_config.json','preprocessor_config.json',
         'onnx/encoder_model_quantized.onnx','onnx/decoder_model_merged_quantized.onnx']
SOURCE = 'prototype/src/lib/whisper.ts'
BASE = 'http://127.0.0.1:4400'


def weights():
    cache = Path(tempfile.gettempdir())/'turant-whisper-eval'/REV
    for name in FILES:
        dst = cache/name
        if dst.is_file():
            continue
        dst.parent.mkdir(parents=True,exist_ok=True)
        with requests.get(f'https://huggingface.co/{MODEL}/resolve/{REV}/{name}',stream=True,timeout=(15,90)) as r:
            r.raise_for_status()
            temp = dst.with_suffix('.part')
            with temp.open('wb') as f:
                for chunk in r.iter_content(1024*1024):
                    f.write(chunk)
            temp.replace(dst)
    return cache


def main():
    cache = weights()
    cases = json.loads((HERE/'scenarios/cases.json').read_text(encoding='utf8'))
    clips = json.loads((HERE/'scenarios/transcripts.json').read_text(encoding='utf8'))
    human = json.loads((HERE/'scenarios/human.json').read_text(encoding='utf8'))
    refs = {r['id']:r['text'] for r in json.loads((HERE/'scenarios/manifest.json').read_text(encoding='utf8'))}
    chosen = []
    for lang in ('en','hi','hinglish'):
        for c in [r for r in cases if r['lang']==lang][:2]:
            chosen.append(lang+'-'+hashlib.sha256(c['story'].encode()).hexdigest()[:12])
    chosen.extend(next(h['id'] for h in human if h['lang']==l) for l in ('en','hi'))
    results = []
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        temp = Path(temp)
        (temp/'index.html').write_text('<script type="importmap">{"imports":{"@huggingface/transformers":"/vendor/transformers.min.js"}}</script>')
        clip_paths = {r['audio']: HERE/'scenarios'/('human' if r['source']=='human' else 'audio')/r['audio'] for r in clips}
        class Assets(SimpleHTTPRequestHandler):
            def translate_path(self, url):
                path = urlsplit(url).path
                name = path.rsplit('/',1)[-1]
                if path.startswith('/weights/') and path[9:] in FILES:
                    return str(cache/path[9:])
                if path.startswith('/vendor/') and name in ('transformers.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm'):
                    return str(DIST/name)
                if path.startswith('/clip/') and name in clip_paths:
                    return str(clip_paths[name])
                return str(temp/({'/':'index.html','/whisper.js':'whisper.js'}.get(path,'absent')))
            def end_headers(self):
                for key,value in [('Access-Control-Allow-Origin','*'),('Cross-Origin-Resource-Policy','cross-origin'),
                                  ('Cross-Origin-Opener-Policy','same-origin'),('Cross-Origin-Embedder-Policy','require-corp')]:
                    self.send_header(key,value)
                super().end_headers()
            def log_message(self, *args):
                pass
        server = ThreadingHTTPServer(('127.0.0.1',4400), Assets)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser = pw.chromium.launch(channel='chrome',args=['--renderer-process-limit=2'])

        for version in ('before','after'):
            ts = subprocess.check_output(['git','show','eab1a17:'+SOURCE],cwd=ROOT) if version=='before' else (ROOT/SOURCE).read_bytes()
            (temp/'whisper.ts').write_bytes(ts)
            subprocess.run([str(ROOT/'prototype/node_modules/@esbuild/win32-x64/esbuild.exe'),str(temp/'whisper.ts'),
                            '--format=esm','--outfile='+str(temp/'whisper.js')],check=True,capture_output=True)
            with browser.new_context(service_workers='block') as ctx:
                page = ctx.new_page()
                def model_route(req):
                    name = urlsplit(req.request.url).path.partition('/'+MODEL+'/resolve/main/')[2]
                    if name not in FILES:
                        return req.fulfill(status=404,body='Model asset outside the pinned snapshot')
                    return req.fulfill(status=302,headers={'Location':BASE+'/weights/'+name,'Access-Control-Allow-Origin':'*'},body='')
                page.route('https://huggingface.co/**',model_route)
                page.goto(BASE+'/')
                page.evaluate("""async () => { const {env}=await import('@huggingface/transformers');
                  env.backends.onnx.wasm.wasmPaths=location.origin+'/vendor/'; env.backends.onnx.wasm.numThreads=1;
                  window.decoder=await import('/whisper.js'); }""")
                start=time.perf_counter()
                page.evaluate("async () => {await window.decoder.loadWhisper('hi-IN')}")
                load_ms=round(1000*(time.perf_counter()-start))
                print(version, 'Swift loaded in', load_ms, 'ms', flush=True)
                for id_ in chosen:
                    r=next(c for c in clips if c['id']==id_)
                    lang=('hi' if r['lang']=='hinglish' else r['lang'])+'-IN'
                    output=page.evaluate("""async ({file,lang}) => {
                      const b=await (await fetch('/clip/'+file)).blob(), start=performance.now();
                      const text=await window.decoder.transcribe(b,lang);return {text,ms:Math.round(performance.now()-start)}
                    }""",dict(file=r['audio'],lang=lang))
                    results.append(dict(version=version,id=id_,source=r['source'],lang=r['lang'],
                                        reference=refs[id_],loadMs=load_ms,**output))
        browser.close()
        server.shutdown()
        server.server_close()
    (HERE/'reports/voice-inpage.json').write_text(json.dumps(dict(model=MODEL,revision=REV,
          runtime='Chrome WASM q8, one thread',results=results),ensure_ascii=False,indent=2)+'\n',encoding='utf8')


if __name__=='__main__':
    main()
