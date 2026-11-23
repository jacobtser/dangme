import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Tsítsí Kaka Dódómĩ́ — The Song of Unity · Orature",
  description:
    "A full bilingual Dangme orature lesson: the story, language notes, moral lessons, literary devices and observations.",
};

export default function TsitsiKakaDodomLayout({ children }: { children: ReactNode }) {
  return children;
}