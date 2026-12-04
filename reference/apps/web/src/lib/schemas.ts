import { z } from "zod";

/** Zod validates at the boundary (browser <-> BFF). Pydantic validates inside the API. */
export const jobSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  status: z.enum(["queued", "running", "succeeded", "failed"]),
  result: z.record(z.string(), z.unknown()).nullable(),
  error: z.string().nullable(),
});

export type JobView = z.infer<typeof jobSchema>;

export const translationSchema = z.object({
  id: z.uuid(),
  direction: z.string(),
  source_text: z.string(),
  translated_text: z.string(),
  provider: z.string(),
  model_id: z.string().nullable(),
  created_at: z.string(),
});

export const translationListSchema = z.object({
  items: z.array(translationSchema),
  total: z.number(),
});

export type TranslationView = z.infer<typeof translationSchema>;
