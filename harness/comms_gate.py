"""Local-only communications acceptance gate. Build prototype/dist before running."""
import contextlib
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import subprocess
import time
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright, expect
from agent_gate_ui import agents, capture

ROOT = Path(__file__).resolve().parents[1]
APP_PORT = int(os.getenv("TURANT_GATE_APP_PORT", "5413"))
BRAIN_PORT = int(os.getenv("TURANT_GATE_BRAIN_PORT", "8813"))
APP = f"http://127.0.0.1:{APP_PORT}"
BRAIN = f"http://127.0.0.1:{BRAIN_PORT}"


@contextlib.contextmanager
def servers():
    # A busy assigned port is a failed prerequisite, never an existing target.
    for port in (BRAIN_PORT, APP_PORT):
        with socket.socket() as check:
            check.bind(("127.0.0.1", port))
    keep = {"systemroot", "windir", "path", "temp", "tmp", "localappdata", "appdata", "userprofile", "comspec", "pathext"}
    env = {k: v for k, v in os.environ.items() if k.lower() in keep}
    env.update(BRAIN_PORT=str(BRAIN_PORT), TURANT_BRAIN_URL=BRAIN, TURANT_BRAIN_SECRET=secrets.token_hex(24),
               NINEROUTER_API_KEY="local-fixture", NINEROUTER_URL=BRAIN + "/unused", TURANT_STT_URL=BRAIN + "/unused",
               COMMS_DEMO_MODE="off")
    children = []
    flags = (subprocess.BELOW_NORMAL_PRIORITY_CLASS | subprocess.CREATE_NO_WINDOW) if os.name == "nt" else 0
    try:
        for cwd, args in [(ROOT, ["brain/server.mjs", "--demo"]), (ROOT / "prototype", [
            "node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", str(APP_PORT), "--strictPort"])]:
            children.append(subprocess.Popen([shutil.which("node"), *args], cwd=cwd, env=env, creationflags=flags,
                                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        for _ in range(150):
            if any(p.poll() is not None for p in children):
                raise RuntimeError("An isolated server exited")
            try:
                with urllib.request.urlopen(APP + "/report", timeout=1) as r:
                    if r.status == 200:
                        break
            except OSError:
                time.sleep(.2)
        else:
            raise RuntimeError("Isolated preview unavailable")
        request = urllib.request.Request(BRAIN + "/agent", data=b"{}", method="POST")
        try:
            urllib.request.urlopen(request)
            raise AssertionError("Missing brain key was accepted")
        except urllib.error.HTTPError as err:
            assert err.code == 401
        yield
    finally:
        for child in reversed(children):
            if child.poll() is None:
                child.terminate()
            child.wait(timeout=15)


def run():
    with servers(), sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--renderer-process-limit=1"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="block", reduced_motion="reduce")
        # All browser traffic stays on the assigned local preview. Disable unrelated voice/account features.
        def route(r):
            url = r.request.url
            if not url.startswith(APP + "/"):
                return r.abort()
            if "/api/" in url and "/api/agent" not in url:
                return r.fulfill(status=503, content_type="application/json", body="{}")
            return r.continue_()
        ctx.route("**/*", route)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(30000)
        expect.set_options(timeout=30000)
        page.goto(APP + "/report?mode=guided&speech=browser")
        page.get_by_role("button", name="Save languages").click()
        page.get_by_role("button", name="Review payment evidence and reporting steps").click()
        page.get_by_label("Paste your bank or payment alerts", exact=False).fill(
            "SBI: A/c XX4321 debited INR 750 via UPI. UTR 000000000071.")
        page.get_by_role("button", name="Read evidence").click()
        page.get_by_role("button", name="Dispute this debit").click()
        page.get_by_role("button", name="Confirm case details").click()
        area = agents(page)
        comms = area.get_by_role("button", name="Email my bank")
        call = area.get_by_role("button", name="Call my bank")
        expect(comms).to_contain_text("Not started")
        capture(page, area, "agents-phone")
        comms.click()
        expect(page.get_by_label("Provider")).to_have_value("outbox")
        expect(page.get_by_text("Local outbox simulation.", exact=False)).to_be_visible()
        expect(page.get_by_label("Provider").locator("option")).to_have_count(1)
        page.get_by_role("button", name="Review email").click()
        preview = page.get_by_label("Exact action for confirmation")
        expect(preview).to_contain_text("case-owner@example.invalid")
        expect(preview).to_contain_text("000000000071")
        letter = preview.locator("pre").inner_text()
        capture(page, preview, "email-review")
        page.get_by_role("button", name="Cancel review").click()
        expect(page.get_by_role("heading", name="Communication steps")).to_have_count(0)
        page.get_by_role("button", name="Review email").click()
        expect(preview).to_be_visible()
        page.reload()
        expect(page.get_by_label("Provider")).to_have_value("outbox")
        expect(page.get_by_role("button", name="Confirm recipient and send exact letter")).to_have_count(0)
        expect(page.get_by_role("heading", name="Communication steps")).to_have_count(0)
        page.get_by_role("button", name="Review email").click()
        assert preview.locator("pre").inner_text() == letter
        page.get_by_role("button", name="Confirm recipient and send exact letter").click()
        page.get_by_role("button", name="Read outbox letter").click()
        assert page.get_by_role("region", name="Communications agent").locator("pre").inner_text() == letter
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.get_by_role("button", name="Simulate inbox reply").click()
        expect(page.get_by_text(re.compile("Simulation · Reply mentions complaint reference SIM-0042"))).to_be_visible()
        expect(comms).to_contain_text("Done · Local outbox")
        expect(call).to_contain_text("Not started")
        print("UI: cancelled review sent nothing; confirmed UTF-8 letter matched the outbox; reply SIM-0042.", flush=True)
        call.click()
        expect(page.get_by_label("Provider")).to_have_value("ivr")
        page.get_by_role("button", name="Review call and bridge").click()
        expect(page.get_by_text("Case summary for the call", exact=False)).to_be_visible()
        capture(page, page.get_by_label("Exact action for confirmation"), "call-review")
        page.evaluate("""() => {
          new MutationObserver(() => {
            const handover = document.querySelector('aside[aria-label="Call handover"]');
            if (handover?.textContent.includes('000000000071')) window.sawCaseHandover = true;
          }).observe(document.body, {childList:true, subtree:true, characterData:true});
        }""")
        page.get_by_role("button", name="Confirm call and connection").click()
        expect(page.get_by_text(re.compile("Simulation · The call has ended"))).to_be_visible()
        assert page.evaluate("window.sawCaseHandover === true")
        page.get_by_text("Case history", exact=True).click()
        for message in ["Selected menu option 1", "Selected menu option 3", "On hold for", "Your phone connected"]:
            expect(page.get_by_text(re.compile("v1 · " + message))).to_be_visible()
        page.reload()
        expect(call).to_contain_text("Done · IVR simulator")
        capture(page, area, "agents-complete")
        expect(page.get_by_label("Provider")).to_have_value("ivr")
        expect(page.get_by_role("button", name="Confirm call and connection")).to_have_count(0)
        expect(page.get_by_text(re.compile("Simulation · The call has ended"))).to_be_visible()
        expect(page.get_by_text(re.compile("Simulation · Reply mentions complaint reference SIM-0042"))).to_be_visible()
        # Prepare another call, then correct the confirmed case in a different tab.
        page.get_by_role("button", name="Review call and bridge").click()
        expect(call).to_contain_text("Needs review")
        other = ctx.new_page()
        other.goto(page.url)
        other.get_by_role("button", name="Review evidence", exact=True).click()
        other.get_by_role("button", name="Correct reference", exact=True).first.click()
        other.get_by_label("Reference value", exact=True).fill("000000000072")
        other.get_by_role("button", name="Use this reference").click()
        other.get_by_role("button", name="Confirm case details").click()
        expect(page.get_by_text("Version 2 · confirmed")).to_be_visible()
        expect(page.get_by_role("button", name="Confirm call and connection")).to_have_count(0)
        other.close()
        assert not errors, errors
        print("UI: IVR menu 1, menu 3, hold, greeting, bridge, call end and reply survived reload at 390 x 844.", flush=True)
        print("UI: a second-tab UTR correction invalidated the pending v1 call review.", flush=True)
        browser.close()


if __name__ == "__main__":
    run()
