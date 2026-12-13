"""Phone → Vite proxy → isolated brain → Chromium. Stops before a phone number is entered."""
import json
import os
from pathlib import Path
from http.client import HTTPConnection
import re
import secrets
import socket
import subprocess
import sys
import time
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "harness"))
from agent_gate_ui import agents, capture
APP = ROOT / "prototype"
APP_PORT = int(os.getenv("TURANT_GATE_APP_PORT", "5411"))
BRAIN_PORT = int(os.getenv("TURANT_GATE_BRAIN_PORT", "8811"))
URL = f"http://127.0.0.1:{APP_PORT}"
BRAIN = f"http://127.0.0.1:{BRAIN_PORT}"


def wait_port(proc, port):
    for _ in range(100):
        if proc.poll() is not None:
            raise RuntimeError(f"Local service exited on {port}")
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=.2):
                return
        except OSError:
            time.sleep(.2)
    raise RuntimeError(f"Local service did not start on {port}")


def check_denial(port, path, expected):
    # The TCP listener can open before the dev middleware is ready. Only retry a transport interruption.
    for attempt in range(3):
        conn = HTTPConnection("127.0.0.1", port, timeout=15)
        try:
            conn.request("POST", path, b"{}", {"Content-Type": "application/json"})
            response = conn.getresponse()
            assert response.status == expected, (path, response.status)
            response.read()
            print(f"{path} returned {expected}", flush=True)
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(1)
        finally:
            conn.close()


def run():
    for port in (BRAIN_PORT, APP_PORT):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", port))
    env = dict(os.environ, BRAIN_PORT=str(BRAIN_PORT), TURANT_BRAIN_URL=BRAIN, VITE_LOCAL_BRAIN_URL=BRAIN,
               TURANT_BRAIN_SECRET=secrets.token_hex(32), TURANT_PORTAL_LIVE="0", NODE_ENV="test",
               NINEROUTER_URL=BRAIN + "/offline", TURANT_STT_URL=BRAIN + "/offline", DATABASE_URL="",
               NINEROUTER_API_KEY="unused-offline-test")
    fixture = json.loads((APP / "src/lib/fixtures/mission-v1.json").read_text(encoding="utf-8"))["snapshot"]
    processes = []
    try:
        for port, cwd, args in [(BRAIN_PORT, ROOT, ["brain/server.mjs"]),
                                (APP_PORT, APP, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", str(APP_PORT), "--strictPort"])]:
            proc = subprocess.Popen(["node", *args], cwd=cwd, env=env,
                                    creationflags=getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0),
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            processes.append(proc)
            wait_port(proc, port)
        check_denial(BRAIN_PORT, "/agent", 401)
        check_denial(APP_PORT, "/api/agent", 403)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--renderer-process-limit=2"])
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
            ctx.route("**/*", lambda r: r.continue_() if urlsplit(r.request.url).netloc == urlsplit(URL).netloc else r.abort())
            page = ctx.new_page()
            actions = []
            def record_action(request):
                if request.url == URL + "/api/agent" and request.method == "POST":
                    actions.append((request.post_data_json or {}).get("action"))
            page.on("request", record_action)
            page.set_default_timeout(20000)
            page.goto(URL + "/report", wait_until="domcontentloaded", timeout=60000)
            page.evaluate("""async s => {
              const {publishCase} = await import('/src/lib/caseStore.ts');
              await publishCase(s.caseId, s.fields, null, new Date(), {
                evidence:s.evidence, transactions:s.transactions, narrative:s.narrative, issues:s.issues
              });
            }""", fixture)
            page.goto(URL + "/report?mode=guided&speech=browser&mission=" + fixture["caseId"])
            area = agents(page)
            portal_step = area.get_by_role("button", name="Portal autopilot")
            expect(portal_step).to_contain_text("Not started")
            portal_step.click()
            panel = page.get_by_role("region", name="Portal autopilot")
            expect(panel.get_by_role("button", name="Start portal rehearsal")).to_be_visible()
            assert "start" not in actions
            panel.get_by_role("button", name="Start portal rehearsal").click()
            terms = panel.get_by_role("button", name=re.compile("I have read"))
            expect(terms).to_be_enabled(timeout=30000)
            expect(panel.get_by_role("img", name="Current portal page on the laptop")).to_be_visible()
            terms.click()
            expect(panel.get_by_label("Your mobile number")).to_have_value("", timeout=18000)
            expect(portal_step).to_contain_text("Needs you · Portal simulator")
            capture(page, panel, "portal-phone")
            panel.get_by_text("Portal activity", exact=True).click()
            expect(panel.get_by_role("list")).to_contain_text("Enter your own mobile number")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            # Reload reattaches to the same in-memory browser using the tab's run capability.
            page.reload()
            expect(panel.get_by_label("Your mobile number")).to_have_value("", timeout=18000)
            assert actions.count("start") == 1
            panel.get_by_role("button", name="End session and close laptop browser").click()
            expect(panel.get_by_role("button", name="Start portal rehearsal")).to_be_visible()
            expect(portal_step).to_contain_text("Needs review")
            print("390px phone: simulated terms screenshot, blank runtime phone gate, activity, reload and close passed.")
            browser.close()
    finally:
        for proc in reversed(processes):
            if proc.poll() is None:
                proc.terminate()
            proc.wait(timeout=10)


if __name__ == "__main__":
    run()
