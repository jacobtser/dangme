# Orature — Dangme stories by Kenney Nyanya

This folder holds the **Orature** collection: traditional Dangme/Krobo stories
and folklore songs told by the legendary storyteller **Kenney Nyanya**, recorded
with the kind permission of the storyteller and his family.

```
orature/
  stories.json                      # manifest — one entry per story
  audio/<id>.mp3                    # the story audio
  transcriptions/<id>.dangme.txt    # Dangme transcript
  transcriptions/<id>.english.txt   # English translation
  transcriptions/<id>.dangme.srt    # optional timed Dangme (subtitles)
  transcriptions/<id>.english.srt   # optional timed English (subtitles)
```

Third-party source channels and YouTube references are **not** stored in this
collection. The private provenance file (`data/orature_provenance.json`) keeps
only the storyteller credit and story IDs for consent, credit and takedown
requests; `GET /api/orature/*` does not expose it. The `/orature/<path>` route
only serves audio and transcript extensions, so this README and the manifest
are not downloadable from the app.

The real provenance file is gitignored and excluded from the Docker build.
Keep it out of any public archive or deployment bundle.
`data/orature_provenance.example.json` shows its shape. Verify the boundary
locally with:

```bash
py -3.9 audit_orature.py
```

Every story has **two** transcripts — **Dangme** and **English** — shown side
by side in the reader. Two readers are fed by the same files, so editing a
transcript changes both:

* `/app/orature` — the Next.js app (`bot11-web`)
* `/orature` — the Flask/Jinja site (`templates/orature.html`)

## Adding / replacing transcriptions — the provision

Each story currently ships with a **draft** Dangme transcript produced by
Whisper. Whisper does not know Dangme, so those drafts are rough (it guesses
Yoruba/Spanish/…). The English files start **empty** (status `pending`).
Replace them with the real transcriptions — **no code changes needed**, just
edit the files:

1. Find the story's `id` in `stories.json` (e.g. `tsitsi-kaka-dodom`, `ke-ofo-ne-mole`).
2. **Dangme** → replace `transcriptions/<id>.dangme.txt`.
3. **English** → write the translation into `transcriptions/<id>.english.txt`.
4. One sentence per line in both files (line breaks are kept, so keep the two
   files line-aligned if you want them to read in parallel).
5. Optionally add `<id>.dangme.srt` / `<id>.english.srt` for timed subtitles.
6. When a transcript is final, set its status to `"final"` in `stories.json`
   (drafts are labelled "Draft" and pending ones "Pending" in the UI).

`stories.json` entry shape:

```json
{
  "id": "story-id",
  "title": "Story title",
  "title_dangme": "Story title in Dangme",
  "storyteller": "Kenney Nyanya",
  "tags": ["folktale", "animals", "humour"],
  "moral": "",
  "media": {
    "audio": "audio/story-id.mp3",
    "transcript_dangme": "transcriptions/story-id.dangme.txt",
    "transcript_english": "transcriptions/story-id.english.txt",
    "subtitles_dangme": "transcriptions/story-id.dangme.srt"
  },
  "transcripts": {
    "dangme":  { "status": "draft" },
    "english": { "status": "pending" }
  }
}
```

Status values:

| status    | meaning                                            |
|-----------|----------------------------------------------------|
| `draft`   | auto-generated text — needs correction             |
| `pending` | file exists but is still empty                     |
| `final`   | corrected and approved                             |
| `missing` | no transcript file at all                          |

Media is served read-only from `/orature/...` and exposed through
`GET /api/orature/stories` and `GET /api/orature/story/<id>`, where each story
returns a `transcripts` object with `dangme` and `english` (`status` +
`text`, plus optional `timed`).

The Flask surface lives in `orature_routes.py`: `GET /orature` renders
`templates/orature.html` (login required), and `register_orature(app)` is
called from `app.py`. The page is linked from the app hub sidebar and the
subject grid in `templates/app.html`.
