"""Smoke-test the built app and local voice gallery in Chrome on an isolated loopback port.
Voice samples and decoding are real. Recognition callbacks and brain availability
are controlled so no microphone or remote complaint service is needed."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
REPORT = """() => new Promise(resolve => {
  const req=indexedDB.open('turant'); req.onsuccess=()=>{const db=req.result;
    const read=db.transaction('kv').objectStore('kv').get('reports');
    read.onsuccess=()=>{db.close();resolve(read.result?.[0]?.fields?.amount?.value??null)};
  };
})"""


class Assets(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?', 1)[0] in ('/profile', '/report'):
            self.path = '/index.html'
        super().do_GET()

    def log_message(self, *args):
        pass


def run():
    server=ThreadingHTTPServer(('127.0.0.1',0), partial(Assets, directory=str(ROOT/'prototype/dist')))
    base=f'http://127.0.0.1:{server.server_port}'
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome',args=['--autoplay-policy=no-user-gesture-required','--renderer-process-limit=2'])
            with browser.new_context(service_workers='block',viewport={'width':390,'height':844}) as ctx:
                page=ctx.new_page()
                errors=[]
                page.on('pageerror',lambda e: errors.append(str(e)))
                page.set_default_timeout(7000)
                profile = dict(id='sample', name='Sample', email='sample@example.test', phone='', city='', state='',
                               bank='', speech_lang='en-IN', voice_on=True)
                page.route('**/api/auth/refresh', lambda r: r.fulfill(json={'profile': profile}))
                page.route('**/api/chat',lambda r:r.fulfill(json={'available':True} if r.request.method=='GET'
                                                              else {'reply':'How much money was taken?', 'notes':[]}))
                question='How much money was taken?'
                event_lines=[{'t':'say','text':question},{'t':'done','reply':question,'notes':[]}]
                page.route('**/api/call',lambda r:r.fulfill(content_type='application/x-ndjson',
                    body=''.join(json.dumps(e)+'\n' for e in event_lines)))
                page.route('**/api/tts?**',lambda r:r.fulfill(status=503,body=''))
                page.add_init_script("""window.starts=[];
                  window.addEventListener('turant-voice-start',e=>window.starts.push(e.detail));
                  window.SpeechRecognition=class {
                    start(track){window.rec=this;window.recTrack=track}
                    stop(){window.rec=null;this.onend?.()} abort(){window.rec=null;this.onend?.()}
                  };
                  Object.defineProperty(window,'speechSynthesis',{value:{
                    getVoices:()=>[],cancel(){},speak(u){queueMicrotask(()=>{u.onstart?.();u.onend?.()})}
                  }});
                  navigator.mediaDevices.getUserMedia=async c=>{
                    (window.constraints??=[]).push(c.audio);
                    const ac=new AudioContext(); const osc=ac.createOscillator(), vol=ac.createGain();
                    const dest=ac.createMediaStreamDestination();vol.gain.value=0; osc.connect(vol).connect(dest);osc.start();
                    window.signal=(amplitude=.004)=>vol.gain.setValueAtTime(amplitude,ac.currentTime);
                    return dest.stream;
                  };""")
                page.goto(base+'/profile',wait_until='networkidle')
                language = page.get_by_label('Voice preview language')
                expect(language.locator('option')).to_have_count(10)
                language.select_option('ur-IN')
                expect(page.get_by_role('radio')).to_have_count(2)
                language.select_option('hi-IN')
                expect(page.get_by_label('Preferred speech language')).to_have_value('en-IN')
                page.get_by_role('radio',name='Madhur · Male').check()
                page.get_by_role('button',name='Play sample').click()
                page.wait_for_function("starts.some(x=>x.includes('नमस्ते'))")
                page.get_by_role('button',name='Stop sample').click()
                assert page.evaluate("localStorage.getItem('turant.voice.hi-IN')")=='hi-IN-MadhurNeural'
                page.reload(wait_until='networkidle')
                language.select_option('hi-IN')
                expect(page.get_by_role('radio',name='Madhur · Male')).to_be_checked()
                page.goto(base+'/report?mode=guided',wait_until='networkidle')
                page.get_by_test_id('presence').click()
                expect(page.get_by_role('meter')).to_be_visible()
                expect(page.get_by_text('Speak a little louder or closer.')).to_be_visible(timeout=6000)
                page.evaluate('signal()')
                expect(page.get_by_text('Speak a little louder or closer.')).to_have_count(0)
                assert page.evaluate('constraints.at(-1)')==dict(channelCount=1,echoCancellation=True,noiseSuppression=True,autoGainControl=True)
                page.reload(wait_until='networkidle')
                page.get_by_role('button',name='Tell quietly, without sound').click()
                def say(text):
                    page.locator('#typed').fill(text)
                    page.get_by_test_id('typed-send').click()
                say('A caller claimed to be from SBI yesterday and asked for my OTP.')
                expect(page.get_by_text('How much money was taken?', exact=True)).to_be_visible()
                say('lengthy')
                expect(page.get_by_test_id('confirm')).to_contain_text('Possible amount')
                assert page.evaluate(REPORT) is None
                page.get_by_test_id('confirm-no').click()
                assert page.evaluate(REPORT) is None
                say('ten tousand')
                page.get_by_test_id('confirm-yes').click()
                page.wait_for_function('async () => (await ('+REPORT+')()) === 10000')
                page.goto(base+'/report?mode=call',wait_until='networkidle')
                page.get_by_role('button',name='Voice settings').click()
                page.get_by_role('radio',name='Prabhat · Male').check()
                page.get_by_role('button',name='Close',exact=True).last.click()
                page.get_by_test_id('call-mic').click()
                page.wait_for_function("starts.some(x=>x.startsWith('Hi, this is Turant'))")
                page.get_by_role('button',name='Voice settings').click()
                expect(page.get_by_role('dialog')).to_be_visible()
                page.get_by_role('button',name='Play sample').click()
                page.wait_for_function("starts.filter(x=>x.startsWith('Hi, this is Turant')).length>=2")
                page.get_by_role('button',name='Close',exact=True).last.click()
                expect(page.get_by_test_id('call-mic')).to_have_attribute('data-state','listening')
                def speak_to_call(words):
                    expect(page.get_by_test_id('call-mic')).to_have_attribute('data-state','listening')
                    page.wait_for_function('window.rec && window.recTrack?.readyState==="live"')
                    page.evaluate("""t=>window.rec.onresult({results:[{0:{transcript:t,confidence:.95},length:1,isFinal:true}]})""",words)
                    page.get_by_test_id('call-mic').click()
                    expect(page.get_by_test_id('call-you').last).to_contain_text(words)
                speak_to_call('A caller asked for my OTP.')
                expect(page.get_by_test_id('call-turant').last).to_contain_text(question)
                speak_to_call('lengthy')
                expect(page.get_by_test_id('call-turant').last).to_contain_text('Did you mean ₹10,000?')
                expect(page.get_by_test_id('card-amount')).to_have_count(0)
                speak_to_call('yes')
                expect(page.get_by_test_id('card-amount')).to_contain_text('10,000')
                page.get_by_test_id('call-end').click()
                page.goto(base+'/report',wait_until='networkidle')
                if not page.get_by_test_id('chat-typed').is_visible():
                    page.get_by_role('button',name='Type instead').click()
                def chat(words):
                    page.get_by_test_id('chat-typed').fill(words)
                    page.get_by_test_id('chat-send').click()
                chat('A caller asked for my OTP.')
                expect(page.get_by_text(question,exact=True)).to_be_visible()
                chat('then thousand')
                expect(page.get_by_text('I may have misheard. Did you mean ₹10,000?',exact=True)).to_be_visible()
                expect(page.get_by_test_id('card-amount')).to_have_count(0)
                chat('yes')
                expect(page.get_by_test_id('card-amount')).to_contain_text('10,000')
                page.goto(base+'/report?mode=call',wait_until='networkidle')
                page.get_by_test_id('call-mic').click()
                page.wait_for_function("starts.some(x=>x.startsWith('Hi, this is Turant'))")
                page.wait_for_timeout(500)  # let the barge-in monitor establish its echo floor
                page.evaluate('signal(.14)')
                expect(page.get_by_test_id('call-turant').last).to_contain_text('(interrupted)',timeout=2000)
                expect(page.get_by_test_id('call-mic')).to_have_attribute('data-state','listening')
                page.get_by_test_id('call-end').click()
                assert not errors, errors
                gallery=(ROOT/'harness/voices/index.html').as_uri()
                page.goto(gallery)
                assert page.locator('audio').count()==63
                page.evaluate("""async () => {for (const a of document.querySelectorAll('audio')){
                  await new Promise((ok,no)=>{a.onloadedmetadata=ok;a.onerror=no;a.load()});
                  if(!(a.duration>.15))throw Error(a.src);
                }}""")
            browser.close()
            print('Passed profile persistence, selected preview, sustained-low hint, capture constraints, guided, live-call and chat amount confirmation, shared recognition track, call settings, resume and all 63 gallery files.')
    finally:
        server.shutdown()
        server.server_close()


if __name__=='__main__':
    run()
