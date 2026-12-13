"""Capture the Lane W screens against a disposable Vite server on port 5477.

The account checks use the real local API. Start Vite with DATABASE_URL unset,
a fresh JWT_SECRET and VITE_LOCAL_BRAIN_URL pointing to the same port's /offline.
"""
from pathlib import Path
from urllib.parse import urlsplit
import re
from uuid import uuid4
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = "http://127.0.0.1:5477"
OUT = ROOT / "harness/warm-shots"
SIZES = [(412, 915), (360, 800)]
AUDIT = (ROOT / "harness/ui_audit.js").read_text(encoding="utf-8")


def capture(pw):
    browser = pw.chromium.launch(args=["--disable-webgl", "--renderer-process-limit=1",
                                       "--disable-background-networking"])
    ctx = browser.new_context(viewport={"width": 412, "height": 915}, device_scale_factor=1,
                              has_touch=True, reduced_motion="reduce", service_workers="block",
                              timezone_id="Asia/Kolkata")
    errors = []
    audited = []
    def local_only(route):
        url = urlsplit(route.request.url)
        if url.scheme in ["data", "blob"]:
            return route.continue_()
        if url.netloc != "127.0.0.1:5477":
            return route.abort()
        if url.path.startswith("/api/") or url.path.startswith("/offline/"):
            if url.path in ("/api/auth/refresh", "/api/auth/signin", "/api/auth/signup", "/api/auth/signout", "/api/profile"):
                return route.continue_()
            return route.fulfill(status=503, json={"available": False})
        route.continue_()

    ctx.route("**/*", local_only)
    ctx.add_init_script("""
      localStorage.setItem('turant.speechLanguages', JSON.stringify(['en-IN']));
      window.micRequests = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        window.micRequests++;
        throw new DOMException('Permission denied for this test', 'NotAllowedError');
      };
      Object.defineProperty(navigator, 'clipboard', {value: {
        writeText: async text => { window.copiedText = text; }
      }});
    """)
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    page.set_default_timeout(12000)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    def go(path, selector):
        page.goto(BASE + path, wait_until="domcontentloaded")
        page.locator(selector).first.wait_for()
    def shots(name, desktop=False):
        for w, h in SIZES + ([(1280, 800)] if desktop else []):
            page.set_viewport_size({"width": w, "height": h})
            cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": w < 761})
            page.evaluate("""async () => {
              document.querySelector('.layout').scrollTop = 0;
              await document.fonts.ready;
              await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            }""")
            assert page.evaluate("""() => ![document.documentElement,document.querySelector('.layout')].some(
                el => el.scrollWidth > el.clientWidth + 1)"""), (name, w, "overflow")
            page.screenshot(path=OUT / f"{name}-{w}x{h}.png", animations="disabled")
            audit = page.evaluate(AUDIT)
            audited.append((name, w, audit))
            print(name, w, audit["issues"], flush=True)
        page.set_viewport_size({"width": 412, "height": 915})
        cdp.send("Emulation.setTouchEmulationEnabled", {"enabled": True})

    try:
        go("/report", ".category-grid")
        assert page.locator("#recent-title").count() == 0
        assert page.evaluate("window.micRequests") == 0
        mic = page.locator(".raised-mic")
        assert mic.evaluate("e => getComputedStyle(e, '::after').animationName") == "none"
        page.emulate_media(reduced_motion="no-preference")
        assert mic.evaluate("e => getComputedStyle(e, '::after').animationName") == "mic-breathe"
        page.emulate_media(reduced_motion="reduce")
        page.evaluate("localStorage.removeItem('turant.speechLanguages')")
        page.locator(".home-illustration button").click()
        page.get_by_test_id("sheet-lang").wait_for()
        assert page.evaluate("window.micRequests") == 0
        page.get_by_role("button", name="Save languages").click()
        page.get_by_test_id("mic-problem").wait_for()
        assert page.evaluate("window.micRequests") == 1
        page.locator("#typed").fill("I lost ₹25,000 from my SBI account")
        page.get_by_test_id("typed-send").click()
        page.locator(".step-block").wait_for()
        page.locator(".warm-nav").get_by_role("link", name="Home").click()
        page.emulate_media(reduced_motion="no-preference")
        for tile in ["UPI payment", "Card", "Fake call", "OTP shared", "Loan app"]:
            page.locator(".category-grid").get_by_role("link", name=tile, exact=True).click()
            assert page.locator("[data-testid=greeting] .eyebrow").inner_text().lower() == tile.lower()
            page.locator(".warm-nav").get_by_role("link", name="Home").click()
        # Capture a running transcript from Turant's own explicitly fictional voice example.
        page.get_by_role("link", name="Type a report").click()
        page.locator("#typed").wait_for()
        page.get_by_test_id("sample").click()
        page.get_by_test_id("live").get_by_text("money", exact=False).first.wait_for()
        shots("A02-listening")
        go("/report?view=home", ".category-grid")

        # Use the board's sample facts in this browser's IndexedDB only.
        page.evaluate("""async () => {
          const { newReport } = await import('/src/lib/report.ts');
          const { singleDebitDraft } = await import('/src/lib/singleDebit.ts');
          const { saveReport } = await import('/src/lib/storage.ts');
          const { publishCase, runMissionCommand } = await import('/src/lib/caseStore.ts');
          const { commandFor, missionSteps } = await import('/src/lib/missionCommands.ts');
          for (const [id, topic, when, story] of [
            ['warm-card','card','2026-12-09T16:30:00+05:30','I lost ₹25,000 from my SBI card.'],
            ['warm-upi','upi','2026-12-12T19:10:00+05:30','I lost ₹25,000 from SBI by UPI to fraud-demo@ybl. UTR 000000000123.']
          ]) {
            const now = new Date(when);
            const report = {...newReport('en-IN', {sample:true,now}), id, intakeTopic:topic};
            const {fields, ledger} = singleDebitDraft(report, story, 'sample', now);
            fields.time = {value:now.toISOString(), confidence:1, source:'sample'};
            ledger.transactions[0].time = {text:now.toISOString(), precision:'minute'};
            let {record} = await publishCase(id, fields, null, now, ledger);
            // The older card example in the approved board has five saved outcomes.
            if (topic === 'card') for (const step of missionSteps(record)) {
              const command = {...commandFor(record, 'record_outcome', step), args:{outcome:'reported'}};
              const result = await runMissionCommand(command);
              if (result.receipt.status !== 'applied') throw Error(result.receipt.message);
              record = result.record;
            }
            await saveReport({...report, fields, turns:[story], status:'ready'});
          }
        }""")
        go("/cases/warm-upi", ".step-block")
        shots("A03-block-now")
        page.get_by_role("button", name="Blocked", exact=True).click()
        page.get_by_role("button", name="Confirm this change").click()
        page.locator(".step-call1930").wait_for()
        page.get_by_role("button", name="View recovery plan").click()
        page.locator(".plan-overview").wait_for()
        assert page.locator(".plan-meta strong").inner_text() == "1 of 5 done"
        shots("A04-recovery-plan", desktop=True)
        go("/report?view=home", ".compact")
        shots("A01-home", desktop=True)
        page.locator(".home-stack").get_by_role("link", name="Review complaint draft").click()
        page.locator(".incident-slip").wait_for()
        assert page.locator(".utr-line dd").inner_text().replace(" ", "") == "000000000123"
        shots("A05-complaint-preview")
        page.get_by_role("button", name="Copy UTR").click()
        page.wait_for_function("window.copiedText === '000000000123'")
        page.locator(".warm-nav").get_by_role("link", name="My cases").click()
        page.locator(".history-card").first.wait_for()
        shots("A06-cases")
        page.locator(".history-card").first.click()
        page.locator(".case-detail").wait_for()
        shots("A07-case-detail")
        page.locator(".warm-nav").get_by_role("link", name="Profile").click()
        page.locator(".credentials-page").wait_for()
        shots("A08-sign-in")
        page.get_by_role("link", name="Create a new account").click()
        address = f"asha-{uuid4().hex[:6]}@example.test"
        password = "warm-demo-" + uuid4().hex
        page.get_by_label("Name", exact=True).fill("Asha")
        page.get_by_label("Email", exact=True).fill(address)
        page.get_by_label("Password", exact=True).fill(password)
        page.get_by_role("button", name=re.compile("^Create account")).click()
        page.locator(".profile-page").wait_for()
        go("/profile", ".profile-page")
        shots("A09-profile")
        page.get_by_role("button", name="Sign out", exact=True).click()
        page.wait_for_url(BASE + "/")
        page.locator(".warm-nav").get_by_role("link", name="Profile").click()
        page.get_by_label("Email", exact=True).fill(address)
        page.get_by_label("Password", exact=True).fill(password)
        page.get_by_role("button", name="Sign in", exact=True).click()
        page.wait_for_url(BASE + "/home")
        page.locator(".warm-nav").get_by_role("link", name="Profile").click()
        page.locator(".setting-row summary").filter(has_text="Personal details").click()
        page.get_by_label("City (optional)").fill("Pune")
        page.get_by_role("button", name=re.compile("^Save profile")).click()
        page.wait_for_url(BASE + "/home")
        go("/profile", ".profile-page")
        page.locator(".setting-row summary").filter(has_text="Personal details").click()
        assert page.get_by_label("City (optional)").input_value() == "Pune"
        assert all(not a["issues"] for _, _, a in audited), audited
        assert not errors, errors
        print("screens", len(audited), "text nodes", sum(a["count"] for _, _, a in audited),
              "minimum contrast", min(a["minimum"] for _, _, a in audited))
    finally:
        ctx.close()
        browser.close()


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        capture(playwright)
