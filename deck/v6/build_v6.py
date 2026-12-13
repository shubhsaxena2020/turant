"""Turant finale deck v6, built in the layout/visual style of the TrustShield Tech Expo reference deck."""
from pathlib import Path
from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

ROOT = Path(r"C:\Users\shubh\Projects\bfb-round4\deck\v6")
IMG = ROOT / "img"
OUT = Path(r"C:\Users\shubh\Desktop\Turant-finale\Turant-finale-v6.pptx")
W, H = 13.333, 7.5
N = 9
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
    text(s, f"Turant | India Runs on Voice finale | {n} / {N}", 7.2, 7.12, 5.45, 0.22, 10,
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
    text(s, "Scaler x Wispr | India Runs on Voice | Finale, 13 Dec 2026", 0.7, 5.85, 6.2, 0.3, 13, WHITE, True)
    text(s, "Domain: Voice AI for fraud response in India", 0.7, 6.2, 6.2, 0.3, 12, SOFT)
    rect(s, 10.55, 4.65, 2.25, 2.35, WHITE, r=0.15)
    pic(s, IMG / "qr.png", 10.7, 4.77, 1.95, 1.95, "QR code that opens turant-app.vercel.app/report")
    text(s, "Scan to try it live", 10.55, 6.68, 2.25, 0.28, 11, DARK, True, PP_ALIGN.CENTER)
    notes(s, "Imagine your mother sees a debit she did not make. With Turant she says what happened, in her own words and "
             "language. Turant pulls out the facts, tells her to block now, and writes the bank letter and the cybercrime complaint. "
             "Four agents can then act, but only after her tap. It is live at turant-app.vercel.app; the QR opens it. "
             "Team: Shubh Saxena (Team Leader) and Sugandhi Agrawal.")
    return s


# ---------------------------------------------------------------- slide 2
def s2(prs):
    s = new(prs, False)
    header(s, "Most victims wait, and the money moves", "2. Problem Statement & Target Users", False)
    stats = [("Rs 22,495 cr", "lost in 2025 (MHA / NCRP); about Rs 93,600 per complaint (our own division)", BLUE, P_BLUE),
             ("24 lakh", "financial-fraud complaints in 2025, about 6,580 a day (MHA / NCRP)", CORAL, P_CORAL),
             ("~18%", "of the money lost was seniors' (about 4% of complaints)", VIOLET, P_VIOLET),
             ("51%", "of surveyed families hit by UPI fraud filed no complaint (LocalCircles, Jun 2025)", TEAL, P_TEAL)]
    for i, (big, cap, c, pc) in enumerate(stats):
        y = 1.62 + i * 0.8
        rect(s, 0.7, y, 5.75, 0.7, pc, r=0.1)
        rect(s, 0.7, y, 0.09, 0.7, c, r=0)
        text(s, big, 0.95, y, 2.1, 0.7, 24, c, True, anchor=MSO_ANCHOR.MIDDLE, font=HEAD)
        text(s, cap, 3.1, y, 3.25, 0.7, 12, INK, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, 0.7, 4.95, 5.75, 1.3, WHITE, line="E7E2F7", r=0.12)
    rect(s, 0.7, 4.95, 0.09, 1.3, AMBER, r=0)
    text(s, "Problem statement", 1.0, 5.03, 5.2, 0.3, 15, INK, True, font=HEAD)
    text(s, "In the first hour the person is panicking, does not know the bank helpline, 1930 or the cybercrime portal, "
            "and cannot type a 200-word complaint in English. Most wait for a relative; by then the money has moved.",
         1.0, 5.38, 5.25, 0.85, 12, MUTED, ls=1.03)
    rect(s, 0.7, 6.35, 5.75, 0.58, P_AMBER, r=0.1)
    rect(s, 0.7, 6.35, 0.09, 0.58, ORANGE, r=0)
    text(s, "Evidence so far: public data only. Not known yet: our own user interviews (planned for the pilot).",
         1.0, 6.35, 5.35, 0.58, 11.5, "4A3200", True, anchor=MSO_ANCHOR.MIDDLE)
    pers = [("p1", "Senior citizens", CORAL), ("p2", "Shopkeepers on UPI", AMBER),
            ("p3", "Students & first earners", TEAL), ("p4", "Family helping a parent", BLUE)]
    for i, (k, lab, c) in enumerate(pers):
        x = 6.85 + (i % 2) * 3.0
        y = 1.62 + (i // 2) * 2.3
        pic(s, IMG / f"{k}.png", x, y, 2.85, 2.15, f"Illustration: {lab}", fy=0.15)
        rect(s, x, y, 2.85, 2.15, "FFFFFF", line=c, r=0).fill.background()
        rect(s, x + 0.12, y + 1.68, 2.61, 0.34, DARK, r=0.17)
        text(s, lab, x + 0.12, y + 1.68, 2.61, 0.34, 11, WHITE, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE)
    text(s, "Target users", 6.85, 6.13, 5.9, 0.3, 14, VIOLET, True, font=HEAD)
    text(s, "People who describe a fraud better aloud than in a form: older and Hindi / regional-language users, UPI "
            "shopkeepers, students, helping relatives. Market: about 24 lakh complainants a year (planning number, slide 7).",
         6.85, 6.43, 5.85, 0.6, 11, MUTED)
    footer(s, 2, False)
    notes(s, "Our first user is an older UPI user who spots a debit they do not recognise and can explain it in Hindi or Hinglish. "
             "Nationally, 2025 saw about 24 lakh financial-fraud complaints and Rs 22,495 crore lost (MHA). Seniors were about 4% of "
             "complaints but about 18% of the money. In a public LocalCircles survey, 51% of families hit by UPI fraud filed no complaint. "
             "Be straight: this is public data, not our interviews. Our own user interviews start with the pilot. "
             "'By then the money has moved' is our framing, not a statistic.")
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
    notes(s, "Four steps. One: the person speaks or types, in Hindi, Hinglish or English. Two: Turant reads back the amount, bank, "
             "time and transaction reference, and the person corrects anything with a tap. Three: Block now shows the bank's official "
             "number with its source and checked date, a script to read, and opens the dial pad with 1930. The person places the call. "
             "Four: Turant writes the bank dispute letter and the cybercrime complaint. These are screenshots of the live app, "
             "with fictional case data.")
    return s


# ---------------------------------------------------------------- slide 4
def s4(prs):
    s = new(prs, False)
    header(s, "You tap, then it acts. Never before.", "4. Key Features & Innovation", False)
    ag = [("1", "Fill the complaint", "After 'Yes, proceed', fills cybercrime.gov.in on a laptop. It stops for your OTP, captcha and final submit.", CORAL, P_CORAL),
          ("2", "Email the bank", "Drafts the full bank email. You edit it, then tap 'Yes, send' (demo outbox) or open it in your own mail app.", TEAL, P_TEAL),
          ("3", "Call the bank", "Rings the bank's phone menu and waits on hold so you do not have to (simulator in the demo).", BLUE, P_BLUE),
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
    text(s, "Chat now reaches these agents. Each shows what it will do first; nothing runs without your tap.", 0.9, 5.6, 7.4, 0.62, 13, WHITE, True, anchor=MSO_ANCHOR.MIDDLE)
    for i, (t, c) in enumerate([("Own language, by voice", AMBER), ("Facts with source and date", TEAL), ("Corrections flow into every letter", CORAL)]):
        pill(s, t, 0.7 + i * 2.62, 6.4, 2.5, c, DARK if c == AMBER else WHITE, 10.5)
    for x, nm, lab, c in [(9.0, "ph_money", "Where the money went", VIOLET), (11.2, "ph_email", "Bank letter, reviewed", TEAL)]:
        pill(s, lab, x - 0.05, 1.55, 2.0, c, WHITE, 10.5)
        phone(s, nm, x, 2.05, 1.9, f"Turant app screenshot: {lab}")
    text(s, "Android app: Call 1930 opens the dial pad with 1930 filled in. Demo uses a practice portal, demo outbox and bank-phone simulator.", 8.95, 6.0, 3.9, 0.8, 10.5, MUTED, italic=True)
    footer(s, 4, False)
    notes(s, "Chat now reaches four agents. One: after 'Yes, proceed' the portal agent fills cybercrime.gov.in on a laptop and stops "
             "for the person's OTP, captcha and final submit. Two: it drafts the full bank email; the person edits it, then taps 'Yes, send' "
             "to the demo outbox or opens it in their own mail app. Three: it can call the bank's phone menu and wait on hold. "
             "Four: it traces the fraudster's UPI handle or link from public records. Nothing acts without the tap. Be honest: "
             "the demo uses a practice portal, a demo outbox and a phone simulator. On Android, Call 1930 opens the dial pad with 1930 filled in.")
    return s


# ---------------------------------------------------------------- slide 5 (new): competition
def s5c(prs):
    s = new(prs, False)
    header(s, "Habits and portals, not apps", "5. Competition & Why Voice Wins", False)
    text(s, "HOW PEOPLE COPE TODAY", 0.7, 1.5, 4.0, 0.22, 10, MUTED, True, spc=200)
    rows = [("1930 call only", "Busy lines; the operator types the complaint by hand, 16 to 18 minutes (Bihar, May 2026)", CORAL, P_CORAL),
            ("Chatbot (ChatGPT-like)", "Generic advice, can invent numbers, takes no action", AMBER, P_AMBER),
            ("Bank app or phone menu", "Menu maze and hold music; a generic email; built for prevention, not for after the debit", BLUE, P_BLUE)]
    for i, (n, d, c, pc) in enumerate(rows):
        y = 1.82 + i * 0.98
        rect(s, 0.7, y, 7.4, 0.88, pc, r=0.1)
        rect(s, 0.7, y, 0.09, 0.88, c, r=0)
        text(s, n, 0.98, y, 2.5, 0.88, 13, INK, True, anchor=MSO_ANCHOR.MIDDLE, font=HEAD)
        text(s, d, 3.6, y, 4.4, 0.88, 11.5, MUTED, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, 0.7, 4.8, 7.4, 1.0, VIOLET, r=0.12)
    text(s, "Turant", 0.98, 4.8, 2.3, 1.0, 20, WHITE, True, anchor=MSO_ANCHOR.MIDDLE, font=HEAD)
    text(s, "Speak once, in your language. One spoken account gives a checked bank number, a 1930 script and letters; agents act only after your tap.",
         3.3, 4.8, 4.7, 1.0, 12, WHITE, True, anchor=MSO_ANCHOR.MIDDLE)
    rect(s, 0.7, 5.95, 7.4, 0.95, "FFFFFF", line="E7E2F7", r=0.1)
    text(s, "WHY VOICE", 0.95, 6.03, 3.0, 0.22, 10, VIOLET, True, spc=200)
    text(s, "In panic people can talk but cannot fill forms. 870 of 886 million Indian internet users use Indian languages (IAMAI-Kantar 2024).",
         0.95, 6.27, 7.0, 0.6, 11.5, INK)
    cards = [("HARD TO COPY", TEAL, P_TEAL, 1.5, 2.45,
              "Trust: nothing acts without the tap. Official sources with checked dates. Distribution through banks, cyber cells and NGOs is a plan; no partner is signed."),
             ("ADOPTION ESTIMATE (ASSUMPTION)", ORANGE, P_AMBER, 4.15, 2.75,
              "Pilot: 30 to 50 supervised reports, if a cyber cell helps recruit them. Planning number: 2.4 lakh reports a year if 10% of 2025's 24 lakh complainants use it. No uptake observed yet.")]
    for lab, c, pc, y, h, body in cards:
        rect(s, 8.5, y, 4.2, h, pc, r=0.12)
        rect(s, 8.5, y, 4.2, 0.09, c, r=0)
        text(s, lab, 8.75, y + 0.2, 3.8, 0.25, 10.5, c if c != ORANGE else "7A4B00", True, spc=150)
        text(s, body, 8.75, y + 0.55, 3.75, h - 0.65, 14, INK, ls=1.05)
    footer(s, 5, False)
    notes(s, "Today people use the 1930 call alone, a chatbot, or the bank's app or phone menu. Each solves one piece: busy lines and "
             "hand-typed complaints, generic advice that can invent numbers, or prevention rather than recovery. Voice is better "
             "because a panicking person can talk but cannot fill an English form. What is hard to copy is trust: nothing acts "
             "without the tap, and every number has a source and a checked date. Distribution through banks, cyber cells and "
             "NGOs is a plan; no partner is signed. Adoption: a 30 to 50 person pilot if a cyber cell helps; 2.4 lakh a year is an "
             "assumption, not a forecast.")
    return s


# ---------------------------------------------------------------- slide 6: tech
def s6(prs):
    s = new(prs, True)
    header(s, "From a spoken sentence to a safe action", "6. Technology Stack & Architecture", True)
    steps = [("1", "Speak", "Web app, installed PWA or Android wrapper", CORAL),
             ("2", "Transcribe", "Whisper large-v3-turbo on our Intel Arc GPU server", AMBER),
             ("3", "Extract", "Our rules pull amount, bank, time, UTR", TEAL),
             ("4", "Converse", "Claude via 9Router; reaches the agents", BLUE),
             ("5", "Case", "IndexedDB on the phone; Postgres accounts", VIOLET),
             ("6", "Act", "Four agents, only after the tap", ORANGE)]
    x0, dx = 1.3, 2.15
    hline(s, x0 + 0.3, x0 + 5 * dx - 0.3, 2.07, "4A3F9A", 2)
    for i, (n, t, d, c) in enumerate(steps):
        cx = x0 + i * dx
        oval(s, cx - 0.35, 1.72, 0.7, c)
        text(s, n, cx - 0.35, 1.72, 0.7, 0.7, 20, WHITE, True, PP_ALIGN.CENTER, MSO_ANCHOR.MIDDLE, font=HEAD)
        text(s, t, cx - 1.0, 2.55, 2.0, 0.3, 15, WHITE, True, PP_ALIGN.CENTER, font=HEAD)
        text(s, d, cx - 0.95, 2.88, 1.9, 0.7, 10.5, SOFT, False, PP_ALIGN.CENTER)
    def panel(x, title, items, c):
        y, w, h = 3.75, 4.5, 2.45
        rect(s, x, y, w, h, DARK2, r=0.12)
        rect(s, x, y, w, 0.08, c, r=0)
        text(s, title, x + 0.25, y + 0.2, w - 0.5, 0.25, 11, c, True, spc=200)
        for i, it in enumerate(items):
            yy = y + 0.6 + i * 0.35
            oval(s, x + 0.27, yy + 0.07, 0.13, c)
            text(s, it, x + 0.52, yy, w - 0.7, 0.32, 11, WHITE, anchor=MSO_ANCHOR.MIDDLE)
    panel(0.7, "WE BUILT",
          ["Fact extractor in 7 languages, with read-back",
           "Block now, bank numbers with source and date",
           "Case store, letters, corrections in every letter",
           "Four agents with the tap-to-confirm gate",
           "Guards, test harness, team-only admin console"], CORAL)
    panel(5.35, "WE USE (APIs AND MODELS)",
          ["Whisper large-v3-turbo on OpenVINO (our server)",
           "Claude via 9Router for the conversation",
           "Edge neural voices for spoken replies",
           "Gmail, Playwright, Postgres, Vercel, React",
           "Speech backup: in-browser model, then typing"], TEAL)
    pill(s, "Live app screen", 10.1, 3.75, 2.4, TEAL, WHITE, 11)
    phone(s, "ph_chat", 10.7, 4.3, 1.2, "Turant live chat screen")
    rect(s, 0.7, 6.32, 9.15, 0.58, DARK, r=0.12)
    text(s, "By voice end to end: speak, read-back, Block now, dial pad, letters. Hindi, Hinglish, English.",
         0.9, 6.32, 8.8, 0.58, 12, AMBER, True, anchor=MSO_ANCHOR.MIDDLE)
    footer(s, 6, True)
    notes(s, "Left to right. The person speaks. Our own GPU server runs Whisper large-v3-turbo on an Intel Arc GPU; if it is down the "
             "app falls back to an in-browser model, then typing. Our rules, not the AI, extract amount, bank, time and reference, "
             "and read them back. Claude via 9Router handles the conversation and now reaches the four agents. We use APIs for "
             "speech, language, voices and email; we built the extractor, Block now, the case store, letters, the agents with their "
             "confirm gate, the guards and a team-only admin console. Voice suits this user: Hindi and Hinglish in, no form to type. "
             "State plainly: our laptop server hosts the brain and speech.")
    return s


# ---------------------------------------------------------------- slide 7: impact
def s7(prs):
    s = new(prs, False)
    header(s, "Built, tested and honest about accuracy", "7. Impact, Feasibility & Scalability", False)
    cols = [(0.7, "Impact", CORAL), (4.75, "Feasibility", TEAL), (8.8, "Scalability", VIOLET)]
    cw = 3.85
    for x, t, c in cols:
        rect(s, x, 1.6, cw, 5.3, WHITE, line="E7E2F7", r=0.12)
        rect(s, x, 1.6, cw, 0.55, c, r=0.12)
        rect(s, x, 1.85, cw, 0.3, c, r=0)
        text(s, t, x + 0.25, 1.6, cw - 0.5, 0.55, 18, WHITE, True, anchor=MSO_ANCHOR.MIDDLE, font=HEAD)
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
    x = 4.75
    text(s, "Accuracy, stated honestly", x + 0.25, 2.3, 3.4, 0.3, 13, INK, True)
    text(s, "72%", x + 0.25, 2.7, 0.9, 0.35, 20, TEAL, True, font=HEAD)
    text(s, "blind speech runs fully correct (42 sentences, 7 languages, 174 runs)", x + 1.2, 2.72, 2.45, 0.45, 10, MUTED)
    rect(s, x + 0.25, 3.22, 3.35, 0.16, "E7E2F7", r=0.08)
    rect(s, x + 0.25, 3.22, 3.35 * 0.72, 0.16, TEAL, r=0.08)
    rect(s, x + 0.25, 3.6, 3.35, 1.0, P_TEAL, r=0.08)
    text(s, "Our speech server (Whisper large-v3-turbo): clean English test clips came back word for word; only '10,000' was "
            "written in digits. A small test, not a benchmark.", x + 0.38, 3.65, 3.1, 0.9, 10, INK, anchor=MSO_ANCHOR.MIDDLE)
    text(s, "Tests", x + 0.25, 4.75, 3.4, 0.3, 13, INK, True)
    for i, (v, lab, c) in enumerate([("~600", "app tests passing", VIOLET), ("104", "brain tests passing", CORAL), ("33/33", "LLM red-team cases", TEAL), ("6", "agent gates passing", AMBER)]):
        xx = x + 0.25 + (i % 2) * 1.75
        yy = 5.1 + (i // 2) * 0.85
        rect(s, xx, yy, 1.65, 0.75, "F7F4FF", r=0.08)
        rect(s, xx, yy, 0.07, 0.75, c, r=0)
        text(s, v, xx + 0.17, yy + 0.04, 1.4, 0.35, 17, c if c != AMBER else ORANGE, True, font=HEAD)
        text(s, lab, xx + 0.17, yy + 0.42, 1.45, 0.3, 9.5, MUTED)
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
    text(s, "Web, installed app and Android wrapper share one codebase.", x + 0.25, 6.5, 3.4, 0.3, 10, MUTED, italic=True)
    footer(s, 7, False)
    notes(s, "Impact: about 24 lakh complaints and Rs 22,495 crore lost in 2025. Seniors were about 4% of complaints but about 18% of "
             "the money. These are stakes, not a Turant result; we claim no fraud reduction. Feasibility: on a blind set of 42 new "
             "sentences in seven languages with synthetic voices, 72% of runs got every field right. On our speech server, clean "
             "English test clips came back word for word, a small test. About 600 app tests and 104 brain tests pass; the agents "
             "are proven on simulators. Scalability: 2.4 lakh a year is an assumption of 10% of 2025's complainants, not a forecast. "
             "Adoption routes are planned, not signed.")
    return s


# ---------------------------------------------------------------- slide 8: risks
def s8(prs):
    s = new(prs, True)
    header(s, "What can go wrong, and what still works", "8. Risks & Fallbacks", True)
    rows = [("API cost", "Guided flow needs no paid model call; speech runs on our own GPU; spoken voices are free.", CORAL),
            ("Accuracy", "Every fact is read back and can be corrected; rules, not the AI, write the values; or type instead.", AMBER),
            ("Consent", "Nothing acts without the tap; you do OTP, captcha and final submit. Receipt images and SMS need their own consent.", TEAL),
            ("Privacy", "The case stays on the phone. Online, your words reach our AI server. Offline guided flow and in-browser speech avoid it.", BLUE),
            ("Our server is down", "Guided flow on the phone, in-browser speech model, typing. The 1930 dial pad always works.", VIOLET),
            ("Scams and injection", "OTP and PIN never go into chat; replies asking for them are replaced. 33 of 33 red-team cases pass.", ORANGE)]
    for i, (r, f, c) in enumerate(rows):
        y = 1.78 + i * 0.7
        rect(s, 0.7, y, 7.7, 0.62, DARK2, r=0.1)
        rect(s, 0.7, y, 0.09, 0.62, c, r=0)
        text(s, r, 0.98, y, 1.75, 0.62, 12.5, WHITE, True, anchor=MSO_ANCHOR.MIDDLE)
        text(s, f, 2.75, y, 5.55, 0.62, 11, SOFT, anchor=MSO_ANCHOR.MIDDLE)
    text(s, "RISK", 0.98, 1.52, 1.0, 0.2, 9.5, CORAL, True, spc=200)
    text(s, "FALLBACK", 2.75, 1.52, 1.5, 0.2, 9.5, TEAL, True, spc=200)
    rect(s, 8.7, 1.6, 4.0, 4.4, P_AMBER, r=0.14)
    rect(s, 8.7, 1.6, 4.0, 0.09, AMBER, r=0)
    text(s, "Honest limits", 8.95, 1.82, 3.5, 0.35, 18, "7A4B00", True, font=HEAD)
    lim = ["The agents are proven on simulators (practice portal, demo outbox, bank-phone simulator), not on real banks.",
           "Real noisy callers are not tested; the blind speech test used synthetic voices.",
           "No formal privacy or legal review yet. Gmail and carrier approvals are pending."]
    for i, t in enumerate(lim):
        y = 2.35 + i * 1.2
        oval(s, 8.95, y + 0.06, 0.16, ORANGE)
        text(s, t, 9.25, y, 3.3, 1.1, 11.5, "4A3200", ls=1.03)
    rect(s, 0.7, 6.15, 12.0, 0.75, DARK2, r=0.12)
    rect(s, 0.7, 6.15, 0.09, 0.75, AMBER, r=0)
    text(s, "What we don't know yet: our own user interviews (planned for the pilot); accuracy on real phones and accents; "
            "cost per completed case; whether banks act faster on our letters.",
         0.98, 6.15, 11.55, 0.75, 12.5, WHITE, True, anchor=MSO_ANCHOR.MIDDLE)
    footer(s, 8, True)
    notes(s, "Six risks, each with a fallback. Cost: the guided flow needs no paid model call and speech runs on our own GPU; "
             "cost per completed case is not measured. Accuracy: every fact is read back and editable, and our rules write the values. "
             "Consent: nothing acts without the tap, and we never ask for an OTP. Privacy: the case stays on the phone, but online "
             "your words reach our AI server; no legal review yet. If our server is down, the guided flow, in-browser speech and typing "
             "still work. What we don't know yet: user interviews, real-phone accuracy, cost per case, whether banks act faster.")
    return s


# ---------------------------------------------------------------- slide 9: roadmap
def s9(prs):
    s = new(prs, False)
    header(s, "What is built today, and what comes next", "9. Prototype & Future Roadmap", False)
    rect(s, 0.7, 1.6, 4.5, 5.3, WHITE, line="E7E2F7", r=0.14)
    text(s, "Prototype (built)", 0.95, 1.72, 4.0, 0.4, 18, INK, True, font=HEAD)
    pic(s, IMG / "qr.png", 0.95, 2.25, 1.75, 1.75, "QR code that opens turant-app.vercel.app/report")
    text(s, "Scan to try the live app", 2.9, 2.3, 2.2, 0.3, 12, VIOLET, True)
    text(s, "turant-app.vercel.app/report", 2.9, 2.65, 2.2, 0.5, 11, INK)
    text(s, "Voice or typing; Hindi, Hinglish, English.", 2.9, 3.2, 2.2, 0.6, 10.5, MUTED)
    text(s, "Live web app and installed app\nAndroid: Call 1930 opens the dial pad\nChat reaches the four agents\n~600 app tests, 104 brain tests",
         0.95, 4.2, 4.1, 1.2, 11.5, INK, ls=1.08)
    rect(s, 0.95, 5.5, 4.0, 1.25, P_AMBER, r=0.1)
    rect(s, 0.95, 5.5, 0.07, 1.25, AMBER, r=0)
    text(s, "Honest limits", 1.15, 5.57, 3.7, 0.25, 12, "7A4B00", True)
    text(s, "Agents proven on simulators, not real banks. Real noisy callers not yet tested. Admin console is team-only.", 1.15, 5.85, 3.7, 0.85, 10.5, "4A3200")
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
    text(s, "Team  Shubh Saxena (Team Leader) | Sugandhi Agrawal", 5.72, 6.2, 6.8, 0.3, 11.5, AMBER, True)
    text(s, "Say what happened. We do the rest.", 5.72, 6.5, 6.8, 0.3, 13, "2DD4BF", italic=True, font=HEAD)
    footer(s, 9, False)
    notes(s, "What exists today is live at turant-app.vercel.app/report; scan the QR. The Android app is a native wrapper, and Call 1930 "
             "opens the dial pad with 1930 filled in. Next: a supervised 30 to 50 person trial with a district cyber cell or a 1930 "
             "centre, then the Play Store and Gmail and carrier approvals. The goals are targets, not results: report within one hour, "
             "UTR in 70% of reports, 80% completion for users over 60. Our ask: an introduction to a cyber cell or 1930 supervisor, "
             "and a bank dispute mentor. Repeat the limits: agents proven on simulators.")
    return s


prs = Presentation()
prs.slide_width = Inches(W); prs.slide_height = Inches(H)
prs.core_properties.title = "Turant | India Runs on Voice finale"
prs.core_properties.author = "Turant team"
for f in (s1, s2, s3, s4, s5c, s6, s7, s8, s9):
    f(prs)
OUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(OUT)
print("saved", OUT)
