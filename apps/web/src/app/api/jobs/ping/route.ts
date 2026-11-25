import { NextResponse } from "next/server";

import { api } from "@/lib/api";
import { jobSchema } from "@/lib/schemas";

/** BFF route: browser -> Next.js -> FastAPI. */
export async function POST() {
  const { data, error } = await api.POST("/jobs/ping", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
  });
  if (error || !data) {
    return NextResponse.json({ error: "API unavailable" }, { status: 502 });
  }
  return NextResponse.json(jobSchema.parse(data), { status: 202 });
}
