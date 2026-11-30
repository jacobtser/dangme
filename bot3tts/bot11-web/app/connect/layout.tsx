import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Open on a phone (local)",
  description:
    "QR codes and step-by-step instructions for opening the app on a phone over Wi-Fi, a laptop hotspot, or the internet.",
};

/** Phone testing over Wi-Fi is a laptop tool: the live site has no such page. */
export default function ConnectLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
