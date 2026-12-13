"""Run against the Lane C dev server. Seed UI state in the browser without sending a turn."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


BASE = "http://127.0.0.1:5455"
SHOTS = Path(__file__).with_name("chat-shots")
LINES = [
    "Can you help me understand what happened?",
    "Yes. Tell me what you remember about the payment.",
    "Someone called me yesterday afternoon and said they worked for my bank.",
    "What did the caller ask you to do?",
    "They asked me to open my payment app while I was on the phone.",
    "Take your time. What happened after you opened the app?",
    "I saw a payment request that I didn't recognise.",
    "Do you remember the amount on the request?",
    "I would like to check the message before I answer.",
    "Of course. You can come back to that detail when you are ready.",
]


def isolate(route):
    url = urlsplit(route.request.url)
    if url.netloc != "127.0.0.1:5455" or route.request.method != "GET":
        route.abort()
    elif url.path == "/api/chat":
        route.fulfill(json={"available": True, "stt": True})
    elif url.path.startswith("/api/"):
        route.fulfill(status=503, json={})
    elif url.path == "/src/screens/ChatScreen.tsx":
        response = route.fetch()
        source = response.text()
        marker = "const [thinking, setThinking]"
        assert marker in source
        source = source.replace(marker, "window.fixtureMessages = setMsgs; " + marker, 1)
        route.fulfill(response=response, body=source)
    else:
        route.continue_()


def probe_avatar(page, out, tag):
    from io import BytesIO
    from PIL import Image, ImageChops

    head = page.locator(".head-frame")
    head.scroll_into_view_if_needed()
    page.evaluate("""async () => {
        const source = performance.getEntriesByType('resource').find(e=>new URL(e.name).pathname==='/src/head/activity.ts');
        const {headState, micActivity} = await import(source.name);
        window.fixtureFace = (state) => {
            micActivity(state === 'listening', state === 'listening' ? .65 : 0);
            headState.speaking = state === 'speaking';
        };
        const gl = document.querySelector('.head-frame canvas').getContext('webgl2');
        const clear = gl.clear.bind(gl);
        window.fixtureFrames = 0;
        gl.clear = (...args) => { window.fixtureFrames++; return clear(...args); };
    }""")
    samples = []
    for state, wait in [('idle', 300), ('listening', 850), ('speaking', 800),
                        ('speaking', 4800), ('speaking', 4800)]:
        page.evaluate("s => window.fixtureFace(s)", state)
        page.wait_for_timeout(wait)
        frame = Image.open(BytesIO(head.screenshot())).convert("RGB")
        frame.thumbnail((340, 240))
        samples.append(frame)
    strip = Image.new("RGB", (sum(f.width for f in samples), max(f.height for f in samples)))
    x = 0
    for frame in samples:
        strip.paste(frame, (x, 0))
        x += frame.width
    strip.save(out / f"{tag}-avatar.webp", quality=92)
    frames = page.evaluate("window.fixtureFrames")
    assert frames > 20 and page.locator(".head-frame canvas").evaluate(
        "c=>c.style.opacity === '1' && !c.getContext('webgl2').isContextLost()")
    print(tag, "avatar frames drawn", frames, flush=True)
    if out.name == "after":
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_timeout(250)
        first = Image.open(BytesIO(head.screenshot())).convert("RGB")
        page.wait_for_timeout(350)
        last = Image.open(BytesIO(head.screenshot())).convert("RGB")
        assert ImageChops.difference(first, last).getbbox() is None, "Avatar moved with reduced motion"


def check_chat(page, width):
    panel = page.locator(".layout")
    composer = page.locator(".conversation-composer")
    page.evaluate("() => window.fixtureMessages(old => [...old, ...old, ...old])")
    page.wait_for_timeout(180)
    def scroll():
        return panel.evaluate("e => [e.scrollTop, e.scrollHeight - e.clientHeight]")
    assert abs(scroll()[0] - scroll()[1]) < 2, ("follow newest", scroll())
    visible = page.locator('[data-testid=chat-you],[data-testid=chat-turant]').evaluate_all("""items => {
        const top = document.querySelector('.mast').getBoundingClientRect().bottom;
        const bottom = document.querySelector('.conversation-composer').getBoundingClientRect().top;
        return items.filter(el => { const r = el.getBoundingClientRect(); return r.top>=top && r.bottom<=bottom+1 }).length;
    }""")
    assert visible >= (4 if width < 500 else 6), visible
    box = composer.bounding_box()
    x, y = box["x"] + 85, box["y"] + box["height"] / 2
    if width < 500:
        touch = page.context.new_cdp_session(page)
        touch.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
        for offset in [8, 16, 25, 36, 48, 60]:
            touch.send("Input.dispatchTouchEvent", {"type":"touchMove","touchPoints":[{"x":x,"y":y+offset}]})
            page.wait_for_timeout(35)
        touch.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
    else:
        page.mouse.move(x, y)
        page.mouse.wheel(0, -540)
    page.wait_for_timeout(350)
    before, maximum = scroll()
    assert before < maximum - 20, ("scroll from composer", before, maximum)
    page.evaluate("() => window.fixtureMessages(old => [...old, {role:'assistant',content:'One more detail.'}])")
    page.wait_for_timeout(180)
    assert abs(scroll()[0] - before) < 3, ("reader position", scroll(), before)
    panel.evaluate("e => e.scrollTop = e.scrollHeight")
    page.wait_for_timeout(120)
    page.evaluate("() => window.fixtureMessages(old => [...old, {role:'user',content:'Thank you.'}])")
    page.wait_for_timeout(120)
    assert abs(scroll()[0] - scroll()[1]) < 2
    assert panel.evaluate("e => e.scrollWidth === e.clientWidth")
    print(width, "fully visible messages", visible, "composer height", round(box["height"]), flush=True)


def audit(page):
    result = page.evaluate(Path(__file__).with_name("ui_audit.js").read_text(encoding="utf-8"))
    print("contrast", round(result["minimum"], 2), "nodes", result["count"], flush=True)
    assert result["minimum"] >= 4.5, result


def check_guided(page, width):
    # A shorter visual viewport represents the space left above a phone keyboard.
    page.set_viewport_size({"width": width, "height": 400})
    field = page.locator("#typed")
    field.focus()
    rect = field.bounding_box()
    bottom = page.locator(".mobile-actions").bounding_box()["y"]
    assert rect["y"] >= page.locator(".mast").bounding_box()["height"]
    assert rect["y"] + rect["height"] <= bottom
    area = page.locator(".layout")
    area.evaluate("e => e.scrollTop = 0")
    page.mouse.move(rect["x"]+10, rect["y"]+10)
    page.mouse.wheel(0, 350)
    page.wait_for_timeout(250)
    assert area.evaluate("e => e.scrollTop > 0"), "Guided composer did not scroll the page"
    assert field.evaluate("e => document.activeElement === e")


def run(phase, avatar_only):
    out = SHOTS / phase
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium", args=["--enable-webgl", "--ignore-gpu-blocklist"])
        for width, height in [(1920, 1080), (1366, 768), (390, 844)]:
            ctx = browser.new_context(viewport=dict(width=width, height=height),
                                      device_scale_factor=2 if avatar_only and width < 500 else 1,
                                      has_touch=width < 500, service_workers="block")
            ctx.add_init_script("localStorage.setItem('turant.speechLanguages', JSON.stringify(['en-IN']))")
            ctx.route("**/*", isolate)
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.set_default_timeout(75000)
            page.goto(BASE + "/report", wait_until="domcontentloaded", timeout=90000)
            page.get_by_test_id("chat").wait_for()
            page.wait_for_function("document.querySelector('.head-frame canvas')?.style.opacity === '1'", timeout=90000)
            page.evaluate("document.fonts.ready")
            if avatar_only:
                probe_avatar(page, out, f"{width}x{height}")
                assert not errors, errors
                ctx.close()
                continue
            tag = f"{width}x{height}"
            if phase == "after":
                page.screenshot(path=out / f"{tag}-opening.png")
            page.evaluate("""lines => window.fixtureMessages(old => [old[0], ...lines.map((content,i) =>
                ({role:i%2?'assistant':'user',content}))])""", LINES)
            page.get_by_text(LINES[-1], exact=True).wait_for()
            page.get_by_role("button", name="Type instead", exact=True).click()
            page.get_by_test_id("chat-typed").wait_for()
            # Frame the same last turn for baseline and revised views.
            page.get_by_text(LINES[-1], exact=True).evaluate("e=>e.scrollIntoView({block:'center'})")
            page.wait_for_timeout(450)
            page.screenshot(path=out / f"{tag}-chat.png")
            print(phase, tag, "chat", flush=True)
            if phase == "after":
                check_chat(page, width)
                audit(page)
                page.get_by_label("Conversation options").click()
                page.get_by_role("button", name="Review payment evidence and reporting steps").wait_for()
                audit(page)
                page.keyboard.press("Escape")
                page.get_by_role("button", name="Use microphone").click()
                page.screenshot(path=out / f"{tag}-speak.png")
                page.evaluate("""() => { navigator.mediaDevices.getUserMedia = async () => {
                    const ac = new AudioContext(), tone = ac.createOscillator(), output = ac.createMediaStreamDestination();
                    tone.connect(output); tone.start(); await ac.resume(); return output.stream;
                }}""")
                page.get_by_test_id("chat-mic").click()
                page.wait_for_selector('[data-testid=chat-mic][data-state=listening]')
                page.wait_for_timeout(400)
                assert page.get_by_text("Thank you.", exact=True).evaluate("""e =>
                    e.getBoundingClientRect().bottom <= document.querySelector('.conversation-composer').getBoundingClientRect().top""")
                page.screenshot(path=out / f"{tag}-listening.png")
                audit(page)
                page.get_by_role("button", name="Type instead", exact=True).click()
            page.goto(BASE + "/report?mode=guided", wait_until="domcontentloaded")
            page.get_by_test_id("greeting").wait_for()
            page.wait_for_function("document.querySelector('.head-frame canvas')?.style.opacity === '1'")
            page.get_by_role("button", name="Type instead", exact=True).click()
            page.locator("#typed").wait_for()
            page.screenshot(path=out / f"{tag}-talk.png")
            if phase == "after":
                audit(page)
                check_guided(page, width)
            assert not errors, errors
            ctx.close()
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=["before", "after"])
    parser.add_argument("--avatar-only", action="store_true")
    args = parser.parse_args()
    run(args.phase, args.avatar_only)
