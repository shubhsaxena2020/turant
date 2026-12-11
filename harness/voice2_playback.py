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
PROBE = """async legacy => {
  const {SentenceVoice}=await import('/call.js');
  const RealContext=window.AudioContext;
  const ctx=new RealContext();
  await ctx.resume();
  const sink=ctx.createGain(); sink.gain.value=0; sink.connect(ctx.destination);
  const marker=[], active=[], sources=[];
  window.addEventListener('turant-voice-start', () => {
    if (legacy || !sources.length) return;
    const now=ctx.currentTime;
    marker.push(sources.reduce((best, s)=>Math.abs(s.when-now)<Math.abs(best.when-now)?s:best).when);
  });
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
    sources.push({when:Math.max(ctx.currentTime,when||0),from:args[0]||0,length:args[1]||this.buffer.duration});
    return start.call(this,when,...args);
  };
  const RealAudio=window.Audio;
  window.Audio=function(){
    const el=new RealAudio();
    ctx.createMediaElementSource(el).connect(ctx.destination);
    el.addEventListener('playing',()=>{if(legacy)marker.push(ctx.currentTime)});
    return el;
  };
  window.replay=async lines=>{
    marker.length=0;active.length=0;sources.length=0;performance.clearResourceTimings();
    const queue=new SentenceVoice('en-IN'), t=ctx.currentTime;
    lines.forEach(line=>queue.add(line)); await queue.idle();
    await new Promise(resolve=>setTimeout(resolve,100));
    const sound=active.filter(x=>x>=t);
    const gap=marker.slice(1).map(boundary=>{
      const left=sound.filter(x=>x<boundary).pop(),right=sound.find(x=>x>=boundary);
      return left!==undefined && right!==undefined ? Math.round(1000*(right-left)) : null;
    });
    return {firstAudioMs:sound.length?Math.round(1000*(sound[0]-t)):null,
      gapsMs:gap, chunks:marker.length, bufferSources:sources.length,
      requests:performance.getEntriesByType('resource').filter(r=>r.name.includes('/api/tts')||r.name.includes('/voices/'))
        .map(r=>({line:new URL(r.name).searchParams.get('t')||new URL(r.name).pathname,
          ms:Math.round(r.duration), firstByteMs:Math.round(r.responseStart-r.startTime)}))};
  };
  window.checkStreaming=async () => {
    const real=window.fetch, text='Streaming test sentence.';
    const mp3=new Uint8Array(await (await real('/voices/en-IN-NeerjaExpressiveNeural/greeting.mp3')).arrayBuffer());
    let tailSent=false, startedEarly=false, release;
    window.fetch=(url,...args)=>{
      if(!String(url).includes('t=Streaming+test+sentence.'))return real(url,...args);
      return Promise.resolve(new Response(new ReadableStream({start(c){
        c.enqueue(mp3.slice(0,5760));
        release=()=>{if(tailSent)return;tailSent=true;c.enqueue(mp3.slice(5760));c.close()};
      }}),{headers:{'content-type':'audio/mpeg'}}));
    };
    // Release the second half only after the output tap measures real audio.
    const listen=setInterval(()=>{if(!tailSent && active.length){startedEarly=true;release?.()}},8);
    const guard=setTimeout(()=>release?.(),2000);
    try {
      const result=await window.replay([text]);
      if(!startedEarly||result.chunks!==1||sources.length!==2||!result.firstAudioMs)
        throw Error('Prefix failed '+JSON.stringify({startedEarly,result}));
      const [head,rest]=sources;
      const overlap=head.from+head.length-rest.from;
      if(Math.abs(overlap-.008)>.002||Math.abs(head.when+head.length-rest.when-overlap)>.012)
        throw Error('MP3 continuation misaligned '+JSON.stringify(sources));
      return {startedBeforeTail:true,sources:sources.length,mediaOverlapMs:Math.round(overlap*1000)};
    } finally {clearTimeout(guard);clearInterval(listen);window.fetch=real}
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
                page.evaluate(PROBE, version=="before")
                rows = []
                sequences = [('cold', LINES), ('warm', LINES),
                             ('novel', ['Tell me about the parcel.', 'When did the payment happen?', 'Take your time.'])]
                if version == 'after':
                    sequences.extend([
                        ('novel-warm-1', ['Which app did you use?', 'Did the caller send you a link?', 'You can tell me in your own words.']),
                        ('novel-warm-2', ['When did you first notice?', 'Did you speak to the bank?', 'I can read this back to you.']),
                    ])
                for label, lines in sequences:
                    result = page.evaluate('lines => window.replay(lines)', lines)
                    assert result['firstAudioMs'] is not None and result['chunks']==3, result
                    rows.append(dict(condition=label, lines=lines, **result))
                    print(label, result, flush=True)
                stream_check=page.evaluate('checkStreaming()') if version=='after' else None
                if stream_check:
                    print('delayed MP3 tail', stream_check, flush=True)
            (HERE/'reports'/f'voice2-playback-{version}.json').write_text(
                json.dumps(dict(browser=browser.version, results=rows, **({'streamCheck':stream_check} if stream_check else {})),indent=2)+'\n',encoding='utf8')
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
