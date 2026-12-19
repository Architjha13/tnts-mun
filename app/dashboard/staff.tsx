import { collect, type DB, type Profile } from "@/lib/db";
import { type Assignment, type Committee } from "@/lib/model";
import { RefId, Guides } from "./shared";
import { Form } from "./form";
export async function Board({
  profile,
  list,
  db,
}: {
  profile: Profile;
  list: Committee[];
  db: DB;
}) {
  const c = list.find((x) => x.id === profile.committee_id);
  if (!c)
    return (
      <section className="panel">
        <h3>Committee pending</h3>
        <p>Your administrator can assign your committee.</p>
      </section>
    );
  const roster = await collect<{ seat: string; delegate_name: string }>(
    (a, b) => db.rpc("board_roster", {}, { count: "exact" }).range(a, b),
  );
  return (
    <>
      <Guides list={[c]} />
      <section className="panel">
        <h3>{c.name} roster</h3>
        {roster.length === 0 && <p>No seats allotted yet.</p>}
        {roster.map((x) => (
          <div className="item split" key={x.seat}>
            <b>{x.seat}</b>
            <span>{x.delegate_name}</span>
          </div>
        ))}
      </section>
    </>
  );
}
export function Work({
  tasks,
  admin = false,
}: {
  tasks: Assignment[];
  admin?: boolean;
}) {
  return (
    <>
      {["Training", "Task"].map((kind) => {
        const items = tasks.filter((x) => x.kind === kind);
        return (
          <section key={kind} className="panel">
            <h3>{kind === "Task" ? "Task checklist" : "Training hub"}</h3>
            {!items.length && <p>No {kind.toLowerCase()} assignments yet.</p>}
            {items.map((x) => (
              <div key={x.id + String(x.completed)} className="item">
                <div className="split">
                  <h4>{x.title}</h4>
                  <span className="badge">
                    {x.completed ? "Complete" : "Open"}
                  </span>
                </div>
                <small>
                  {x.department} · Due {x.due}
                </small>
                <p className="pre">{x.instructions}</p>
                {admin ? (
                  <Form
                    command="removeTask"
                    label="Remove"
                    secondary
                    confirm="Remove this assignment and its progress?"
                  >
                    <RefId id={x.id} />
                  </Form>
                ) : (
                  <Form
                    command="toggle"
                    secondary={x.completed}
                    label={x.completed ? "Reopen" : "Mark complete"}
                  >
                    <RefId id={x.id} />
                    <input
                      type="hidden"
                      name="completed"
                      value={String(!x.completed)}
                    />
                  </Form>
                )}
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}
