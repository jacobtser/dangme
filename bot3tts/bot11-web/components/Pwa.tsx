"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const INSTALL_SNOOZE = "pwa-install-snoozed-until";
const SNOOZE_DAYS = 30;

function snoozed(): boolean {
  try {
    return Number(window.localStorage.getItem(INSTALL_SNOOZE) || 0) > Date.now();
  } catch {
    return false;
  }
}

function snooze() {
  try {
    window.localStorage.setItem(INSTALL_SNOOZE, String(Date.now() + SNOOZE_DAYS * 86_400_000));
  } catch {
    // Private mode: the banner simply returns next visit.
  }
}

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
  const pathname = usePathname();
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

    if (isIos() && !snoozed()) setShowIos(true);

    // Development serves code under stable names; a cache-first worker would
    // keep showing old code, so only production registers it.
    if ("serviceWorker" in navigator && process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => void r.unregister()));
    }

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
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
  // The install suggestion only appears on the home page, so it never covers
  // a lesson, a game or a form. Update notices can appear anywhere.
  const onHome = pathname === "/";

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
      <div className="fixed bottom-4 inset-x-4 z-[300] mx-auto max-w-md rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-float)]">
        <p className="text-sm font-semibold text-fg">Update available</p>
        <p className="mt-1 text-sm text-muted">A new version is ready. Reload to get the latest updates.</p>
        <div className="mt-3 flex gap-2">
          <button onClick={applyUpdate} className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-on-accent">Reload</button>
          <button onClick={() => setDismissed(true)} className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-fg">Later</button>
        </div>
      </div>
    );
  }

  if (installEvent && onHome && !snoozed()) {
    return (
      <div className="fixed bottom-4 inset-x-4 z-[300] mx-auto max-w-md rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-float)]">
        <p className="text-sm font-bold text-fg">Add Kwēnɔ̄kĩ́ to your home screen</p>
        <p className="mt-1 text-sm text-muted">It opens full screen and keeps the lessons you have used for offline use.</p>
        <div className="mt-3 flex gap-2">
          <button onClick={install} className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-on-accent">Install</button>
          <button onClick={() => { snooze(); setDismissed(true); }} className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-fg">Not now</button>
        </div>
      </div>
    );
  }

  if (showIos && onHome) {
    return (
      <div className="fixed bottom-4 inset-x-4 z-[300] mx-auto max-w-md rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-float)]">
        <p className="text-sm font-bold text-fg">Add Kwēnɔ̄kĩ́ to your home screen</p>
        <p className="mt-1 text-sm text-muted">Tap Share, then <strong>Add to Home Screen</strong> to install Kwēnɔ̄kĩ́.</p>
        <div className="mt-3 flex gap-2">
          <button onClick={() => { snooze(); setShowIos(false); }} className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-fg">Got it</button>
        </div>
      </div>
    );
  }

  return null;
}
