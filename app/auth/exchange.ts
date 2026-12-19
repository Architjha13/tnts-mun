import { completeConfirmation } from "@/lib/confirmation";
import { type NextRequest, NextResponse } from "next/server";
import { database } from "@/lib/db";
import { roles } from "@/lib/model";
import { ready } from "@/lib/env";
import { emailOrigin, readChallenge } from "@/lib/redirects";

function finish(path: string) {
  const response = NextResponse.redirect(new URL(path, emailOrigin), 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
export async function exchange(req: NextRequest, recovery: boolean) {
  const challenge = readChallenge(req.nextUrl.searchParams, recovery);
  const expired = recovery
    ? "/auth/link-expired?flow=recovery"
    : "/auth/link-expired";
  if (!ready || !challenge) return finish(expired);
  try {
    const db = await database();
    const destination = await completeConfirmation(
      db,
      challenge,
      recovery,
      roles,
    );
    return finish(destination ?? expired);
  } catch {
    return finish(expired);
  }
}
