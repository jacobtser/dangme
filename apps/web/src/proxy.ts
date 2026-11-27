// Next.js 16: `middleware.ts` is renamed `proxy.ts`.
import { clerkMiddleware } from "@clerk/nextjs/server";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);
const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export default clerkEnabled
  ? clerkMiddleware(async (_auth, req) => {
      const path = req.nextUrl.pathname;
      if (path.startsWith("/api") || path.startsWith("/trpc")) {
        return NextResponse.next();
      }
      return intlMiddleware(req);
    })
  : function proxy(req: NextRequest) {
      const path = req.nextUrl.pathname;
      if (path.startsWith("/api") || path.startsWith("/trpc")) {
        return NextResponse.next();
      }
      return intlMiddleware(req);
    };

export const config = {
  // Match only internationalized pathnames and API routes (for Clerk),
  // excluding Next internals and static files with extensions.
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
