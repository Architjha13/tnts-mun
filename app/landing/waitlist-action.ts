"use server";
import { database } from "@/lib/db";
import { ready } from "@/lib/env";
import { waitlistEntry } from "@/lib/waitlist";

export async function joinWaitlist(form: FormData) {
  const parsed = waitlistEntry.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Check your details and try again." };
  if (ready) {
    try {
      const db = await database();
      const { error } = await db.from("waitlist").insert(parsed.data);
      if (!error) return { success: true };
      if (error.code === "23505")
        return { error: "You're already on the First-Drop list." };
    } catch {
      /* Return a safe retry message below. */
    }
  }
  return { error: "We couldn't save your spot. Please try again in a moment." };
}
