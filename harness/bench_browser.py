"""Run packaged audio transcripts through the actual before/after app, browser callbacks and IndexedDB."""
import argparse
from datetime import datetime
import functools
import hashlib
from http.server import SimpleHTTPRequestHandler, HTTPServer
import io
import json
from pathlib import Path
import subprocess
import tempfile
import threading
import time
import zipfile

from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BASE = "eab1a17"
INIT = """
Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],addEventListener(){},cancel(){},
  speak(u){window.lastRate=u.rate;queueMicrotask(()=>u.onend?.())}}});
window.SpeechRecognition=class {
  start(){window.rec=this}
  stop(){window.rec=null;this.onend?.()}
  abort(){window.rec=null;this.onend?.()}
};
window.benchSpeak=text=>{
  if(!window.rec)throw new Error('No active listening turn');
  window.lastRate=null;
  window.rec.onresult({resultIndex:0,results:[{0:{transcript:text,confidence:0.9},isFinal:true}]});
};
"""
READ = """async () => {
  const db=await new Promise((ok,fail)=>{const r=indexedDB.open('turant');r.onsuccess=()=>ok(r.result);r.onerror=fail});
  try {
    if (!db.objectStoreNames.contains('kv')) return {};
    const rows=await new Promise((ok,fail)=>{const r=db.transaction('kv').objectStore('kv').get('reports');r.onsuccess=()=>ok(r.result);r.onerror=fail});
    return (rows||[])[0]||{};
  } finally { db.close() }
}"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run_case(browser, url, case, audio):
    with browser.new_context(user_agent="Mozilla/5.0 (Linux; Android 13) Chrome/123 Mobile",
                             timezone_id="Asia/Kolkata", service_workers="block") as context:
        context.add_init_script(INIT + "\nlocalStorage.setItem('turant.lang'," + json.dumps(
            ('hi' if case['lang'] == 'hinglish' else case['lang']) + '-IN') + ");")
        page = context.new_page()
        page.set_default_timeout(5500)
        page.clock.set_fixed_time(datetime.fromisoformat("2026-11-21T12:00:00+05:30"))
        # Healthy at entry, then unavailable for every POST. No real network, model or TTS used by this lane.
        page.route("**/api/chat", lambda r: r.fulfill(status=200 if r.request.method == "GET" else 503,
                   json={"available": True} if r.request.method == "GET" else {"offline": True}))
        page.goto(url + "?voice=device")
        mic = page.get_by_test_id('chat-mic')
        mic.wait_for()
        turns = []
        for i, item in enumerate([dict(kind='story', text=case['story']), *case['turns']]):
            key = case['lang'] + '-' + hashlib.sha256(item['text'].encode()).hexdigest()[:12]
            clip = audio[key]
            row = dict(kind=item['kind'], clip=key, source='synthetic', reply='', latencyMs=None)
            turns.append(row)
            if not clip['plain']['text']:
                row['failure'] = 'Empty ASR output'
                continue
            if not page.evaluate("!!window.rec"):
                mic.click()
            page.wait_for_function("!!window.rec")
            msgs = page.get_by_test_id('chat-turant')
            old = msgs.count()
            row['previous'] = msgs.last.inner_text()
            before_users = page.get_by_test_id('chat-you').count()
            start = time.perf_counter()
            page.evaluate("text => window.benchSpeak(text)", clip['plain']['text'])
            mic.click()  # normal Done button -> WebSpeech final -> chat send
            page.wait_for_function("n => document.querySelectorAll('[data-testid=chat-you]').length > n", arg=before_users)
            page.wait_for_function("""n => document.querySelectorAll('[data-testid=chat-turant]').length > n
                                  || !!document.querySelector('[data-testid=chat] .notice')""", arg=old)
            row['latencyMs'] = round((time.perf_counter() - start) * 1000)
            row['reply'] = msgs.last.inner_text() if msgs.count() > old else page.locator('[data-testid=chat] .notice').inner_text()
            row['playbackRate'] = page.evaluate('window.lastRate')
        record = page.evaluate(READ)
        prepared = False
        if page.get_by_test_id('chat-prepare').count():
            page.get_by_test_id('chat-prepare').click()
            page.get_by_test_id('all-right').click()
            page.wait_for_function("async () => (await (" + READ + ")()).status==='ready'")
            record = page.evaluate(READ)
            prepared = True
        return dict(id=case['id'], lang=case['lang'], source='synthetic', turns=turns,
                    prepared=prepared, fields={k:v['value'] for k,v in record.get('fields',{}).items()})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--output', required=True, type=Path)
    ap.add_argument('--smoke', action='store_true')
    args = ap.parse_args()
    cases = json.loads((HERE/'scenarios/cases.json').read_text(encoding='utf8'))
    if args.smoke:
        cases = cases[:1]
    audio = {r['id']: r for r in json.loads((HERE/'scenarios/transcripts.json').read_text(encoding='utf8'))}
    results = {}
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        tmp = Path(tmp)
        archive = subprocess.check_output(['git','archive','--format=zip',BASE,'prototype/src'], cwd=ROOT)
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            z.extractall(tmp)
        (tmp/'index.html').write_text('<meta charset="utf-8"><div id="root"></div><script type="module" src="/app.js"></script>')
        browser = pw.chromium.launch(channel='chrome', headless=True,
                                     args=['--disable-background-networking','--renderer-process-limit=2'])
        with HTTPServer(('127.0.0.1',5400), functools.partial(QuietHandler,directory=str(tmp))) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                for version, path in [('before',tmp),('after',ROOT)]:
                    subprocess.run(['node',str(HERE/'bench-app.mjs'),str(path/'prototype/src/main.tsx'),str(tmp/'app.js')],check=True)
                    rows = results[version] = []
                    for case in cases:
                        try:
                            row = run_case(browser,'http://127.0.0.1:5400/',case,audio)
                        except PlaywrightTimeout as exc:
                            if args.smoke:
                                raise
                            row = dict(id=case['id'],lang=case['lang'],source='synthetic',prepared=False,
                                       fields={},turns=[],failure=str(exc).splitlines()[0])
                        rows.append(row)
                    print(version, len(rows), 'cases;', sum('failure' in r for r in rows), 'browser timeouts',flush=True)
            finally:
                server.shutdown()
                thread.join()
                browser.close()
    args.output.write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


if __name__ == '__main__':
    main()
