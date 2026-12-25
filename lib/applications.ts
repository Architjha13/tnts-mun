import { z } from "zod";

export const departments = [
  "Delegate Affairs",
  "Executive Board Coordination",
  "Tech & Web",
  "Design & Creative",
  "Marketing & PR",
  "Sponsorships & Finance",
  "Logistics & Operations",
  "Content & Media",
] as const;
export const statuses = [
  "pending",
  "shortlisted",
  "accepted",
  "rejected",
] as const;
export const reviewStatus = z.enum(statuses);
export const department = z.enum(departments, {
  error: "Choose a department.",
});

function line(min: number, max: number) {
  return z
    .string()
    .trim()
    .min(min, "Please complete this field.")
    .max(max, "Please shorten this answer.")
    .regex(
      /^[^<>\x00-\x1f\x7f]+$/,
      "Remove angle brackets or control characters.",
    );
}
const response = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, "Write at least " + min + " characters.")
    .max(max, "Please shorten this answer.")
    .regex(
      /^[^<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+$/,
      "Remove angle brackets or control characters.",
    );
const portfolio = z
  .string()
  .trim()
  .max(500)
  .refine((s) => {
    if (!s) return true;
    if (
      !/^https:\/\/[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:[/?#][^\s<>]*)?$/.test(s)
    )
      return false;
    try {
      return new URL(s).protocol === "https:";
    } catch {
      return false;
    }
  }, "Use a full https:// link, or leave this blank.")
  .transform((v) => v || null);
export const regions = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi (NCT)",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;
export const genders = [
  "Male",
  "Female",
  "Non-Binary",
  "Prefer not to say",
] as const;
export const strengths = [
  "Academics",
  "Operations",
  "Outreach",
  "Design",
  "Crisis",
  "Tech & Web",
  "Content & Media",
  "Sponsorships & Finance",
  "Hospitality & Logistics",
] as const;
export const commitment = [
  "All-In",
  "Highly Committed",
  "Balanced",
  "Limited Pre-Summit",
] as const;
export const commitmentNotes = [
  "10+ hrs/week \u2014 Ready for late-night crunch & weekly calls",
  "6\u201310 hrs/week \u2014 Consistent deadlines & team syncs",
  "3\u20135 hrs/week \u2014 Reliable on structured assigned tasks",
  "Mainly available closer to conference week",
];
export const travel = [
  "Yes, fully available & ready to travel",
  "Available, pending exact dates confirmation",
  "No, unable to travel to Delhi",
] as const;

export function outstation(city: string, state: string) {
  return !!state && state !== "Delhi (NCT)" && !/delhi/i.test(city);
}
export function maskBirth(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    .filter(Boolean)
    .join("/");
}
function validBirth(s: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return false;
  const [m, d, y] = s.split("/").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    y >= 1900 &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d &&
    date.getTime() <= Date.now()
  );
}
export const draft = {
  full_name: "",
  email: "",
  dob: "",
  gender: "",
  phone: "",
  city: "",
  state: "",
  institution: "",
  grade_year: "",
  primary_department: "",
  secondary_department: "",
  strongest_area: "",
  commitment_level: "",
  why_join: "",
  department_strengths: "",
  portfolio_url: "",
  willing_to_travel: "",
  was_referred: "",
  referred_by: "",
  declaration_accepted: false,
  standards_agreed: false,
};
export type Draft = typeof draft;
export type Field = keyof Draft;
export const stages: Field[][] = [
  ["full_name", "email", "dob", "gender", "phone"],
  ["city", "state", "institution", "grade_year"],
  [
    "primary_department",
    "secondary_department",
    "strongest_area",
    "commitment_level",
  ],
  [
    "why_join",
    "department_strengths",
    "portfolio_url",
    "willing_to_travel",
    "was_referred",
    "referred_by",
  ],
  ["declaration_accepted", "standards_agreed"],
];
const choose = <T extends readonly string[]>(values: T) =>
  z.enum(values, { error: "Choose an option." });
export const application = z
  .object({
    full_name: line(2, 80),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: "Enter a valid email address." }).max(254)),
    dob: z
      .string()
      .refine(validBirth, "Use a real birth date in MM/DD/YYYY format.")
      .transform((s) => s.slice(6) + "-" + s.slice(0, 2) + "-" + s.slice(3, 5)),
    phone: z
      .string()
      .regex(/^[0-9]{10}$/, "Enter exactly 10 digits.")
      .transform((s) => "+91" + s),
    gender: choose(genders),
    city: line(1, 90),
    state: choose(regions),
    institution: line(2, 140),
    grade_year: line(1, 60),
    primary_department: department,
    secondary_department: department,
    strongest_area: choose(strengths),
    commitment_level: choose(commitment),
    why_join: response(10, 2000),
    department_strengths: response(10, 2000),
    portfolio_url: portfolio,
    willing_to_travel: z.union([z.literal(""), choose(travel)]),
    was_referred: choose(["Yes", "No"] as const),
    referred_by: z.union([z.literal(""), line(2, 80)]),
    declaration_accepted: z.literal(true, {
      error: "Accept the declaration first.",
    }),
    standards_agreed: z.literal(true, { error: "Hold to confirm the oath." }),
  })
  .superRefine((a, ctx) => {
    if (a.primary_department === a.secondary_department)
      ctx.addIssue({
        code: "custom",
        path: ["secondary_department"],
        message: "Choose a different second department.",
      });
    if (outstation(a.city, a.state) && !a.willing_to_travel)
      ctx.addIssue({
        code: "custom",
        path: ["willing_to_travel"],
        message: "Select your travel availability.",
      });
    if (a.was_referred === "Yes" && !a.referred_by)
      ctx.addIssue({
        code: "custom",
        path: ["referred_by"],
        message: "Add the name of your referrer.",
      });
  })
  .transform((a) => ({
    ...a,
    willing_to_travel: outstation(a.city, a.state) ? a.willing_to_travel : null,
    was_referred: a.was_referred === "Yes",
    referred_by: a.was_referred === "Yes" ? a.referred_by : null,
  }));

// The per-stage guard runs only the relevant fields so an unanswered later
// question cannot mask a cross-field error on the current page.
const base = application.in;
export function stageIssues(data: Draft, n: number) {
  const issues: Partial<Record<Field, string>> = {};
  for (const k of stages[n]) {
    const result = base.shape[k].safeParse(data[k]);
    if (!result.success) issues[k] = result.error.issues[0].message;
  }
  if (
    n === 2 &&
    data.primary_department &&
    data.primary_department === data.secondary_department
  )
    issues.secondary_department = "Choose a different second department.";
  if (n === 3) {
    if (outstation(data.city, data.state) && !data.willing_to_travel)
      issues.willing_to_travel = "Select your travel availability.";
    if (data.was_referred === "Yes" && !data.referred_by)
      issues.referred_by = "Add the name of your referrer.";
  }
  return issues;
}

type Stored = z.output<typeof application>;
export type Application = { [K in keyof Stored]: Stored[K] | null } & {
  id: string;
  application_code: string;
  last_emailed_status: string | null;
  last_emailed_at: string | null;
  accepted_delivery: string | null;
  rejected_delivery: string | null;
  receipt_delivery: string | null;
  accepted_department: string | null;
  status: (typeof statuses)[number];
  created_at: string;
  updated_at: string;
  class_year: string | null;
  experience: string | null;
  pitch: string | null;
};
