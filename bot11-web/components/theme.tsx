"use client";

import { useEffect, useState } from "react";

type Mode = "light" | "dark";

const STORAGE_KEY = "dangme-theme";

function apply(mode: Mode) {
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");
  root.style.colorScheme = mode;
}

/**
 * Inline (render-blocking) bootstrap that runs before first paint so the page
 * never flashes the wrong theme. Rendered from the root layout <head>.
 */
export const themeBootstrap = `(function(){try{var k=${JSON.stringify(
  STORAGE_KEY,
)};var s=localStorage.getItem(k);var d=window.matchMedia('(prefers-color-scheme: dark)').matches;var m=(s==='dark'||s==='light')?s:(d?'dark':'light');var r=document.documentElement;if(m==='dark')r.classList.add('dark');else r.classList.remove('dark');r.style.colorScheme=m;}catch(e){}})();`;

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [mode, setMode] = useState<Mode>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial: Mode =
      stored === "dark" || stored === "light" ? stored : prefersDark ? "dark" : "light";
    setMode(initial);
    apply(initial);
    setReady(true);
  }, []);

  const toggle = () => {
    const next: Mode = mode === "dark" ? "light" : "dark";
    setMode(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore private-mode failures */
    }
    apply(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={mode === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      title={mode === "dark" ? "Light mode" : "Dark mode"}
      className={`relative grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-fg-muted transition-colors duration-300 hover:border-line-strong hover:text-accent ${className}`}
    >
      {/* static icon set — swaps with the theme so it reads correctly before JS */}
      <svg
        className="h-[18px] w-[18px] hidden dark:block"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg
        className="h-[18px] w-[18px] dark:hidden"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      <span className="sr-only">{ready ? "Toggle theme" : "Toggle theme"}</span>
    </button>
  );
}
