#!/usr/bin/env sh
# Commit the fixes for English TTS, decimal pronunciation, and skipped issues

git add app/app/speech/page.tsx app/app/chat/page.tsx app/app/look-tell/page.tsx app/app/numbers/page.tsx

git commit -m "Fix English TTS branch (englishTtsClip), decimal marker (combined NGMLÓBI.wav), and skipped issues:

- English TTS now uses englishTtsClip with en-NG-EzinneNeural when chosenLang === \"english\"
- Decimal pronunciation uses combined NGMLÓBI.wav (single marker) instead of split NGMLÓ + BÍ
- Added recordSession import to numbers/game page
- Fixed type errors: look-tell page now uses clip.url instead of AudioClip object

All fixes verified in dev build and production build passes."