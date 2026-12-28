import { checked, collect, type DB, type Profile } from "@/lib/db";
import {
  type Committee,
  type Assignment,
  type Registration,
  type Slot,
  statusLabel,
  timeInDelhi,
} from "@/lib/model";
import { Form, Export } from "./form";
import { Work } from "./staff";
import { RefId, Options, Schedule } from "./shared";

const root = "/dashboard/admin";
type Application = Registration & {
  profiles: Pick<Profile, "email" | "full_name">;
};
function Review({ r, list }: { r: Application; list: Committee[] }) {
  const name = (id: string | null) => list.find((c) => c.id === id)?.name;
  const controls = (status: string) => (
    <>
      <RefId id={r.user_id} />
      <input type="hidden" name="version" value={r.updated_at} />
      <input type="hidden" name="status" value={status} />
    </>
  );
  return (
    <details className="panel">
      <summary>
        <span>
          {r.profiles.full_name}
          <small>
            {name(r.first_choice)} · {r.preference}
          </small>
        </span>
        <span className="badge">{statusLabel[r.status]}</span>
      </summary>
      <div className="item">
        <h4>{r.profiles.email}</h4>
        <p>
          {r.institution} · {r.experience}
        </p>
        <p>
          First choice: {name(r.first_choice)}
          <br />
          Second choice: {name(r.second_choice) || "None"}
          <br />
          Preference: {r.preference}
        </p>
        <small>Submitted {timeInDelhi(r.created_at)} IST</small>
      </div>
      {r.review_note && <p>Requested changes: {r.review_note}</p>}
      {r.status === "submitted" && (
        <Form command="review" label="Approve">
          {controls("approved")}
        </Form>
      )}
      {r.status === "allotted" && (
        <div className="item">
          <h4>
            {name(r.allotted_committee)} · {r.portfolio}
          </h4>
          <Form
            command="review"
            label="Release seat"
            secondary
            confirm="Return this registration to approved and free the seat?"
          >
            {controls("approved")}
          </Form>
        </div>
      )}
      {r.status === "approved" && (
        <Form command="review" label="Allot seat">
          {controls("allotted")}
          <div className="pair">
            <label>
              Committee
              <select name="committee" defaultValue={r.first_choice} required>
                <Options list={list} />
              </select>
            </label>
            <label>
              Portfolio
              <input
                required
                name="portfolio"
                minLength={2}
                maxLength={90}
                placeholder="Assigned country or portfolio"
              />
            </label>
          </div>
        </Form>
      )}
      {["submitted", "approved"].includes(r.status) && (
        <div className="item">
          <Form command="review" label="Request changes" secondary>
            {controls("changes_requested")}
            <label>
              Note to delegate
              <input
                name="note"
                minLength={2}
                maxLength={400}
                placeholder="What should the delegate correct?"
                required
              />
            </label>
          </Form>
        </div>
      )}
    </details>
  );
}
export async function Queue({
  db,
  list,
  page,
  filter,
}: {
  db: DB;
  list: Committee[];
  page: number;
  filter: string;
}) {
  const size = 20;
  const state = Object.hasOwn(statusLabel, filter) ? filter : "";
  let query = db
    .from("registrations")
    .select("*,profiles!inner(full_name,email)", { count: "exact" });
  if (state) query = query.eq("status", state);
  const result = await query
    .order("created_at", { ascending: false })
    .order("user_id")
    .range((page - 1) * size, page * size - 1);
  const rows = checked(result) as Application[];
  const total = result.count || 0;
  const link = (p: number) => root + "?tab=overview&page=" + p + "&status=" + state;
  return (
    <>
      <div className="split">
        <h3>Registrations ({total})</h3>
        <Export />
      </div>
      <div className="filters">
        <a href={root} aria-current={!state}>
          All
        </a>
        {Object.entries(statusLabel).map(([k, v]) => (
          <a key={k} aria-current={k === state} href={root + "?tab=overview&status=" + k}>
            {v}
          </a>
        ))}
      </div>
      {!rows.length && <p>No registrations in this view.</p>}
      {rows.map((r) => (
        <Review key={r.user_id + r.updated_at} r={r} list={list} />
      ))}
      <div className="row">
        {page > 1 && (
          <a className="textLink" href={link(page - 1)}>
            Previous page
          </a>
        )}
        {total > page * size && (
          <a className="textLink" href={link(page + 1)}>
            Next page
          </a>
        )}
      </div>
    </>
  );
}

function CommitteeEditor({ c }: { c?: Committee }) {
  return (
    <details className="panel">
      <summary>
        {c ? c.name : "Add committee"}
        {c && <span className="badge">{c.accepting ? "Open" : "Closed"}</span>}
      </summary>
      <Form
        command="committee"
        label={c ? "Save committee" : "Create committee"}
      >
        {c && <RefId id={c.id} />}
        <label>
          Committee
          <input
            name="name"
            minLength={2}
            maxLength={90}
            placeholder="Committee title or abbreviation"
            required
            defaultValue={c?.name}
          />
        </label>
        <label>
          Agenda
          <textarea
            name="agenda"
            placeholder="Committee agenda"
            minLength={3}
            maxLength={1000}
            required
            defaultValue={c?.agenda}
          />
        </label>
        <label>
          Background guide (optional)
          <input
            name="guide_url"
            placeholder="HTTPS link to the published guide"
            type="url"
            pattern="https://.+"
            maxLength={500}
            defaultValue={c?.guide_url || ""}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="accepting"
            defaultChecked={c?.accepting}
          />{" "}
          Accept registrations
        </label>
        {c && <small>Committee ID for board assignments: {c.id}</small>}
      </Form>
    </details>
  );
}
export function Conference({
  list,
  slots,
}: {
  list: Committee[];
  slots: Slot[];
}) {
  return (
    <>
      <h3>Committees and guides</h3>
      <CommitteeEditor />
      {list.map((c) => (
        <CommitteeEditor key={c.id} c={c} />
      ))}
      <Schedule slots={slots} admin />
      <details className="panel">
        <summary>Add session</summary>
        <Form command="slot" label="Publish session">
          <label>
            Session title
            <input
              name="title"
              minLength={2}
              maxLength={120}
              placeholder="Session or activity"
              required
            />
          </label>
          <div className="pair">
            <label>
              Start time (IST)
              <input
                name="starts_at"
                type="datetime-local"
                required
                placeholder="Date and time in India"
              />
            </label>
            <label>
              Venue
              <input
                name="venue"
                minLength={2}
                maxLength={120}
                placeholder="Room or meeting point"
                required
              />
            </label>
          </div>
        </Form>
      </details>
    </>
  );
}
export async function Departments({
  db,
  tasks,
}: {
  db: DB;
  tasks: Assignment[];
}) {
  const staff = await collect<Profile>((a, b) =>
    db
      .from("profiles")
      .select("*", { count: "exact" })
      .eq("role", "secretariat")
      .order("id")
      .range(a, b),
  );
  const departments = [...new Set(tasks.map((x) => x.department))];
  return (
    <>
      <section className="panel">
        <h3>Department progress</h3>
        {!departments.length && <p>Progress appears when you assign work.</p>}
        {departments.map((d) => {
          const group = tasks.filter((t) => t.department === d),
            done = group.filter((t) => t.completed).length;
          return (
            <div className="item" key={d}>
              <div className="split">
                <b>{d}</b>
                <span>
                  {done} / {group.length} complete
                </span>
              </div>
              <progress aria-label={d} value={done} max={group.length} />
            </div>
          );
        })}
      </section>
      {staff.length ? (
        <details className="panel">
          <summary>Assign work</summary>
          <Form command="assign" label="Assign">
            <label>
              Secretariat member
              <select name="assignee" defaultValue="" required>
                <option value="">Select a member</option>
                {staff.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.full_name} ({p.email})
                  </option>
                ))}
              </select>
            </label>
            <div className="pair">
              <label>
                Type
                <select name="kind">
                  <option>Task</option>
                  <option>Training</option>
                </select>
              </label>
              <label>
                Department
                <input
                  name="department"
                  minLength={2}
                  maxLength={70}
                  required
                  placeholder="Department responsible"
                />
              </label>
            </div>
            <label>
              Title
              <input
                name="title"
                required
                minLength={2}
                maxLength={120}
                placeholder="Task or lesson title"
              />
            </label>
            <label>
              Instructions
              <textarea
                name="instructions"
                required
                minLength={3}
                maxLength={2000}
                placeholder="Add lesson content or steps for completion"
              />
            </label>
            <label>
              Due date
              <input name="due" type="date" placeholder="Due date" required />
            </label>
          </Form>
        </details>
      ) : (
        <p>
          Assign the secretariat role to an account in Supabase to start
          assigning work.
        </p>
      )}
      {staff.map((p) => (
        <details key={p.id} className="panel">
          <summary>
            {p.full_name}
            <small>{p.email}</small>
          </summary>
          <Work admin tasks={tasks.filter((t) => t.assignee === p.id)} />
        </details>
      ))}
    </>
  );
}
