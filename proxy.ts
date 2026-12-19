import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { url, key, ready, cookieOptions } from "@/lib/env";

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "script-src 'self' 'nonce-" +
      nonce +
      "' 'strict-dynamic'" +
      (dev ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self' " + (ready ? url : "") + (dev ? " ws: wss:" : ""),
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com",
  ].join("; ");
  function next() {
    const h = new Headers(request.headers);
    h.set("x-nonce", nonce);
    h.set("Content-Security-Policy", policy);
    return NextResponse.next({ request: { headers: h } });
  }
  let res = next();
  if (
    ready &&
    request.cookies.getAll().some((c) => c.name.includes("-auth-token")) &&
    !request.nextUrl.pathname.startsWith("/auth/")
  ) {
    const db = createServerClient(url, key, {
      cookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(changes, headers) {
          for (const { name, value } of changes)
            request.cookies.set(name, value);
          const previous = res.cookies.getAll();
          res = next();
          for (const cookie of previous) res.cookies.set(cookie);
          for (const { name, value, options } of changes)
            res.cookies.set(name, value, options);
          for (const [name, value] of Object.entries(headers))
            res.headers.set(name, value);
        },
      },
    });
    await db.auth.getUser().catch(() => null);
  }
  res.headers.set("Content-Security-Policy", policy);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
export const config = {
  matcher: [
    "/((?!_next/|api/health|favicon.svg|images/|.*\\.(?:webp|png|woff2|ttf)$).*)",
  ],
};
