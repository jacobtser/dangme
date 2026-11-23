import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Open on your phone — Dã́ngme Kãnélɔ",
  description:
    "QR codes and step-by-step instructions for opening the app on a phone over Wi-Fi, a laptop hotspot, or the internet.",
};

export default function ConnectLayout({ children }: { children: React.ReactNode }) {
  return children;
}
