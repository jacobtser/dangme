"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function HangmanRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/app/spelling?mode=hangman"); }, [router]);
  return <div className="p-6 text-sm text-muted">Loading Spelling Bee...</div>;
}
