import { account } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const session = await account().catch(() => null);
  const admin = session?.profile.role === "admin";
  const destination = new URL(
    admin ? "/dashboard/admin" : session ? "/dashboard" : "/login",
    req.url,
  );
  const tab = new URL(req.url).searchParams.get("tab");
  if (admin && tab && /^[a-z]{1,24}$/.test(tab)) destination.searchParams.set("tab",tab);
  const response = NextResponse.redirect(destination,307);
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
