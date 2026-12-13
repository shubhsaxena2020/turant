"""Phone → Vite proxy → isolated brain → Chromium. Stops before a phone number is entered."""
import json
import os
from pathlib import Path
from http.client import HTTPConnection
import re
import secrets
import socket
import subprocess
import time
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "prototype"
URL = "http://127.0.0.1:5411"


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
    for port in (8811, 5411):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", port))
    env = dict(os.environ, BRAIN_PORT="8811", TURANT_BRAIN_URL="http://127.0.0.1:8811",
               TURANT_BRAIN_SECRET=secrets.token_hex(32), TURANT_PORTAL_LIVE="0", NODE_ENV="test",
               NINEROUTER_URL="http://127.0.0.1:8811/offline", NINEROUTER_API_KEY="unused-offline-test")
    fixture = json.loads((APP / "src/lib/fixtures/mission-v1.json").read_text(encoding="utf-8"))["snapshot"]
    processes = []
    try:
        for port, cwd, args in [(8811, ROOT, ["brain/server.mjs"]),
                                (5411, APP, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5411", "--strictPort"])]:
            proc = subprocess.Popen(["node", *args], cwd=cwd, env=env,
                                    creationflags=getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0),
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            processes.append(proc)
            wait_port(proc, port)
        check_denial(8811, "/agent", 401)
        check_denial(5411, "/api/agent", 403)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--renderer-process-limit=2"])
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
            ctx.route("**/*", lambda r: r.continue_() if urlsplit(r.request.url).netloc == "127.0.0.1:5411" else r.abort())
            page = ctx.new_page()
            page.set_default_timeout(20000)
            page.goto(URL + "/report")
            page.evaluate("""async s => {
              const {publishCase} = await import('/src/lib/caseStore.ts');
              await publishCase(s.caseId, s.fields, null, new Date(), {
                evidence:s.evidence, transactions:s.transactions, narrative:s.narrative, issues:s.issues
              });
            }""", fixture)
            page.goto(URL + "/report?mode=guided&speech=browser&mission=" + fixture["caseId"])
            expect(page.get_by_role("region", name="Where your money went")).to_have_count(1)
            expect(page.get_by_role("button", name=re.compile("^Communications"))).to_have_count(1)
            portal_step = page.get_by_role("button", name=re.compile("Portal autopilot"))
            expect(portal_step).to_have_count(1)
            portal_step.click()
            panel = page.get_by_role("region", name="Portal autopilot")
            panel.get_by_role("button", name="Start portal rehearsal").click()
            terms = panel.get_by_role("button", name=re.compile("I have read"))
            expect(terms).to_be_enabled(timeout=30000)
            expect(panel.get_by_role("img", name="Current portal page on the laptop")).to_be_visible()
            terms.click()
            expect(panel.get_by_label("Your mobile number")).to_have_value("", timeout=18000)
            panel.get_by_text("Portal activity", exact=True).click()
            expect(panel.get_by_role("list")).to_contain_text("Enter your own mobile number")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            # Reload reattaches to the same in-memory browser using the tab's run capability.
            page.reload()
            page.get_by_role("button", name=re.compile("Portal autopilot")).click()
            expect(panel.get_by_label("Your mobile number")).to_have_value("", timeout=18000)
            panel.get_by_role("button", name="End session and close laptop browser").click()
            expect(panel.get_by_role("button", name="Start portal rehearsal")).to_be_visible()
            print("390px phone: simulated terms screenshot, blank runtime phone gate, activity, reload and close passed.")
            browser.close()
    finally:
        for proc in reversed(processes):
            if proc.poll() is None:
                proc.terminate()
            proc.wait(timeout=10)


if __name__ == "__main__":
    run()
