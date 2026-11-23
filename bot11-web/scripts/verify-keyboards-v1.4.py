#!/usr/bin/env python3
"""Static verification for the Dangme keyboards v1.4.1 release.

Python 3 standard library only. Run from anywhere:

    python scripts/verify-keyboards-v1.4.py

Checks the Android/iOS/web keyboard sources, the v1.4 appearance and layout
fixes, the published checksums, and the absence of the capital Engma letter.
It never reads or modifies binaries.
"""

from __future__ import annotations

import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NATIVE = ROOT / "native-keyboard"
ANDROID = NATIVE / "android"
IOS = NATIVE / "ios"

ANDROID_JAVA = sorted((ANDROID / "app/src/main/java").rglob("*.java"))
ANDROID_LAYOUTS = sorted((ANDROID / "app/src/main/res/layout").rglob("*.xml"))
ANDROID_SERVICE = ANDROID / "app/src/main/java/com/dangme/keyboard/DangmeImeService.java"
ANDROID_SETTINGS_ACTIVITY = ANDROID / "app/src/main/java/com/dangme/keyboard/SettingsActivity.java"
ANDROID_SETTINGS = ANDROID / "app/src/main/java/com/dangme/keyboard/KeyboardSettings.java"
ANDROID_THEME = ANDROID / "app/src/main/java/com/dangme/keyboard/KeyboardTheme.java"
ANDROID_SETTINGS_LAYOUT = ANDROID / "app/src/main/res/layout/activity_settings.xml"
ANDROID_METHOD = ANDROID / "app/src/main/res/xml/method.xml"
ANDROID_GRADLE = ANDROID / "app/build.gradle"
ANDROID_MANIFEST = ANDROID / "build-manual/AndroidManifest.xml"
LEGACY_ANDROID_MANIFEST = ANDROID / "AndroidManifest.xml"
ANDROID_README = ANDROID / "README_KEYBOARD.md"
LIGHT_COLORS = ANDROID / "app/src/main/res/values/colors.xml"
DARK_COLORS = ANDROID / "app/src/main/res/values-night/colors.xml"

IOS_SWIFT = IOS / "DangmeKeyboard/DangmeKeyboardKeyboard/KeyboardViewController.swift"
IOS_SWIFT_COPY = IOS / "KeyboardViewController.swift"
IOS_PBXPROJ = IOS / "DangmeKeyboard/DangmeKeyboard.xcodeproj/project.pbxproj"
IOS_README = IOS / "README.md"
IOS_PRIVACY = [
    IOS / "DangmeKeyboard/DangmeKeyboardKeyboard/PrivacyInfo.xcprivacy",
    IOS / "DangmeKeyboard/DangmeKeyboard/PrivacyInfo.xcprivacy",
]


def first_existing(*paths: Path) -> Path:
    for candidate in paths:
        if candidate.is_file():
            return candidate
    return paths[0]


WEB_KEYBOARD = first_existing(ROOT / "app/app/keyboard/page.tsx", ROOT / "web/keyboard-page.tsx")
WEB_KEYBOARD_APP = first_existing(ROOT / "public/keyboard-app/index.html", ROOT / "keyboard-app/index.html")
WEB_COMPONENT = ROOT / "components/DangmeKeyboard.tsx"
WEB_DOWNLOAD = first_existing(ROOT / "app/app/download/page.tsx", ROOT / "README.md")
ANDROID_MANIFEST = first_existing(ANDROID_MANIFEST, LEGACY_ANDROID_MANIFEST)

VOWEL_BASES = ["a", "e", "ɛ", "i", "o", "ɔ", "u"]
VOWEL_VARIATIONS = {
    "a": ["ã̀", "ã́", "ā", "ã̄"],
    "e": ["è", "é", "ē"],
    "ɛ": ["ɛ̃̀", "ɛ̃́", "ɛ̄", "ɛ̃̄"],
    "i": ["ĩ̀", "ĩ́", "ī", "ĩ̄"],
    "o": ["ò", "ó", "ō"],
    "ɔ": ["ɔ̃̀", "ɔ̃́", "ɔ̄", "ɔ̃̄"],
    "u": ["ũ̀", "ṹ", "ū", "ũ̄"],
}
CURRENCIES = ["₵", "₦", "₣", "R", "$", "€", "£", "¢"]
APK_SHA256 = "4FFF37EC742ED59CFB06C58D7F830CF2B1B0B44F8BFF455F1AFB6A448D45898E"
IPA_SHA256 = "D52A957783B15104A7A5811AB4D24184B3A1669B39AC719121DE62F577A14E85"
ZIP_SHA256 = "D70DCF6EE6FC98D71F1DF0C8884C73C2E634A381D9F2A1608C58EBCC8BB76F9F"
EMOJI_CATEGORY_LABELS = ["🕘", "😀", "👤", "🐻", "🍎", "🚗", "⚽", "💡", "🏳️"]
SKIN_TONES = ["🏻", "🏼", "🏽", "🏾", "🏿"]
ZWJ_FAMILY = "👨‍👩‍👧‍👦"
PUNCTUATION = ["?", "!", "'", '"', ":", ";", "/", "\\", "_", "="]
THEME_IDS = ["system", "light", "dark", "kente", "ocean", "rose", "custom"]

PRIVACY_KEYS = [
    "NSPrivacyTracking",
    "NSPrivacyTrackingDomains",
    "NSPrivacyCollectedDataTypes",
    "NSPrivacyAccessedAPITypes",
]

FAILURES: list[str] = []
CHECK_COUNT = 0


def check(name: str, condition: bool, detail: str = "") -> bool:
    global CHECK_COUNT
    CHECK_COUNT += 1
    if condition:
        print(f"PASS: {name}")
    else:
        message = f"FAIL: {name}"
        if detail:
            message += f" -- {detail}"
        print(message)
        FAILURES.append(name)
    return bool(condition)


def label(path: Path) -> str:
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return str(path).replace("\\", "/")


def read(path: Path) -> str:
    try:
        return unicodedata.normalize("NFC", path.read_text(encoding="utf-8-sig"))
    except (OSError, UnicodeError) as exc:
        check(f"readable {label(path)}", False, exc.__class__.__name__)
        return ""


def require_file(path: Path, name: str) -> bool:
    return check(f"{name} exists", path.is_file(), label(path))


def contains_all(text: str, tokens: list[str]) -> bool:
    return all(unicodedata.normalize("NFC", token) in text for token in tokens)


def verify_no_raw_nj() -> None:
    targets: list[tuple[str, Path]] = []
    for path in ANDROID_JAVA + ANDROID_LAYOUTS:
        targets.append(("Android main Java/layout", path))
    targets.append(("iOS compiled Swift", IOS_SWIFT))
    targets.append(("iOS Swift convenience copy", IOS_SWIFT_COPY))
    targets.append(("web keyboard page", WEB_KEYBOARD))
    targets.append(("served keyboard app", WEB_KEYBOARD_APP))
    if WEB_COMPONENT.is_file():
        targets.append(("web input component", WEB_COMPONENT))
    for scope, path in targets:
        check(f"no raw U+014A in {scope}: {label(path)}", "\u014a" not in read(path))


def verify_vowels(android: str, ios: str) -> None:
    for scope, text in (("Android", android), ("iOS", ios)):
        bases = VOWEL_BASES + [base.upper() for base in VOWEL_BASES]
        check(f"{scope}: 7 vowel bases (lower and upper)", contains_all(text, bases))
        for base, variations in VOWEL_VARIATIONS.items():
            lower_ok = contains_all(text, variations)
            upper_ok = contains_all(text, [token.upper() for token in variations])
            check(f"{scope}: {base.upper()} variation set", lower_ok and upper_ok)
        check(
            f"{scope}: combining diacritics present",
            "\u0300" in text and "\u0301" in text and "\u0304" in text,
        )
    check("Android: only ɛ and ɔ on main keyboard", '"ɛ","ɔ"' in android or '"ɛ", "ɔ"' in android)
    check("Android: capital Engma not a key", "SPECIAL_ROW" in android and "ŋ" not in android.split("SPECIAL_ROW")[1][:80])


def verify_currencies(android: str, ios: str, web: str, web_app: str) -> None:
    for scope, text in (("Android", android), ("iOS", ios), ("web", web), ("web app", web_app)):
        check(f"{scope}: all 8 common currencies", contains_all(text, CURRENCIES))
        check(f"{scope}: no legacy currency symbols", "₲" not in text and "¤" not in text)


def verify_emoji(android: str, ios: str) -> None:
    for scope, text in (("Android", android), ("iOS", ios)):
        check(f"{scope}: emoji category labels", contains_all(text, EMOJI_CATEGORY_LABELS))
        check(
            f"{scope}: ZWJ family emoji",
            "\u200d" in text and unicodedata.normalize("NFC", ZWJ_FAMILY) in text,
        )
        check(f"{scope}: skin-tone modifiers", contains_all(text, SKIN_TONES))
        check(f"{scope}: emoji Recents", "recent" in text.lower())


def verify_touch_targets(android: str, ios: str) -> None:
    check("Android: 44dp touch targets", re.search(r"dp\s*\(\s*44\s*\)", android) is not None)
    check("iOS: 44pt touch targets", re.search(r"minimumTouch[^=]*=\s*44", ios) is not None)


def verify_theme(android: str, ios: str, light: str, dark: str) -> None:
    color_re = re.compile(r'<color\s+name="([^"]+)"\s*>\s*(#[0-9A-Fa-f]{6,8})\s*</color>')
    light_colors = dict(color_re.findall(light))
    dark_colors = dict(color_re.findall(dark))
    shared = set(light_colors) & set(dark_colors)
    check("Android: light/dark color sets defined", len(shared) >= 8)
    key_colors = ["kb_bg", "kb_key_bg", "kb_key_text", "kb_accent"]
    check(
        "Android: color pairs have light and dark definitions",
        all(name in shared and light_colors[name] != dark_colors[name] for name in key_colors),
    )
    check("iOS: dark appearance trait", "userInterfaceStyle == .dark" in ios)
    check("iOS: light/dark color pairs", len(re.findall(r"isDark\s*\?", ios)) >= 6)


def verify_versions(android_readme: str, ios_readme: str, gradle: str, manifest: str, pbxproj: str) -> None:
    check("Android gradle: versionCode 6", re.search(r"versionCode\s+6\b", gradle) is not None)
    check("Android gradle: versionName 1.4.1", re.search(r'versionName\s+"1\.4\.1"', gradle) is not None)
    if "android:versionCode=" in manifest:
        check("Android manifest: versionCode 6", 'android:versionCode="6"' in manifest)
        check("Android manifest: versionName 1.4.1", 'android:versionName="1.4.1"' in manifest)
    else:
        print("SKIP: Android manifest version (legacy manifest has no versionCode)")
    check("iOS pbxproj: build 4", "CURRENT_PROJECT_VERSION = 4;" in pbxproj)
    check("iOS pbxproj: marketing 1.3", "MARKETING_VERSION = 1.3;" in pbxproj)
    check("Android README: v1.4.1/versionCode 6", "1.4.1" in android_readme and "versionCode 6" in android_readme)
    check("iOS README: v1.3/build 4", "1.3" in ios_readme and "build 4" in ios_readme.lower())


def verify_punctuation_and_switching(android: str, ios: str, method: str) -> None:
    android_row = next((line for line in android.splitlines() if "PUNCTUATION_ROW" in line), "")
    ios_row = next((line for line in ios.splitlines() if "punctuationRow" in line), "")
    check("Android: literal punctuation row", contains_all(android_row, PUNCTUATION))
    check("iOS: literal punctuation row", contains_all(ios_row, PUNCTUATION))
    check("Android: literal commit path", "onCommitExact" in android)
    check("iOS: literal commit path", "insertExact" in ios)
    check(
        "Android: method.xml supports switching",
        'supportsSwitchingToNextInputMethod="true"' in method,
    )


def verify_v13_fixes(android: str, ios: str) -> None:
    check(
        "Android: input types and return actions",
        contains_all(android, ["inputType", "IME_ACTION", "TYPE_MASK_CLASS"]),
    )
    check("Android: numeric layout", "numericInput" in android and "decimalInput" in android)
    check("Android: pinned bottom row", "installBottomRow" in android and "bottomRowContainer" in android)
    check(
        "Android: debounced suggestions",
        "postDelayed" in android and "pendingSuggestionSearch" in android,
    )
    check(
        "iOS: input types and return actions",
        contains_all(ios, ["returnKeyType", "textDocumentProxy"]),
    )
    check("iOS: numeric layout", "numberRow" in ios)
    check("iOS: pinned bottom row", "bottomStack" in ios and "installBottomRow" in ios)
    check(
        "iOS: debounced suggestions",
        "suggestionDebounceSeconds" in ios and "DispatchWorkItem" in ios,
    )


def verify_v14_fixes(android: str, settings_activity: str, settings: str, theme: str,
                     layout: str, manifest: str) -> None:
    check("v1.4: dynamic key-area height (no blank band)", "fitKeysHeight" in android)
    check("v1.4: compact keys remove 64dp minimum width", "setMinWidth(0)" in android)
    check("v1.4: gear key opens appearance settings", "makeSettingsButton" in android
          and "openAppearanceSettings" in android)
    check("v1.4: backspace button on every page", "makeBackspaceButton" in android
          and android.count("makeBackspaceButton(") >= 5)
    check("v1.4: long-press clear all", "onClearAll" in android
          and "getTextBeforeCursor" in android and "getTextAfterCursor" in android)
    check("v1.4: theme-aware keys, not static resources", "keyBg(" in android
          and "KeyboardTheme" in android)
    check("v1.4: settings screen exists", bool(settings_activity.strip()))
    check("v1.4: settings layout exists", bool(layout.strip()))
    check("v1.4: settings activity registered in manifest", ".SettingsActivity" in manifest)
    check("v1.4: appearance preferences and image storage", "KEY_BG_OPACITY" in settings
          and "IMAGE_NAME" in settings and "hasImage" in settings)
    check("v1.4: background modes (theme/photo/transparent)",
          contains_all(settings, ["BG_THEME", "BG_IMAGE", "BG_TRANSPARENT"]))
    check("v1.4: all theme presets defined", contains_all(settings, THEME_IDS))
    check("v1.4: gallery photo picker", "ACTION_OPEN_DOCUMENT" in settings_activity
          and "importImage" in settings_activity)
    check("v1.4: opacity slider in settings", "opacity_seek" in layout and "opacitySeek" in settings_activity)
    check("v1.4: custom color pickers", "openColorDialog" in settings_activity
          and "KEY_CUSTOM_ACCENT" in settings)
    check("v1.4: transparent keyboard window", "applyWindowTransparency" in android)
    check("v1.4: live appearance updates", "OnSharedPreferenceChangeListener" in android)
    check("v1.4: background bitmap cleanup", "onDestroy" in android and ".recycle()" in android)
    check("v1.4: theme drawables generated at runtime", "GradientDrawable" in theme)
    check("v1.4: settings reachable from launcher", "keyboard_settings" in layout or "SettingsActivity" in settings_activity)


def verify_privacy_manifests() -> None:
    for path in IOS_PRIVACY:
        found = require_file(path, f"privacy manifest {label(path)}")
        if found:
            text = read(path)
            check(
                f"privacy manifest keys: {label(path)}",
                contains_all(text, PRIVACY_KEYS),
            )


def verify_web(web: str, download: str, notes: str, changelog: str, zip_hash_file: str) -> None:
    check("web: bottom row uses Ɛ and Ɔ", '"Ɛ", "Ɔ"' in web)
    check("web: no duplicate currency handling", "SYMBOLS.filter" not in web)
    check("web: v1.4.1 Android link", "/download/DangmeKeyboard-1.4.1.apk" in web
          and "/download/DangmeKeyboard-1.2.apk" not in web)
    check("web: iOS v1.3 release link", "releases/tag/ios-v1.3" in web)
    check("web: local unsigned IPA fallback", "/download/DangmeKeyboard-unsigned.ipa" in web)
    check("web: recents/skin tones/ZWJ and pinned row promo", contains_all(
        web.lower(), ["recents", "skin tones", "zwj", "pinned bottom row"]
    ))
    download_upper = download.upper()
    check(
        "download: v1.4.1 Android link and label",
        "DangmeKeyboard-1.4.1.apk" in download and "1.9 MB" in download and "v1.4" in download,
    )
    check(
        "download: iOS v1.3 release and local fallback",
        "releases/tag/ios-v1.3" in download and "DangmeKeyboard-unsigned.ipa" in download,
    )
    check(
        "download: final APK/IPA SHA-256 values",
        APK_SHA256 in download_upper and IPA_SHA256 in download_upper,
    )
    check("download: source zip kept", "dangme-native-keyboards.zip" in download)
    check("notes: v1.4 APK hash", APK_SHA256 in notes.upper())
    check("notes: v1.4 source zip hash", ZIP_SHA256 in notes.upper())
    check("changelog: v1.4 hash", APK_SHA256 in changelog.upper())
    check("source zip checksum file matches v1.4", APK_SHA256 in zip_hash_file.upper())


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")
    except (AttributeError, OSError):
        pass

    check("Android main Java sources present", bool(ANDROID_JAVA))
    check("Android main layouts present", bool(ANDROID_LAYOUTS))
    for path in (ANDROID_SERVICE, ANDROID_SETTINGS_ACTIVITY, ANDROID_SETTINGS, ANDROID_THEME,
                 ANDROID_SETTINGS_LAYOUT, ANDROID_METHOD, ANDROID_GRADLE, ANDROID_MANIFEST,
                 ANDROID_README, LIGHT_COLORS, DARK_COLORS, IOS_SWIFT, IOS_SWIFT_COPY,
                 IOS_PBXPROJ, IOS_README, WEB_KEYBOARD, WEB_KEYBOARD_APP, WEB_DOWNLOAD):
        require_file(path, f"source {label(path)}")

    android = read(ANDROID_SERVICE)
    ios = read(IOS_SWIFT)
    web = read(WEB_KEYBOARD)
    web_app = read(WEB_KEYBOARD_APP)
    download = read(WEB_DOWNLOAD)
    notes = read(ROOT / "RELEASE_NOTES_v1.4.md")
    changelog = read(ROOT / "CHANGELOG.md")
    zip_hash_file = read(ROOT / "public/download/DangmeKeyboard-1.4.1.apk.sha256")

    verify_no_raw_nj()
    verify_vowels(android, ios)
    verify_currencies(android, ios, web, web_app)
    verify_emoji(android, ios)
    verify_touch_targets(android, ios)
    verify_theme(android, ios, read(LIGHT_COLORS), read(DARK_COLORS))
    verify_versions(
        read(ANDROID_README), read(IOS_README), read(ANDROID_GRADLE),
        read(ANDROID_MANIFEST), read(IOS_PBXPROJ),
    )
    verify_punctuation_and_switching(android, ios, read(ANDROID_METHOD))
    verify_v13_fixes(android, ios)
    verify_v14_fixes(
        android, read(ANDROID_SETTINGS_ACTIVITY), read(ANDROID_SETTINGS),
        read(ANDROID_THEME), read(ANDROID_SETTINGS_LAYOUT), read(ANDROID_MANIFEST),
    )
    verify_privacy_manifests()
    verify_web(web, download, notes, changelog, zip_hash_file)

    if FAILURES:
        print(f"FAIL: {len(FAILURES)} of {CHECK_COUNT} checks failed")
        return 1
    print(f"PASS: all {CHECK_COUNT} checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
