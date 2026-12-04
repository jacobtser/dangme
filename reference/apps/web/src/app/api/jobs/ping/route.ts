import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { api } from "@/lib/api";
import { jobSchema } from "@/lib/schemas";

const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

/** BFF route: browser -> Next.js -> FastAPI. */
export async function POST() {
  let token: string | null = null;
  if (clerkEnabled) {
    const { getToken } = await auth();
    token = await getToken();
  }

  const { data, error, response } = await api.POST("/jobs/ping", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (error || !data) {
    const status = response?.status ?? 502;
    const message =
      status === 401 ? "Authentication required" : status === 403 ? "Forbidden" : "API unavailable";
    return NextResponse.json({ error: message }, { status });
  }
  return NextResponse.json(jobSchema.parse(data), { status: 202 });
}
