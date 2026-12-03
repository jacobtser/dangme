import { defineRouting } from "next-intl/routing";

/**
 * UI locales (OWNER_INPUTS.md §2): English + Dangme (ISO 639-3 `ada`).
 * Dangme strings are added only after the PO approves them — never machine-invented.
 * Missing `ada` keys fall back to English (see request.ts).
 */
export const routing = defineRouting({
  locales: ["en", "ada"],
  defaultLocale: "en",
});

export type Locale = (typeof routing.locales)[number];
