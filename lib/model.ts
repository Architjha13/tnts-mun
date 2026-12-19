import { z } from "zod";
export const roles = [
  "delegate",
  "executive_board",
  "secretariat",
  "admin",
] as const;
export type Role = (typeof roles)[number];
export const roleName = {
  delegate: "Delegate",
  executive_board: "Executive Board",
  secretariat: "Secretariat",
  admin: "Admin",
};
export const experience = [
  "First conference",
  "1 to 3 conferences",
  "4 or more conferences",
] as const;
export const field = (max: number, min = 2) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .regex(/^[^<>\x00-\x1f\x7f]+$/);
export const fullName = field(80);
export const password = z
  .string()
  .min(10)
  .refine((p) => new TextEncoder().encode(p).length <= 72 && !p.includes("\0"));
export const placeholders = {
  name: "Archit Jha",
  email: "archit.jha@example.com",
  password: "ILoveTNTS<3",
};
export const registration = z
  .object({
    institution: field(140),
    experience: z.enum(experience),
    first_choice: z.uuid(),
    second_choice: z.uuid().nullable(),
    preference: field(90),
  })
  .refine((x) => x.first_choice !== x.second_choice);
export const committee = z.object({
  name: field(90),
  agenda: z.string().trim().min(3).max(1000),
  guide_url: z
    .url({ protocol: /^https$/ })
    .max(500)
    .regex(/^https:\/\/[A-Za-z0-9.-]+(\/[^\s]*)?$/)
    .nullable(),
  accepting: z.boolean(),
});
export const assignment = z.object({
  assignee: z.uuid(),
  kind: z.enum(["Training", "Task"]),
  title: field(120),
  department: field(70),
  instructions: z.string().trim().min(3).max(2000),
  due: z.iso.date(),
});
export const slot = z.object({
  title: field(120),
  venue: field(120),
  starts_at: z.iso.datetime({ local: true, precision: -1 }),
});
export type Committee = z.infer<typeof committee> & { id: string };
export type Slot = z.infer<typeof slot> & { id: string };
export type Assignment = z.infer<typeof assignment> & {
  id: string;
  completed: boolean;
};
export type Registration = z.infer<typeof registration> & {
  user_id: string;
  created_at: string;
  updated_at: string;
  status: "submitted" | "approved" | "changes_requested" | "allotted";
  review_note: string | null;
  allotted_committee: string | null;
  portfolio: string | null;
};
export const statusLabel = {
  submitted: "Under review",
  approved: "Approved",
  allotted: "Allotted",
  changes_requested: "Changes requested",
};
export function timeInDelhi(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
