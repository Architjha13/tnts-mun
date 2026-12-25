const fields = [
  "id",
  "full_name",
  "email",
  "role",
  "board_committee_id",
  "signed_up",
  "institution",
  "experience",
  "first_choice",
  "first_committee",
  "second_choice",
  "second_committee",
  "preference",
  "status",
  "review_note",
  "allotted_committee",
  "committee",
  "portfolio",
  "registered",
  "updated_at",
];
function quote(value: unknown) {
  let s = String(value ?? "");
  if (/^(?:[\t\r\n]|[\s\x00-\x1f\u200b-\u200f\u202a-\u202e\u2060-\u206f]*[=+@\-＝＋＠－])/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
const secretariatFields = [
  "application_code",
  "dob",
  "gender",
  "city",
  "state",
  "grade_year",
  "strongest_area",
  "why_join",
  "department_strengths",
  "commitment_level",
  "willing_to_travel",
  "was_referred",
  "referred_by",
  "declaration_accepted",
  "standards_agreed",
  "id",
  "full_name",
  "email",
  "phone",
  "institution",
  "class_year",
  "primary_department",
  "secondary_department",
  "experience",
  "portfolio_url",
  "pitch",
  "status",
  "created_at",
  "updated_at",
  "last_emailed_status",
  "last_emailed_at",
  "receipt_delivery",
  "accepted_delivery",
  "rejected_delivery",
];
export function toCsv(
  rows: Record<string, unknown>[],
  scope: boolean | "waitlist" = false,
) {
  const columns =
    scope === "waitlist"
      ? ["id", "full_name", "email", "whatsapp_number", "created_at", "unsubscribed_at", "welcome_delivery"]
      : scope
        ? secretariatFields
        : fields;
  return (
    "\uFEFF" +
    [
      columns.map(quote).join(","),
      ...rows.map((row) => columns.map((k) => quote(row[k])).join(",")),
    ].join("\r\n") +
    "\r\n"
  );
}
