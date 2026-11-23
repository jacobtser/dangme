# Dangme Learning Platform — Expert Recommendations

## Completed (current release)
- Full 5-level universal progression (`useGameLevel` + `LevelPicker`).
- Subject-based hub (`/subjects/[subject]`) with full game-holder cards and level badges.
- Persistent avatar (`Avatar`) on leaderboard, profile, nav, chat bubbles.
- English TTS engine (`englishTtsClip`, 9 female voices, default `en-NG-EzinneNeural`).
- Number engine owns decimals (`5.03` → `kɛ` + `ngmóbí` markers) and never uses phonetics for figures.
- Minimal-pairs and picture-game distractors corrected (same-category, same-word tone).
- Chat listen buttons visible on all bot replies; asset paths fixed (`/bot-avatar.svg`, `/aiService.js`).
- Look & Tell: fixed progressive camera switching; added English/Dangme/both output selector.

## What not to change
- `routes.py` (`GameLevelProgress`) and `lib/api.ts` (`recordSession`) are the authoritative session hook — do not replace them with per-question fire-and-forget.
- `.dialect` stays pinned to Times New Roman (`font-family: ... !important`); never remove the `!important` guard.
- Numbers must always route through `parse_and_generate_dangme_number_wav()` / `number_question()` — never synthesize digits as text via `ttsClip`.
- The logo loader (`logo-256.png`) and `Loader` component must stay in `SiteNav` and `ui.tsx`.

## Next-phase recommendations (in order of impact)
1. **Standalone games still need `useGameLevel` wiring.** `vocab`, `spelling`, `hangman`, `memory`, `boggle`, `crossword`, `word-ladder`, `sentence-builder`, `typing`, `picture`, `numbers/race`, `math`, `currency` should import `useGameLevel` and pass `level/auto` through `recordSession`.
2. **Add `useGameSession` flush.** The `useGameSession` hook in `lib/levels.ts` buffers answers (flush every 5) so one-question-at-a-time games can still earn promotions. Each standalone game should call `recordAnswer(score, correct)` per turn and `finishRound()` on exit.
3. **English voice selection UI.** The speech page (`/speech`) already has `englishTtsVoices` available. Add a second column or toggle so learners can pick `en-GB-SoniaNeural`, `en-US-AriaNeural`, etc., alongside Dangme voices.
4. **Mobile camera fallback.** The `look-tell` progressive constraints (`exact` → `ideal` → opposite-facing fallback → any) work; keep the opposite-facing fallback (`user`/`environment` swap) as a last resort so users on single-camera devices still get a preview.
5. **Typography polish.** Check `globals.css`: `font-display` (`Inter` / `Plus Jakarta Sans`) is set for headings; `font-sans` is the body face. Do not change either — only refine spacing/line-height if needed.
6. **Build hygiene.** After any frontend edit, run `npm run build` and confirm no TypeScript errors. After any Python edit, compile with `py -3.9 -m py_compile`.
