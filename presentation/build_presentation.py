# -*- coding: utf-8 -*-
"""
Builds the Dã́ngme Kãnélɔ project presentation (PPTX).
Run:  py build_presentation.py
Out:  Dangme_Platform_Presentation.pptx
"""

import glob
import os

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Inches, Pt

# ---------------------------------------------------------------- palette ---
DEEP = RGBColor(0x0B, 0x3D, 0x2E)      # deep kente green
DEEP2 = RGBColor(0x0F, 0x50, 0x3C)     # lighter panel green
GOLD = RGBColor(0xC9, 0xA2, 0x27)      # gold accent
CREAM = RGBColor(0xFA, 0xF6, 0xEE)     # warm paper
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
INK = RGBColor(0x22, 0x1F, 0x1A)       # body text
GRAY = RGBColor(0x5B, 0x56, 0x4E)      # secondary text
RED = RGBColor(0x9B, 0x2C, 0x22)       # sparing accent
LIGHTGOLD = RGBColor(0xF3, 0xE8, 0xCB)

HEAD_FONT = "Cambria"
BODY_FONT = "Calibri"
DIALECT_FONT = "Times New Roman"       # project rule: print-standard serif for Dangme

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO = os.path.join(ROOT, "Logo.jpg")
IMG_DIR = os.path.join(ROOT, "static", "game_images", "NOUNS CATEGORIZED")

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]

SLIDE_W = 13.333
SLIDE_H = 7.5


# ---------------------------------------------------------------- helpers ---
def slide():
    return prs.slides.add_slide(BLANK)


def rect(s, x, y, w, h, fill, line=None, shape=MSO_SHAPE.RECTANGLE):
    sh = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    sh.shadow.inherit = False
    if fill is None:
        sh.fill.background()
    else:
        sh.fill.solid()
        sh.fill.fore_color.rgb = fill
    if line is None:
        sh.line.fill.background()
    else:
        sh.line.color.rgb = line
        sh.line.width = Pt(1)
    return sh


def textbox(s, x, y, w, h, anchor=MSO_ANCHOR.TOP):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    return tf


def para(tf, runs, size=16, color=INK, bold=False, italic=False, font=BODY_FONT,
         align=PP_ALIGN.LEFT, space_after=8, space_before=0, first=False,
         line_spacing=None):
    """runs: str  OR  list of (text, {overrides}) tuples."""
    p = tf.paragraphs[0] if (first and not tf.paragraphs[0].runs) else tf.add_paragraph()
    p.alignment = align
    p.space_after = Pt(space_after)
    p.space_before = Pt(space_before)
    if line_spacing:
        p.line_spacing = line_spacing
    if isinstance(runs, str):
        runs = [(runs, {})]
    for text, ov in runs:
        r = p.add_run()
        r.text = text
        f = r.font
        f.size = Pt(ov.get("size", size))
        f.bold = ov.get("bold", bold)
        f.italic = ov.get("italic", italic)
        f.name = ov.get("font", font)
        f.color.rgb = ov.get("color", color)
    return p


def bullets(tf, items, size=15.5, color=INK, gap=9, bullet_color=GOLD,
            line_spacing=1.0, first=True):
    """items: list of str  OR  (lead, rest) tuples where lead is bolded."""
    for i, item in enumerate(items):
        if isinstance(item, tuple):
            runs = [("▪  ", {"color": bullet_color, "bold": True}),
                    (item[0], {"bold": True}), (item[1], {})]
        else:
            runs = [("▪  ", {"color": bullet_color, "bold": True}), (item, {})]
        para(tf, runs, size=size, color=color, space_after=gap,
             line_spacing=line_spacing, first=(first and i == 0))


def page_bg(s, color=CREAM):
    rect(s, 0, 0, SLIDE_W, SLIDE_H, color)


def header(s, kicker, title, dark=False):
    """Standard content-slide header: kicker, title, gold rule."""
    fg = WHITE if dark else DEEP
    tf = textbox(s, 0.75, 0.42, 11.8, 0.35)
    para(tf, kicker.upper(), size=12, color=GOLD, bold=True, font=BODY_FONT,
         first=True, space_after=0)
    tf2 = textbox(s, 0.75, 0.72, 11.8, 0.75)
    para(tf2, title, size=30, color=fg, bold=True, font=HEAD_FONT, first=True,
         space_after=0)
    rect(s, 0.78, 1.52, 1.6, 0.06, GOLD)


def footer(s, n, note="Dã́ngme Kãnélɔ  ·  Digital Dangme Language Platform"):
    rect(s, 0, 7.18, SLIDE_W, 0.32, DEEP)
    tf = textbox(s, 0.75, 7.19, 9.5, 0.3, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, note, size=10, color=CREAM, first=True, space_after=0)
    tf2 = textbox(s, 12.0, 7.19, 0.9, 0.3, anchor=MSO_ANCHOR.MIDDLE)
    para(tf2, str(n), size=10, color=GOLD, bold=True, first=True,
         align=PP_ALIGN.RIGHT, space_after=0)


def card(s, x, y, w, h, title, body_items, fill=WHITE, title_color=DEEP,
         body_size=13.5, title_size=16, accent=GOLD):
    rect(s, x, y, w, h, fill, line=RGBColor(0xE3, 0xDA, 0xC6))
    rect(s, x, y, w, 0.09, accent)
    tf = textbox(s, x + 0.28, y + 0.22, w - 0.5, h - 0.4)
    para(tf, title, size=title_size, color=title_color, bold=True, font=HEAD_FONT,
         first=True, space_after=7)
    bullets(tf, body_items, size=body_size, gap=6)


def stat(s, x, y, w, h, number, label, fill=DEEP, num_color=GOLD,
         label_color=CREAM, num_size=34, label_size=12.5):
    rect(s, x, y, w, h, fill)
    tf = textbox(s, x + 0.15, y + 0.18, w - 0.3, h - 0.3, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, number, size=num_size, color=num_color, bold=True, font=HEAD_FONT,
         align=PP_ALIGN.CENTER, first=True, space_after=3)
    para(tf, label.upper(), size=label_size, color=label_color, bold=True,
         align=PP_ALIGN.CENTER, space_after=0)


def table(s, x, y, w, rows, col_widths=None, header_fill=DEEP, font_size=13,
          row_h=0.36):
    n_rows = len(rows)
    n_cols = len(rows[0])
    shape = s.shapes.add_table(n_rows, n_cols, Inches(x), Inches(y), Inches(w),
                               Inches(row_h * n_rows))
    tbl = shape.table
    if col_widths:
        total = sum(col_widths)
        for i, cw in enumerate(col_widths):
            tbl.columns[i].width = Emu(int(Inches(w) * cw / total))
    for r_i, row in enumerate(rows):
        for c_i, cell_text in enumerate(row):
            cell = tbl.cell(r_i, c_i)
            cell.text = ""
            cell.margin_left = Inches(0.1)
            cell.margin_right = Inches(0.08)
            cell.margin_top = Inches(0.03)
            cell.margin_bottom = Inches(0.03)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            if r_i == 0:
                cell.fill.fore_color.rgb = header_fill
                col, bold = CREAM, True
            else:
                cell.fill.fore_color.rgb = WHITE if r_i % 2 else RGBColor(0xF2, 0xEC, 0xDD)
                col, bold = INK, False
            p = cell.text_frame.paragraphs[0]
            r = p.add_run()
            r.text = str(cell_text)
            r.font.size = Pt(font_size)
            r.font.bold = bold
            r.font.color.rgb = col
            r.font.name = BODY_FONT
    return tbl


def arrow(s, x, y, w=0.5, h=0.3, color=GOLD):
    rect(s, x, y, w, h, color, shape=MSO_SHAPE.RIGHT_ARROW)


def pick_images():
    """Pick a few labelled noun photos for the culture slide."""
    wanted = ["*chameleon*", "*tortoise*"]
    found = []
    for pat in wanted:
        hits = glob.glob(os.path.join(IMG_DIR, "**", pat + ".jpg"), recursive=True)
        if hits:
            found.append(hits[0])
    birds = sorted(glob.glob(os.path.join(IMG_DIR, "birds", "*.jpg")))
    if birds:
        found.append(birds[len(birds) // 2])
    return found[:3]


# ================================================================ SLIDE 1 ===
def slide_title():
    s = slide()
    page_bg(s, DEEP)
    rect(s, 0, 0, 0.35, SLIDE_H, GOLD)
    # subtle band
    rect(s, 0, 6.6, SLIDE_W, 0.06, GOLD)
    tf = textbox(s, 1.0, 1.15, 8.6, 0.4)
    para(tf, "DIGITAL LANGUAGE PRESERVATION  ·  LOW-RESOURCE NLP  ·  GHANA",
         size=13, color=GOLD, bold=True, first=True, space_after=0)
    tf = textbox(s, 1.0, 1.7, 9.2, 1.7)
    para(tf, "Dã́ngme Kãnélɔ", size=58, color=WHITE, bold=True, font=HEAD_FONT,
         first=True, space_after=6)
    para(tf, "A Digital Platform for the Dangme Language of Ghana",
         size=24, color=LIGHTGOLD, font=HEAD_FONT, italic=True, space_after=0)
    rect(s, 1.03, 3.85, 2.2, 0.07, GOLD)
    tf = textbox(s, 1.0, 4.15, 9.4, 1.6)
    para(tf, [("Neural Translation", {"bold": True, "color": WHITE}),
              ("   ·   ", {"color": GOLD}),
              ("Text-to-Speech", {"bold": True, "color": WHITE}),
              ("   ·   ", {"color": GOLD}),
              ("Learning Games", {"bold": True, "color": WHITE}),
              ("   ·   ", {"color": GOLD}),
              ("Orature Archive", {"bold": True, "color": WHITE})],
         size=17, first=True, space_after=14)
    para(tf, "Built by and with native speakers of Dangme — free for every learner.",
         size=15.5, color=CREAM, italic=True, space_after=0)
    tf = textbox(s, 1.0, 6.75, 9.5, 0.5, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, "Prepared for the Dangme Research Institution   ·   October 2026",
         size=13, color=CREAM, bold=True, first=True, space_after=0)
    if os.path.exists(LOGO):
        s.shapes.add_picture(LOGO, Inches(10.35), Inches(2.35), height=Inches(2.4))


# ================================================================ SLIDE 2 ===
def slide_agenda(n):
    s = slide()
    page_bg(s)
    header(s, "Presentation outline", "Agenda")
    items = [
        ("01", "The Dangme Language", "Status, phonology & community"),
        ("02", "The Research Problem", "A 1.4-million-speaker language with no digital tools"),
        ("03", "Our Approach", "Four pillars of an integrated platform"),
        ("04", "System Architecture", "Next.js front end · Flask AI backend"),
        ("05", "Neural Machine Translation", "MarianMT fine-tune · BLEU 40.7 · chrF 55.9"),
        ("06", "Text-to-Speech", "999-clip native-speaker corpus"),
        ("07", "Language Data Assets", "Corpora, lexicons, images, orature"),
        ("08", "Learning Environment", "Games, study tools, leaderboard"),
        ("09", "Cultural Documentation", "Orthography, currency, calendar"),
        ("10", "Quality & Research Output", "Verification, contributions, reproducibility"),
        ("11", "Roadmap 2026–2029", "Pilots, corpus growth, neural TTS"),
        ("12", "Collaboration", "How we work with the research institution"),
    ]
    x0, y0 = 0.9, 1.95
    for i, (num, title, sub) in enumerate(items):
        col = i // 6
        row = i % 6
        x = x0 + col * 6.15
        y = y0 + row * 0.84
        rect(s, x, y, 0.62, 0.62, DEEP)
        tfn = textbox(s, x, y, 0.62, 0.62, anchor=MSO_ANCHOR.MIDDLE)
        para(tfn, num, size=15, color=GOLD, bold=True, font=HEAD_FONT,
             align=PP_ALIGN.CENTER, first=True, space_after=0)
        tf = textbox(s, x + 0.8, y - 0.04, 5.2, 0.85)
        para(tf, title, size=15.5, color=DEEP, bold=True, font=HEAD_FONT,
             first=True, space_after=1)
        para(tf, sub, size=11.5, color=GRAY, space_after=0)
    footer(s, n)


# ================================================================ SLIDE 3 ===
def slide_language(n):
    s = slide()
    page_bg(s)
    header(s, "The language", "Dangme — a Kwa language of Ghana")
    bullets(textbox(s, 0.85, 1.85, 7.3, 4.6), [
        ("Identity: ", "Dangme (also Adangme), ISO 639-3 code “dag” — the sister language of Ga in the Ga-Dangme group"),
        ("Speakers: ", "1.4 million+ across the Greater Accra Region — chiefly the Ada and Shai Osudoku districts, plus a growing diaspora"),
        ("Phonology: ", "a rich tone and nasal system — high (á), low (à), level/macron (ā) and nasal vowels (ã, ɛ̃, ɔ̃, ũ)"),
        ("Calendar: ", "a seven-day week rooted in the traditional naming cycle"),
        ("Digital status: ", "classified as low-resource — minimal digitised text and no mainstream language technology"),
    ], size=15.5, gap=12, line_spacing=1.05)
    rect(s, 8.55, 1.85, 4.0, 4.55, DEEP)
    rect(s, 8.55, 1.85, 4.0, 0.09, GOLD)
    tf = textbox(s, 8.85, 2.1, 3.45, 4.1)
    para(tf, "THE LANGUAGE AT A GLANCE", size=11, color=GOLD, bold=True,
         first=True, space_after=12)
    for word, gloss in [
        ("kákē", "one"), ("ényɔ̃", "two"), ("étɛ̃̄", "three"),
        ("nyɔ̃ngmã́", "ten"), ("lafá", "hundred"), ("akpé", "thousand"),
        ("Hɔgba · Hɔɛgbí · Pɛplɛgbi", "days of the week"),
    ]:
        p = para(tf, [(word, {"font": DIALECT_FONT, "color": WHITE, "size": 16,
                              "bold": True}),
                      ("   " + gloss, {"color": LIGHTGOLD, "size": 13,
                                       "italic": True})],
                 size=15, space_after=9)
    footer(s, n)


# ================================================================ SLIDE 4 ===
def slide_problem(n):
    s = slide()
    page_bg(s)
    header(s, "The research problem", "A major language with almost no digital life")
    card(s, 0.85, 1.85, 5.8, 2.2, "Digital absence", [
        "No entry in Google Translate; no mainstream text-to-speech voice",
        "No widely used learning application for Dangme",
        "Very little digitised text — the classic low-resource NLP profile",
    ])
    card(s, 6.95, 1.85, 5.5, 2.2, "Intergenerational shift", [
        "Youth increasingly adopt English and Twi at home and online",
        "Weakening transmission places the language on a documented decline path",
        "Documentation and tooling must accompany preservation efforts now",
    ])
    card(s, 0.85, 4.35, 11.6, 1.95, "Why existing tools fail Dangme", [
        "Mainstream engines are English-centric and tone-blind — they cannot represent or type Dangme diacritics",
        "Off-the-shelf speech models have no Dangme training data; borrowed voices mispronounce tone",
        "Research opportunity: build and evaluate NLP tooling with the community, for the community",
    ], fill=RGBColor(0xF2, 0xEC, 0xDD))
    footer(s, n)


# ================================================================ SLIDE 5 ===
def slide_approach(n):
    s = slide()
    page_bg(s)
    header(s, "Our approach", "One integrated platform, four pillars")
    pillars = [
        ("Translate", "Free EN ⇄ Dangme translation — a fine-tuned neural model fused with a 12,930-entry rule-based dictionary"),
        ("Speak", "Text-to-speech built from 999 native-speaker recordings, with a rule-based number engine"),
        ("Learn", "25+ games, structured study mode, leaderboard and a teacher dashboard"),
        ("Orature", "An archive of folk tales told by a master storyteller, with parallel transcripts"),
    ]
    for i, (title, body) in enumerate(pillars):
        x = 0.85 + i * 3.02
        rect(s, x, 1.9, 2.82, 2.95, WHITE, line=RGBColor(0xE3, 0xDA, 0xC6))
        rect(s, x, 1.9, 2.82, 0.7, DEEP)
        tf = textbox(s, x, 1.9, 2.82, 0.7, anchor=MSO_ANCHOR.MIDDLE)
        para(tf, title, size=18, color=CREAM, bold=True, font=HEAD_FONT,
             align=PP_ALIGN.CENTER, first=True, space_after=0)
        tf = textbox(s, x + 0.22, 2.8, 2.4, 1.9)
        para(tf, body, size=13, color=INK, first=True, space_after=0,
             line_spacing=1.08)
    rect(s, 0.85, 5.3, 11.6, 1.0, DEEP)
    tf = textbox(s, 1.2, 5.37, 11.0, 0.9, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, [("Governing principle:  ", {"bold": True, "color": GOLD}),
              ("built by and with native speakers — elders and teachers review every word, and ",
               {"color": CREAM}),
              ("“the Dangme language belongs to its speakers.”",
               {"color": WHITE, "italic": True, "font": HEAD_FONT})],
         size=14.5, first=True, space_after=0, line_spacing=1.1)
    footer(s, n)


# ================================================================ SLIDE 6 ===
def slide_architecture(n):
    s = slide()
    page_bg(s)
    header(s, "System architecture", "Modern web front end over a proven AI backend")
    # flow boxes
    boxes = [
        (0.85, "Browser", "Learner device\nAny hardware"),
        (3.9, "Next.js 15 · React 19", "SPA on :3100\nTypeScript strict"),
        (7.2, "Flask API · Python", "Session auth · CSRF\nRate limiting on :10000"),
    ]
    for x, title, sub in boxes:
        rect(s, x, 2.0, 2.7, 1.3, DEEP)
        tf = textbox(s, x + 0.12, 2.08, 2.46, 1.15, anchor=MSO_ANCHOR.MIDDLE)
        para(tf, title, size=15.5, color=WHITE, bold=True, font=HEAD_FONT,
             align=PP_ALIGN.CENTER, first=True, space_after=4)
        para(tf, sub.replace("\n", "  ·  ") if False else sub.split("\n")[0],
             size=11.5, color=LIGHTGOLD, align=PP_ALIGN.CENTER, space_after=0)
        para(tf, sub.split("\n")[1], size=11.5, color=LIGHTGOLD,
             align=PP_ALIGN.CENTER, space_after=0)
    arrow(s, 3.55, 2.5, 0.32, 0.3)
    arrow(s, 6.8, 2.5, 0.32, 0.3)
    # hybrid engine
    rect(s, 10.55, 2.0, 1.95, 1.3, GOLD)
    tf = textbox(s, 10.6, 2.05, 1.85, 1.2, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, "Hybrid AI Engine", size=14, color=DEEP, bold=True, font=HEAD_FONT,
         align=PP_ALIGN.CENTER, first=True, space_after=0)
    arrow(s, 10.15, 2.5, 0.32, 0.3)
    # engine internals row
    internals = [
        (0.85, "MarianMT NMT", "fine-tuned · >>dag<< token"),
        (3.8, "Dictionary", "12,930 pairs · fuzzy match"),
        (6.75, "Number engine", "rule-based numerals"),
        (9.7, "LLM fallback", "Llama-3.3-70B (Groq)"),
    ]
    for x, title, sub in internals:
        rect(s, x, 3.85, 2.75, 0.95, WHITE, line=DEEP)
        tf = textbox(s, x + 0.1, 3.92, 2.55, 0.82, anchor=MSO_ANCHOR.MIDDLE)
        para(tf, title, size=13.5, color=DEEP, bold=True, font=HEAD_FONT,
             align=PP_ALIGN.CENTER, first=True, space_after=2)
        para(tf, sub, size=10.5, color=GRAY, align=PP_ALIGN.CENTER,
             space_after=0)
    # storage row
    rect(s, 0.85, 5.25, 5.9, 1.0, RGBColor(0xF2, 0xEC, 0xDD), line=RGBColor(0xE3, 0xDA, 0xC6))
    tf = textbox(s, 1.1, 5.32, 5.5, 0.9, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, "Data stores", size=13.5, color=DEEP, bold=True, font=HEAD_FONT,
         first=True, space_after=3)
    para(tf, "SQLite (users, sessions, leaderboard) · 999 WAV clips · 1,480 labelled images · corpora & checkpoints",
         size=11.5, color=INK, space_after=0)
    rect(s, 7.05, 5.25, 5.45, 1.0, RGBColor(0xF2, 0xEC, 0xDD), line=RGBColor(0xE3, 0xDA, 0xC6))
    tf = textbox(s, 7.3, 5.32, 5.05, 0.9, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, "Deployment", size=13.5, color=DEEP, bold=True, font=HEAD_FONT,
         first=True, space_after=3)
    para(tf, "Offline-first on a laptop · same-origin proxy keeps sessions secure · Cloudflare tunnel for live public demos",
         size=11.5, color=INK, space_after=0)
    tf = textbox(s, 0.85, 6.45, 11.6, 0.55)
    para(tf, "The browser talks only to the Next.js server, which proxies every route to Flask — so authentication, CSRF and rate limits behave exactly as designed.",
         size=12.5, color=GRAY, italic=True, first=True, space_after=0)
    footer(s, n)


# ================================================================ SLIDE 7 ===
def slide_nmt(n):
    s = slide()
    page_bg(s)
    header(s, "Neural machine translation", "A MarianMT model fine-tuned for Dangme")
    bullets(textbox(s, 0.85, 1.85, 6.6, 4.6), [
        ("Base model: ", "Helsinki-NLP opus-mt-en-mul, fine-tuned with a special Dangme token >>dag<< (ISO 639-3)"),
        ("Tokenizer: ", "SentencePiece BPE, 8,000 merges, character coverage 0.9999 — deliberately high so tone and nasal diacritics survive"),
        ("Training: ", "CPU-only on an 8 GB laptop — reproducible on modest hardware, no GPU budget required"),
        ("Regimen: ", "60-epoch schedule, effective batch 32, cosine learning-rate restarts, dropout 0.3, label smoothing 0.1, beam search 4, fixed seed 42"),
        ("Artifacts: ", "full checkpoints, tokenizer files and trainer state saved for exact reproducibility"),
    ], size=14.5, gap=11, line_spacing=1.05)
    table(s, 7.75, 1.9, 4.7, [
        ["Corpus stage", "Count"],
        ["Raw parallel pairs", "32,985"],
        ["Removed — duplicates", "15,921"],
        ["Removed — length ratio / numeric", "1,140"],
        ["Clean pairs used", "15,924"],
        ["Train / Val / Test", "13,536 / 1,592 / 796"],
        ["Vocabulary (EN / DAG)", "18,124 / 12,672"],
    ], col_widths=[2.4, 1.3], font_size=12.5, row_h=0.42)
    tf = textbox(s, 7.75, 5.4, 4.7, 0.9)
    para(tf, "Mean sentence length: English 11.4 words · Dangme 14.8 words — reflecting its richer morphology.",
         size=12, color=GRAY, italic=True, first=True, space_after=0)
    footer(s, n)


# ================================================================ SLIDE 8 ===
def slide_results(n):
    s = slide()
    page_bg(s)
    header(s, "Evaluation", "Benchmark results on a held-out test set")
    stat(s, 0.85, 1.9, 3.7, 1.6, "40.73", "BLEU score (test, n=796)")
    stat(s, 4.8, 1.9, 3.7, 1.6, "55.87", "chrF score (test, n=796)")
    stat(s, 8.75, 1.9, 3.7, 1.6, "−23 %", "validation loss 6.37 → 5.19")
    table(s, 0.85, 3.85, 7.0, [
        ["Metric", "Start of training", "Final"],
        ["Training loss", "6.67", "2.59"],
        ["Validation loss", "6.37", "5.19"],
        ["Token accuracy (val)", "2.9 %", "8.1 %"],
        ["Epochs trained", "—", "≈18 of 60 (early stopping)"],
    ], col_widths=[2.2, 1.6, 1.9], font_size=12.5, row_h=0.42)
    card(s, 8.15, 3.85, 4.3, 2.55, "Reading the numbers", [
        "chrF is the more reliable guide for a tone-marked, morphologically rich language like Dangme",
        "A 20-sample qualitative review plus a 20-case worst-case error analysis are published in the evaluation report",
        "Benchmark, seed and decoding settings are fixed — future corpora can be compared directly",
    ], body_size=12)
    footer(s, n)


# ================================================================ SLIDE 9 ===
def slide_cascade(n):
    s = slide()
    page_bg(s)
    header(s, "Translation in practice", "A hybrid cascade, labelled at every step")
    steps = [
        ("1", "Same-language input", "passed through unchanged"),
        ("2", "English digits", "handled by the rule-based Dangme number engine"),
        ("3", "English → Dangme", "neural MarianMT model  ·  badge: “neural”"),
        ("4", "Dangme → English", "fuzzy-matched dictionary of 12,930 entries  ·  badge: “rule-based”"),
        ("5", "Dictionary miss", "LLM fallback (Llama-3.3-70B via Groq)  ·  badge: “llm-fallback”"),
    ]
    for i, (num, title, sub) in enumerate(steps):
        y = 1.9 + i * 0.82
        rect(s, 0.9, y, 0.62, 0.62, DEEP)
        tfn = textbox(s, 0.9, y, 0.62, 0.62, anchor=MSO_ANCHOR.MIDDLE)
        para(tfn, num, size=17, color=GOLD, bold=True, font=HEAD_FONT,
             align=PP_ALIGN.CENTER, first=True, space_after=0)
        rect(s, 1.72, y, 10.7, 0.62, WHITE, line=RGBColor(0xE3, 0xDA, 0xC6))
        tf = textbox(s, 1.95, y + 0.03, 10.3, 0.56, anchor=MSO_ANCHOR.MIDDLE)
        para(tf, [(title + " — ", {"bold": True, "color": DEEP}),
                  (sub, {"color": INK})],
             size=14, first=True, space_after=0)
    tf = textbox(s, 0.9, 6.15, 11.6, 0.85)
    para(tf, [("Every response is labelled with the method that produced it.  ",
               {"italic": True, "color": GRAY}),
              ("Language auto-detection combines dictionary-hit ratios with tone-mark density; the model loads in a background thread so the service never blocks — graceful degradation instead of failure.",
               {"color": GRAY})],
         size=12.5, first=True, space_after=0, line_spacing=1.1)
    footer(s, n)


# =============================================================== SLIDE 10 ===
def slide_tts(n):
    s = slide()
    page_bg(s)
    header(s, "Text-to-speech", "A voice grown from native-speaker recordings")
    bullets(textbox(s, 0.85, 1.85, 7.0, 4.6), [
        ("Corpus: ", "999 recorded WAV units — whole words, syllables, phonemes and timed pauses — spoken by native speakers"),
        ("Assembly: ", "each sentence is tokenised and voiced word-by-word; unknown words fall back to phoneme decomposition"),
        ("Numbers: ", "a rule-based engine composes any figure from base clips (1–10, tens, 10², 10³, 10⁶) plus connectors — including decimals and negatives"),
        ("Controls: ", "multiple voices (adult-female default) and speed control; MD5-cached audio; rate-limited to 30 requests/minute"),
        ("Roadmap: ", "neural speech synthesis trained on the same corpus — target 85 % native-listener intelligibility"),
    ], size=14.5, gap=12, line_spacing=1.05)
    rect(s, 8.2, 1.9, 4.3, 4.5, DEEP)
    rect(s, 8.2, 1.9, 4.3, 0.09, GOLD)
    tf = textbox(s, 8.5, 2.2, 3.75, 4.0)
    para(tf, "WHY CONCATENATION FIRST", size=11.5, color=GOLD, bold=True,
         first=True, space_after=12)
    para(tf, "Neural TTS needs tens of hours of studio speech that Dangme does not yet have.",
         size=14, color=WHITE, space_after=12, line_spacing=1.1)
    para(tf, "A concatenative engine over verified community recordings gives a working, correct voice today — and every future recording makes it, and any successor neural model, better.",
         size=14, color=CREAM, space_after=0, line_spacing=1.1)
    footer(s, n)


# =============================================================== SLIDE 11 ===
def slide_data(n):
    s = slide()
    page_bg(s)
    header(s, "Language data assets", "The research corpus behind the platform")
    cards = [
        ("Parallel text", [
            "12,930 Dangme→English + 14,337 English→Dangme dictionary pairs",
            "15,924 cleaned sentence pairs with a fixed train/val/test split",
            "Curation lists: falling-tone minimal pairs, antonyms, marketplace lexicon",
        ]),
        ("Speech & orature", [
            "999 annotated audio units (word · syllable · phoneme · pause)",
            "12 folk tales - audio and subtitle transcripts",
            "Whisper used only for drafts; native speakers are the authority of record",
        ]),
        ("Visual lexicon", [
            "1,480 Dangme-labelled photographs across 14 semantic categories",
            "Fishes & sea creatures 298 · plants & fruits 259 · objects & tools 154",
            "742 concrete nouns organised in 8 semantic classes",
        ]),
    ]
    for i, (title, items) in enumerate(cards):
        card(s, 0.85 + i * 3.95, 1.9, 3.75, 2.8, title, items, body_size=12.5)
    rect(s, 0.85, 5.0, 11.6, 1.0, RGBColor(0xF2, 0xEC, 0xDD),
         line=RGBColor(0xE3, 0xDA, 0xC6))
    tf = textbox(s, 1.15, 5.08, 11.1, 0.9, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, [("Curation standard:  ", {"bold": True, "color": DEEP}),
              ("every orthographic form is reviewed by elders and teachers; duplicates and degenerate pairs are removed with a documented cleaning log — a corpus built to be published and peer-reviewed.",
               {"color": INK})],
         size=13.5, first=True, space_after=0, line_spacing=1.1)
    footer(s, n)


# =============================================================== SLIDE 12 ===
def slide_learning(n):
    s = slide()
    page_bg(s)
    header(s, "Learning environment", "Play is the pedagogy")
    modules = [
        ("AI chat buddy", "Conversational practice in Dangme or English"),
        ("Vocabulary quiz", "Dangme ⇄ English, three difficulty levels"),
        ("Picture naming", "14 image categories, both directions"),
        ("Cowrie currency", "Historic money system as a live exercise"),
        ("Spelling bee", "Dangme letter-trace board"),
        ("Numbers · 7 modes", "Visual, audio and cross-language drills"),
        ("Arithmetic", "Sums answered in Dangme number words"),
        ("Hangman & memory", "Word games with meaning-matching pairs"),
        ("Study mode", "Phonetics tables, numerals, word lists"),
        ("Orature reader", "Folk tales with audio and transcripts"),
    ]
    for i, (title, sub) in enumerate(modules):
        col = i % 2
        row = i // 2
        x = 0.85 + col * 3.95
        y = 1.9 + row * 0.86
        rect(s, x, y, 3.75, 0.76, WHITE, line=RGBColor(0xE3, 0xDA, 0xC6))
        rect(s, x, y, 0.07, 0.76, GOLD)
        tf = textbox(s, x + 0.22, y + 0.04, 3.45, 0.7, anchor=MSO_ANCHOR.MIDDLE)
        para(tf, title, size=13, color=DEEP, bold=True, font=HEAD_FONT,
             first=True, space_after=1)
        para(tf, sub, size=10.5, color=GRAY, space_after=0)
    rect(s, 8.9, 1.9, 3.55, 4.3, DEEP)
    rect(s, 8.9, 1.9, 3.55, 0.09, GOLD)
    tf = textbox(s, 9.15, 2.15, 3.1, 3.9)
    para(tf, "THE MEASUREMENT LOOP", size=11.5, color=GOLD, bold=True,
         first=True, space_after=12)
    for step in ["Every answered round is recorded to the session log",
                 "Logs aggregate into per-learner and per-game statistics",
                 "A live leaderboard motivates practice",
                 "A teacher dashboard with CSV export supports classrooms",
                 "≈40 games catalogued — 11 live in the web app, the rest designed and queued"]:
        para(tf, [("→  ", {"color": GOLD, "bold": True}), (step, {"color": CREAM})],
             size=13, space_after=10, line_spacing=1.05)
    footer(s, n)


# =============================================================== SLIDE 13 ===
def slide_culture(n):
    s = slide()
    page_bg(s)
    header(s, "Cultural documentation", "Orthography, heritage and everyday life")
    bullets(textbox(s, 0.85, 1.85, 7.0, 4.5), [
        ("Diacritic keyboard: ", "a 36-key palette makes every tone and nasal mark typable on an ordinary keyboard"),
        ("Typography rule: ", "Dangme text is always set in print-standard serif, honouring dialect and orthographic conventions"),
        ("Cowrie currency: ", "the historic shell-money system (kpã̀, kpã̀ã́kē, tàákpòó, pã́õ̀ — 1 cedi = 5,000 cowries) preserved as an interactive module"),
        ("Living calendar: ", "Dangme day and month names, time-of-day greetings and Ghanaian holiday wishes in the interface"),
    ], size=14.5, gap=13, line_spacing=1.05)
    imgs = pick_images()
    captions = ["obusumakete — chameleon", "alá — giant tortoise", "Dangme bird lexicon"]
    for i, path in enumerate(imgs):
        x = 8.15 + (i % 2) * 2.25
        y = 1.95 + (i // 2) * 2.35
        if os.path.exists(path):
            pic = s.shapes.add_picture(path, Inches(x), Inches(y), height=Inches(1.8))
            if pic.width > Inches(2.1):
                ratio = Inches(2.1) / pic.width
                pic.width = Inches(2.1)
                pic.height = int(pic.height * ratio)
        tfc = textbox(s, x, y + 1.9, 2.15, 0.4)
        para(tfc, captions[i] if i < len(captions) else "", size=10,
             color=GRAY, italic=True, font=DIALECT_FONT, first=True,
             space_after=0, align=PP_ALIGN.CENTER)
    tf = textbox(s, 0.85, 6.35, 7.0, 0.6)
    para(tf, "Part of a 1,480-image labelled picture lexicon — one image, one Dangme word.",
         size=11, color=GRAY, italic=True, first=True, space_after=0)
    footer(s, n)


# =============================================================== SLIDE 14 ===
def slide_orature(n):
    s = slide()
    page_bg(s)
    header(s, "Orature archive", "The spoken tradition, documented with consent")
    bullets(textbox(s, 0.85, 1.9, 7.2, 4.4), [
        ("Collection: ", "12 Dangme folk tales performed by master storyteller Kenney Nyanya, recorded with the kind permission of the storyteller and his family"),
        ("Format: ", "audio and parallel Dangme–English transcripts with subtitle files"),
        ("Review workflow: ", "draft → pending → final; Whisper produces first drafts, native speakers correct every line"),
        ("Research value: ", "a longitudinal corpus for studying tone, discourse structure and narrative conventions in spoken Dangme"),
    ], size=15, gap=15, line_spacing=1.08)
    rect(s, 8.4, 1.95, 4.1, 2.6, DEEP)
    rect(s, 8.4, 1.95, 4.1, 0.09, GOLD)
    tf = textbox(s, 8.7, 2.25, 3.55, 2.2, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, "“The Dangme language belongs to its speakers.”",
         size=19, color=WHITE, italic=True, bold=True, font=HEAD_FONT,
         first=True, space_after=8, line_spacing=1.1)
    para(tf, "— platform terms of service, governed by the laws of Ghana",
         size=11.5, color=LIGHTGOLD, space_after=0)
    rect(s, 8.4, 4.85, 4.1, 1.55, RGBColor(0xF2, 0xEC, 0xDD),
         line=RGBColor(0xE3, 0xDA, 0xC6))
    tf = textbox(s, 8.65, 4.95, 3.65, 1.4, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, "Intellectual-property stance", size=13, color=DEEP, bold=True,
         font=HEAD_FONT, first=True, space_after=4)
    para(tf, "Community consent precedes publication; heritage content stays under community authority.",
         size=12, color=INK, space_after=0, line_spacing=1.05)
    footer(s, n)


# =============================================================== SLIDE 15 ===
def slide_quality(n):
    s = slide()
    page_bg(s)
    header(s, "Engineering quality", "Verified end to end")
    stat(s, 0.85, 1.9, 2.75, 1.5, "18", "routes · zero type errors")
    stat(s, 3.78, 1.9, 2.75, 1.5, "15/15", "pages return HTTP 200")
    stat(s, 6.71, 1.9, 2.75, 1.5, "14/14", "integration smoke tests")
    stat(s, 9.64, 1.9, 2.8, 1.5, "0", "type / lint errors in build")
    bullets(textbox(s, 0.85, 3.75, 11.6, 3.1), [
        ("Full-stack verification: ", "production build sweep of every route, followed by a runtime smoke test through the Next→Flask proxy — registration, login, CSRF, session persistence, leaderboard"),
        ("Security & governance: ", "server-side sessions, CSRF tokens, rate limiting (translate 60/min, TTS 30/min), email password reset, Ghana-law Terms of Service"),
        ("Testing culture: ", "pytest suite plus dedicated pipeline tests for translation, numbers, vocabulary and currency logic"),
        ("Resilience: ", "model loads in a background thread; dictionary and rule engines keep the service useful even when the neural model is unavailable"),
    ], size=14, gap=12, line_spacing=1.05)
    footer(s, n)


# =============================================================== SLIDE 16 ===
def slide_contributions(n):
    s = slide()
    page_bg(s)
    header(s, "Research contributions", "What this project adds to the field")
    items = [
        ("A publishable Dangme corpus",
         "The largest documented EN⇄Dangme parallel dataset to date — 15,924 cleaned pairs with a fully logged cleaning process and fixed splits."),
        ("A Dangme NMT benchmark",
         "A fine-tuned MarianMT model with published BLEU/chrF (40.7 / 55.9), training configuration and a candid worst-case error analysis."),
        ("Orthography-aware engineering",
         "Reusable patterns for tone-marked languages: diacritic input, print-standard typography, and language detection based on tone density."),
        ("A transferable toolchain",
         "The number engine, corpus pipeline and evaluation harness are designed to port to Ga and other Ghanaian languages."),
        ("Reproducibility by construction",
         "Fixed seeds, saved checkpoints and trainer state mean every reported number can be independently regenerated."),
    ]
    y = 1.9
    for title, body in items:
        rect(s, 0.85, y, 0.09, 0.88, GOLD)
        tf = textbox(s, 1.15, y + 0.02, 11.3, 0.9)
        para(tf, title, size=15.5, color=DEEP, bold=True, font=HEAD_FONT,
             first=True, space_after=2)
        para(tf, body, size=12.5, color=INK, space_after=0, line_spacing=1.02)
        y += 0.97
    footer(s, n)


# =============================================================== SLIDE 17 ===
def slide_roadmap(n):
    s = slide()
    page_bg(s)
    header(s, "Roadmap", "2026 – 2029")
    rect(s, 1.0, 3.55, 11.3, 0.06, GOLD)
    milestones = [
        ("2026", ["3 school pilots in Ada & Shai Osudoku", "1,000 active learners", "Corpus growth 5,000 → 20,000 pairs"]),
        ("2027", ["+5 BLEU on the translation benchmark", "Neural TTS from community recordings", "Community audio-recording drives"]),
        ("2028", ["10,000 learners on the platform", "Teacher dashboards in GES-aligned schools", "Published corpus & evaluation paper"]),
        ("2029", ["Pipeline transferred to a second Ghanaian language", "Open release of models & data", "Regional low-resource NLP partnerships"]),
    ]
    for i, (year, items) in enumerate(milestones):
        x = 0.9 + i * 3.0
        rect(s, x + 1.05, 3.35, 0.45, 0.45, DEEP, shape=MSO_SHAPE.OVAL)
        tfy = textbox(s, x, 2.35, 2.55, 0.7, anchor=MSO_ANCHOR.MIDDLE)
        para(tfy, year, size=26, color=DEEP, bold=True, font=HEAD_FONT,
             align=PP_ALIGN.CENTER, first=True, space_after=0)
        rect(s, x, 4.05, 2.55, 2.35, WHITE, line=RGBColor(0xE3, 0xDA, 0xC6))
        rect(s, x, 4.05, 2.55, 0.08, GOLD)
        tf = textbox(s, x + 0.2, 4.25, 2.2, 2.0)
        for j, item in enumerate(items):
            para(tf, [("▪  ", {"color": GOLD, "bold": True}), (item, {})],
                 size=12, color=INK, space_after=8, line_spacing=1.02,
                 first=(j == 0))
    footer(s, n)


# =============================================================== SLIDE 18 ===
def slide_close(n):
    s = slide()
    page_bg(s, DEEP)
    rect(s, 0, 0, 0.35, SLIDE_H, GOLD)
    tf = textbox(s, 1.0, 0.85, 11.0, 0.4)
    para(tf, "COLLABORATION", size=13, color=GOLD, bold=True, first=True,
         space_after=0)
    tf = textbox(s, 1.0, 1.25, 9.9, 0.9)
    para(tf, "Toward a Dangme research partnership", size=32,
         color=WHITE, bold=True, font=HEAD_FONT, first=True, space_after=0)
    rect(s, 1.03, 2.2, 2.2, 0.07, GOLD)
    items = [
        ("Corpus validation", "phonetic annotation and orthographic review with your research panels"),
        ("Fieldwork", "joint recording and story-collection drives in Ada and Shai districts"),
        ("Evaluation", "native-listener intelligibility panels for the speech engine"),
        ("Publication", "co-authored papers on low-resource NLP for Ga-Dangme languages"),
        ("Pilots", "classroom deployments aligned with Ghana Education Service syllabi"),
    ]
    y = 2.55
    for title, body in items:
        tf = textbox(s, 1.0, y, 11.0, 0.55)
        para(tf, [("→  ", {"color": GOLD, "bold": True}),
                  (title + " — ", {"color": WHITE, "bold": True}),
                  (body, {"color": CREAM})],
             size=15, first=True, space_after=0, line_spacing=1.05)
        y += 0.62
    tf = textbox(s, 1.0, 5.85, 7.8, 1.0)
    para(tf, [("“Learn Dangme the way it's actually spoken.”",
               {"font": HEAD_FONT, "italic": True, "color": GOLD, "size": 19})],
         first=True, space_after=6)
    para(tf, "Jacob Tser Doku & team  ·  KNUST  ·  Mastercard Foundation Scholars",
         size=12.5, color=CREAM, space_after=0)
    rect(s, 9.2, 5.75, 3.3, 1.15, DEEP2)
    tf = textbox(s, 9.2, 5.75, 3.3, 1.15, anchor=MSO_ANCHOR.MIDDLE)
    para(tf, "Mɔtu o ngɛ ha kɛɛ?", size=18, color=WHITE, bold=True,
         font=DIALECT_FONT, align=PP_ALIGN.CENTER, first=True, space_after=2)
    para(tf, "“Good morning” — Dangme", size=11, color=LIGHTGOLD,
         align=PP_ALIGN.CENTER, space_after=0)
    if os.path.exists(LOGO):
        s.shapes.add_picture(LOGO, Inches(11.35), Inches(0.75), height=Inches(1.3))


# ------------------------------------------------------------------- notes ---
NOTES = {
    1: ("Opening. Greet in Dangme: “Mɔtu o ngɛ ha kɛɛ?” (Good morning).\n"
        "Introduce the project as Dã́ngme Kãnélɔ — a digital platform for the Dangme language, "
        "built by native speakers at KNUST. Emphasise: translation, speech, learning games and "
        "an orature archive in one free platform.\n"
        "Set the frame for the audience: this is a research collaboration proposal as much as a product demo."),
    2: ("Walk quickly through the twelve sections. Signals that the core asks — data quality, "
        "evaluation and collaboration — come near the end.\n"
        "Offer to go deeper on translation and speech, the two research-heavy sections."),
    3: ("Position Dangme correctly for linguists: Kwa branch of Niger-Congo, Ga-Dangme group, "
        "ISO 639-3 “dag”.\n"
        "Point at the glance panel: numerals and day names are from the platform's own reviewed corpus.\n"
        "Note the tone/nasal diacritics — they are central to everything that follows (input, TTS, evaluation)."),
    4: ("State the problem plainly: 1.4M+ speakers but no Google Translate, no mainstream TTS, no major app.\n"
        "This is the textbook definition of a low-resource language in NLP.\n"
        "The decline driver is intergenerational: youth default to English and Twi. Tooling and documentation must start now."),
    5: ("Four pillars: Translate, Speak, Learn, Orature.\n"
        "Stress the governance line — elders and teachers review content; the platform's own terms state that the "
        "language belongs to its speakers. This is the sentence the institution will care about most."),
    6: ("Keep this high-level: browser → Next.js front end → Flask backend → hybrid AI engine.\n"
        "Two points worth making: (a) it runs offline-first on a laptop — no cloud dependency, important for school "
        "and fieldwork contexts; (b) every AI component has a transparent fallback chain instead of a black box."),
    7: ("Explain the model briefly: MarianMT fine-tuned with a dedicated Dangme token (>>dag<<), SentencePiece BPE "
        "with 0.9999 character coverage so diacritics survive tokenisation.\n"
        "The corpus was trained on CPU only — an 8 GB laptop — deliberate proof that low-resource NLP does not "
        "require big compute.\n"
        "Point to the corpus table: every removal step is logged (duplicates, length-ratio outliers)."),
    8: ("Headline numbers: BLEU 40.73, chrF 55.87 on the held-out test set (n=796).\n"
        "Offer the scholarly caveat honestly: token accuracy is low and chrF is the more reliable metric for a "
        "tone-marked, morphologically rich language.\n"
        "Mention the published 20-case worst-case error analysis — we show failures, not just successes."),
    9: ("Explain the cascade: passthrough, number engine, neural EN→DAG, dictionary DAG→EN, LLM fallback.\n"
        "Key design virtue for researchers: every output is labelled with the method that produced it — results are "
        "auditable, and translation quality can be attributed to its source."),
    10: ("Describe the concatenative TTS: 999 native-speaker units; unknown words fall back to phoneme decomposition.\n"
         "The number engine composes any figure from base clips — a genuinely hard problem in Dangme.\n"
         "Be candid about the roadmap: neural TTS needs studio-scale data we do not yet have; every new recording "
         "improves both the current engine and any future neural model."),
    11: ("This is the slide for research partners: describe the corpora openly — sizes, splits, cleaning standard.\n"
         "Invite scrutiny: the cleaning log is documented and the split is fixed with seed 42, so results are "
         "reproducible and comparable.\n"
         "Flag the offer: the corpus is intended for publication and peer review, with the institution's review."),
    12: ("Frame the pedagogy: play is the method — games drive repetition, the session log measures it.\n"
         "Every answered round feeds the leaderboard and the teacher dashboard.\n"
         "≈40 games catalogued, 11 live in the web app — a concrete invitation for curriculum collaboration."),
    13: ("Documentation points: the diacritic keyboard makes correct orthography practical on any device; print-standard "
         "serif typography honours dialect conventions.\n"
         "The cowrie-currency module preserves a historic institution of the Dangme economy inside the app.\n"
         "Images are labelled one-to-one with Dangme words — usable as a visual lexicon for teaching or research."),
    14: ("Present the orature archive with care: stories recorded with explicit family consent, published under "
         "community authority.\n"
         "Whisper only drafts transcripts — native speakers are the authority of record. This is the ethical "
         "standard we propose for any joint documentation work."),
    15: ("Engineering credibility: build sweeps, runtime smoke tests through the proxy, security basics "
         "(sessions, CSRF, rate limits), Ghana-law terms of service.\n"
         "Emphasise resilience: the service degrades gracefully — dictionary and rules keep it useful even "
         "without the neural model."),
    16: ("Summarise the contributions: corpus, benchmark, orthography-aware engineering, transferable toolchain, "
         "reproducibility.\n"
         "Each is a potential joint publication with the institution.\n"
         "Invite the panel to examine the error analysis — rigour is the pitch here."),
    17: ("Walk the timeline: pilots in 2026, benchmark gains and neural TTS in 2027, scale and publication in 2028, "
         "transfer to a sister language by 2029.\n"
         "Note that corpus growth (5,000 → 20,000 pairs) is the leading indicator everything else depends on — "
         "this is where the institution's contribution matters most."),
    18: ("Close in Dangme: “Mɔtu o ngɛ ha kɛɛ?”\n"
         "List the five concrete ways to collaborate: corpus validation, fieldwork, evaluation panels, co-authored "
         "papers, classroom pilots.\n"
         "Thank the institution, hand over the PDF and offer a live demonstration."),
}

# ------------------------------------------------------------------- build ---
slide_title()
for i, fn in enumerate([
    slide_agenda, slide_language, slide_problem, slide_approach,
    slide_architecture, slide_nmt, slide_results, slide_cascade,
    slide_tts, slide_data, slide_learning, slide_culture, slide_orature,
    slide_quality, slide_contributions, slide_roadmap, slide_close,
], start=2):
    fn(i)

for idx, sl in enumerate(prs.slides, start=1):
    if idx in NOTES:
        sl.notes_slide.notes_text_frame.text = NOTES[idx]

out = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                   "Dangme_Platform_Presentation.pptx")
prs.save(out)
print("Saved:", out)
print("Slides:", len(prs.slides))
