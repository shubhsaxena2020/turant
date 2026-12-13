"""Gmail handoff E2E. Needs vite on 5497; /api is routed to the deployed brain. Never logs in or sends."""
import os, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

APP = os.getenv("GMAIL_APP", "http://127.0.0.1:5497")
SHOTS = Path(__file__).parent / "gmail-shots"
STORY = "Someone took 10,000 rupees from my SBI account today at 10 am through a UPI request. My IFSC is SBIN0000691 and account ends 4521."


def run(label, viewport):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport=viewport, reduced_motion="reduce")
        STATUS = {"session": "s1", "demo": True, "google": False, "phone": False, "simulatedAddress": "outbox@turant.invalid", "cursor": 0, "events": []}
        def route(r):
            if r.request.url.endswith("/api/agent"):  # local comms stub: no brain needed for the Gmail link check
                import json
                if '"stream"' in (r.request.post_data or ""): return r.fulfill(status=200, body="")
                return r.fulfill(status=200, content_type="application/json", body=json.dumps(STATUS))
            path = re.sub(r"^https?://[^/]+", "", r.request.url)
            r.fulfill(response=r.fetch(url="https://turant-app.vercel.app" + path))
        seen = []
        def gm(r): seen.append(r.request.url); r.abort()  # capture the Gmail compose URL, never load Google
        ctx.route("https://mail.google.com/**", gm)
        ctx.route("**/api/**", route)
        page = ctx.new_page()
        page.set_default_timeout(45000); expect.set_options(timeout=45000)
        page.goto(APP + "/report?speech=browser")
        page.get_by_role("button", name="Save languages").click()
        box = page.get_by_role("textbox").first
        if not box.is_visible():
            page.get_by_role("button", name=re.compile("type", re.I)).first.click()
        box = page.get_by_role("textbox").first
        box.fill(STORY); box.press("Enter")
        panel = page.get_by_test_id("chat-agents"); expect(panel).to_be_visible()
        panel.get_by_role("button", name="Draft bank email").dispatch_event("click")
        expect(page.get_by_test_id("email-to")).to_have_value("sbi.00691@sbi.co.in")
        expect(page.get_by_test_id("branch-found")).to_contain_text("NEW DELHI MAIN BRANCH")
        body = page.get_by_test_id("email-body").input_value()
        assert "XXXX4521" in body and "SBIN0000691" in body, body
        page.screenshot(path=SHOTS / f"{label}-email.png", full_page=True)
        with ctx.expect_page() as pop:
            page.get_by_test_id("open-gmail").click()
        pop.value.wait_for_timeout(1500)
        url = seen[0]
        print(label, "GMAIL URL:", url[:300])
        for k in ("to=sbi.00691%40sbi.co.in", "su=", "body="):
            assert k in url, k
        assert "cc=customercare%40sbi.co.in" in url
        browser.close()

run("desktop", {"width": 1440, "height": 900})
run("mobile", {"width": 412, "height": 915})
