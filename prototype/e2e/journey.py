"""Playwright journeys against a fresh local production preview and disposable account store."""
import argparse
import os
import secrets
import subprocess
import time
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

APP = Path(__file__).resolve().parents[1]
REVIEW = APP.parent / "review-round4"
BASE = "http://localhost:4300"
STORY = "Yesterday at 6 pm I lost 5000 rupees from my HDFC Bank account in a fake KYC call. The UTR is 123456789012 and the caller used 9876543210."
PASSWORD = "a fictional test passphrase"


def report(page, shot=lambda name: None):
    expect(page.get_by_test_id("greeting")).to_be_visible()
    shot("report")
    if not page.locator("#typed").is_visible():
        page.get_by_role("button", name="Type instead", exact=True).click()
    page.locator("#typed").fill(STORY)
    page.get_by_test_id("typed-send").click()
    check = page.get_by_test_id("all-right")
    # A complete typed story is read back before Check opens. Device TTS has a 30-second guard.
    page.locator('[data-testid="skip"],[data-testid="all-right"]').first.wait_for(timeout=45000)
    for _ in range(6):
        if check.is_visible():
            break
        page.get_by_test_id("skip").click()
    expect(check).to_be_visible()
    expect(page.get_by_test_id("row-amount")).to_contain_text("5,000")
    shot("check")
    check.click()
    expect(page.get_by_test_id("ready-title")).to_be_visible()
    shot("done")
    expect(page.get_by_test_id("call-1930")).to_have_attribute("href", "tel:1930")
    page.get_by_test_id("see-written").click()
    expect(page.get_by_test_id("complaint")).to_contain_text("123456789012")
    shot("document")


def stale_case(page):
    context=page.context
    href=page.get_by_test_id("open-version-tab").get_attribute("href")
    pinned=context.new_page()
    pinned.goto(BASE+"/?"+href.split("?")[1])
    expect(pinned.get_by_test_id("version-badge")).to_contain_text("opened from a link")
    editor=context.new_page()
    editor.goto(BASE+href)
    editor.get_by_role("button",name="View current case").click()
    editor.get_by_test_id("correct-detail").click()
    page.get_by_test_id("correct-detail").click()
    page.get_by_test_id("change-bank").click()
    page.get_by_test_id("edit-choices").click()
    page.get_by_test_id("choice-ICICI Bank").click()
    page.get_by_test_id("all-right").click()
    expect(page.get_by_test_id("version-badge")).to_contain_text("Version 2")
    editor.get_by_test_id("all-right").click()
    expect(editor.get_by_test_id("confirm-conflict")).to_be_visible()
    pinned.get_by_test_id("copy-all").click()
    expect(pinned.get_by_test_id("copy-refused")).to_be_visible()
    pinned.get_by_test_id("share-whatsapp").click()
    expect(pinned.get_by_text("Not shared.",exact=False).first).to_be_visible()
    pinned.get_by_test_id("open-current").first.click()
    expect(pinned.get_by_test_id("version-badge")).to_contain_text("Version 2")
    pinned.close();editor.close()


def journey(pw, project):
    webkit = project == "webkit"
    # Full headless Chromium can use the GPU for the persistent 3D scene, including multi-tab tests.
    browser = pw.webkit.launch() if webkit else pw.chromium.launch(channel="chromium")
    width, height = (1440,900) if project == "desktop" else (390,844)
    device = pw.devices["iPhone 13"] if webkit else {"has_touch":True,"is_mobile":True} if project=="mobile" else {}
    context = browser.new_context(**{**device,"viewport":{"width":width,"height":height},"device_scale_factor":1,"ignore_https_errors":True})
    errors, account_bodies, foreign = [], [], []
    context.on("page",lambda p:p.on("pageerror",lambda e: errors.append((urlsplit(p.url).path,str(e),getattr(e,"stack","")))))
    def inspect(r):
        if urlsplit(r.url).scheme in ("http","https") and urlsplit(r.url).netloc != "localhost:4300":
            foreign.append(urlsplit(r.url).hostname)
        if urlsplit(r.url).path.startswith(("/api/auth/", "/api/profile", "/api/account")) and r.post_data:
            account_bodies.append(r.post_data)
    context.on("request",inspect)
    page = context.new_page()
    page.set_default_timeout(12000)
    def goto(path):
        if page.url.startswith(BASE):
            page.wait_for_load_state("networkidle")
        page.goto(path if path.startswith(BASE+"/") else BASE+path,wait_until="domcontentloaded")
        page.wait_for_load_state("networkidle")
    def shot(name):
        if webkit: return
        page.evaluate("window.scrollTo(0,0)")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(500)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
        d=REVIEW/"shots-4b"
        d.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=d/f"{width}x{height}-{name}.png",animations="allow")
        if os.environ.get("TURANT_AXE"):
            page.add_script_tag(path=os.environ["TURANT_AXE"])
            violations=page.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',
                values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
            assert not violations,(name,violations)
    try:
        goto("/?mode=guided&speech=whisper")
        expect(page.get_by_role("link",name="Report a fraud now")).to_be_visible()
        page.wait_for_function("navigator.serviceWorker.controller !== null")
        shot("welcome")
        page.get_by_role("link",name="Report a fraud now").click()
        assert "mode=guided" in page.url and "speech=whisper" in page.url
        report(page,shot)
        goto("/cases")
        page.locator('[data-testid^="history-case-"]').first.wait_for()
        shot("cases")
        page.locator('[data-testid^="history-case-"]').first.click()
        expect(page.get_by_test_id("version-badge")).to_contain_text("opened from a link")
        detail=page.url
        page.reload()
        expect(page.get_by_test_id("version-badge")).to_contain_text("Version 1")
        shot("case")
        goto("/signin")
        shot("signin")
        page.get_by_role("link",name="Create a new account").click()
        shot("signup")
        email=f"journey-{secrets.token_hex(5)}@example.test"
        page.get_by_label("Name",exact=True).fill("Asha")
        page.get_by_label("Email",exact=True).fill(email)
        page.get_by_label("Password",exact=True).fill(PASSWORD)
        with page.expect_response(lambda r:r.url.endswith("/api/auth/signup")) as signed:
            page.get_by_role("button",name="Create account").click()
        assert signed.value.status==200
        original=signed.value.json()["access"]
        cookie=next(c for c in context.cookies() if c["name"]=="turant_refresh")
        flags=signed.value.header_value("set-cookie").split(";")[1:]
        assert " SameSite=Lax" in flags and cookie["httpOnly"] and cookie["secure"] and cookie["path"]=="/api/auth"
        expect(page).to_have_url(BASE+"/profile?welcome=1")
        page.get_by_label("Mobile number").fill("9123456789")
        page.get_by_label("City").fill("Kanpur")
        page.get_by_role("textbox",name="State (optional)",exact=True).fill("Uttar Pradesh")
        page.get_by_label("Primary bank").select_option("Axis Bank")
        page.get_by_label("Voice replies").uncheck()
        shot("profile")
        page.get_by_role("button",name="Save profile").click()
        expect(page).to_have_url(BASE+"/home")
        shot("home")
        page.get_by_role("link",name="Report a fraud",exact=False).first.click()
        report(page)
        expect(page.get_by_test_id("complaint")).to_contain_text("Kanpur")
        expect(page.get_by_test_id("complaint")).to_contain_text("Axis Bank")
        page.get_by_label("Phone",exact=True).fill("")
        page.get_by_label("Name",exact=True).fill("Asha Rao")
        expect(page.get_by_test_id("complaint")).not_to_contain_text("9123456789")
        expect(page.get_by_test_id("complaint")).to_contain_text("Asha Rao")
        if project=="desktop": stale_case(page)
        goto("/home")
        expect(page.locator(".case-row")).to_have_count(2)
        # The test preview issues three-second access tokens, production issues 15-minute tokens.
        time.sleep(3.2)
        assert context.request.get(BASE+"/api/profile",headers={"Authorization":"Bearer "+original}).status==401
        before=next(c["value"] for c in context.cookies() if c["name"]=="turant_refresh")
        with page.expect_response(lambda r:r.url.endswith("/api/auth/refresh")) as rotation: page.reload()
        assert rotation.value.status==200
        after=next(c["value"] for c in context.cookies() if c["name"]=="turant_refresh")
        assert before!=after
        assert original not in page.evaluate("JSON.stringify(localStorage)")
        goto("/profile")
        expect(page.get_by_label("Name",exact=True)).to_have_value("Asha")
        with page.expect_download() as downloaded: page.get_by_role("button",name="Download my data (JSON)").click()
        import json
        export=json.loads(Path(downloaded.value.path()).read_text())
        assert export["city"]=="Kanpur" and not set(export).intersection({"password_hash","access","reports","token_version"})
        context.set_offline(True)
        expect(page.get_by_label("Name",exact=True)).to_be_disabled()
        expect(page.get_by_text("You're offline.",exact=False)).to_be_visible()
        page.get_by_role("link",name="TURANT",exact=True).click()
        page.get_by_role("link",name="Report a fraud now").click()
        report(page)
        if webkit:
            page.get_by_role("button",name="Menu").click()
            page.get_by_role("link",name="My cases").click()
            page.locator('[data-testid^="history-case-"]').last.click()
        else:
            page.goto(detail)
        expect(page.get_by_test_id("version-badge")).to_contain_text("Version 1")
        context.set_offline(False)
        goto("/profile")
        page.get_by_role("button",name="Sign out",exact=True).click()
        expect(page).to_have_url(BASE+"/")
        def signin():
            goto("/signin")
            page.get_by_label("Email",exact=True).fill(email)
            page.get_by_label("Password",exact=True).fill(PASSWORD)
            with page.expect_response(lambda r: r.url == BASE + "/api/auth/signin") as login:
                page.get_by_role("button",name="Sign in",exact=True).click()
            assert login.value.status == 200
            expect(page).to_have_url(BASE+"/home")
        signin()
        goto("/profile")
        other=pw.request.new_context(base_url=BASE,ignore_https_errors=True,extra_http_headers={"Origin":BASE,"X-Turant-Client":"1","Content-Type":"application/json"})
        other_login=other.post("/api/auth/signin",data={"email":email,"password":PASSWORD})
        assert other_login.status==200
        page.get_by_role("button",name="Sign out of all devices").click()
        expect(page).to_have_url(BASE+"/")
        assert other.post("/api/auth/refresh",data={}).status==401
        other.dispose()
        signin()
        goto("/profile")
        page.get_by_text("Delete account",exact=True).click()
        page.get_by_label("Type DELETE").fill("DELETE")
        page.get_by_role("button",name="Permanently delete account").click()
        expect(page).to_have_url(BASE+"/")
        assert page.evaluate("localStorage.getItem('turant.profile')") is None
        goto("/cases")
        expect(page.locator('[data-testid^="history-case-"]')).to_have_count(3)
        goto("/missing-page")
        expect(page.get_by_role("heading",level=1)).to_contain_text("missing.")
        shot("404")
        # Exercise the real availability probe and chat UI without a live AI service.
        context.add_cookies([{"url": BASE, "name": "mock_chat", "value": "1"}])
        goto("/report?mode=call")
        expect(page.get_by_test_id("call")).to_be_visible()
        shot("call")
        goto("/report")
        expect(page.get_by_test_id("chat")).to_be_visible()
        shot("chat")
        question = "Can you look up advice about a fake KYC call?"
        if not page.get_by_test_id("chat-typed").is_visible():
            page.get_by_role("button", name="Type instead", exact=True).click()
        page.get_by_test_id("chat-typed").fill(question)
        with page.expect_request(lambda r: r.url == BASE + "/api/chat" and r.method == "POST") as turn:
            page.get_by_test_id("chat-send").click()
        assert turn.value.post_data_json["messages"] == [{"role": "user", "content": question}]
        answer = page.get_by_test_id("chat-turant").last
        expect(answer).to_contain_text("I found a source for your question.")
        expect(answer).to_contain_text("example.test")
        context.clear_cookies(name="mock_chat")
        if project=="desktop":
            goto("/")
            page.wait_for_function("document.querySelector('.head-frame canvas').style.opacity==='1'")
            page.evaluate("document.querySelector('.head-frame canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
            expect(page.locator(".head-frame img")).to_be_visible()
            expect(page.get_by_role("link",name="Report a fraud now")).to_be_visible()
        if project=="desktop":
            goto("/signup")
            page.get_by_label("Name",exact=True).fill("Asha")
            page.get_by_label("Email",exact=True).fill(email)
            page.get_by_label("Password",exact=True).fill(PASSWORD)
            page.get_by_role("button",name="Create account").click()
            page.get_by_text("Delete account",exact=True).click()
            page.get_by_label("Type DELETE").fill("DELETE")
            page.get_by_label("Delete my reports on this phone").check()
            page.get_by_role("button",name="Permanently delete account").click()
            expect(page).to_have_url(BASE+"/")
            goto("/cases")
            expect(page.get_by_text("No reports yet.")).to_be_visible()
        if project=="mobile":
            page.set_viewport_size({"width":360,"height":740})
            page.emulate_media(reduced_motion="reduce")
            for path in ("/","/signup","/signin","/report","/cases",detail,"/missing-page"):
                goto(path)
                expect(page.locator("h1").first).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            page.get_by_role("button",name="Menu").click()
            page.keyboard.press("Escape")
            expect(page.get_by_role("button",name="Menu")).to_be_focused()
        assert not errors, errors
        assert not foreign, foreign
        assert not any("123456789012" in s or "fake KYC" in s for s in account_bodies)
        print(project,"PASS",flush=True)
    except Exception:
        print("Stopped at", urlsplit(page.url).path, "with", errors, flush=True)
        raise
    finally:
        context.close()
        browser.close()


def preview(tls_dir=None):
    env={**os.environ,"JWT_SECRET":secrets.token_hex(48),"NODE_ENV":"test","TURANT_TEST_TTL":"3"}
    env.pop("DATABASE_URL",None)
    global BASE
    if tls_dir:
        from tls import localhost_cert
        env.update(localhost_cert(tls_dir))
    BASE=("https" if tls_dir else "http")+"://localhost:4300"
    server=subprocess.Popen(["node","e2e/preview.mjs"],cwd=APP,env=env,stdout=subprocess.DEVNULL)
    import ssl
    from urllib.request import urlopen
    for _ in range(100):
        if server.poll() is not None: raise RuntimeError("Test preview failed to start")
        try:
            with urlopen(BASE,timeout=1,context=ssl._create_unverified_context()): return server
        except OSError: time.sleep(.1)
    server.terminate()
    raise RuntimeError("Local preview did not start")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("projects",nargs="*",default=["mobile","desktop","webkit"])
    args=parser.parse_args()
    from tempfile import TemporaryDirectory
    with sync_playwright() as pw, TemporaryDirectory(prefix="turant-test-cert-") as temp:
        for project in args.projects:
            server=preview(temp if project=="webkit" else None)
            try: journey(pw,project)
            finally: server.terminate(); server.wait()
