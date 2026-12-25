import { z } from "zod";

export const waitlistEntry = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(80)
    .regex(
      /^[^<>\x00-\x1f\x7f]+$/,
      "Remove angle brackets or control characters.",
    ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address." }).max(254)),
  whatsapp_number: z
    .string()
    .trim()
    .max(32)
    .transform((s) => s.replace(/[ ()-]/g, ""))
    .refine(
      (s) => !s || /^\+?[1-9]\d{7,14}$/.test(s),
      "Use 8 to 15 digits, or leave WhatsApp blank.",
    )
    .transform((s) => s || null)
    .optional()
    .default(null),
});
export type WaitlistPage = {
  total: number;
  matches: number;
  rows: (z.infer<typeof waitlistEntry> & { id: string; created_at: string; welcome_delivery: string | null; unsubscribed_at: string | null })[];
};
