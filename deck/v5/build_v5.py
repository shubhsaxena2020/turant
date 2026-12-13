"""Turant finale deck v5, built in the layout/visual style of the TrustShield Tech Expo reference deck."""
from pathlib import Path
from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

ROOT = Path(r"C:\Users\shubh\Projects\bfb-round4\deck\v5")
IMG = ROOT / "img"
OUT = Path(r"C:\Users\shubh\Desktop\Turant-finale\Turant-finale-v5.pptx")
W, H = 13.333, 7.5
N = 8
HEAD = "Trebuchet MS"
BODY = "Calibri"

DARK = "1E1548"; DARK2 = "2B2166"; CREAM = "FFFBF5"; INK = "1E1548"; MUTED = "5B5780"
VIOLET = "7C3AED"; CORAL = "FF6B6B"; TEAL = "14B8A6"; BLUE = "3B82F6"; AMBER = "FFC93C"; ORANGE = "F97316"
WHITE = "FFFFFF"; SOFT = "C9C3EE"
P_VIOLET = "F2EEFF"; P_CORAL = "FFE9E9"; P_TEAL = "E2F7F4"; P_BLUE = "E3EEFF"; P_AMBER = "FFF3D1"


def rgb(h):
    return RGBColor.from_string(h)


def rect(s, x, y, w, h, fill, line=None, r=0.12, shape=None):
    kind = shape or (MSO_SHAPE.ROUNDED_RECTANGLE if r else MSO_SHAPE.RECTANGLE)
    sh = s.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    if kind == MSO_SHAPE.ROUNDED_RECTANGLE:
        sh.adjustments[0] = min(0.5, r / min(w, h))
    sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
    if line:
        sh.line.color.rgb = rgb(line); sh.line.width = Pt(1)
    else:
        sh.line.fill.background()
    sh.shadow.inherit = False
    return sh


def oval(s, x, y, d, fill):
    sh = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(d), Inches(d))
    sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill); sh.line.fill.background(); sh.shadow.inherit = False
    return sh


def hline(s, x1, x2, y, color, wt=2):
    """Horizontal rule drawn as a thin rectangle (never a negative-size connector)."""
    return rect(s, x1, y - wt / 144, x2 - x1, wt / 72, color, r=0)


def text(s, t, x, y, w, h, size=14, color=INK, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP,
         font=BODY, italic=False, spc=None, ls=1.0):
    box = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame; tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    for i, line in enumerate(t.split("\n")):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align; p.line_spacing = ls
        r = p.add_run(); r.text = line
        f = r.font; f.name = font; f.size = Pt(size); f.bold = bold; f.italic = italic; f.color.rgb = rgb(color)
        if spc:
            r._r.get_or_add_rPr().set("spc", str(spc))
    return box


def pic(s, path, x, y, w, h, alt, fx=0.5, fy=0.5):
    """Place picture filling w x h, cropping the overflow around focus (fx, fy)."""
    iw, ih = Image.open(path).size
    p = s.shapes.add_picture(str(path), Inches(x), Inches(y), Inches(w), Inches(h))
    t, a = w / h, iw / ih
    if a > t:
        ex = 1 - t / a; p.crop_left = ex * fx; p.crop_right = ex * (1 - fx)
    elif a < t:
        ex = 1 - a / t; p.crop_top = ex * fy; p.crop_bottom = ex * (1 - fy)
    p._element.xpath(".//p:cNvPr")[0].set("descr", alt)
    return p


def bg(s, color):
    s.background.fill.solid(); s.background.fill.fore_color.rgb = rgb(color)


def new(prs, dark):
    s = prs.slides.add_slide(prs.slide_layouts[6]); bg(s, DARK if dark else CREAM); return s


def header(s, kicker, title, dark):
    text(s, kicker.upper(), 0.7, 0.42, 11.5, 0.3, 12, CORAL if dark else VIOLET, True, spc=300)
    text(s, title, 0.7, 0.78, 12, 0.7, 32, WHITE if dark else INK, True, font=HEAD)


def footer(s, n, dark):
    text(s, f"Turant  ·  India Runs on Voice finale  ·  {n} / {N}", 7.2, 7.12, 5.45, 0.22, 10,
         SOFT if dark else MUTED, False, PP_ALIGN.RIGHT)


def pill(s, label, x, y, w, fill, color=WHITE, size=11, h=0.34):
    rect(s, x, y, w, h, fill, r=h / 2)
    text(s, label, x, y, w, h, size, color, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)


def phone(s, name, x, y, w, alt):
    h = w * 2.0
    rect(s, x - 0.07, y - 0.07, w + 0.14, h + 0.14, "0B0820", line="6B63A8", r=0.22)
    pic(s, IMG / f"{name}.png", x, y, w, h, alt, fy=0.0)
    return h


def notes(s, t):
    s.notes_slide.notes_text_frame.text = t


# ---------------------------------------------------------------- slide 1
def s1(prs):
    s = new(prs, True)
    pic(s, IMG / "hero.png", 0, 0, W, H, "Illustration: a phone with a voice wave and a rupee shield, warning and microphone bubbles")
    stripes = [CORAL, TEAL, AMBER, BLUE, VIOLET]
    for i, c in enumerate(stripes):
        rect(s, 0, i * 0.19, 0.2, 0.19, c, r=0)
    text(s, "1. TEAM INTRODUCTION & PROJECT TITLE", 0.7, 0.6, 6.5, 0.3, 12, SOFT, True, spc=300)
    text(s, "Turant", 0.7, 1.05, 6, 1.1, 66, WHITE, True, font=HEAD)
    text(s, "Say what happened. We do the rest.", 0.7, 2.3, 4.4, 0.5, 19, "2DD4BF", False, font=HEAD, italic=True)
    text(s, "A voice-first assistant for Indians who just lost money to UPI or card fraud. "
            "They speak in their own language; Turant pulls out the facts, says what to block now, writes "
            "the letters, and four agents act only after the person taps confirm.",
         0.7, 3.05, 4.7, 1.6, 14, WHITE, ls=1.08)
    for i, (nm, role, c) in enumerate([("Shubh Saxena", "Team Leader", CORAL), ("Sugandhi Agrawal", "Team Member", TEAL)]):
        y = 4.65 + i * 0.5
        rect(s, 0.7, y, 5.1, 0.42, DARK2, r=0.1)
        oval(s, 0.82, y + 0.1, 0.22, c)
        text(s, nm, 1.2, y, 3.0, 0.42, 14, WHITE, True, anchor=MSO_ANCHOR.MIDDLE)
        text(s, role, 4.0, y, 1.7, 0.42, 11, c, False, PP_ALIGN.RIGHT, MSO_ANCHOR.MIDDLE)
    text(s, "Scaler x Wispr  ·  India Runs on Voice  ·  Finale, 13 Dec 2026", 0.7, 5.85, 6.2, 0.3, 13, WHITE, True)
    text(s, "Domain: Voice AI for fraud response in India", 0.7, 6.2, 6.2, 0.3, 12, SOFT)
    rect(s, 10.55, 4.65, 2.25, 2.35, WHITE, r=0.15)
    pic(s, IMG / "qr.png", 10.7, 4.77, 1.95, 1.95, "QR code that opens turant-app.vercel.app/report")
    text(s, "Scan to try it live", 10.55, 6.68, 2.25, 0.28, 11, DARK, True, PP_ALIGN.CENTER)
    notes(s, "Imagine your mother sees a debit she did not make. She knows what happened. With Turant she can say it in her own "
             "words, in her own language. Turant listens, pulls out the facts (amount, bank, time, transaction reference), tells her "
             "to block now, and writes the bank letter and the cybercrime complaint. She decides when to call and file. Nothing acts "
             "without her tap. It is live now at turant-app.vercel.app, and the QR on this slide opens the live report page. "
             "Team: Shubh Saxena (Team Leader) and Sugandhi Agrawal.")
    return s


# ---------------------------------------------------------------- slide 2
def s2(prs):
    s = new(prs, False)
    header(s, "Most victims wait, and the money moves", "2. Problem Statement & Target Users", False)
    stats = [("Rs 22,495 cr", "reported lost to cyber financial fraud, 2025 (MHA / NCRP)", BLUE, P_BLUE),
             ("24 lakh", "financial-fraud complaints in 2025 (MHA / NCRP)", CORAL, P_CORAL),
             ("~18%", "of the money lost was seniors' (about 4% of complaints)", VIOLET, P_VIOLET),
             ("51%", "of surveyed families hit by UPI fraud filed no complaint (LocalCircles, Jun 2025)", TEAL, P_TEAL)]
    for i, (big, cap, c, pc) in enumerate(stats):
        y = 1.62 + i * 0.8
        rect(s, 0.7, y, 5.75, 0.7, pc, r=0.1)
        rect(s, 0.7, y, 0.09, 0.7, c, r=0)
        text(s, big, 0.95, y, 2.1, 0.7, 24, c, True, anchor=MSO_ANCHOR.MIDDLE, font=HEAD)
        text(s, cap, 3.1, y, 3.25, 0.7, 12, INK, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, 0.7, 4.95, 5.75, 1.95, WHITE, line="E7E2F7", r=0.12)
    rect(s, 0.7, 4.95, 0.09, 1.95, AMBER, r=0)
    text(s, "Problem statement", 1.0, 5.07, 5.2, 0.3, 15, INK, True, font=HEAD)
    text(s, "Right after a UPI or card fraud the first hour matters, but the person is panicking, does not know the bank "
            "helpline, 1930 or the cybercrime portal, and cannot type a 200-word complaint in English. Most wait for a relative "
            "to help; by then the money has moved.", 1.0, 5.42, 5.25, 1.45, 12, MUTED, ls=1.05)
    pers = [("p1", "Senior citizens", CORAL), ("p2", "Shopkeepers on UPI", AMBER),
            ("p3", "Students & first earners", TEAL), ("p4", "Family helping a parent", BLUE)]
    for i, (k, lab, c) in enumerate(pers):
        x = 6.85 + (i % 2) * 3.0
        y = 1.62 + (i // 2) * 2.3
        pic(s, IMG / f"{k}.png", x, y, 2.85, 2.15, f"Illustration: {lab}", fy=0.15)
        rect(s, x, y, 2.85, 2.15, "FFFFFF", line=c, r=0).fill.background()
        rect(s, x + 0.12, y + 1.68, 2.61, 0.34, DARK, r=0.17)
        text(s, lab, x + 0.12, y + 1.68, 2.61, 0.34, 11, WHITE, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)
    text(s, "Target users", 6.85, 6.25, 5.9, 0.3, 14, VIOLET, True, font=HEAD)
    text(s, "People who describe a fraud better aloud than in a form: older users and Hindi / regional-language speakers, "
            "UPI shopkeepers, students, and the relatives who step in to help.", 6.85, 6.55, 5.85, 0.55, 11, MUTED)
    footer(s, 2, False)
    notes(s, "Our first user is an older UPI user who spots a debit they do not recognise and can describe it in Hindi or Hinglish. "
             "The national figures cover all reported financial fraud: Rs 22,495 crore across about 24 lakh complaints in 2025 "
             "(MHA / NCRP). About 4% of complaints and about 18% of reported losses concerned seniors. These are stakes, not our "
             "customer count. In a public LocalCircles survey from June 2025, 51% of surveyed families who experienced UPI fraud "
             "said they filed no complaint; it is an opt-in survey, not a Turant interview, and our own interviews are planned for "
             "the pilot. 'Most wait for a relative to help; by then the money has moved' is our framing, not a measured statistic.")
    return s


# ---------------------------------------------------------------- slide 3
def s3(prs):
    s = new(prs, True)
    header(s, "Speak it, check it, block it, file it", "3. Proposed Solution", True)
    cards = [("01", "Speak what happened", "Hindi, Hinglish, English and more, by voice or typing.", AMBER),
             ("02", "Review the facts", "Amount, bank, time, UTR read back; tap to correct anything.", CORAL),
             ("03", "Block now", "Official bank contact with source and date, a script to read, and the 1930 dialer.", TEAL),
             ("04", "Letters written", "Bank dispute letter and cybercrime complaint text, ready to send.", BLUE)]
    for i, (n, t, d, c) in enumerate(cards):
        x = 0.7 + (i % 2) * 3.45
        y = 1.65 + (i // 2) * 1.75
        rect(s, x, y, 3.3, 1.6, DARK2, r=0.12)
        text(s, n, x + 0.22, y + 0.12, 1.0, 0.5, 24, c, True, font=HEAD)
        text(s, t, x + 0.22, y + 0.6, 2.9, 0.32, 15, WHITE, True, font=HEAD)
        text(s, d, x + 0.22, y + 0.95, 2.9, 0.6, 11, SOFT)
    rect(s, 0.7, 5.2, 6.75, 1.65, VIOLET, r=0.14)
    text(s, "OUR PROPOSED SOLUTION", 0.95, 5.33, 6.2, 0.25, 11, "E9DDFF", True, spc=200)
    text(s, "Turant turns a panicked spoken account into a reviewed case: the right first steps now, and every follow-up "
            "action prepared for the person to approve. Four agents can fill the complaint, email the bank, call its phone "
            "menu and trace the money, but only after the person taps confirm.",
         0.95, 5.65, 6.3, 1.15, 13, WHITE, ls=1.05)
    for x, nm, lab, c in [(8.1, "ph_check", "Reads back the facts", TEAL), (10.55, "ph_block", "Block now", CORAL)]:
        pill(s, lab, x - 0.1, 1.55, 2.2, c, WHITE, 11)
        phone(s, nm, x, 2.05, 2.1, f"Turant app screenshot: {lab}")
    footer(s, 3, True)
    notes(s, "Four steps. One: the person speaks, or types, in Hindi, Hinglish or English. Two: Turant reads back the facts it "
             "captured, the amount, bank, time and transaction reference, and the person corrects anything with a tap. Three: Block "
             "now. It shows the bank's official contact with its source and checked date, a script to read aloud, and opens the 1930 "
             "dialer. Only the bank can confirm a block and the person places the call. Four: Turant writes the bank dispute letter "
             "and the cybercrime complaint text. A correction is carried into every letter. The case lives on the phone. These are "
             "screenshots of the live app, with fictional case data.")
    return s


# ---------------------------------------------------------------- slide 4
def s4(prs):
    s = new(prs, False)
    header(s, "You tap, then it acts. Never before.", "4. Key Features & Innovation", False)
    ag = [("1", "Fill the complaint", "Opens cybercrime.gov.in in a laptop browser and fills the form. The person types the OTP and captcha and presses the final submit.", CORAL, P_CORAL),
          ("2", "Email the bank", "Sends the dispute letter from the case. The person reads the recipient and contents first.", TEAL, P_TEAL),
          ("3", "Call the bank", "Rings the bank's phone menu and waits on hold so the person does not have to.", BLUE, P_BLUE),
          ("4", "Trace the money", "Public-record look-ups on the fraudster's UPI ID or link, with exact identifiers reviewed first.", VIOLET, P_VIOLET)]
    for i, (n, t, d, c, pc) in enumerate(ag):
        x = 0.7 + (i % 2) * 3.95
        y = 1.62 + (i // 2) * 1.95
        rect(s, x, y, 3.8, 1.82, pc, r=0.12)
        rect(s, x, y, 0.09, 1.82, c, r=0)
        oval(s, x + 0.28, y + 0.18, 0.42, c)
        text(s, n, x + 0.28, y + 0.18, 0.42, 0.42, 15, WHITE, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)
        text(s, t, x + 0.82, y + 0.18, 2.85, 0.42, 15, INK, True, anchor=MSO_ANCHOR.MIDDLE, font=HEAD)
        text(s, d, x + 0.3, y + 0.72, 3.35, 1.05, 11, MUTED, ls=1.03)
    rect(s, 0.7, 5.6, 7.75, 0.62, DARK, r=0.12)
    text(s, "You tap, then it acts. Every agent shows what it will do first; nothing runs on its own.", 0.9, 5.6, 7.4, 0.62, 13, WHITE, True, anchor=MSO_ANCHOR.MIDDLE)
    for i, (t, c) in enumerate([("Own language, by voice", AMBER), ("Facts with source and date", TEAL), ("Corrections flow into every letter", CORAL)]):
        pill(s, t, 0.7 + i * 2.62, 6.4, 2.5, c, DARK if c == AMBER else WHITE, 10.5)
    for x, nm, lab, c in [(9.0, "ph_money", "Where the money went", VIOLET), (11.2, "ph_email", "Bank letter, reviewed", TEAL)]:
        pill(s, lab, x - 0.05, 1.55, 2.0, c, WHITE, 10.5)
        phone(s, nm, x, 2.05, 1.9, f"Turant app screenshot: {lab}")
    text(s, "Demo uses a practice portal, local outbox and bank-phone simulator.", 8.95, 6.3, 3.9, 0.45, 10.5, MUTED, italic=True)
    footer(s, 4, False)
    notes(s, "Four reviewable agents sit on top of the case. One: fill the cybercrime.gov.in complaint in a laptop browser; the person "
             "types the OTP and the captcha and presses submit. Two: email the bank dispute letter; the person reads the recipient and "
             "contents first. Three: call the bank's IVR and wait on hold, so the person does not have to. Four: check public records "
             "on the fraudster's UPI handle or link; the person reviews the exact identifiers before any lookup, and public search "
             "mentions stay unverified allegations. The rule: nothing acts without the person's tap. Be honest about test mode: email "
             "uses a local outbox, the phone agent uses an IVR simulator, and the practice portal stops at preview, with no complaint "
             "submitted. Six end-to-end agent gates pass in this simulated setup.")
    return s


# ---------------------------------------------------------------- slide 5
def s5(prs):
    s = new(prs, True)
    header(s, "From a spoken sentence to a safe action", "5. Technology Stack & Architecture", True)
    steps = [("1", "Speak", "Web app, installed PWA or Android wrapper", CORAL),
             ("2", "Transcribe", "Whisper on OpenVINO, Intel Arc GPU server", AMBER),
             ("3", "Extract", "Brain server pulls amount, bank, time, UTR", TEAL),
             ("4", "Converse", "Claude via 9Router, guarded replies", BLUE),
             ("5", "Case", "IndexedDB on the phone; Postgres accounts", VIOLET),
             ("6", "Act", "Four agents after the tap: Playwright, mock IVR", ORANGE)]
    x0, dx = 1.3, 2.15
    hline(s, x0 + 0.3, x0 + 5 * dx - 0.3, 2.07, "4A3F9A", 2)
    for i, (n, t, d, c) in enumerate(steps):
        cx = x0 + i * dx
        oval(s, cx - 0.35, 1.72, 0.7, c)
        text(s, n, cx - 0.35, 1.72, 0.7, 0.7, 20, WHITE, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE, font=HEAD)
        text(s, t, cx - 1.0, 2.55, 2.0, 0.3, 15, WHITE, True, PP_ALIGN.CENTER, font=HEAD)
        text(s, d, cx - 0.95, 2.88, 1.9, 0.7, 10.5, SOFT, False, PP_ALIGN.CENTER)
    def panel(x, y, w, h, title, tag, items, c):
        rect(s, x, y, w, h, DARK2, r=0.12)
        text(s, title, x + 0.25, y + 0.15, 4.6, 0.25, 10.5, c, True, spc=200)
        text(s, tag, x + w - 5.2, y + 0.15, 4.95, 0.25, 10, SOFT, False, PP_ALIGN.RIGHT, italic=True)
        cx, cy = x + 0.25, y + 0.55
        for label, col in items:
            pw = 0.4 + 0.08 * len(label)
            if cx + pw > x + w - 0.2:
                cx = x + 0.25; cy += 0.46
            pill(s, label, cx, cy, pw, col, DARK if col == AMBER else WHITE, 10.5, h=0.36)
            cx += pw + 0.12
    panel(0.7, 3.85, 9.0, 1.35, "ON THE PHONE AND BROWSER", "case stays on the device",
          [("React 18", BLUE), ("Vite", VIOLET), ("TypeScript", TEAL), ("Tailwind", CORAL), ("IndexedDB case store", AMBER), ("Kotlin Android wrapper", VIOLET)], TEAL)
    panel(0.7, 5.35, 9.0, 1.55, "ON THE SERVER", "chat and best speech run on our GPU server, via a protected tunnel",
          [("Vercel functions", BLUE), ("Node brain server", TEAL), ("Whisper + OpenVINO", AMBER), ("Claude via 9Router", VIOLET),
           ("Postgres accounts", CORAL), ("Playwright portal autopilot", TEAL), ("Mock IVR carrier", BLUE)], CORAL)
    pill(s, "Live app screen", 10.1, 3.85, 2.4, TEAL, WHITE, 11)
    phone(s, "ph_chat", 10.7, 4.4, 1.2, "Turant live chat screen")
    footer(s, 5, True)
    notes(s, "Walk the diagram left to right. The phone or web app, and the Android app which is a native Kotlin wrapper of the same app, "
             "send speech to a speech-to-text step running on our own GPU server (an Intel Arc GPU), using Whisper on OpenVINO. Our own "
             "brain extracts amount, bank, time and transaction reference with multilingual rules, saves each revision in a case store on "
             "the phone (IndexedDB) and blocks copying an outdated letter. Claude, reached through 9Router, handles the online "
             "conversation. Accounts use Postgres. The agents run on Playwright for the portal autopilot and a mock IVR carrier for the "
             "phone call. Front end: React 18, Vite, TypeScript, Tailwind on Vercel. The speech and conversation models are external "
             "components. Online paths can send audio or words for processing. Tests: 585 app tests, 100 brain tests, 33 of 33 LLM "
             "red-team cases. Fallbacks: if the assistant drops, the guided flow continues after the app has loaded; if the mic fails, "
             "type or tap. Dependency to state plainly: the conversation and the best speech recognition run on our laptop GPU server, "
             "reached by the Vercel functions through a secret-protected tunnel.")
    return s


# ---------------------------------------------------------------- slide 6
def s6(prs):
    s = new(prs, False)
    header(s, "Built, tested and honest about accuracy", "6. Impact, Feasibility & Scalability", False)
    cols = [(0.7, "Impact", CORAL), (4.75, "Feasibility", TEAL), (8.8, "Scalability", VIOLET)]
    cw = 3.85
    for x, t, c in cols:
        rect(s, x, 1.6, cw, 5.3, WHITE, line="E7E2F7", r=0.12)
        rect(s, x, 1.6, cw, 0.55, c, r=0.12)
        rect(s, x, 1.85, cw, 0.3, c, r=0)
        text(s, t, x + 0.25, 1.6, cw - 0.5, 0.55, 18, WHITE, True, anchor=MSO_ANCHOR.MIDDLE, font=HEAD)
    # impact
    x = 0.7
    text(s, "Gets a panicked person from\n'I lost money' to block, letter and\ncomplaint, in their own language.", x + 0.25, 2.3, 3.4, 0.9, 13, INK, True, ls=1.05)
    text(s, "24 lakh", x + 0.25, 3.35, 1.7, 0.5, 24, CORAL, True, font=HEAD)
    text(s, "complaints in 2025", x + 0.25, 3.85, 1.7, 0.25, 10.5, MUTED)
    text(s, "Rs 22,495 cr", x + 1.95, 3.35, 1.8, 0.5, 20, CORAL, True, font=HEAD, anchor=MSO_ANCHOR.MIDDLE)
    text(s, "lost in 2025", x + 1.95, 3.85, 1.7, 0.25, 10.5, MUTED)
    text(s, "Seniors: small share of complaints, big share of the loss", x + 0.25, 4.3, 3.4, 0.4, 11, INK, True)
    base = 6.55
    for i, (lab, val, c) in enumerate([("Complaints", 4, BLUE), ("Money lost", 18, CORAL)]):
        bx = x + 0.7 + i * 1.5
        bh = 1.35 * val / 18
        rect(s, bx, base - bh, 0.85, bh, c, r=0.05)
        text(s, f"~{val}%", bx - 0.2, base - bh - 0.3, 1.25, 0.28, 13, INK, True, PP_ALIGN.CENTER)
        text(s, lab, bx - 0.25, base + 0.05, 1.35, 0.25, 10.5, MUTED, False, PP_ALIGN.CENTER)
    # feasibility
    x = 4.75
    text(s, "Accuracy, stated honestly", x + 0.25, 2.3, 3.4, 0.3, 13, INK, True)
    bars = [("72%", "blind speech runs fully correct (42 sentences, 7 languages, 174 runs)", 72, TEAL),
            ("65%", "server Whisper large-v3, same kind of test", 65, BLUE)]
    for i, (v, lab, pct, c) in enumerate(bars):
        y = 2.7 + i * 0.98
        text(s, v, x + 0.25, y, 0.9, 0.35, 20, c, True, font=HEAD)
        text(s, lab, x + 1.2, y + 0.02, 2.45, 0.45, 10, MUTED)
        rect(s, x + 0.25, y + 0.52, 3.35, 0.16, "E7E2F7", r=0.08)
        rect(s, x + 0.25, y + 0.52, 3.35 * pct / 100, 0.16, c, r=0.08)
    text(s, "Tests", x + 0.25, 4.75, 3.4, 0.3, 13, INK, True)
    for i, (v, lab, c) in enumerate([("585", "app tests", VIOLET), ("100", "brain tests", CORAL), ("33/33", "LLM red-team cases", TEAL), ("6", "end-to-end agent gates pass", AMBER)]):
        xx = x + 0.25 + (i % 2) * 1.75
        yy = 5.1 + (i // 2) * 0.85
        rect(s, xx, yy, 1.65, 0.75, "F7F4FF", r=0.08)
        rect(s, xx, yy, 0.07, 0.75, c, r=0)
        text(s, v, xx + 0.17, yy + 0.04, 1.4, 0.35, 17, c if c != AMBER else ORANGE, True, font=HEAD)
        text(s, lab, xx + 0.17, yy + 0.42, 1.45, 0.3, 9.5, MUTED)
    # scalability
    x = 8.8
    text(s, "Planning number, an assumption:", x + 0.25, 2.3, 3.4, 0.3, 13, INK, True)
    text(s, "2.4 lakh", x + 0.25, 2.65, 2.0, 0.5, 26, VIOLET, True, font=HEAD)
    text(s, "reports a year if 10% of 2025's 24 lakh complainants used Turant (about 660 a day). Not a forecast; no uptake observed yet.",
         x + 0.25, 3.25, 3.4, 0.8, 10.5, MUTED)
    text(s, "Planned adoption routes", x + 0.25, 4.15, 3.4, 0.3, 13, INK, True)
    for i, (t, c) in enumerate([("Link by SMS / WhatsApp after a 1930 call", CORAL), ("Bank fraud pages", TEAL),
                                ("QR posters in branches and police stations", AMBER), ("Senior, RWA and NSS community groups", BLUE)]):
        y = 4.55 + i * 0.5
        oval(s, x + 0.27, y + 0.1, 0.18, c)
        text(s, t, x + 0.6, y, 3.05, 0.45, 11, INK, anchor=MSO_ANCHOR.MIDDLE)
    text(s, "Web, installed app and Android wrapper share one codebase.", x + 0.25, 6.4, 3.4, 0.3, 10, MUTED, italic=True)
    footer(s, 6, False)
    notes(s, "Impact: Rs 22,495 crore reported lost across about 24 lakh complaints in 2025. Seniors were about 4% of complaints but "
             "about 18% of the money. These are the stakes, not a measured Turant result: no fraud reduction is claimed. "
             "Feasibility, with the honest numbers: on our frozen third blind set of 42 new sentences in seven languages, with "
             "synthetic voices and 174 in-page runs, 72% of runs got every field right with nothing extra. Server Whisper large-v3 "
             "scored 65% on its separate 174 runs. We have 585 app tests, 100 brain tests, 33 of 33 LLM red-team cases and six "
             "end-to-end agent gates passing, all on simulators. Scalability: the planning number of 2.4 lakh reports a year assumes "
             "10% of 2025's 24 lakh complainants use Turant; it is an assumption, not a forecast. The adoption routes are planned, "
             "not signed: no distribution partner and no measured adoption yet.")
    return s


# ---------------------------------------------------------------- slide 7
def s7(prs):
    s = new(prs, True)
    header(s, "What can go wrong, and what still works", "7. Risks & Fallbacks", True)
    rows = [("Assistant drops or the server is unreachable", "The guided flow continues after the app has loaded; the case stays on the phone.", CORAL),
            ("Speech recognition fails or mishears", "Type or tap instead. Every extracted fact is read back and can be corrected before a letter is written.", AMBER),
            ("Dialer or an agent is unavailable", "Read the block script and dial manually; copy or share the letter yourself.", TEAL),
            ("Manipulation, scams or prompt injection", "OTP and PIN never go into chat; replies that ask for them are replaced. 33 of 33 red-team cases pass.", BLUE),
            ("Agent acts when it should not", "Nothing runs without the person's tap; the person does the OTP, captcha and final submit.", VIOLET)]
    for i, (r, f, c) in enumerate(rows):
        y = 1.6 + i * 0.86
        rect(s, 0.7, y, 7.6, 0.76, DARK2, r=0.1)
        rect(s, 0.7, y, 0.09, 0.76, c, r=0)
        text(s, r, 0.98, y + 0.06, 2.55, 0.64, 12, WHITE, True, anchor=MSO_ANCHOR.MIDDLE)
        text(s, f, 3.65, y + 0.06, 4.55, 0.64, 11, SOFT, anchor=MSO_ANCHOR.MIDDLE)
    text(s, "RISK", 0.98, 1.38, 1.0, 0.2, 9.5, CORAL, True, spc=200)
    text(s, "FALLBACK", 3.65, 1.38, 1.5, 0.2, 9.5, TEAL, True, spc=200)
    rect(s, 8.7, 1.6, 4.0, 4.2, P_AMBER, r=0.14)
    rect(s, 8.7, 1.6, 4.0, 0.09, AMBER, r=0)
    text(s, "Honest limits", 8.95, 1.82, 3.5, 0.35, 18, "7A4B00", True, font=HEAD)
    lim = ["The four agents are proven on simulators (practice portal, local outbox, bank-phone simulator), not on real banks or the real portal.",
           "Real noisy callers are not tested yet; the blind speech test used synthetic voices.",
           "If a link host is spoken only in the first sentence, it can be missed."]
    for i, t in enumerate(lim):
        y = 2.35 + i * 1.12
        oval(s, 8.95, y + 0.06, 0.16, ORANGE)
        text(s, t, 9.25, y, 3.3, 1.05, 11.5, "4A3200", ls=1.03)
    rect(s, 0.7, 6.1, 12.0, 0.7, DARK2, r=0.12)
    text(s, "Next to measure: accuracy across phones and accents, cost per completed case, time until the bank responds.", 0.95, 6.1, 11.5, 0.7, 13, WHITE, True, anchor=MSO_ANCHOR.MIDDLE)
    footer(s, 7, True)
    notes(s, "The guided path can continue after the app has loaded even if the assistant drops. If speech recognition fails, typing and "
             "tapping are the immediate alternatives. If an amount or debit is ambiguous, ask the person to review it; a wrong detail is "
             "corrected and the draft reopened. If the dialer fails, read the script and dial manually. If automated delivery is "
             "unavailable, the user can copy the letter or share the reviewed letter themselves. Keep OTP and PIN out of chat; the "
             "person handles any login challenge on the official channel. Honest limits to say out loud: email uses a local outbox, "
             "automated calls use an IVR simulator and the practice portal stops at preview, so the agents are proven on simulators, "
             "not on real banks or the real portal. Real noisy callers are not yet tested. A link host that appears only in the first "
             "sentence can be missed. Still to measure: accuracy across phones and accents, cost per completed case, and time until "
             "the bank responds.")
    return s


# ---------------------------------------------------------------- slide 8
def s8(prs):
    s = new(prs, False)
    header(s, "What is built today, and what comes next", "8. Prototype & Future Roadmap", False)
    rect(s, 0.7, 1.6, 4.5, 5.3, WHITE, line="E7E2F7", r=0.14)
    text(s, "Prototype (built)", 0.95, 1.72, 4.0, 0.4, 18, INK, True, font=HEAD)
    pic(s, IMG / "qr.png", 0.95, 2.25, 1.75, 1.75, "QR code that opens turant-app.vercel.app/report")
    text(s, "Scan to try the live app", 2.9, 2.3, 2.2, 0.3, 12, VIOLET, True)
    text(s, "turant-app.vercel.app/report", 2.9, 2.65, 2.2, 0.5, 11, INK)
    text(s, "Voice or typing; Hindi, Hinglish, English.", 2.9, 3.2, 2.2, 0.6, 10.5, MUTED)
    text(s, "Live web app and installed app\nAndroid app: native wrapper of the same app\nBlock now, letters, four reviewable agents\n585 app tests, 100 brain tests",
         0.95, 4.2, 4.1, 1.2, 11.5, INK, ls=1.08)
    rect(s, 0.95, 5.5, 4.0, 1.25, P_AMBER, r=0.1)
    rect(s, 0.95, 5.5, 0.07, 1.25, AMBER, r=0)
    text(s, "Honest limits", 1.15, 5.57, 3.7, 0.25, 12, "7A4B00", True)
    text(s, "Agents proven on simulators, not real banks or the real portal. Real noisy callers not yet tested.", 1.15, 5.85, 3.7, 0.85, 10.5, "4A3200")
    pic(s, IMG / "road.png", 5.5, 1.6, 7.2, 4.4, "Illustration: a road through hills to a golden shield, with four pins")
    pins = [("NOW", "Live web app and Android wrapper, tested on simulators", 6.95, 5.0, 2.55, TEAL),
            ("NEXT", "Supervised trial: 30 to 50 people via a district cyber cell or 1930 centre", 5.65, 1.75, 2.9, CORAL),
            ("THEN", "Play Store release; Gmail and carrier approvals", 9.0, 1.75, 2.7, VIOLET),
            ("GOAL", "Report within 1 hour; UTR in 70%+; 80%+ finish (over 60)", 9.6, 4.6, 3.0, AMBER)]
    for lab, t, x, y, w, c in pins:
        rect(s, x, y, w, 0.95, WHITE, line=c, r=0.1)
        text(s, lab, x + 0.12, y + 0.07, 1.0, 0.22, 10, c if c != AMBER else ORANGE, True, spc=200)
        text(s, t, x + 0.12, y + 0.32, w - 0.24, 0.6, 10.5, INK)
    rect(s, 5.5, 6.15, 7.2, 0.75, DARK, r=0.12)
    text(s, "Team  Shubh Saxena (Team Leader)  ·  Sugandhi Agrawal", 5.72, 6.2, 6.8, 0.3, 11.5, AMBER, True)
    text(s, "Say what happened. We do the rest.", 5.72, 6.5, 6.8, 0.3, 13, "2DD4BF", italic=True, font=HEAD)
    footer(s, 8, False)
    notes(s, "Ask for an introduction to a district cyber cell or a 1930 supervisor who can host an opt-in, supervised trial, and to a "
             "bank dispute mentor. The proposed first 90 days: weeks 1 to 4, try the flow on real phones with seniors; weeks 3 to 8, "
             "run supervised reports if a local partner agrees; weeks 6 to 12, review completion, missing references and time to a "
             "checked report. The trial would be 30 to 50 participants. Longer-term evaluation targets from the plan, not observed "
             "results: report complete within one hour of the fraud, UTR captured in 70%+ of reports, 40%+ in a language other than "
             "English, 80%+ completion for users over 60. Play Store release and Gmail and carrier approvals are future dependencies. "
             "What exists today is live at turant-app.vercel.app/report (scan the QR) and as a native Android wrapper of the same app. "
             "Repeat the honest limits: agents proven on simulators, real noisy callers not tested. End on the introduction request "
             "and leave this slide on screen.")
    return s


prs = Presentation()
prs.slide_width = Inches(W); prs.slide_height = Inches(H)
prs.core_properties.title = "Turant | India Runs on Voice finale"
prs.core_properties.author = "Turant team"
for f in (s1, s2, s3, s4, s5, s6, s7, s8):
    f(prs)
OUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(OUT)
print("saved", OUT)
