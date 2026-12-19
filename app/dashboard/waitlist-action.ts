"use server";
import { account } from "@/lib/db";
import type { WaitlistPage } from "@/lib/waitlist";

// Search terms stay out of request URLs and browser history.
export async function readWaitlist(
  term: string,
  page: number,
): Promise<WaitlistPage | null> {
  if (
    typeof term !== "string" ||
    term.length > 254 ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1000000
  )
    return null;
  try {
    const session = await account();
    if (session?.profile.role !== "admin") return null;
    const { data, error } = await session.db.rpc("waitlist_page", {
      term: term.trim(),
      page_number: page,
    });
    return error ? null : data;
  } catch {
    return null;
  }
}
