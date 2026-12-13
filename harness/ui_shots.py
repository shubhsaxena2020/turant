"""Capture Turant's mobile screens on the isolated Lane UI Vite server."""
import argparse
import base64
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
    webkit = phase == "webkit"
    legacy = phase == "legacy"
    browser = pw.webkit.launch() if webkit else pw.chromium.launch(args=["--disable-webgl", "--disable-gpu"])
    ctx = browser.new_context(is_mobile=True, has_touch=True, device_scale_factor=1,
                              reduced_motion="reduce", service_workers="block")
    online = False
    practice = False
    streams = []
    errors = []
    audit = (ROOT / "harness/ui_audit.js").read_text(encoding="utf-8") if phase == "after" or legacy else None
    checked = 0
    minimum = float("inf")

    def isolate(route):
        url = urlsplit(route.request.url)
        if url.netloc != "127.0.0.1:5416":
            route.abort()
        elif url.path == "/api/chat":
            route.fulfill(json={"available": online} if route.request.method == "GET" else
                          {"reply": "Tell me which bank you used."})
        elif url.path == "/api/auth/refresh":
            route.fulfill(json={"profile": PROFILE, "access": "fixture"})
        elif url.path == "/api/agent" and practice:
            action = route.request.post_data_json.get("action")
            if action == "status":
                route.fulfill(json=dict(session="ui-practice", demo=True, google=False, phone=False,
                                        simulatedAddress="review@example.test", cursor=0, events=[]))
            elif action == "stream":
                streams.append(route)
            else:
                route.fulfill(status=503, json={})
            # Leave the simulated activity stream idle until the page disconnects.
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
    cdp = None if webkit else ctx.new_cdp_session(page)
    out = ROOT / "harness/ui-shots" / ("after" if legacy else phase)
    test = page.get_by_test_id
    button = lambda name: page.get_by_role("button", name=name, exact=True)

    def go(path, ready):
        page.goto(BASE + path, wait_until="domcontentloaded")
        page.locator(ready).first.wait_for()

    def shot(name, anchor=None):
        nonlocal checked, minimum
        for width, height in ([(320, 640)] if audit else []) + SIZES:
            page.set_viewport_size(dict(width=width, height=height))
            cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets": {
                "top": 47 if width == 390 else 0, "bottom": 34 if width == 390 else 0}})
            if audit:
                page.evaluate("scale=>document.documentElement.style.setProperty('--scale',scale)",
                              "1.25" if width == 320 else "1")
            page.evaluate("""() => {
                window.scrollTo(0,0);
                const pane = document.querySelector('.layout');
                if (pane) pane.scrollTop = 0;
                return document.fonts.ready;
            }""")
            if anchor:
                page.locator(anchor).first.evaluate("e=>e.scrollIntoView({block:'start'})")
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            overflow = page.evaluate("""() => [document.documentElement, document.querySelector('.layout'),
                ...document.querySelectorAll('.sheet-in')].some(e => e && e.scrollWidth > e.clientWidth + 1)""")
            if overflow:
                print("OVERFLOW", name, width, flush=True)
                if audit:
                    errors.append(f"horizontal overflow at {name} {width}")
            if audit:
                result = page.evaluate(audit)
                checked += result["count"]
                minimum = min(result["minimum"], minimum)
                for issue in result["issues"]:
                    errors.append(f"{name} {width} {issue}")
                if name == "chat":
                    metrics = page.evaluate("""() => {
                      const header = document.querySelector('.mast').getBoundingClientRect().bottom;
                      const elements = ['.chat-intro h1','[data-testid=open-call]'].map(s=>document.querySelector(s));
                      const visible = elements.every(el=>{
                        const r = el.getBoundingClientRect();
                        return r.top >= header && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
                      });
                      document.querySelector('.layout').scrollTop = 180;
                      const clear = document.querySelector('.mast').contains(document.elementFromPoint(20,header-3));
                      document.querySelector('.layout').scrollTop = 0;
                      return [visible && clear,header,...elements.map(e=>Math.round(e.getBoundingClientRect().top))];
                    }""")
                    assert metrics[0], (width, metrics)
                    print("Header / title / call button:", width, metrics[1:], flush=True)
            if width != 320:
                folder = out / f"{width}x{height}"
                folder.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=folder / (name + ".png"), animations="disabled")
        print(phase, name, flush=True)

    try:
        if webkit or legacy:
            # Serve the built entry and chunks at the same origin, using no additional listener.
            dist = ROOT / "prototype/dist"
            ctx.route(BASE + "/assets/*", lambda r: r.fulfill(path=dist / "assets" / Path(urlsplit(r.request.url).path).name))
            ctx.route(BASE + "/report*", lambda r: r.fulfill(path=dist / "index.html", content_type="text/html"))
            page.set_viewport_size(dict(width=390, height=844))
            if legacy:
                ctx.add_init_script("Object.fromEntries = undefined")
                go("/report?mode=guided", "#launch-help")
                assert page.get_by_role("link", name="Call 1930").get_attribute("href") == "tel:1930"
                assert page.get_by_role("link", name=re.compile("cybercrime portal")).get_attribute("href") == "https://cybercrime.gov.in"
                shot("limited-browser")
                assert all("fromEntries" in e for e in errors), errors
                print(f"Urgent contacts visible without Object.fromEntries; minimum contrast {minimum:.2f}:1")
                return
            go("/report?mode=guided", '[data-testid="greeting"]')
            if not page.locator("#typed").is_visible():
                button("Type instead").click()
            page.locator("#typed").fill("I lost ₹25,000 from SBI")
            test("typed-send").click()
            test("single-debit").wait_for()
            assert "25,000" in test("single-debit").inner_text()
            page.get_by_role("button", name="Menu").click()
            page.get_by_role("navigation", name="Main navigation").wait_for()
            page.keyboard.press("Escape")
            assert page.evaluate("document.querySelector('.layout').scrollWidth <= innerWidth")
            assert not errors, errors
            print("Built WebKit guided intake, Block now, navigation and width PASS", flush=True)
            return
        if "public" in groups:
            for path, name in [("/", "welcome"), ("/signin", "sign-in"), ("/signup", "sign-up"),
                               ("/cases", "history-empty"), ("/cases/absent", "missing-case"),
                               ("/missing", "missing-page"), ("/profile", "profile"), ("/home", "home")]:
                go(path, "h1")
                shot(name)
                if audit and name == "welcome":
                    button("Menu").click()
                    shot("navigation")
                    page.keyboard.press("Escape")
                if name == "profile":
                    shot("voice-settings", '[aria-label="Voice settings"]')
            page.evaluate("localStorage.removeItem('turant.profile')")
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
            if audit:
                page.set_viewport_size(dict(width=393, height=390))
                page.locator("#typed").focus()
                assert page.locator("#typed").evaluate("""e=>{
                  const r=e.getBoundingClientRect(), box=document.querySelector('.layout').getBoundingClientRect();
                  return r.top>=box.top && r.bottom<=box.bottom && e===document.activeElement;
                }"""), "Focused field outside the keyboard-sized viewport"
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
            if audit:
                page.get_by_role("button", name=re.compile("^Block now ·")).click()
                button("Blocked").click()
                shot("block-confirmation", '[aria-label="Voice and typed commands"]')
                button("Confirm this change").click()
                page.wait_for_url(re.compile(r"mission="))
                page.reload()
                test("single-debit").wait_for()
                summary.click()
                page.get_by_role("button", name=re.compile("^Block now · Done")).wait_for()
                print("Reloaded saved Blocked outcome", flush=True)
            online = True
            go("/report", '[data-testid="chat"]')
            shot("chat")
            test("open-call").click()
            shot("call")
            if audit:
                button("Voice settings").click()
                shot("call-settings")
                page.keyboard.press("Escape")
                go("/report", '[data-testid="chat"]')
                if not test("chat-typed").is_visible():
                    button("Type instead").click()
                test("chat-typed").fill("Can you help me report a payment?")
                test("chat-send").click()
                page.get_by_text("Tell me which bank you used.", exact=True).wait_for()
                shot("chat-reply", '[data-testid="chat-you"]')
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
            if audit:
                test("change-bank").click()
                test("edit-choices").click()
                shot("bank-choices")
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
            if audit:
                source = page.get_by_label("Evidence source")
                for mode in ["csv", "manual", "image"]:
                    source.select_option(mode)
                    shot("evidence-" + mode, '[data-testid="evidence-review"]')
                receipt = page.evaluate("""() => {
                  const c=document.createElement('canvas'); c.width=320; c.height=120;
                  const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,320,120);
                  g.fillStyle='#173337'; g.font='bold 23px sans-serif'; g.fillText('Fictional receipt',16,40);
                  g.font='18px sans-serif'; g.fillText('INR 25,000  ·  Example debit',16,82);
                  return c.toDataURL('image/png').split(',')[1];
                }""")
                page.locator('input[accept="image/png,image/jpeg"]').set_input_files(
                    dict(name="example.png", mimeType="image/png", buffer=base64.b64decode(receipt)))
                page.get_by_alt_text("Selected receipt before sending").wait_for()
                shot("receipt-preview", '[data-testid="evidence-review"]')
                source.select_option("text")
                page.evaluate("""() => {
                  window.TurantAndroid = {version:1, peekShare:async()=>null,
                    findBankSms:async()=>({status:'ok',messages:[{sender:'DEMO-SBIUPI',
                      body:'Fictional alert: your account was debited INR 25,000.',receivedAt:1797103800000}]})};
                  dispatchEvent(new Event('turant-native-ready'));
                }""")
                button("Find the debit SMS").click()
                shot("evidence-sms", '[data-testid="evidence-review"]')
            button("Communications · Send a letter or call my bank").click()
            shot("communications", '[aria-label="Communications agent"]')
            if audit:
                practice = True
                page.get_by_role("combobox", name=re.compile("^Provider")).wait_for()
                shot("communications-practice", '[aria-label="Communications agent"]')
                practice = False
                for stream in streams:
                    stream.fulfill(status=503, json={})
                streams.clear()
            page.get_by_role("button", name=re.compile("Portal autopilot", re.I)).click()
            shot("portal-autopilot", '[aria-label="Portal autopilot"]')
            shot("filing-packet", ".filing-packet")
            if audit:
                page.get_by_label("Document language").select_option("hi")
                shot("filing-hindi", ".filing-packet")
        if audit and "guided" in groups:
            online = False
            go("/report?mode=guided", '[data-testid="greeting"]')
            if not page.locator("#typed").is_visible():
                button("Type instead").click()
            page.locator("#typed").fill("I lost 25,000 from SBI")
            test("typed-send").click()
            next_view = page.locator('[data-testid^="ask-"],[data-testid=confirm],[data-testid=single-debit]')
            next_view.first.wait_for()
            print("Intake without currency marker:", next_view.first.get_attribute("data-testid"), flush=True)
            shot("guided-question")
        if audit:
            print(f"Checked {checked} rendered text nodes; lowest text contrast {minimum:.2f}:1", flush=True)
        if errors:
            raise RuntimeError("\n" + "\n".join(dict.fromkeys(errors)))
    finally:
        ctx.close()
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=["before", "after", "webkit", "legacy"])
    parser.add_argument("groups", nargs="*", default=["public", "intake", "case", "guided"])
    args = parser.parse_args()
    with sync_playwright() as pw:
        capture(pw, args.phase, args.groups)
