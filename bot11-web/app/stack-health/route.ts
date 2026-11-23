import { NextResponse } from "next/server";

/**
 * Identity endpoint used by the launcher (stack.ps1) to tell whether a port
 * is already serving *this* front-end (so it can be reused) or belongs to an
 * unrelated app (so the launcher picks another port instead).
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    {
      app: "dangme-kannelo",
      component: "bot11-web",
      ok: true,
      time: new Date().toISOString(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
