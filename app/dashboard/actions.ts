"use server";
import { reviewStatus } from "@/lib/applications";
import { delegatesOpen } from "@/lib/season";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { account } from "@/lib/db";
import {
  fullName,
  registration,
  slot,
  field,
  assignment,
  committee,
} from "@/lib/model";

const invalid = { error: "Check the required fields and try again." };
const failed = {
  error: "That change couldn't be saved. Reload the page and try again.",
};
export async function save(
  _: { error?: string; success?: string },
  form: FormData,
): Promise<{ error?: string; success?: string }> {
  const s = await account();
  if (!s) return { error: "Your session ended. Please log in again." };
  const { db, profile } = s;
  const command = form.get("command"),
    f = Object.fromEntries(form);
  const id = () => z.uuid().parse(f.id);
  const version = () => z.iso.datetime({ offset: true }).parse(f.version);
  const values = (...keys: string[]) =>
    Object.fromEntries(keys.map((k) => [k, f[k]]));
  try {
    function apply() {
      if (command === "profile")
        return db
          .from("profiles")
          .update({ full_name: fullName.parse(f.full_name) })
          .eq("id", profile.id);
      if (profile.role === "delegate" && command === "register") {
        if (!delegatesOpen) return null;
        const data = registration.parse({
          ...values("institution", "experience", "first_choice", "preference"),
          second_choice: f.second_choice || null,
        });
        return f.version
          ? db
              .from("registrations")
              .update(data)
              .eq("user_id", profile.id)
              .eq("updated_at", version())
          : db.from("registrations").insert(data);
      }
      if (profile.role === "secretariat" && command === "toggle") {
        const completed =
          z.enum(["true", "false"]).parse(f.completed) === "true";
        return db
          .from("assignments")
          .update({ completed })
          .eq("id", id())
          .eq("assignee", profile.id)
          .eq("completed", !completed);
      }
      if (profile.role !== "admin") return null;
      switch (command) {
        case "secretariatReview":
          return db
            .from("secretariat_applications")
            .update({ status: reviewStatus.parse(f.status) })
            .eq("id", id())
            .eq("updated_at", version());
        case "review": {
          const status = z
            .enum(["approved", "changes_requested", "allotted"])
            .parse(f.status);
          const data = {
            status,
            review_note:
              status === "changes_requested" ? field(400).parse(f.note) : null,
            allotted_committee:
              status === "allotted" ? z.uuid().parse(f.committee) : null,
            portfolio:
              status === "allotted" ? field(90).parse(f.portfolio) : null,
          };
          return db
            .from("registrations")
            .update(data)
            .eq("user_id", id())
            .eq("updated_at", version());
        }
        case "committee": {
          const data = committee.parse({
            ...values("name", "agenda"),
            guide_url: f.guide_url || null,
            accepting: f.accepting === "on",
          });
          return f.id
            ? db.from("committees").update(data).eq("id", id())
            : db.from("committees").insert(data);
        }
        case "slot": {
          const data = slot.parse(f);
          return db
            .from("itinerary")
            .insert({ ...data, starts_at: data.starts_at + ":00+05:30" });
        }
        case "assign":
          return db.from("assignments").insert(assignment.parse(f));
        case "removeSlot":
          return db.from("itinerary").delete().eq("id", id());
        case "removeTask":
          return db.from("assignments").delete().eq("id", id());
        default:
          return null;
      }
    }
    const query = apply();
    if (!query) return invalid;
    const { data, error } = await query.select().maybeSingle();
    if (error?.code === "23505")
      return {
        error:
          command === "review"
            ? "That seat is taken. Choose a different portfolio."
            : "This entry already exists. Refresh to see it.",
      };
    if (error?.code === "23514")
      return {
        error:
          "Check the details and whether the selected committees are still open.",
      };
    if (error) return failed;
    if (!data)
      return {
        error: "The record changed or access has ended. Refresh and try again.",
      };
  } catch (e) {
    return e instanceof z.ZodError ? invalid : failed;
  }
  revalidatePath("/dashboard", "layout");
  return {
    success:
      command === "register" ? "Registration submitted for review." : "Saved.",
  };
}
