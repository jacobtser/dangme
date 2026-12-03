"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { jobSchema } from "@/lib/schemas";

const errorResponseSchema = z.object({ error: z.string().min(1).optional() });

export function WorkerCheck() {
  const t = useTranslations("Home");
  const run = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/jobs/ping", { method: "POST" });
      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const body = errorResponseSchema.safeParse(await res.json());
          if (body.success && body.data.error) message = body.data.error;
        } catch {
          // ignore non-JSON error bodies
        }
        throw new Error(message);
      }
      return jobSchema.parse(await res.json());
    },
  });

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => run.mutate()}
        disabled={run.isPending}
        className="rounded-md bg-emerald-700 px-4 py-2 text-white hover:bg-emerald-800 disabled:opacity-60"
      >
        {run.isPending ? t("running") : t("runCheck")}
      </button>
      {run.data && <span data-testid="job-status">{t("jobResult", { status: run.data.status })}</span>}
      {run.error && <span className="text-red-700">{run.error.message}</span>}
    </div>
  );
}
