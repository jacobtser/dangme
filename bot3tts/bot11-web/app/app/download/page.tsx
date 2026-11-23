export default function DownloadPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-6 text-center">
      <h1 className="text-4xl font-extrabold">Native Keyboards</h1>
      <p className="max-w-xl text-muted">
        Install the built Android and iOS keyboards, or download the source packages. Android v1.4.1 adds appearance
        settings, photo/transparent backgrounds, a blank-space fix and a backspace on every page.
      </p>
      <a
        href="/download/DangmeKeyboard-1.4.1.apk"
        download
        className="rounded-full bg-ink-900 px-6 py-3 text-white font-bold hover:bg-ink-800 transition"
      >
        Download Android APK v1.4.1 (1.9 MB)
      </a>
      <p className="max-w-xl text-sm text-muted">
        After installing, open <strong>Dã́ngme Keyboard</strong>, tap “Enable keyboard”,
        turn it on, then tap “Choose keyboard”. In v1.4.1, tap the ⚙ gear on the keyboard (or “Keyboard appearance” in the
        app) to choose a theme, a photo background or a see-through keyboard. Long-press backspace to clear the whole
        field. The APK is debug-signed with the same key as earlier versions, so it updates in place.
      </p>
      <a
        href="https://github.com/jacobtser/Dangme-keyboard/releases/tag/ios-v1.3"
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full bg-ink-900 px-6 py-3 text-white font-bold hover:bg-ink-800 transition"
      >
        iOS v1.3 — unsigned build (release page)
      </a>
      <p className="max-w-xl text-sm text-muted">
        Android v1.4.1 SHA-256: <code>4FFF37EC742ED59CFB06C58D7F830CF2B1B0B44F8BFF455F1AFB6A448D45898E</code>.
        iOS v1.3 SHA-256: <code>D52A957783B15104A7A5811AB4D24184B3A1669B39AC719121DE62F577A14E85</code>.
        Local fallback: <a className="underline" href="/download/DangmeKeyboard-unsigned.ipa" download>DangmeKeyboard-unsigned.ipa</a>.
      </p>
      <p className="max-w-xl text-sm text-muted">
        Previous Android v1.3 is still available at{" "}
        <a className="underline" href="/download/DangmeKeyboard-1.3.apk" download>DangmeKeyboard-1.3.apk</a>.
      </p>
      <p className="max-w-xl text-sm text-muted">
        iPhones use <strong>.ipa</strong>, not APK. Install the unsigned IPA with{" "}
        <a className="underline" href="https://sideloadly.io" target="_blank" rel="noopener noreferrer">Sideloadly</a>{" "}
        or AltStore and your Apple ID (free signing lasts 7 days; re-sideload to renew). Then enable{" "}
        <strong>Dã́ngme Keyboard</strong> in Settings → General → Keyboard → Keyboards.
      </p>
      <a
        href="/download/dangme-native-keyboards.zip"
        download
        className="rounded-full border border-line bg-surface px-6 py-3 font-bold text-fg hover:border-accent hover:text-accent transition"
      >
        Download Source Package (ZIP)
      </a>
      <ul className="mt-6 text-left text-sm text-muted space-y-2">
        <li>• Android: <code>native-keyboard/android/</code> (buildable Gradle project + v1.4 source)</li>
        <li>• iOS: <code>native-keyboard/ios/</code> (Xcode project + unsigned IPA)</li>
        <li>• Windows: <code>native-keyboard/windows/</code> (C#)</li>
      </ul>
    </main>
  );
}
