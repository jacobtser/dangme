/**
 * Typed client for the Dangme API (FastAPI).
 *
 * `schema.d.ts` is GENERATED from `openapi.json` — never edit it by hand.
 * Regenerate after any API change:
 *   cd apps/api && uv run python -m scripts.export_openapi
 *   pnpm api:client
 */
import createClient from "openapi-fetch";

import type { components, paths } from "./schema";

export type { components, paths };
export type Job = components["schemas"]["JobOut"];
export type Health = components["schemas"]["Health"];

export function createApiClient(baseUrl: string, init?: { headers?: Record<string, string> }) {
  return createClient<paths>({ baseUrl, headers: init?.headers });
}
