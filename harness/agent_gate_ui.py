import os
from pathlib import Path

from playwright.sync_api import expect


def agents(page):
    area = page.get_by_role("region", name="Agents", exact=True)
    expect(area).to_have_count(1)
    expect(area.get_by_role("button")).to_have_count(4)
    for name in ("Money trail", "Portal autopilot", "Email my bank", "Call my bank"):
        expect(area.get_by_role("button", name=name, exact=True)).to_be_visible()
    return area


def capture(page, anchor, name):
    folder = os.getenv("TURANT_GATE_SHOTS")
    if folder:
        Path(folder).mkdir(parents=True, exist_ok=True)
        anchor.evaluate("""el => {
          const header = document.querySelector('.mast')?.getBoundingClientRect().height || 0;
          scrollTo({top: scrollY + el.getBoundingClientRect().top - header - 8, behavior: 'instant'});
        }""")
        page.screenshot(path=Path(folder, name + ".png"), animations="disabled")
