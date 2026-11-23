# Dã́ngme Keyboard v1.3 — release notes

v1.3 is a review-fix release for the native Android and iOS keyboards and the web keyboard.
Android is version `1.3` (versionCode `4`); iOS is version `1.3` (build `4`). The web
`/download` and `/app/keyboard` pages now point at the v1.3 artifacts.

## What changed

- Platform-aware input types and return actions; numeric/decimal fields start on `?123`.
- Pinned bottom row on every page; minimum 44dp (Android) / 44pt (iOS) touch targets.
- Punctuation, currencies, numbers and vowel variations committed as literal text.
- Debounced suggestions (~90 ms Android, ~100 ms iOS).
- Emoji page: Recents first tab, skin-tone press-and-slide, family/ZWJ emoji.
- Web keyboard parity: `Ɛ` and `Ɔ` on the bottom row (no `Ŋ`), and the same eight common
  currency symbols as native (₵ ₦ ₣ R $ € £ ¢).

## Signing continuity and updates

- The Android APK v1.3 is debug-signed with the **same debug key** as v1.0, v1.1 and v1.2.
  An existing install therefore updates **in place**: install the new APK over the old one,
  then re-check **Settings → Languages & input → On-screen keyboard → Dã́ngme Keyboard** if
  the system disabled it during the update. Keyboard settings and enabled state are kept.
- If an installer reports a signature conflict, the previous install was signed by a
  different key (for example a locally rebuilt APK); uninstall that copy first. This is not
  expected for the published v1.3 artifact.
- iOS remains an **unsigned** build. Re-sideload with Sideloadly or AltStore; a free Apple ID
  signature lasts 7 days, a paid account about 1 year. The keyboard is enabled under
  **Settings → General → Keyboard → Keyboards → Add New Keyboard… → Dã́ngme Keyboard**.

## Why emoji live inside the keyboard

A custom iOS keyboard extension cannot open the system emoji panel (and Android IMEs cannot
reliably hand off to a specific system emoji picker without leaving the current text field).
The keyboard therefore includes its own categorized emoji page, reachable from the 😀 key on
the pinned bottom row. Recents are stored locally (Android shared preferences / iOS
`UserDefaults`) and never leave the device.

## Unicode choices

- Emoji are standard Unicode scalar sequences, including ZWJ families and Fitzpatrick
  skin-tone modifiers; no private-use glyphs or custom images are used.
- Currency symbols are the eight standard Unicode characters `₵ ₦ ₣ R $ € £ ¢`; `$` appears
  only in the currency row, while the symbol row uses `~`. They are inserted as committed
  literal text, not as a composing string.
- Dangme vowel forms use standard Latin letters with combining diacritics (tone marks and
  nasalisation), so text copies and searches like ordinary Unicode.

## The no-ŋ decision

The Dangme keyboard intentionally does **not** include `ŋ` / `Ŋ`. The special row contains
only `ɛ` and `ɔ`, matching the established Dã́ngme orthography used by this project. The
letter was removed from the web keyboard bottom row in v1.3 for parity. The Keyman source
package may still contain legacy `Ŋ` definitions; build/source artifacts are outside the
scope of the v1.3 native keyboards and are unchanged.

## Verification status and caveats

- Verification is **static only**: `python scripts/verify-keyboards-v1.3.py` checks source
  tokens, versions, themes, touch targets, privacy manifests and the absence of `Ŋ` in the
  specified files. All checks pass at the time of this release.
- The Android build workflow (`.github/workflows/android-apk.yml`) and the iOS workflow build
  from source in CI. No Android device/emulator and no iPhone were available locally, so
  **no runtime or device testing is claimed**. Before shipping widely, test on a physical
  device in light/dark mode, portrait/landscape, and across several apps and field types.
  Secure text fields normally disallow third-party keyboards by design.
- Final SHA-256 values: APK `504A7CC7B318B2BEA4847B70FA58ED07AADB26E55786BB6DFB7DBE8FA95D13CB`,
  IPA `D52A957783B15104A7A5811AB4D24184B3A1669B39AC719121DE62F577A14E85`, source ZIP
  `2B2AC02D5D7FC16704C8AFBAF73BCDE3E65B84D9B04B93904CEA46DE8EA25118`.

## How to verify hashes

Android (Windows PowerShell):

```powershell
Get-FileHash .\DangmeKeyboard-1.3.apk -Algorithm SHA256
```

Compare the result with `504A7CC7B318B2BEA4847B70FA58ED07AADB26E55786BB6DFB7DBE8FA95D13CB`
(case-insensitive) and with the value in `CHANGELOG.md` and
`native-keyboard/android/README_KEYBOARD.md`.

macOS / Linux:

```sh
shasum -a 256 DangmeKeyboard-1.3.apk
# or: sha256sum DangmeKeyboard-1.3.apk
```

For iOS, download the artifact from the
[v1.3 release](https://github.com/jacobtser/Dangme-keyboard/releases/tag/ios-v1.3), compute
its SHA-256 the same way, and compare it with
`D52A957783B15104A7A5811AB4D24184B3A1669B39AC719121DE62F577A14E85`. Verify the source ZIP
against `2B2AC02D5D7FC16704C8AFBAF73BCDE3E65B84D9B04B93904CEA46DE8EA25118`.
A mismatch means the file is not the published build — do not install it.
