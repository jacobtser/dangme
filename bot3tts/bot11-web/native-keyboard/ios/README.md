# Dã́ngme Keyboard (iOS)

This folder contains an iOS host app + custom keyboard extension for Dã́ngme, version **1.3 (build 4)**.

## What's included

- **`DangmeKeyboard/`** — Xcode project with:
  - **`DangmeKeyboard` (app target):** host app with setup instructions and cowry app icon.
  - **`DangmeKeyboardKeyboard` (keyboard extension):** custom keyboard implementation.
- **`KeyboardViewController.swift`** (top-level) — byte-identical convenience copy of the extension controller.
- **`PrivacyInfo.xcprivacy`** in both the app and keyboard target folders — privacy manifests declaring no tracking, no collected data types, no accessed API types and no tracking domains.

## Keyboard features (v1.3)

- QWERTY layout with **`ɛ` and `ɔ` always visible** on the main keyboard. `ŋ` is intentionally **not** included.
- **Long-press + slide** variations for all 7 Dangme vowels (`a, e, ɛ, i, o, ɔ, u`), each with its own tone/intonation forms. The panel appears **inside the keyboard, directly above the pressed vowel**; slide to choose. In Shift/Caps the variations are capitalized. Variation characters are inserted verbatim (never re-cased).
- **`?123` page with every vowel variation**: numbers and symbols at the top, then a scrollable 7-column chart of all seven vowels and all their intonations. Tap any variation to insert it; `Aa` switches the chart to capitals and `ABC` returns to letters.
- **Punctuation (`? ! ' " : ; / \ _ =`) and all 8 common currency symbols (`₵ ₦ ₣ R $ € £ ¢`)** on the `?123` page. `$` appears only in the currency row; the symbol row uses `~`. Numbers, punctuation, symbols and currencies are inserted as **committed literal text** (no underlined composing string).
- **😀 categorized emoji page** inside the keyboard — smileys, people, animals, food, travel, activities, objects and flags, plus:
  - **Recents** as the first tab, persisted in `UserDefaults` (max 24, updated on every emoji insertion).
  - **Expanded family / ZWJ emoji** in the people category (e.g. 👨‍👩‍👧‍👦, 👩‍👩‍👧‍👦, 👨‍❤️‍👨, 👩‍💻).
  - **Long-press skin tones** (🏻🏼🏽🏾🏿) on skin-tone-capable people/body emoji, shown in a popup above the key with slide selection like vowel variations.
- **Dangme ⇄ English suggestions** that narrow as you type, with **faint meanings/translations** (loaded from bundled `suggestions.json`), debounced ~100 ms per keystroke. In secure-looking contexts the meaning line is suppressed.
- **Input-type and return-key adaptations**: numeric/decimal/number-pad/ASCII numbers-and-punctuation fields default to the `?123` page; the Return key adapts to **Go / Search / Send / Done / Next / Return** (fallback ↵); the globe 🌐 keyboard-switch key is enabled; first letter and post-sentence auto-capitalization are applied.
- **Pinned bottom row**: the `?123` / `ABC`, 😀, comma, space, dot, backspace and Return keys stay visible on every page while the content above scrolls.
- **44 × 44 pt minimum touch targets** for every key, tab, chart cell, emoji cell, candidate and row button; rows scroll horizontally on narrow screens so all keys remain reachable and enabled.
- **Adaptive keyboard height** based on available screen size/orientation via `preferredContentSize`.
- **Light and dark** appearance (follows the system).
- Real cowry-shell app icon.

## Ready-built IPA

The unsigned v1.3 IPA is published here and in the release:

- **File:** `DangmeKeyboard-unsigned.ipa` (also served by the web app at `/download/DangmeKeyboard-unsigned.ipa`)
- **Release:** https://github.com/jacobtser/Dangme-keyboard/releases/tag/ios-v1.3
- **SHA-256:** `D52A957783B15104A7A5811AB4D24184B3A1669B39AC719121DE62F577A14E85`
- Version **1.3 (build 4)**.

Install on an iPhone/iPad:

1. Download the `.ipa` to a Windows PC or Mac.
2. Install [Sideloadly](https://sideloadly.io) (or AltStore) and connect the iPhone.
3. Drag the IPA into Sideloadly, enter your Apple ID, and start the install.
4. On the iPhone: **Settings → General → VPN & Device Management** → trust your developer certificate.
5. **Settings → General → Keyboard → Keyboards → Add New Keyboard… → Dã́ngme Keyboard**, then switch to it with the globe 🌐 key in any text field.

> The IPA is **unsigned**. A free Apple ID signature lasts 7 days (re-sideload to renew); a paid Apple Developer account gives 1 year. Installing without a signing tool is not possible on iOS.

## Build in the cloud (GitHub Actions)

`.github/workflows/ios-ipa.yml` builds an unsigned IPA on a GitHub-hosted macOS runner (`macos-latest`) and uploads it as the `DangmeKeyboard-unsigned-ipa` artifact. It runs on every push that touches `native-keyboard/ios/**`, or manually from the **Actions** tab.

## Build and run locally (requires macOS + Xcode)

1. Open `DangmeKeyboard/DangmeKeyboard.xcodeproj` in Xcode.
2. Select your development team/signing for both targets (`DangmeKeyboard` and `DangmeKeyboardKeyboard`) if needed, and adjust bundle identifiers to ones you control.
3. Choose an iOS device or simulator and run the **DangmeKeyboard** scheme.
4. On device: **Settings → General → Keyboard → Keyboards → Add New Keyboard… → Dã́ngme Keyboard**, then switch to it with the globe key in any text field.

> **Device testing is still required.** The v1.3 changes (privacy manifest packaging, pinned row, popup gestures, input-type adaptation and 44 pt targets) were not compiled or run in this environment. Verify on a physical iPhone/iPad across light/dark mode, portrait/landscape and several apps/text field types before shipping. Secure text fields normally disallow third-party keyboards by design.

## Data

- Suggestion data is bundled as `DangmeKeyboardKeyboard/suggestions.json` (runtime set). To refresh it, regenerate with `scripts/build_keyboard_suggestions.py` and replace the bundled file.
- Emoji Recents are stored locally per-device in `UserDefaults` under `dangme.keyboard.emoji.recents` and never leave the device.
