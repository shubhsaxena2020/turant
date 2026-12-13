"""Exercise the production report entry, IndexedDB and packet without contacting a recipient."""
import argparse
import os
import re
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from agent_gate_ui import agents, capture

APP_PORT = int(os.getenv("TURANT_GATE_APP_PORT", "5403"))
BRAIN_PORT = int(os.getenv("TURANT_GATE_BRAIN_PORT", "8803"))
ORIGIN = f"http://127.0.0.1:{APP_PORT}"
STORY = "₹12,000 SBI se gaye, link click kiya tha, 20 minute pehle"
SPEECH = """
Object.defineProperty(navigator, 'mediaDevices', {value: undefined});
window.SpeechRecognition = window.webkitSpeechRecognition = class {
  start() { this.timer = setTimeout(() => {
    const r = [{transcript: window.utterance, confidence: 0.99}];
    r.isFinal = true; this.onresult?.({results: [r]});
  }, 90); }
  stop() { clearTimeout(this.timer); this.onend?.(); }
  abort() { clearTimeout(this.timer); }
};
window.spoken = [];
Object.defineProperty(window, 'speechSynthesis', {value: {
  getVoices: () => [], cancel: () => {},
  speak: u => { window.spoken.push(u.text); u.onstart?.(); setTimeout(() => u.onend?.(), 10); }
}});
Object.defineProperty(navigator, 'clipboard', {value: {
  writeText: async text => { window.lastCopy = text; }
}});
"""


def journey(browser, device, connected, options):
    story, amount, shown, bank, phone = STORY, "12000", "₹12,000", "SBI", "1800 11 1109"
    if device == "pixel":
        story = "I lost ₹18,450.75 from HDFC using PhonePe after a fake KYC call 15 minutes ago"
        amount, shown, bank, phone = "18450.75", "₹18,450.75", "HDFC", "1800 1600"
    context = browser.new_context(**options, reduced_motion="reduce")
    context.add_init_script(SPEECH)
    requests, errors = [], []

    def local_only(route):
        url = urlsplit(route.request.url)
        if url.hostname != "127.0.0.1" or url.port not in (APP_PORT, BRAIN_PORT):
            requests.append("unexpected destination " + (url.hostname or "unknown"))
            return route.abort()
        if url.path == "/api/chat" and route.request.method == "GET" and connected:
            return route.fulfill(json={"available": True, "stt": False})
        if url.path == "/api/tts":
            return route.fulfill(status=503, body="")
        if url.path in ("/api/chat", "/v1/chat", "/api/call", "/v1/call") and route.request.method == "POST":
            requests.append("unexpected model turn")
            return route.abort()
        return route.continue_()

    context.route("**/*", local_only)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    expect.set_options(timeout=20000)
    page.set_default_timeout(20000)
    page.goto(ORIGIN + "/report?speech=browser")
    page.get_by_role("button", name="Save languages").click()
    first_mic = page.get_by_test_id("chat-mic" if connected else "presence")
    expect(first_mic).to_be_visible()
    page.wait_for_function("!!navigator.serviceWorker.controller", timeout=60000)
    if not connected:
        context.set_offline(True)

    def speak(text, mic=None):
        page.evaluate("text => window.utterance = text", text)
        (mic or page.get_by_role("button", name="Speak an answer")).click()

    def type_command(text):
        entry = page.get_by_role("textbox", name="Type a case command")
        entry.fill(text)
        entry.press("Enter")

    speak(story, first_mic)
    expect(page.get_by_role("heading", name="Block now", exact=True)).to_be_visible()
    dial = page.get_by_role("button", name="Dial 1930", exact=True)
    expect(dial).to_be_in_viewport()
    expect(page.get_by_role("button", name="Call " + phone)).to_be_visible()
    expect(page.get_by_text(shown + " reported", exact=False)).to_be_visible()
    page.wait_for_function("window.spoken.some(s => s.includes('Please block the affected'))")
    speak("blocked")
    confirm = page.get_by_role("button", name="Confirm this change")
    expect(confirm).to_be_visible()
    type_command("yes")
    expect(page.get_by_role("heading", name="Call 1930", exact=True)).to_be_visible()
    area = agents(page)
    if device == "desktop" and connected:
        capture(page, area, "agents-desktop")
    script = page.locator("blockquote")
    for text in [shown, bank, "Transaction time", "Payment app", "UTR: I don't have it yet"]:
        expect(script).to_contain_text(text)
    if device == "pixel":
        expect(script).to_contain_text("PhonePe")
    speak("reference number is zero zero one two three")
    expect(page.get_by_role("status").filter(has_text="00123")).to_be_visible()
    page.wait_for_function("window.spoken.some(s => s.includes('0 0 1 2, 3'))")
    confirm.click()
    expect(page.get_by_role("heading", name="File on cybercrime.gov.in")).to_be_visible()
    speak("next")
    expect(page.get_by_role("heading", name="Citizen login")).to_be_visible()
    page.wait_for_function("window.spoken.some(s => s.includes('Mobile number, OTP and captcha'))")
    page.reload()
    expect(page.get_by_role("heading", name="Citizen login")).to_be_visible()
    type_command("what's left?")
    expect(page.get_by_role("status").filter(has_text="file on cybercrime.gov.in, send the bank dispute letter, follow up with the bank")).to_be_visible()
    for label in ["Category and subcategory", "Incident date and time", "Incident description", "Bank, wallet or merchant",
                  "12-digit transaction ID or UTR", "Transaction date", "Fraud amount in rupees",
                  "Supporting files", "Known suspect details", "Identification", "Portal acknowledgement"]:
        page.get_by_role("button", name="Next field").click()
        expect(page.locator("strong").filter(has_text=re.compile("^" + re.escape(label) + "$"))).to_be_visible()
        if label == "Fraud amount in rupees":
            page.get_by_role("button", name="Copy Fraud amount in rupees").click()
            page.wait_for_function("amount => window.lastCopy === amount", arg=amount)
    page.get_by_label("Portal acknowledgement number").fill("00004567")
    page.get_by_role("button", name="Read back number").click()
    expect(page.get_by_role("status").filter(has_text="00004567")).to_be_visible()
    type_command("confirm")
    expect(page.get_by_role("heading", name="Bank dispute letter")).to_be_visible()
    packet = page.get_by_test_id("filing-preview")
    for text in [shown, "1930 acknowledgement supplied by me: 00123", "Portal acknowledgement supplied by me: 00004567"]:
        expect(packet).to_contain_text(text)
    page.reload()
    expect(packet).to_contain_text("00004567")
    type_command("done")
    confirm.click()
    expect(page.get_by_role("heading", name="Follow-up", exact=True)).to_be_visible()
    type_command("done")
    confirm.click()
    type_command("what's left?")
    expect(page.get_by_role("status").filter(has_text="All five steps have a saved outcome.")).to_be_visible()
    saved = page.evaluate("""async () => new Promise((resolve, reject) => {
        const req = indexedDB.open('turant-case');
        req.onsuccess = () => {
          const db = req.result;
          const get = db.transaction('cases').objectStore('cases').get(new URL(location.href).searchParams.get('mission'));
          get.onsuccess = () => { db.close(); resolve(get.result); };
          get.onerror = reject;
        };
        req.onerror = reject;
    })""")
    assert [s["key"] for s in saved["steps"]] == ["block", "call1930", "portal", "bank", "followup"]
    assert all(s["contacts"][0]["recordedAt"] for s in saved["steps"])
    ledger = saved["revisions"][-1]["ledger"]
    assert len(ledger["transactions"]) == 1 and ledger["transactions"][0]["amountMinor"] == int(Decimal(amount) * 100)
    assert ledger["transactions"][0]["reference"] is None
    assert ledger["filingReferences"] == {"call1930": "00123", "portal": "00004567"}
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    assert not requests, requests
    print(f"{device} / {'connected-entry health fixture' if connected else 'brain stopped, cached offline'}: "
          f"first speech -> Block + 1930; INR {amount}, one debit; block saved; 00123; "
          f"13 guide items; copy={amount}; reload restored field and references; "
          "letter contains 00123 and 00004567; follow-up complete; zero model turns or external handoffs.", flush=True)
    if device == "desktop" and not connected:
        page.get_by_text("Add optional payment proof", exact=True).click()
        page.get_by_label("Bank SMS").fill("SBI debited INR 12000. UTR 000000000041.")
        page.get_by_role("button", name="Check this SMS").click()
        expect(page.get_by_role("status").filter(has_text="use UTR 000000000041")).to_be_visible()
        page.get_by_role("button", name="Confirm proof details").click()
        page.get_by_text("Recovery steps and saved outcomes", exact=True).click()
        page.get_by_role("button", name=re.compile("Bank dispute letter ·")).click()
        page.get_by_role("button", name="Bank letter", exact=True).click()
        expect(packet).to_contain_text("000000000041")
        expect(packet).to_contain_text("Portal acknowledgement supplied by me: 00004567")
        expect(packet).not_to_contain_text("Payment 2")
        print("Optional SMS after the no-paste journey: read-back and confirmation added UTR 000000000041 to Payment 1; both acknowledgements retained.", flush=True)
    if device == "desktop" and connected:
        page.get_by_text("Recovery steps and saved outcomes", exact=True).click()
        page.get_by_role("button", name=re.compile("File on cybercrime.gov.in ·")).click()
        page.evaluate("window.open = () => null")
        context.route("https://cybercrime.gov.in/", lambda r: r.fulfill(content_type="text/html", body="<h1>Local handoff fixture</h1>"))
        page.get_by_role("button", name="Open official portal").click()
        expect(page.get_by_role("heading", name="Local handoff fixture")).to_be_visible()
        page.go_back()
        expect(page.get_by_role("heading", name="File on cybercrime.gov.in")).to_be_visible()
        expect(page.get_by_role("button", name="I didn’t reach anyone or submit")).to_be_visible()
        print("Explicit portal tap with popups blocked: intercepted destination, Back returned to the saved portal step with its outcome pending.", flush=True)
    if connected:
        for utterance, agent, region, heading in [
            ("where did my money go", "trail", "Where your money went", "Where your money went"),
            ("fill the portal for me", "portal", "Portal autopilot", "Portal autopilot"),
            ("email my bank", "email", "Communications agent", "Email my bank"),
            ("call my bank for me", "phone", "Communications agent", "Call my bank"),
        ]:
            speak(utterance)
            page.wait_for_function("agent => new URL(location.href).searchParams.get('agent') === agent", arg=agent)
            panel = page.get_by_role("region", name=region, exact=True)
            expect(panel.get_by_role("heading", name=heading)).to_be_visible()
        page.get_by_test_id("back").click()
        expect(page.locator('[data-stage="talk"], [data-stage="chat"]')).to_be_visible()
        main_agents = agents(page)
        if device == "desktop":
            capture(page, main_agents, "agents-main-report")
        main_agents.get_by_role("button", name="Money trail").click()
        expect(page.get_by_role("region", name="Where your money went")).to_be_visible()
        page.goto(ORIGIN + "/cases/" + saved["id"])
        agents(page).get_by_role("button", name="Portal autopilot").click()
        expect(page.get_by_role("region", name="Portal autopilot")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        assert not requests, requests
        print(f"{device}: all four spoken requests, main report and saved-case agent entry passed.", flush=True)
    context.close()


def recorded_audio(pw, wav):
    """Feed a synthetic WAV through Chrome's recorder and the app's normal in-page recognizer."""
    browser = pw.chromium.launch(args=["--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + str(wav.resolve()) + "%noloop"])
    context = browser.new_context(permissions=["microphone"], reduced_motion="reduce")
    failures = set()

    def assets_only(route):
        url = urlsplit(route.request.url)
        if url.hostname == "127.0.0.1" and url.port == APP_PORT and url.path != "/api/tts":
            return route.continue_()
        host = url.hostname or ""
        if route.request.method == "GET" and (host in ("huggingface.co", "cdn.jsdelivr.net") or host.endswith((".hf.co", ".huggingface.co"))):
            return route.continue_()
        return route.abort()

    context.route("**/*", assets_only)
    page = context.new_page()
    page.on("requestfailed", lambda request: failures.add(urlsplit(request.url).hostname or "unknown"))
    page.on("response", lambda response: failures.add(str(urlsplit(response.url).hostname) + " HTTP " + str(response.status)) if response.status >= 400 else None)
    try:
        page.goto(ORIGIN + "/report?mode=guided&speech=whisper")
        page.get_by_role("button", name="Save languages").click()
        page.get_by_test_id("presence").click()
        page.get_by_role("heading", name="Block now", exact=True).wait_for(timeout=150000)
        expect(page.get_by_text("₹12,000 reported", exact=False)).to_be_visible()
        expect(page.get_by_role("button", name="Call 1800 11 1109")).to_be_visible()
        print("WAV -> Chrome microphone capture -> in-page Whisper -> Block now, SBI, INR 12000, Dial 1930.", flush=True)
    except Exception:
        print("Audio check stopped at", page.locator("h1").all_text_contents(), "UI:", page.get_by_role("alert").all_text_contents(),
              "failed request hosts:", sorted(failures), flush=True)
        raise
    finally:
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["connected", "offline", "both"], default="both")
    parser.add_argument("--device", choices=["desktop", "pixel", "both"], default="both")
    parser.add_argument("--wav", type=Path, help="Separate real-audio check with a synthetic INR 12000 SBI loss report.")
    args = parser.parse_args()
    with sync_playwright() as pw:
        if args.wav:
            recorded_audio(pw, args.wav)
            raise SystemExit(0)
        chromium = pw.chromium.launch(args=["--renderer-process-limit=1"])
        for device, options in [("desktop", {"viewport": {"width": 1280, "height": 900}}), ("pixel", pw.devices["Pixel 7"])]:
            if args.device not in ("both", device):
                continue
            for mode in ("connected", "offline"):
                if args.mode in ("both", mode):
                    journey(chromium, device, mode == "connected", options)
        chromium.close()
