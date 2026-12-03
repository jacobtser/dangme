import "server-only";

import { createApiClient } from "@dangme/api-client";

/**
 * Server-side only. The browser never calls FastAPI or the database directly:
 * Server Components and Route Handlers (the BFF) call the API with this client.
 */
export const api = createApiClient(process.env.API_URL ?? "http://localhost:8000");
