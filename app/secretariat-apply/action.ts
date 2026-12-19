"use server";
import { randomBytes } from "node:crypto";
import { application, type Draft } from "@/lib/applications";
import { database } from "@/lib/db";
import { ready } from "@/lib/env";

export async function applyToSecretariat(values: Draft) {
  const parsed = application.safeParse(values);
  if (!parsed.success)
    return { error: "Review your details before sealing the dossier." };
  try {
    if (ready) {
      const db = await database();
      const code = "TNTS-27-" + randomBytes(7).toString("hex").toUpperCase();
      // Return only the server's reference after a successful insert. No public SELECT.
      const { error } = await db
        .from("secretariat_applications")
        .insert({ ...parsed.data, application_code: code });
      if (!error) return { code };
      if (error.code === "23505")
        return {
          error:
            "An application already exists for this email. No second application was saved.",
        };
    }
  } catch {}
  return {
    error:
      "We couldn't confirm your submission. Your answers are still here. Please try again.",
  };
}
