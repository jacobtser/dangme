# Dã́ngme Keyboard — Android v1.4.1 release notes

Version `1.4` (versionCode `6`), minSdk 24, targetSdk 34. Debug-signed with the same key as v1.0–v1.3, so this
installs as an in-place update.

## What changed

### Layout corrections

- The empty band beneath `ɛ` and `ɔ` on the main keyboard is gone. The key area is measured and shrunk to its real
  content height instead of reserving a fixed 260dp.
- Characters on the `?123`, punctuation, currency and emoji pages are no longer clipped: Android's default 64dp
  button minimum width and wide padding were removed, so all ten keys per row and all nine emoji tabs fit on
  narrow screens.
- Touch targets remain at least 44dp.

### Appearance settings

Open settings from the **⚙ gear key** on every keyboard page, or from **Keyboard appearance** in the launcher app.

- Preset themes: System (automatic), Light, Dark, Kente, Ocean, Rose.
- Custom colors: background, keys, action keys, text and accent, each with an RGB picker and a live keyboard preview.
- Photo background: pick any gallery image. It is downscaled, EXIF-corrected, stored locally and drawn behind the keys.
- Transparent background: the keyboard background is hidden so the app behind shows through, while key caps stay
  readable. A 0–100% background-opacity slider works with both the photo and theme-color backgrounds.
- Reset appearance restores all defaults.

### Delete / clear

- A visible backspace is present on letters, numbers, symbols and emoji pages.
- **Long-press backspace clears the whole text field** (before and after the cursor).

## Preserved from v1.3

Only `ɛ` and `ɔ` appear on the main keyboard (no `ŋ`); long-press-and-slide tone/nasal variants work for all seven
vowels; `?123` contains numbers, all variants, punctuation and the eight standard currencies
(`₵ ₦ ₣ R $ € £ ¢`); the emoji page is categorized with Recents, skin tones and ZWJ emoji; Dangme⇄English suggestions
show faint meanings; light/dark themes, cowry icon, in-place updates, platform-aware return keys and debounced
suggestions are unchanged.

## Artifacts

| File | SHA-256 |
| --- | --- |
| `DangmeKeyboard-1.4.1.apk` | `4FFF37EC742ED59CFB06C58D7F830CF2B1B0B44F8BFF455F1AFB6A448D45898E` |
| `dangme-native-keyboards.zip` | `D70DCF6EE6FC98D71F1DF0C8884C73C2E634A381D9F2A1608C58EBCC8BB76F9F` |

iOS stays at v1.3 for this round; its release notes are in `RELEASE_NOTES_v1.3.md`.

## Testing status

Built and statically verified locally. No Android device or emulator was available, so no on-device runtime testing
is claimed.
