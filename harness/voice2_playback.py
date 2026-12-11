"""Measure the call queue in Chrome against the real, local /api/tts route.
Usage: python harness/voice2_playback.py before|after. No keys or microphone.
PCM measurements use a silent tap on the output graph, including legacy HTMLAudio."""
import argparse
import json
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
LINES = ["Okay.", "One moment, let me check.", "Which bank did you use?"]
PROBE = """async () => {
  const {SentenceVoice}=await import('/call.js');
  const RealContext=window.AudioContext;
  const ctx=new RealContext();
  await ctx.resume();
  const sink=ctx.createGain(); sink.gain.value=0; sink.connect(ctx.destination);
  const marker=[], active=[];
  const tap=ctx.createScriptProcessor(256,1,1);
  tap.onaudioprocess=e=>{
    const x=e.inputBuffer.getChannelData(0); let sum=0;
    for(const a of x) sum+=a*a;
    if(Math.sqrt(sum/x.length)>.002) active.push(e.playbackTime);
  };
  tap.connect(sink);
  // Route app-created graphs into this clock. Observe schedule time rather than
  // relying on main-thread 'ended' events to identify sentence boundaries.
  window.AudioContext=function(){return ctx;};
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(target,...args){
    if(target===ctx.destination && this!==sink) connect.call(this,tap);
    return connect.call(this,target,...args);
  };
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(when,...args){
    marker.push(Math.max(ctx.currentTime,when||0));return start.call(this,when,...args);
  };
  const RealAudio=window.Audio;
  window.Audio=function(){
    const el=new RealAudio();
    ctx.createMediaElementSource(el).connect(ctx.destination);
    el.addEventListener('playing',()=>marker.push(ctx.currentTime));
    return el;
  };
  window.replay=async lines=>{
    marker.length=0;active.length=0;performance.clearResourceTimings();
    const queue=new SentenceVoice('en-IN'), t=ctx.currentTime;
    lines.forEach(line=>queue.add(line)); await queue.idle();
    await new Promise(resolve=>setTimeout(resolve,100));
    const sound=active.filter(x=>x>=t);
    const gap=marker.slice(1).map(boundary=>{
      const left=sound.filter(x=>x<boundary).pop(),right=sound.find(x=>x>=boundary);
      return left!==undefined && right!==undefined ? Math.round(1000*(right-left)) : null;
    });
    return {firstAudioMs:sound.length?Math.round(1000*(sound[0]-t)):null,
      gapsMs:gap, chunks:marker.length,
      requests:performance.getEntriesByType('resource').filter(r=>r.name.includes('/api/tts')||r.name.includes('/voices/'))
        .map(r=>({line:new URL(r.name).searchParams.get('t')||new URL(r.name).pathname,
          ms:Math.round(r.duration), firstByteMs:Math.round(r.responseStart-r.startTime)}))};
  };
}"""


def main(version):
    server = subprocess.Popen(['node', str(HERE/'voice2_playback.mjs'), version],
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    try:
        if server.stdout.readline().strip() != 'ready':
            raise RuntimeError('Local TTS harness failed to start')
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome',args=['--renderer-process-limit=2','--autoplay-policy=no-user-gesture-required'])
            with browser.new_page() as page:
                page.goto('http://127.0.0.1:4500/')
                page.get_by_role('button').click()
                page.evaluate(PROBE)
                rows = []
                for label, lines in [('cold', LINES), ('warm', LINES),
                                     ('novel', ['Tell me about the parcel.', 'When did the payment happen?', 'Take your time.'])]:
                    result = page.evaluate('lines => window.replay(lines)', lines)
                    assert result['firstAudioMs'] is not None and result['chunks']==3, result
                    rows.append(dict(condition=label, lines=lines, **result))
                    print(label, result, flush=True)
            (HERE/'reports'/f'voice2-playback-{version}.json').write_text(
                json.dumps(dict(browser=browser.version, results=rows),indent=2)+'\n',encoding='utf8')
            browser.close()
    finally:
        server.stdin.close()
        try:
            server.wait(timeout=8)
        except subprocess.TimeoutExpired:
            server.terminate()
            server.wait(timeout=8)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('version',choices=['before','after'])
    main(parser.parse_args().version)
