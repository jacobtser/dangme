# Dã́ngme Keyboard (Android IME)

This folder contains a buildable Android IME project (`app/` module) plus a built, signed APK.

## What's included

- **Suggestion engine/index built from the available data**: `scripts/build_keyboard_suggestions.py` aggregates Dangme⇄English pairs from the available corpora. Outputs:
  - `bot11-web/public/keyboard/suggestions.full.json` (full indexed dataset)
  - `bot11-web/public/keyboard/suggestions.json` (runtime-optimized set)
  - `app/src/main/assets/suggestions.json` (runtime set bundled in the APK)
- **Word/phrase/sentence suggestions that narrow as you type**: prefix matching against both Dangme and English terms while composing.
- **Faint meaning/translation on suggestions**: each candidate shows the matched text and its Dangme⇄English meaning in a fainter style; the current meaning is shown below the suggestion bar.
- **ɛ and ɔ are always on the main keyboard** in their own row. `ŋ` is intentionally **not** on the keyboard.
- **Long-press + slide variations for all 7 Dangme vowels** (`a, e, ɛ, i, o, ɔ, u`). The variation panel appears **inside the keyboard, directly above the pressed vowel**, and the finger slides to choose without lifting. In Shift/Caps the panel shows capitalized variations.
- **?123 page**: numbers, symbols, a punctuation row (`? ! ' " : ; / \ _ =`), standard currency symbols (`₵ ₦ ₣ R $ € £ ¢`), and a scrollable 7-column chart of every vowel variation. Tap to insert; `Aa` switches to capitals, `😀` opens the emoji page, `ABC` returns to letters.
- **😀 emoji button** opens a full categorized, scrollable emoji page inside the keyboard with standard Unicode emoji, including Recents, skin-tone modifiers and family/ZWJ emoji.
- **Light & dark themes**: follows the system theme via `values` / `values-night` resources.
- **Cowry app icon**: real cowry/cowrie launcher icons in `app/src/main/res/mipmap-*`.
- **Improved aesthetics**: themed surfaces, rounded keys/candidates, accent colors.

## v1.4 appearance and layout fixes

- **No blank band under `ɛ` / `ɔ`**: the key area now shrinks to its real content height instead of reserving a fixed
  260dp, so the two special vowels sit directly above the pinned bottom row.
- **Appearance settings**: open from the **⚙ gear key** on every keyboard page or from **Keyboard appearance** in the
  launcher app. Choose System/Light/Dark/Kente/Ocean/Rose presets, or custom background/key/action/text/accent colors.
- **Photo background**: pick an image from the gallery; it is stored locally and scaled down for the keyboard.
- **Transparent background**: see the app behind the keys while the keys stay readable; background opacity is adjustable.
- **Delete on every page**: backspace is visible on letters, numbers, symbols and emoji. **Long-press backspace clears
  the whole field.**
- **No clipped characters**: compact keys remove Android's default 64dp minimum width so all ten number/symbol/punctuation
  keys and all emoji tabs/grid cells fit on narrow screens.
- **Signing continuity**: debug-signed with the **same key as v1.0–v1.3**, so v1.4 updates the previous install in place.

## v1.3 review fixes

- **Platform input types and return actions**: text fields adapt the layout (letters vs numeric/decimal) and the Return key shows Go / Search / Send / Done / Next / ↵ as appropriate.
- **Numeric layout**: the `?123` page keeps numbers, all seven vowel variation charts, punctuation and the eight common currency symbols (`₵ ₦ ₣ R $ € £ ¢`); `$` appears only in the currency row.
- **Pinned bottom row**: page switch, 😀, comma, space, dot, backspace and Return stay visible while the key content above scrolls.
- **Touch targets**: every key is at least **44dp**; narrow screens scroll rows horizontally instead of shrinking keys.
- **Literal punctuation**: punctuation, currencies, numbers and variations are committed as literal text (no underlined composing string).
- **Debounced suggestions**: searches are debounced (~90 ms) so fast typing stays responsive.
- **Emoji**: Recents as the first tab (local preferences), skin-tone modifiers via press-and-slide, and expanded family/ZWJ emoji in the people category.
- **Signing continuity**: debug-signed with the **same key as v1.0/v1.1/v1.2**, so v1.3 updates the previous install in place.

## Built APK

- `bot11-web/public/download/DangmeKeyboard-1.4.1.apk` (served at `/download/DangmeKeyboard-1.4.1.apk`)
- Size: **~1.9 MB**
- Version: 1.4 (versionCode 6), minSdk 24, targetSdk 34, debug-signed for sideloading.
- SHA-256: `4FFF37EC742ED59CFB06C58D7F830CF2B1B0B44F8BFF455F1AFB6A448D45898E`

The v1.3 build remains available at `/download/DangmeKeyboard-1.3.apk`:
SHA-256 `504A7CC7B318B2BEA4847B70FA58ED07AADB26E55786BB6DFB7DBE8FA95D13CB`.

Install it on the phone, open **Dã́ngme Keyboard**, tap **Enable keyboard**, turn it on, then tap **Choose keyboard** and select it. Tap the ⚙ gear on the keyboard (or **Keyboard appearance** in the app) to change themes, photo background or transparency. The APK is signed with the same debug key as versions 1.0–1.3, so it updates the previous install in place. Android may ask you to allow installation from your browser/file manager.

## Build from source

The fastest path is the included manual build script (no Gradle/Android Studio needed):

```powershell
cd bot11-web\native-keyboard\android
powershell -ExecutionPolicy Bypass -File .\build-apk.ps1
```

It uses `aapt2`, `javac`, `d8`, `zipalign`, and `apksigner` from the local Android SDK/JDK and writes `build-manual\app-debug.apk`. Override the tool locations if needed:

```powershell
.\build-apk.ps1 -Sdk "C:\path\to\android-sdk" -Jdk "C:\path\to\jdk"
```

Or open `bot11-web/native-keyboard/android` in Android Studio (or use Gradle) with `compileSdk 34` / AGP `8.5.2` and build the APK normally.

On device: install the APK, enable **Dã́ngme Keyboard** in the system keyboard/IME settings, then select it.

## Notes

- The IME loads suggestion data from assets in the background; first load may take a moment depending on device.
- Only the runtime `suggestions.json` is bundled in the APK; the 84 MB full index is a source artifact and is not packaged.
- To regenerate suggestion data after corpus updates, run `python scripts/build_keyboard_suggestions.py` from the `bot3tts` root.
- `bot11-web` also includes a web keyboard at `/app/keyboard` with suggestion narrowing and faint translations, using the same generated data (`/keyboard/suggestions.json`).
