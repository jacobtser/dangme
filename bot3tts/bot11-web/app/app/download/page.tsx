import { redirect } from "next/navigation";

/** Offline and install help now lives in the tutorial. */
export default function DownloadPage() {
  redirect("/tutorial#offline");
}
