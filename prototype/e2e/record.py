"""Use the intro's unmodified virtual-time recorder, driving real app controls at frame boundaries."""
import argparse
import importlib.util
import json
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import Browser, Page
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
   input.focus();
   input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 clock.step = ms => {
   const value=tick(ms);
   if(n<steps.length && clock.t-last>480 && clock.t>650) {
     const [selector,action,arg]=steps[n], el=control(selector);
     if(el && !el.disabled){
       if(action==='fill')fill(selector,arg);
       else if(action==='click'){el.scrollIntoView({block:'nearest'});el.click();}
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
           ['[data-testid="ready-title"]','wait'],['[data-testid="see-written"]','click'],['[data-testid="complaint"]','wait']] if kind=="report" else [
           ['a[href="/signup"]','click'],['[name="name"]','fill','Asha'],['[name="email"]','fill','film@example.test'],
           ['[name="password"]','fill','example film password'],['form button','click'],['a[href="/home"].under','click'],['.group progress','wait']]
    recorder.INIT += DRIVER.replace("JOURNEY",json.dumps([] if kind=="welcome" else steps))
    if kind=="report":
        # Select Type instead when the recording browser has a microphone.
        recorder.INIT += """;(() => {const v=window.__vt,tick=v.step;v.step=ms=>{
          if(document.querySelector('[data-testid="greeting"]') && !document.querySelector('#typed'))
            [...document.querySelectorAll('button')].find(b=>b.textContent==='Type instead')?.click();
          return tick(ms);};})();"""
    original_eval=Page.evaluate
    frame=0
    cta=None
    def evaluate(page, expression, *a, **kw):
        nonlocal frame, cta
        if kind=="welcome" and expression=="(ms) => window.__vt.step(ms)":
            frame+=1
            if frame==70:
                cta=page.locator(".welcome .action").bounding_box()
            if cta and frame>=70:
                import math
                t=min((frame-70)/190,1)
                x=1080+(cta["x"]+cta["width"]/2-1080)*t
                y=350+math.sin(t*math.pi)*130+(cta["y"]+cta["height"]/2-350)*t
                page.mouse.move(x,y)
        return original_eval(page,expression,*a,**kw)
    Page.evaluate=evaluate
    original_close=Browser.close
    def checked_close(browser,*a,**kw):
        page=browser.contexts[0].pages[0]
        if kind=="welcome":
            good=page.locator(".welcome .action:hover").count()==1 and page.locator(".head-frame canvas").evaluate("el=>el.style.opacity==='1'")
        elif kind=="report":
            good=page.get_by_test_id("complaint").is_visible()
        else:
            good=page.url.endswith("/home")
        original_close(browser,*a,**kw)
        if not good: raise RuntimeError("Recording ended before the requested destination")
    Browser.close=checked_close
    try:
        with tempfile.TemporaryDirectory(prefix="turant-film-") as frames:
            sys.argv=[str(RECORDER),BASE,frames,str(REVIEW/f"{kind}-4b-120fps.mp4"),"--fps","120","--intro","10",
                      "--max-seconds","3" if kind=="welcome" else "6.5","--w","1440","--h","900"]
            recorder.main()
    finally:
        Browser.close=original_close
        Page.evaluate=original_eval


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("journeys",nargs="*",default=["welcome","report","account"])
    args=parser.parse_args()
    server=preview()
    try:
        for kind in args.journeys: record(kind)
    finally:
        server.terminate()
        server.wait()
