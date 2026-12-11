"""Capture the guided states and measure the production renderer during the fictional voice demo."""
import json
import math
import statistics

from playwright.sync_api import sync_playwright, expect
from journey import BASE, REVIEW, STORY, preview

SHOTS = REVIEW / "shots-4b"
PROBE = """() => {
  const times = [], raf = [], levels = [];
  const gl = document.querySelector('.head-frame canvas').getContext('webgl2');
  const clear = gl.clear.bind(gl);
  gl.clear = (...args) => {
    // After warm-up this scene renders directly to the canvas. Avoid synchronous GPU queries.
    times.push(performance.now());
    return clear(...args);
  };
  let running = true;
  function sample(now) {
    raf.push(now);
    const bar = document.querySelector('.flow[data-state=listening] .wave i:nth-child(4)');
    if (bar) levels.push(Number(bar.style.getPropertyValue('--h')));
    if (running) requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
  window.finishProbe = () => {running=false;gl.clear=clear;return {times,raf,levels};};
}"""


def summary(timestamps):
    intervals = sorted(b-a for a,b in zip(timestamps,timestamps[1:]))
    assert len(intervals) >= 10, f"Insufficient frame intervals: {len(intervals)}"
    return {
        "frames": len(timestamps),
        "duration_ms": round(timestamps[-1]-timestamps[0],2),
        "mean_ms": round(statistics.mean(intervals),2),
        "median_ms": round(statistics.median(intervals),2),
        "p95_ms": round(intervals[math.ceil(.95*len(intervals))-1],2),
        "max_ms": round(max(intervals),2),
        "fps": round(1000/statistics.mean(intervals),2),
    }


def capture(page, width, height, name):
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(520)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
    page.screenshot(path=SHOTS/f"{width}x{height}-{name}.png")


def additional(browser, w, h):
    context=browser.new_context(viewport={"width":w,"height":h},has_touch=w<500,is_mobile=w<500)
    page=context.new_page()
    def shot(name): capture(page,w,h,name)
    page.goto(BASE+"/")
    head=page.get_by_role("button",name="Change Turant’s face")
    head.focus()
    page.keyboard.press("Enter")
    expect(page.locator(".head-frame img")).to_have_attribute("src","/head/mode-1.webp")
    page.get_by_role("button",name="Check",exact=True).click()
    expect(page.locator(".head-frame img")).to_have_attribute("src","/head/mode-2.webp")
    expect(page.locator(".mast .signin-pill")).to_be_visible()
    if w<500:
        expect(page.locator(".mast .signup-pill")).to_be_hidden()
        page.get_by_role("button",name="Menu").click()
        expect(page.locator("#navigation").get_by_role("link",name="Create account")).to_be_visible()
        page.keyboard.press("Escape")
        tilt=page.locator(".tilt-toggle")
        expect(tilt).to_be_visible()
        tilt.click()
        expect(tilt).to_have_attribute("aria-pressed","true")
        tilt.click()
        expect(tilt).to_have_attribute("aria-pressed","false")
    else:
        page.wait_for_function("document.querySelector('.head-frame canvas').style.opacity==='1'")
        page.emulate_media(reduced_motion="reduce")
        page.mouse.move(10,10)
        page.wait_for_timeout(800)
        canvas=page.locator(".head-frame canvas")
        still=canvas.screenshot()
        page.mouse.move(60,40)
        page.wait_for_timeout(200)
        assert canvas.screenshot()==still,"Reduced motion head moved"
        page.emulate_media(reduced_motion="no-preference")
    page.goto(BASE+"/report?mode=guided")
    page.get_by_test_id("speak-lang").click()
    shot("language")
    page.keyboard.press("Escape")
    page.get_by_test_id("sample").click()
    expect(page.get_by_text("DEMO · Fictional report")).to_be_visible()
    page.get_by_test_id("live").wait_for()
    page.wait_for_timeout(650)
    page.evaluate("window.scrollTo(0,0)")
    shot("listen")
    question=page.locator('[data-testid^="ask-"]').first
    question.wait_for(timeout=45000)
    question.scroll_into_view_if_needed()
    shot("question")
    page.get_by_test_id("confirm").wait_for(timeout=45000)
    shot("confirm")
    page.goto(BASE+"/report?mode=guided")
    page.get_by_role("button",name="Type instead",exact=True).click()
    page.locator("#typed").fill(STORY)
    shot("typed")
    page.get_by_test_id("typed-send").click()
    page.get_by_test_id("all-right").wait_for(timeout=45000)
    page.get_by_test_id("change-amount").click()
    page.get_by_role("dialog").wait_for()
    page.wait_for_timeout(300)
    shot("edit")
    page.get_by_test_id("edit-keypad").click()
    shot("keypad")
    page.keyboard.press("Escape")
    page.get_by_test_id("change-bank").click()
    page.get_by_test_id("edit-choices").click()
    shot("bank-choices")
    page.goto(BASE+"/cases/missing-review-case")
    expect(page.locator("h1")).to_contain_text("missing.")
    shot("missing-case")
    page.goto(BASE+"/signup")
    page.get_by_label("Email",exact=True).fill("incomplete")
    page.get_by_label("Password",exact=True).focus()
    page.wait_for_timeout(350)
    shot("validation")
    page.goto(BASE+"/report?mode=guided")
    page.get_by_test_id("greeting").wait_for()
    page.wait_for_function("!!navigator.serviceWorker.controller")
    context.set_offline(True)
    expect(page.get_by_text("You are offline.",exact=False)).to_be_visible()
    shot("offline")
    context.close()

    # Browser-boundary fixtures exercise the production screens without using a real microphone or AI.
    context=browser.new_context(viewport={"width":w,"height":h},has_touch=w<500,is_mobile=w<500,service_workers="block")
    context.add_init_script("""window.SpeechRecognition=window.webkitSpeechRecognition=class {
      start(){setTimeout(()=>this.onerror?.({error:'not-allowed'}),60)}
      stop(){this.onend?.()} abort(){this.onend?.()}
    }; navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')};""")
    page=context.new_page()
    page.goto(BASE+"/report?mode=guided")
    page.get_by_test_id("presence").click()
    expect(page.get_by_test_id("mic-problem")).to_be_visible()
    shot("mic-error")
    pending=[]
    def chat(route):
        if route.request.method=="GET": route.fulfill(json={"available":True})
        else: pending.append(route)
    page.route("**/api/chat",chat)
    page.route("**/api/tts",lambda route:route.fulfill(status=503,body=""))
    page.goto(BASE+"/report")
    if not page.get_by_test_id("chat-typed").is_visible():
        page.get_by_role("button",name="Type instead",exact=True).click()
    page.get_by_test_id("chat-typed").fill("I received a fake bank call.")
    page.get_by_test_id("chat-send").click()
    page.locator('[data-testid="chat-you"]').wait_for()
    shot("chat-thinking")
    assert len(pending)==1
    pending[0].fulfill(json={"reply":"What did the caller ask you to do?"})
    expect(page.get_by_test_id("chat-turant").last).to_contain_text("What did the caller")
    shot("chat-reply")
    page.goto(BASE+"/report?mode=call")
    page.get_by_test_id("call-mic").click()
    page.get_by_test_id("call-turant").first.wait_for()
    shot("call-conversation")
    context.close()

    # Feed a generated audio signal and hold model loading at the browser boundary.
    # This captures the real transcribing UI without downloading a speech model.
    context=browser.new_context(viewport={"width":w,"height":h},has_touch=w<500,is_mobile=w<500,service_workers="block")
    context.add_init_script("""navigator.mediaDevices.getUserMedia=async()=>{
      const audio=new AudioContext(), oscillator=audio.createOscillator(), output=audio.createMediaStreamDestination();
      oscillator.connect(output);oscillator.start();await audio.resume();
      window.testAudio={audio,oscillator};return output.stream;
    };""")
    pending=[]
    context.route("**/assets/transformers.web-*.js",lambda route:pending.append(route))
    context.route("https://**/*",lambda route:pending.append(route))
    page=context.new_page()
    page.goto(BASE+"/report?mode=guided&speech=whisper")
    mic=page.get_by_test_id("presence")
    mic.click()
    expect(mic).to_have_attribute("data-state","listening")
    page.wait_for_timeout(900)
    mic.click()
    expect(page.get_by_text("Turning your voice into words…",exact=True).first).to_be_visible()
    page.evaluate("window.scrollTo(0,0)")
    shot("transcribing")
    for route in pending: route.abort()
    context.close()


def measure(browser):
    context=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,is_mobile=True,has_touch=True)
    page=context.new_page()
    cdp=context.new_cdp_session(page)
    cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
    page.goto(BASE+"/report?mode=guided")
    page.wait_for_function("document.querySelector('.head-frame canvas')?.style.opacity==='1'")
    page.get_by_test_id("sample").evaluate("el=>el.click()")
    page.wait_for_selector(".flow[data-state=listening]")
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(450)
    page.evaluate(PROBE)
    page.wait_for_timeout(2150)
    assert page.locator(".flow[data-state=listening]").count(), "Demo stopped during sample"
    data=page.evaluate("window.finishProbe()")
    assert len(set(data["levels"]))>1, "No change in simulated microphone level"
    result={
        "route":"/report?mode=guided","input":"Built-in fictional speech demo with changing input levels",
        "browser":browser.version,"viewport":[390,844],"device_scale_factor":2,"cpu_throttle":4,
        "measurement":"Main head canvas clears after scene warm-up and independent requestAnimationFrame callbacks",
        "head_render":summary(data["times"]),"browser_raf":summary(data["raf"]),
        "wave_bar_min":min(data["levels"]),"wave_bar_max":max(data["levels"]),
    }
    assert result["head_render"]["fps"]<=30.5, result
    (REVIEW/"performance-4b.json").write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result))
    context.close()


if __name__=="__main__":
    SHOTS.mkdir(exist_ok=True)
    server=preview()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chromium")
            for size in [(390,844),(1440,900)]: additional(browser,*size)
            measure(browser)
            browser.close()
    finally:
        server.terminate()
        server.wait()
