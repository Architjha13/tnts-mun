import { DossierDrawer } from "./dossier-drawer";
import { ArrowUpRight, ListFilter } from "lucide-react";
import { type DB, checked } from "@/lib/db";
import {
  commitment,
  strengths,
  regions,
  travel,
  department,
  departments,
  reviewStatus,
  statuses,
  type Application,
} from "@/lib/applications";
import { Export } from "./form";
import { Grant } from "./team";
import { Review } from "./review";
import { timeInDelhi } from "@/lib/model";

const filtersList = {
  state: { label: "State or UT", options: regions },
  strongest_area: { label: "Strongest area", options: strengths },
  commitment_level: { label: "Commitment", options: commitment },
  willing_to_travel: { label: "Travel", options: travel },
};
type FilterKey = keyof typeof filtersList;
const keys = Object.keys(filtersList) as FilterKey[];
function answer(value: boolean | null) {
  return value == null ? "Not recorded" : value ? "Yes" : "No";
}
const base = "/dashboard/admin?tab=secretariat";
function StatusOptions() {
  return statuses.map((s) => (
    <option key={s} value={s}>
      {s[0].toUpperCase() + s.slice(1)}
    </option>
  ));
}

export async function Applicants({
  db,
  filters,
}: {
  db: DB;
  filters: Partial<
    Record<FilterKey | "department" | "status" | "page" | "reference", string>
  >;
}) {
  const chosen = department.safeParse(filters.department).data;
  const status = reviewStatus.safeParse(filters.status).data;
  const num = Number(filters.page),
    page = Number.isSafeInteger(num) && num > 0 && num < 100000 ? num : 1;
  const size = 20;
  let query = db
    .from("secretariat_applications")
    .select("*", { count: "exact" });
  // Only the known enum strings can enter a PostgREST filter expression.
  if (chosen)
    query = query.or(
      'primary_department.eq."' +
        chosen +
        '",secondary_department.eq."' +
        chosen +
        '"',
    );
  if (status) query = query.eq("status", status);
  const picked: Record<string, string> = {};
  for (const key of keys) {
    const value = filters[key];
    if (value && filtersList[key].options.some((option) => option === value)) {
      query = query.eq(key, value);
      picked[key] = value;
    }
  }
  const ref =
    typeof filters.reference === "string"
      ? filters.reference.trim().toUpperCase().slice(0, 40)
      : "";
  if (ref) {
    query = query.eq("application_code", ref);
    picked.reference = ref;
  }
  const response = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * size, page * size - 1);
  const rows = checked(response) as Application[],
    count = response.count ?? 0;
  const href = (n: number) =>
    base +
    "&" +
    new URLSearchParams({
      ...picked,
      page: String(n),
      department: chosen || "",
      status: status || "",
    });
  return (
    <>
      <div className="split">
        <h3>Secretariat Applications ({count})</h3>
        <Export scope="secretariat" />
      </div>
      <p>
        Filter by either department preference. Export CSV includes every
        application. Changing a status does not grant account access.
      </p>
      <form className="applicantFilters" action="/dashboard/admin" method="get">
        <input type="hidden" name="tab" value="secretariat" />
        <label>
          Department
          <select name="department" defaultValue={chosen || ""}>
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={status || ""}>
            <option value="">All statuses</option>
            <StatusOptions />
          </select>
        </label>
        {keys.map((k) => (
          <label key={k}>
            {filtersList[k].label}
            <select name={k} defaultValue={picked[k] || ""}>
              <option value="">All</option>
              {filtersList[k].options.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Application code
          <input
            name="reference"
            maxLength={40}
            defaultValue={ref}
            placeholder="TNTS-27-..."
          />
        </label>
        <button className="btn small">
          <ListFilter />
          Filter
        </button>
        <a href={base} className="textLink">
          Clear
        </a>
      </form>
      {!rows.length && <p className="notice">No applications in this view.</p>}
      {rows.map((r) => (
        <div key={r.id} className="hqApplicant"><DossierDrawer
          label={"Application " + r.application_code}
          summary={
            <>
              <span>
                <b>{r.full_name}</b>
                <small>
                  {r.application_code} · {r.primary_department} /{" "}
                  {r.secondary_department}
                </small>
                <small>
                  Receipt: {r.receipt_delivery || "No log"} · Last result: {r.last_emailed_at
                    ? r.last_emailed_status + " · " + timeInDelhi(r.last_emailed_at) : "None"}
                </small>
              </span>
              <span className="badge">{r.status}</span>
            </>
          }
        >
          <small>{r.application_code}</small>
          <h3>{r.full_name}</h3>
          <p>
            {r.email} · {r.phone}
            <br />
            Submitted{" "}
            {new Date(r.created_at).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}{" "}
            IST
          </p>
          {!r.dob && (
            <small>
              Submitted on the previous form. Missing answers were never
              collected.
            </small>
          )}
          <dl>
            {Object.entries({
              "Date of birth": r.dob,
              Gender: r.gender,
              City: r.city,
              "State / UT": r.state,
              Institution: r.institution,
              "Grade / year": r.grade_year ?? r.class_year,
              "First choice": r.primary_department,
              "Second choice": r.secondary_department,
              "Strongest area": r.strongest_area,
              Commitment: r.commitment_level,
              "Why TNTS": r.why_join ?? r.pitch,
              "Department strengths": r.department_strengths,
              ...(r.experience
                ? { "Organising experience": r.experience }
                : {}),
              Travel:
                r.willing_to_travel ?? (r.dob ? "Delhi, not required" : null),
              Referral: r.referred_by ?? answer(r.was_referred),
              "Voluntary declaration": answer(r.declaration_accepted),
              "Standards agreed": answer(r.standards_agreed),
              "Last update":
                new Date(r.updated_at).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                }) + " IST",
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || "Not recorded"}</dd>
              </div>
            ))}
          </dl>
          {r.portfolio_url && r.portfolio_url.startsWith("https://") && (
            <a
              href={r.portfolio_url}
              rel="noopener noreferrer nofollow"
              target="_blank"
              className="textLink"
            >
              Portfolio · {r.portfolio_url} <ArrowUpRight size={16} />
            </a>
          )}
          <Review id={r.id} version={r.updated_at} current={r.status}
            primary={r.primary_department!} secondary={r.secondary_department!}
            assigned={r.accepted_department} accepted={r.accepted_delivery}
            rejected={r.rejected_delivery} />
        </DossierDrawer>
          {r.status==="accepted"&&<Grant applicant={{id:r.id,full_name:r.full_name||"",email:r.email||"",department:r.accepted_department||r.primary_department||""}}/>}
        </div>
      ))}
      <div className="row">
        {page > 1 && (
          <a className="textLink" href={href(page - 1)}>
            Previous page
          </a>
        )}
        {count > page * size && (
          <a className="textLink" href={href(page + 1)}>
            Next page
          </a>
        )}
      </div>
    </>
  );
}
