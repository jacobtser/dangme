import { redirect } from "next/navigation";

/** The on-screen keyboard page was retired; the installable keyboard lives on /download. */
export default function KeyboardPage() {
  redirect("/download");
}
