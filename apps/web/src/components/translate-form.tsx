"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";

import { translationSchema } from "@/lib/schemas";

const errorResponseSchema = z.object({ error: z.string().min(1).optional() });

export function TranslateForm() {
  const t = useTranslations("Translate");
  const [text, setText] = useState("");
  const run = useMutation({
    mutationFn: async (input: string) => {
      const res = await fetch("/api/translations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input, direction: "en2dag" }),
      });
      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const body = errorResponseSchema.safeParse(await res.json());
          if (body.success && body.data.error) message = body.data.error;
        } catch {}
        throw new Error(message);
      }
      return translationSchema.parse(await res.json());
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <label className="text-sm font-medium" htmlFor="translate-input">{t("inputLabel")}</label>
      <textarea
        id="translate-input"
        className="min-h-28 w-full rounded-md border border-slate-300 p-3"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("placeholder")}
      />
      <div>
        <button
          type="button"
          onClick={() => run.mutate(text)}
          disabled={run.isPending || !text.trim()}
          className="rounded-md bg-emerald-700 px-4 py-2 text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {run.isPending ? t("translating") : t("submit")}
        </button>
      </div>
      {run.data && (
        <div className="rounded-md border border-slate-200 bg-white p-4" data-testid="translation-result">
          <div className="text-xs uppercase tracking-wide text-slate-500">{t("resultLabel")}</div>
          <p className="mt-1 text-lg">{run.data.translated_text}</p>
          <div className="mt-2 text-xs text-slate-500">{t("provider", { provider: run.data.provider })}</div>
        </div>
      )}
      {run.error && <p className="text-red-700">{run.error.message}</p>}
      <p className="text-xs text-slate-500">{t("reviewNote")}</p>
    </div>
  );
}
