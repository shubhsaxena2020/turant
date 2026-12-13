"""Capture Turant's mobile screens on the isolated Lane UI Vite server."""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = "http://127.0.0.1:5416"
SIZES = [(360, 640), (393, 786), (390, 844), (412, 915)]
PROFILE = dict(id="demo-profile", name="Asha", email="asha@example.test", phone="",
               city="Pune", state="", bank="SBI", speech_lang="en-IN", voice_on=True)


def capture(pw, phase, groups):
    browser = pw.chromium.launch(args=["--disable-webgl", "--disable-gpu"])
    ctx = browser.new_context(is_mobile=True, has_touch=True, device_scale_factor=1,
                              reduced_motion="reduce", service_workers="block")
    online = False
    errors = []

    def isolate(route):
        url = urlsplit(route.request.url)
        if url.netloc != "127.0.0.1:5416":
            route.abort()
        elif url.path == "/api/chat":
            route.fulfill(json={"available": online} if route.request.method == "GET" else
                          {"reply": "Tell me which bank you used."})
        elif url.path == "/api/auth/refresh":
            route.fulfill(json={"profile": PROFILE, "access": "fixture"})
        elif url.path.startswith("/api/"):
            route.fulfill(status=503, json={})
        else:
            route.continue_()

    ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1:5416/)"), isolate)
    ctx.route(BASE + "/api/**", isolate)
    page = ctx.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.set_default_navigation_timeout(90000)
    cdp = ctx.new_cdp_session(page)
    out = ROOT / "harness/ui-shots" / phase
    test = page.get_by_test_id
    button = lambda name: page.get_by_role("button", name=name, exact=True)

    def go(path, ready):
        page.goto(BASE + path, wait_until="domcontentloaded")
        page.locator(ready).first.wait_for()

    def shot(name, anchor=None):
        for width, height in ([(320, 640)] if phase == "after" else []) + SIZES:
            page.set_viewport_size(dict(width=width, height=height))
            cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets": {
                "top": 47 if width == 390 else 0, "bottom": 34 if width == 390 else 0}})
            page.evaluate("""() => {
                window.scrollTo(0,0);
                document.querySelector('.layout').scrollTop = 0;
                return document.fonts.ready;
            }""")
            if anchor:
                page.locator(anchor).first.evaluate("e=>e.scrollIntoView({block:'start'})")
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            overflow = page.evaluate("""() => [document.documentElement, document.querySelector('.layout'),
                ...document.querySelectorAll('.sheet-in')].some(e => e.scrollWidth > e.clientWidth + 1)""")
            if overflow:
                print("OVERFLOW", name, width, flush=True)
                if phase == "after":
                    errors.append(f"horizontal overflow at {name} {width}")
            if width != 320:
                folder = out / f"{width}x{height}"
                folder.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=folder / (name + ".png"), animations="disabled")
        print(phase, name, flush=True)

    try:
        if "public" in groups:
            for path, name in [("/", "welcome"), ("/signin", "sign-in"), ("/signup", "sign-up"),
                               ("/cases", "history-empty"), ("/cases/absent", "missing-case"),
                               ("/missing", "missing-page"), ("/profile", "profile"), ("/home", "home")]:
                go(path, "h1")
                shot(name)
                if name == "profile":
                    shot("voice-settings", '[aria-label="Voice settings"]')
        if "intake" in groups:
            go("/report?mode=guided", '[data-testid="greeting"]')
            shot("talk")
            test("speak-lang").click()
            shot("language")
            page.keyboard.press("Escape")
            if not page.locator("#typed").is_visible():
                button("Type instead").click()
            page.locator("#typed").fill("I lost ₹25,000 from SBI")
            shot("typing", "#typed")
            test("typed-send").click()
            test("single-debit").wait_for()
            assert "25,000" in test("single-debit").inner_text()
            shot("block")
            button("Show 1930 script").click()
            shot("call-1930-script")
            summary = page.get_by_text("Recovery steps and saved outcomes", exact=True)
            summary.click()
            for label, name in [("File on cybercrime.gov.in", "portal-guide"),
                                ("Bank dispute letter", "bank-letter"), ("Follow-up", "follow-up")]:
                page.get_by_role("button", name=re.compile("^" + re.escape(label))).click()
                shot(name)
            online = True
            go("/report", '[data-testid="chat"]')
            shot("chat")
            test("open-call").click()
            shot("call")
        if "case" in groups:
            go("/", "h1")
            fixture = json.loads((ROOT / "prototype/src/lib/fixtures/mission-v1.json").read_text())["snapshot"]
            page.evaluate("""async s => {
                const {newReport} = await import('/src/lib/report.ts');
                const {saveReport} = await import('/src/lib/storage.ts');
                const {publishCase} = await import('/src/lib/caseStore.ts');
                await saveReport({...newReport('en-IN'), id:'review-example', fields:s.fields,
                    turns:['A disputed payment'], skipped:['time','scamType','utr','suspect']});
                await publishCase('mission-example',s.fields,null,new Date(),s);
            }""", fixture)
            go("/cases/review-example", '[data-testid="all-right"]')
            shot("check")
            test("change-amount").click()
            shot("edit-detail")
            test("edit-keypad").click()
            shot("keypad")
            page.keyboard.press("Escape")
            test("all-right").click()
            test("ready-title").wait_for()
            shot("done")
            test("see-written").click()
            test("complaint").wait_for()
            shot("document")
            shot("complaint-letter", '[data-testid="complaint"]')
            go("/cases", ".history-card")
            shot("history")
            go("/cases/mission-example", '[data-testid="mission"]')
            shot("mission")
            shot("trail", ".trail-card")
            button("Review evidence").click()
            shot("evidence", '[data-testid="evidence-review"]')
            button("Communications · Send a letter or call my bank").click()
            shot("communications", '[aria-label="Communications agent"]')
            page.get_by_role("button", name=re.compile("Portal autopilot", re.I)).click()
            shot("portal-autopilot", '[aria-label="Portal autopilot"]')
            shot("filing-packet", ".filing-packet")
        if errors:
            raise RuntimeError(errors)
    finally:
        ctx.close()
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=["before", "after"])
    parser.add_argument("groups", nargs="*", default=["public", "intake", "case"])
    args = parser.parse_args()
    with sync_playwright() as pw:
        capture(pw, args.phase, args.groups)
