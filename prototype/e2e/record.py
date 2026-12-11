"""Use the intro's unmodified virtual-time recorder, driving real app controls at frame boundaries."""
import argparse
import importlib.util
import json
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import Browser
from journey import BASE, REVIEW, STORY, preview

RECORDER=Path.home()/"Projects/turant-intro/reference/tools/record_vt.py"
DRIVER=r"""
(() => {
 const clock = window.__vt, tick = clock.step;
 const steps = JOURNEY;
 let n = 0, last = 0;
 const control = (s) => document.querySelector(s);
 function fill(s, v) {
   const input=control(s);
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,v);
   input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 clock.step = ms => {
   const value=tick(ms);
   if(n<steps.length && clock.t-last>480 && clock.t>650) {
     const [selector,action,arg]=steps[n], el=control(selector);
     if(el && !el.disabled){
       if(action==='fill')fill(selector,arg);
       else if(action==='click')el.click();
       n++;last=clock.t;
     }
   }
   return value;
 };
})();
"""


def record(kind):
    spec=importlib.util.spec_from_file_location("record_vt",RECORDER)
    recorder=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(recorder)
    steps=[['a[href="/report"]','click'],['[data-testid="greeting"]','wait'],
           ['#typed','fill',STORY],['[data-testid="typed-send"]','click'],['[data-testid="all-right"]','click'],
           ['[data-testid="ready-title"]','wait']] if kind=="report" else [
           ['a[href="/signup"]','click'],['[name="name"]','fill','Asha'],['[name="email"]','fill','film@example.test'],
           ['[name="password"]','fill','example film password'],['form button','click'],['a[href="/home"].under','click'],['.group progress','wait']]
    recorder.INIT += DRIVER.replace("JOURNEY",json.dumps(steps))
    if kind=="report":
        # Select Type instead when the recording browser has a microphone.
        recorder.INIT += """;(() => {const v=window.__vt,tick=v.step;v.step=ms=>{
          if(document.querySelector('[data-testid="greeting"]') && !document.querySelector('#typed'))
            [...document.querySelectorAll('button')].find(b=>b.textContent==='Type instead')?.click();
          return tick(ms);};})();"""
    original_close=Browser.close
    def checked_close(browser,*a,**kw):
        page=browser.contexts[0].pages[0]
        good=page.get_by_test_id("ready-title").is_visible() if kind=="report" else page.url.endswith("/home")
        original_close(browser,*a,**kw)
        if not good: raise RuntimeError("Recording ended before the requested destination")
    Browser.close=checked_close
    try:
        with tempfile.TemporaryDirectory(prefix="turant-film-") as frames:
            sys.argv=[str(RECORDER),BASE,frames,str(REVIEW/f"{kind}-120fps.mp4"),"--fps","120","--intro","10",
                      "--max-seconds","6.5","--w","1440","--h","900"]
            recorder.main()
    finally:
        Browser.close=original_close


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("journeys",nargs="*",default=["report","account"])
    args=parser.parse_args()
    server=preview()
    try:
        for kind in args.journeys: record(kind)
    finally:
        server.terminate()
        server.wait()
