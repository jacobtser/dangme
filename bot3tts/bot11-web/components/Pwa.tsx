"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function isIos() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) || (ua.includes("mac") && "ontouchend" in window);
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (window.navigator as any).standalone === true;
}

export default function Pwa() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIos, setShowIos] = useState(false);
  const [updateReady, setUpdateReady] = useState<ServiceWorkerRegistration | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandalone()) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    if (isIos()) {
      const seen = window.localStorage.getItem("pwa-ios-hint-dismissed");
      if (!seen) setShowIos(true);
    }

    if ("serviceWorker" in navigator) {
      const register = async () => {
        try {
          const reg = await navigator.serviceWorker.register("/sw.js");
          const checkUpdate = () => { reg.update().catch(() => {}); };
          checkUpdate();
          window.addEventListener("focus", checkUpdate);
          document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") checkUpdate();
          });
          if (reg.waiting) setUpdateReady(reg);
          reg.addEventListener("updatefound", () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener("statechange", () => {
              if (nw.state === "installed" && navigator.serviceWorker.controller) {
                setUpdateReady(reg);
              }
            });
          });
          let refreshing = false;
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (refreshing) return;
            refreshing = true;
            window.location.reload();
          });
        } catch {
          // Ignore SW registration failures.
        }
      };
      register();
    }

    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (dismissed) return null;

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    try { await installEvent.userChoice; } catch {}
    setInstallEvent(null);
  };

  const applyUpdate = () => {
    updateReady?.waiting?.postMessage({ type: "SKIP_WAITING" });
  };

  if (updateReady) {
    return (
      <div className="fixed bottom-4 inset-x-4 z-[300] mx-auto max-w-md rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
        <p className="text-sm font-semibold text-fg">Update available</p>
        <p className="mt-1 text-sm text-muted">A new version is ready. Reload to get the latest updates.</p>
        <div className="mt-3 flex gap-2">
          <button onClick={applyUpdate} className="rounded-full bg-clay-600 px-4 py-2 text-sm font-semibold text-white">Reload</button>
          <button onClick={() => setDismissed(true)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-fg">Later</button>
        </div>
      </div>
    );
  }

  if (installEvent) {
    return (
      <div className="fixed bottom-4 inset-x-4 z-[300] mx-auto max-w-md rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
        <p className="text-sm font-semibold text-fg">Install Dangme Kannelo</p>
        <p className="mt-1 text-sm text-muted">Install the app for quick access and updates when you open it.</p>
        <div className="mt-3 flex gap-2">
          <button onClick={install} className="rounded-full bg-clay-600 px-4 py-2 text-sm font-semibold text-white">Install</button>
          <button onClick={() => setDismissed(true)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-fg">Not now</button>
        </div>
      </div>
    );
  }

  if (showIos) {
    return (
      <div className="fixed bottom-4 inset-x-4 z-[300] mx-auto max-w-md rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
        <p className="text-sm font-semibold text-fg">Install on iPhone/iPad</p>
        <p className="mt-1 text-sm text-muted">Tap Share, then <strong>Add to Home Screen</strong> to install Dangme Kannelo.</p>
        <div className="mt-3 flex gap-2">
          <button onClick={() => { window.localStorage.setItem("pwa-ios-hint-dismissed", "1"); setShowIos(false); }} className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-fg">Got it</button>
        </div>
      </div>
    );
  }

  return null;
}
