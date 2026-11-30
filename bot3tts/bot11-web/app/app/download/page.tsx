import { redirect } from "next/navigation";

/** Offline and install help lives in the tutorial (the keyboard is at /download). */
export default function DownloadPage() {
  redirect("/tutorial#offline");
}
