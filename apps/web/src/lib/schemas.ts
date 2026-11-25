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
