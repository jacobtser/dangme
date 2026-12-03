import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

import { translationListSchema, translationSchema } from "@/lib/schemas";

const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
const apiUrl = process.env.API_URL ?? "http://localhost:8000";

async function getAuthHeaders(): Promise<Record<string, string>> {
  if (!clerkEnabled) return {};
  const { getToken } = await auth();
  const token = await getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function POST(req: NextRequest) {
  const headers = await getAuthHeaders();
  const body = await req.json().catch(() => null);
  const res = await fetch(`${apiUrl}/translations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    const detail = typeof (data as { detail?: unknown } | null)?.detail === "string" ? (data as { detail: string }).detail : null;
    const message =
      res.status === 401 ? "Authentication required" : res.status === 403 ? "Forbidden" : detail ?? "API unavailable";
    return NextResponse.json({ error: String(message) }, { status: res.status });
  }
  return NextResponse.json(translationSchema.parse(data), { status: 201 });
}

export async function GET(req: NextRequest) {
  const headers = await getAuthHeaders();
  const url = new URL(req.url);
  const upstream = new URL(`${apiUrl}/translations`);
  upstream.search = url.search;
  const res = await fetch(upstream, { headers });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    const message =
      res.status === 401 ? "Authentication required" : res.status === 403 ? "Forbidden" : "API unavailable";
    return NextResponse.json({ error: message }, { status: res.status });
  }
  return NextResponse.json(translationListSchema.parse(data));
}
