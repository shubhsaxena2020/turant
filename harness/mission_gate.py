"""Exercise the combined cached app with a synthetic case on Builder C's preview."""
import re
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from agent_gate_ui import agents

ORIGIN = "http://127.0.0.1:" + os.getenv("TURANT_GATE_APP_PORT", "5403")
ALERTS = """SBI: A/c XX4321 debited by Rs.10,000.00 via UPI. UTR 000000000051. Avl bal Rs.78,900.
UPI receipt: INR 10000 paid from SBI A/c XX4321. UTR 000000000051.
SBI: A/c XX4321 debited INR 4,500.00 via UPI. Available balance INR 74,400.
SBI: A/c XX4321 credited INR 800.00. Avl bal INR 75,200."""


def run():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--renderer-process-limit=1"])
        context = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        context.add_init_script("""
          Object.defineProperty(navigator, 'mediaDevices', {value: undefined});
          window.SpeechRecognition = window.webkitSpeechRecognition = class {
            start() {
              setTimeout(() => {
                const result = [{transcript: window.gateTranscript, confidence: 0.99}];
                result.isFinal = true;
                this.onresult?.({results: [result]});
                window.gateRecognized = true;
              }, 50);
            }
            stop() { this.onend?.(); }
            abort() {}
          };
          Object.defineProperty(navigator, 'clipboard', { value: {
            writeText: async text => { window.gateClipboard = text; }
          }});
        """)
        page = context.new_page()
        page.set_default_timeout(15000)
        expect.set_options(timeout=12000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(ORIGIN + "/report?mode=guided&speech=browser")
        page.get_by_role("button", name="Save languages").click()
        page.get_by_text("Report urgently", exact=True).click()
        expect(page.get_by_role("link", name="Open dialer for 1930")).to_have_attribute("href", "tel:1930")
        page.get_by_text("Report urgently", exact=True).click()
        page.get_by_role("button", name="Review payment evidence and reporting steps").click()
        page.wait_for_function("!!navigator.serviceWorker.controller", timeout=60000)
        context.set_offline(True)
        page.get_by_label("Paste your bank or payment alerts", exact=False).fill(ALERTS)
        page.get_by_role("button", name="Read evidence").click()
        dispute = page.get_by_role("button", name="Dispute this debit")
        assert dispute.count() == 2
        for button in dispute.all():
            button.click()
        page.get_by_label("How did you approve", exact=False).fill("I approved the payments after a caller misled me.")
        page.get_by_role("button", name="Confirm case details").click()
        expect(page.get_by_text("Version 1 · confirmed")).to_be_visible()
        expect(page.locator("p").filter(has_text=re.compile("^Gross disputed"))).to_contain_text("₹14,500")
        expect(page.get_by_text("Payment 2 has no transaction reference.", exact=False)).to_be_visible()
        print("Offline intake: four fresh alerts, two disputed debits, INR 14,500.", flush=True)
        page.get_by_role("button", name=re.compile(r"^SBI ·")).click()
        packet = page.get_by_test_id("filing-preview")
        expect(packet).to_contain_text("000000000051")
        expect(packet).to_contain_text("4,500")
        page.get_by_label("Your SBI complaint reference", exact=False).fill("DEMO-42")
        page.get_by_role("button", name="I reported it").click()
        page.get_by_role("button", name="Confirm this change").click()
        expect(page.get_by_role("button", name=re.compile("SBI · Reference saved"))).to_contain_text("DEMO-42")
        with context.expect_page() as opened:
            page.get_by_role("link", name="Open version 1 in a new tab").click()
        pinned = opened.value
        expect(pinned.get_by_text("Viewing saved version 1.", exact=False)).to_be_visible()
        expect(pinned.get_by_role("region", name="Agents", exact=True)).to_have_count(0)
        page.bring_to_front()
        command = page.get_by_label("Ask about this case", exact=False)
        page.evaluate("window.gateTranscript = 'दूसरा वाला मेरा था'")
        page.get_by_role("button", name="Speak a correction").click()
        page.wait_for_function("window.gateRecognized === true")
        finish = page.get_by_role("button", name="Finish speaking")
        if finish.is_visible():
            finish.click()
        expect(page.get_by_role("status").filter(has_text="Mark ₹4,500")).to_be_visible()
        expect(page.locator("p").filter(has_text=re.compile("^Gross disputed"))).to_contain_text("₹14,500")
        page.get_by_role("button", name="Confirm this change").click()
        expect(page.locator("p").filter(has_text=re.compile("^Gross disputed"))).to_contain_text("₹10,000")
        expect(packet).to_contain_text("DEMO-42")
        expect(packet).to_contain_text("4,500")
        expect(packet).to_contain_text("10,000")
        pinned.get_by_role("button", name="Copy document", exact=True).click()
        expect(pinned.get_by_text("This draft could not be used.", exact=False)).to_be_visible()
        assert pinned.evaluate("window.gateClipboard === undefined")
        pinned.close()
        print("Mock browser speech recognition delivered a Hindi correction: INR 10,000, bank amendment for DEMO-42, pinned v1 copy refused.", flush=True)
        page.get_by_role("button", name=re.compile("^the cybercrime portal ·")).click()
        expect(packet).to_contain_text("10,000")
        expect(packet).not_to_contain_text("4,500")
        page.reload()
        expect(page.get_by_text("Version 2 · confirmed")).to_be_visible()
        expect(page.get_by_role("button", name=re.compile("SBI · Reference saved"))).to_contain_text("DEMO-42")
        command.fill("call 1930")
        page.get_by_role("button", name="Review request").click()
        expect(page.get_by_role("button", name="Open dialer for 1930")).to_be_visible()
        assert page.url.startswith(ORIGIN)
        page.get_by_role("button", name="Review evidence", exact=True).click()
        page.get_by_role("button", name="Correct reference", exact=True).first.click()
        page.get_by_label("Reference value", exact=True).fill("000000000052")
        page.get_by_role("button", name="Use this reference").click()
        page.get_by_role("button", name="Confirm case details").click()
        expect(page.get_by_text("Version 3 · confirmed")).to_be_visible()
        expect(page.locator("p").filter(has_text=re.compile("^Gross disputed"))).to_contain_text("₹10,000")
        page.get_by_role("button", name=re.compile("^the cybercrime portal ·")).click()
        expect(packet).to_contain_text("000000000052")
        expect(packet).not_to_contain_text("000000000051")
        assert not errors, errors
        print("Offline reload retained v2 and bank reference. Dial request stayed in-app. Same-total edit produced v3 with corrected UTR. No page errors.", flush=True)
        fixture = Path(__file__).resolve().parents[1] / "prototype/src/lib/fixtures/mission-v1.json"
        legacy = json.loads(fixture.read_text(encoding="utf-8"))["oldCase"]
        page.evaluate("""record => new Promise((resolve, reject) => {
            const req = indexedDB.open('turant-case');
            req.onsuccess = () => {
              const db = req.result, tx = db.transaction('cases', 'readwrite');
              tx.objectStore('cases').put(record, record.id);
              tx.oncomplete = () => { db.close(); resolve(); };
              tx.onerror = () => reject(tx.error);
            };
            req.onerror = () => reject(req.error);
        })""", legacy)
        page.goto(ORIGIN + "/cases/" + legacy["id"])
        expect(page.get_by_test_id("version-badge")).to_contain_text("Version 1")
        expect(page.get_by_test_id("complaint")).to_contain_text("500")
        agents(page).get_by_role("button", name="Portal autopilot").click()
        expect(page.get_by_role("region", name="Portal autopilot")).to_be_visible()
        print("Legacy case reopened offline in its original document view.", flush=True)
        browser.close()


if __name__ == "__main__":
    run()
