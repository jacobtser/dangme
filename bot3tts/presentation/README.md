# Dã́ngme Kãnélɔ — Presentation Package

Deliverables for presenting the Dangme language platform to the Dangme research institution.

## Files

| File | Purpose |
|---|---|
| `Dangme_Platform_Presentation.pptx` | **Main deliverable** — 18-slide, 16:9 editable deck with speaker notes on every slide |
| `Dangme_Platform_Presentation.pdf` | Print/share version (fonts embedded by PowerPoint) |
| `preview/Slide01.PNG … Slide18.PNG` | Slide images for quick review |
| `build_presentation.py` | Script that generates the deck — edit text here and re-run `py build_presentation.py` |

## Slide list

1. Title
2. Agenda
3. Dangme — a Kwa language of Ghana
4. The research problem
5. Our approach (four pillars)
6. System architecture
7. Neural machine translation (MarianMT / corpus)
8. Evaluation (BLEU 40.73 · chrF 55.87)
9. The hybrid translation cascade
10. Text-to-speech
11. Language data assets
12. Learning environment
13. Cultural documentation
14. Orature archive
15. Engineering quality
16. Research contributions
17. Roadmap 2026–2029
18. Collaboration & closing

## Notes

- To change the audience line on the title slide ("Prepared for the Dangme Research Institution"),
  edit `slide_title()` in `build_presentation.py` and rebuild.
- Open speaker notes in PowerPoint via **View → Notes Page** (or the Notes pane).
- Dangme text uses Times New Roman (print-standard serif); headings use Cambria because it
  positions combining tone marks (e.g. `ã́`) correctly; body text is Calibri.
- No files outside this folder were created or modified.
