"""Chat-to-agents E2E. Needs vite on 5481 and a --demo brain on 8881 (see AGENTS_E2E.md)."""
import os, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

APP = os.getenv("AGENTCHAT_APP", "http://127.0.0.1:5481")
SHOTS = Path(__file__).parent / "agentchat-shots"
STORY = "Someone took 10,000 rupees from my SBI account today at 10 am through a UPI request"


def run(label, viewport):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport=viewport, reduced_motion="reduce")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(45000)
        expect.set_options(timeout=45000)
        page.goto(APP + "/report?speech=browser")
        page.get_by_role("button", name="Save languages").click()
        box = page.get_by_role("textbox").first
        if not box.is_visible():
            page.get_by_role("button", name=re.compile("type", re.I)).first.click()
        box = page.get_by_role("textbox").first
        box.fill(STORY)
        box.press("Enter")
        panel = page.get_by_test_id("chat-agents")
        expect(panel).to_be_visible()
        expect(page.get_by_text("Prepare your complaint")).to_have_count(0)
        page.screenshot(path=SHOTS / f"{label}-1-panel.png")
        panel.get_by_role("button", name="Draft bank email").click()
        subject = page.get_by_test_id("email-subject")
        expect(subject).to_be_visible()
        body = page.get_by_test_id("email-body")
        text = body.input_value()
        for needle in ("10,000", "SBI", "Dear", "acknowledg"):
            assert needle.lower() in (text + subject.input_value()).lower(), needle
        print(label, "SUBJECT:", subject.input_value()); print(text)
        page.screenshot(path=SHOTS / f"{label}-2-email.png", full_page=True)
        page.get_by_role("button", name="Send from Turant (demo outbox)").click()
        expect(page.get_by_text("Email sent.")).to_be_visible()
        page.get_by_role("button", name="Read outbox letter").click()
        outbox = page.get_by_role("region", name="Communications agent").locator("pre").inner_text()
        assert outbox == text, "outbox text differs"
        page.screenshot(path=SHOTS / f"{label}-3-sent.png", full_page=True)
        # portal
        page.get_by_role("region", name="Agents", exact=True).get_by_role("button", name="Portal autopilot").click()
        page.wait_for_timeout(1500)
        page.screenshot(path=SHOTS / f"{label}-3b-portal-review.png", full_page=True)
        page.get_by_role("button", name=re.compile("Yes, proceed")).first.click()
        needs = page.get_by_role("region", name="Agents", exact=True).get_by_role("button", name="Portal autopilot")
        try:
            expect(needs).to_contain_text("Needs you", timeout=60000)
        except AssertionError:
            print("PORTAL TEXT:", page.get_by_role("region", name="Portal autopilot").inner_text()[:2500]); raise
        page.get_by_text("Portal activity", exact=True).click()
        page.screenshot(path=SHOTS / f"{label}-4-portal.png", full_page=True)
        print(label, "ACTIVITY:", page.get_by_role("region", name="Portal autopilot").inner_text()[:1500])
        print(label, "portal status:", needs.inner_text())
        if os.getenv("AGENTCHAT_DEEP"):
            reg = page.get_by_role("region", name="Portal autopilot")
            reg.get_by_role("button", name="I have read and accept these terms").click()
            reg.get_by_role("button", name="Request OTP for my number").wait_for()
            reg.get_by_role("textbox").fill("9999999999")
            reg.get_by_role("button", name="Request OTP for my number").click()
            reg.get_by_role("button", name="Enter my code in the portal").wait_for()
            reg.get_by_role("textbox").fill("123456")
            reg.get_by_role("button", name="Enter my code in the portal").click()
            page.wait_for_timeout(4000)
            page.screenshot(path=SHOTS / f"{label}-5-deep.png", full_page=True)
            print(label, "DEEP:", reg.inner_text()[:1200])
        page.get_by_role("button", name="End session and close laptop browser").click()
        page.wait_for_timeout(1500)
        assert not errors, errors
        browser.close()


run(sys.argv[1] if len(sys.argv) > 1 else "desktop", {"width": 1440, "height": 900} if len(sys.argv) < 3 else {"width": 390, "height": 844})
