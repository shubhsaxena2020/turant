"""Capture the Listen stage with the app's built-in, explicitly fictional demo."""
from playwright.sync_api import sync_playwright, expect
from journey import BASE, REVIEW, preview

if __name__ == "__main__":
    server = preview()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for width, height in [(390, 844), (1440, 900)]:
                page = browser.new_page(viewport={"width": width, "height": height})
                page.goto(BASE + "/report?mode=guided")
                page.get_by_test_id("sample").click()
                expect(page.get_by_text("DEMO · Fictional report")).to_be_visible()
                page.wait_for_function("document.querySelector('.head-frame img').src.includes('mode-1')")
                page.get_by_test_id("live").wait_for()
                page.wait_for_timeout(700)
                page.evaluate("window.scrollTo(0,0)")
                page.screenshot(path=REVIEW/"shots"/f"{width}x{height}-listen.png")
                page.close()
            browser.close()
    finally:
        server.terminate()
        server.wait()
