# Changelog

## v1.4 (current)

Android appearance and layout release. Version strings are `1.4` / versionCode `6` (Android).
iOS remains at v1.3 in this round.

### Android

- **v1.4.1 fix:** the `?123` vowel/intonation chart now scrolls with the main keys area (no nested ScrollView), so lower/rising intonations are visible.
- Removed the blank band under the two special vowels (`ɛ` / `ɔ`): the key area now shrinks to its real content height
  instead of reserving a fixed 260dp.
- New **appearance settings** reachable from the ⚙ gear on every keyboard page and from **Keyboard appearance** in the
  launcher app. Presets: System (automatic), Light, Dark, Kente, Ocean, Rose, plus custom background/key/action/text/accent
  colors with per-color RGB pickers and a live preview.
- **Photo background**: choose an image from the gallery; it is copied locally, downscaled, EXIF-rotated and applied behind
  the keys. Remove/reset controls included.
- **Transparent background**: see the app behind the keyboard while key caps stay readable. Background opacity is
  adjustable from 0–100%, and transparent mode hides the background entirely.
- Backspace is visible on **letters, numbers, symbols and emoji** pages; **long-press backspace clears the whole field**.
- Fixed clipped/missing characters on the `?123` and emoji pages by removing Android's default 64dp button minimum width
  and tightening padding. All ten number/symbol/punctuation keys, nine emoji tabs and eight-column emoji grid now fit.
- Debug-signed with the **same key as v1.0–v1.3**, so v1.4 updates the previous install in place.
- Built APK: `public/download/DangmeKeyboard-1.4.1.apk` (~1.9 MB), served at `/download/DangmeKeyboard-1.4.1.apk`.
  SHA-256: `4FFF37EC742ED59CFB06C58D7F830CF2B1B0B44F8BFF455F1AFB6A448D45898E`.

### Web

- `/app/download` and `/app/keyboard` now advertise v1.4 as the current Android build, keep the v1.3 iOS release link,
  and publish the v1.4 APK checksum.
- Source package `public/download/dangme-native-keyboards.zip` regenerated with the v1.4 Android sources.
  SHA-256: `D70DCF6EE6FC98D71F1DF0C8884C73C2E634A381D9F2A1608C58EBCC8BB76F9F`.

### Verification status

- Static verification: `scripts/verify-keyboards-v1.4.py`. The v1.3 verifier remains for the v1.3 release.
- Built locally with `aapt2`/`javac`/`d8`/`zipalign`/`apksigner`; APK signature verified against the existing debug key.
- No Android device/emulator was available locally; no on-device runtime testing is claimed.

## v1.3

Native keyboard review-fix release for Android, iOS and the web keyboard. Version strings are
`1.3` / versionCode `4` (Android) and `1.3` (build `4`) on iOS.

### Android

- Platform-aware input types and editor return actions (`Go / Search / Send / Done / Next / ↵`).
- Numeric/decimal fields open the `?123` layout; the numeric layout keeps all seven vowel variation charts,
  punctuation and the eight common currency symbols (`₵ ₦ ₣ R $ € £ ¢`), with `$` only in the currency row.
- Pinned bottom row (page switch, 😀, comma, space, dot, backspace, Return) while key content scrolls.
- Minimum 44dp touch targets for every key; narrow screens scroll rows instead of shrinking keys.
- Punctuation, currencies, numbers and variations are committed as literal text (no composing underline).
- Suggestion searches are debounced (~90 ms).
- Emoji page: Recents as the first tab, skin-tone modifiers via press-and-slide, family/ZWJ emoji.
- Debug-signed with the same key as v1.0–v1.2, so the install updates in place.
- Built APK: `native-keyboard/DangmeKeyboard-1.3.apk` (~1.9 MB), served at `/download/DangmeKeyboard-1.3.apk`.
  SHA-256: `504A7CC7B318B2BEA4847B70FA58ED07AADB26E55786BB6DFB7DBE8FA95D13CB`.

### iOS

- `MARKETING_VERSION = 1.3`, `CURRENT_PROJECT_VERSION = 4` in `project.pbxproj`.
- Same keyboard parity fixes as Android: input-type/return-key adaptation, numeric layout, pinned bottom row,
  44pt touch targets, committed literal punctuation/currencies, debounced suggestions (~100 ms).
- Emoji page: Recents persisted locally, skin-tone popups, family/ZWJ emoji in the people category.
- Privacy manifests (`PrivacyInfo.xcprivacy`) in both app and keyboard targets declare no tracking,
  no collected data types and no accessed API types.
- Release: `https://github.com/jacobtser/Dangme-keyboard/releases/tag/ios-v1.3`.
  IPA SHA-256: `D52A957783B15104A7A5811AB4D24184B3A1669B39AC719121DE62F577A14E85`.

### Web

- `/app/download`: v1.3 links/labels; Android `DangmeKeyboard-1.3.apk` (1.9 MB), iOS v1.3 release link with a
  local unsigned IPA fallback, and the final APK/IPA checksums.
- `/app/keyboard`: bottom row uses `Ɛ` and `Ɔ` (no `Ŋ`); symbols/currency arrays match the native common set
  (`₵ ₦ ₣ R $ € £ ¢`) with punctuation/symbols separated; currency keys insert literal text;
  native-keyboard promos updated to v1.3 and the new links.
- Source package: `public/download/dangme-native-keyboards.zip` SHA-256
  `2B2AC02D5D7FC16704C8AFBAF73BCDE3E65B84D9B04B93904CEA46DE8EA25118`.

### Verification status

- Static verification only: `scripts/verify-keyboards-v1.3.py` checks the required tokens, version strings,
  privacy manifests, themes, touch targets and absence of `Ŋ` in the specified source files.
- No Android device/emulator or iPhone was available locally; no runtime/device testing is claimed.
- Android APK was rebuilt from the committed v1.3 source; IPA was built by GitHub Actions run `44848690393`.
- Final APK, IPA and source ZIP hashes are recorded above and in the v1.3 release.

## v1.1 / v1.2 (history)

- v1.2 — Android versionCode `3`: punctuation, the eight common currency symbols and the full categorized emoji
  page; iOS host app + keyboard extension with light/dark themes. Android APK SHA-256
  `536630E05072A11C0AB05158DC23647400748136D8FAEACFA8F3423FA38BDCE1` (~1.8 MB).
- v1.1 — earlier Android build (debug-signed, in-place update line). APK SHA-256
  `7802CB8FECDE644DE554F668B83FC6B6675111ADAE8AD552BA4A2523CC8A4F39`.
