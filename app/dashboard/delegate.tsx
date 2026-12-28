import { delegatesOpen } from "@/lib/season";
import { DelegateButton } from "../landing/season";
import { ClipboardList, Flag } from "lucide-react";
import { type Profile } from "@/lib/db";
import {
  experience,
  statusLabel,
  type Registration,
  type Committee,
} from "@/lib/model";
import { Options } from "./shared";
import { Form } from "./form";
import { settings, accepting } from "@/lib/launch";
export async function Delegate({
  r,
  profile,
  list,
  edit,
}: {
  r: Registration | null;
  profile: Profile;
  list: Committee[];
  edit: boolean;
}) {
  const flags=await settings();
  if (!delegatesOpen && (!r || edit))
    return (
      <section className="panel stack">
        <h3>Delegate registration</h3>
        <p>{accepting(flags)?"Chapter II registration is open.":"Chapter II registrations are coming soon."}</p>
        <div className="row">
          <DelegateButton delegatesOpen={accepting(flags)}/>
          <a className="textLink" href="/secretariat-apply">
            Check Secretariat applications
          </a>
        </div>
      </section>
    );
  const open = list.filter((c) => c.accepting);
  const name = (id: string | null) => list.find((c) => c.id === id)?.name;
  const locked = r?.status === "approved" || r?.status === "allotted";
  if ((!r || edit) && !locked)
    return (
      <section className="panel">
        <h3>
          <ClipboardList />
          Delegate registration
        </h3>
        <p>
          {profile.full_name} · {profile.email}
        </p>
        {r?.review_note && <p className="notice">{r.review_note}</p>}
        {!open.length ? (
          <p>
            Registration is closed. Your account is active. Check back when
            committees open.
          </p>
        ) : (
          <Form
            command="register"
            label={r ? "Resubmit registration" : "Submit registration"}
            key={r?.updated_at || "new"}
          >
            {r && <input type="hidden" name="version" value={r.updated_at} />}
            <label>
              School or institution
              <input
                required
                name="institution"
                placeholder="School, college or independent"
                minLength={2}
                maxLength={140}
                defaultValue={r?.institution}
              />
            </label>
            <label>
              Conference experience
              <select
                name="experience"
                defaultValue={r?.experience || ""}
                required
              >
                <option value="">Select experience</option>
                {experience.map((e) => (
                  <option key={e}>{e}</option>
                ))}
              </select>
            </label>
            <div className="pair">
              {["first_choice", "second_choice"].map((k, i) => (
                <label key={k}>
                  {i ? "Second choice (optional)" : "First choice"}
                  <select
                    name={k}
                    required={!i}
                    defaultValue={
                      open.find(
                        (c) =>
                          c.id === (i ? r?.second_choice : r?.first_choice),
                      )?.id || ""
                    }
                  >
                    <option value="">
                      {i ? "No second choice" : "Select a committee"}
                    </option>
                    <Options list={open} />
                  </select>
                </label>
              ))}
            </div>
            <label>
              Preferred portfolio
              <input
                name="preference"
                placeholder="Country or portfolio for your first choice"
                required
                minLength={2}
                maxLength={90}
                defaultValue={r?.preference}
              />
            </label>
            <small>
              Only one registration is allowed per account. You can edit it
              until approval.
            </small>
          </Form>
        )}
      </section>
    );
  if (!r) return null;
  return (
    <section className="panel">
      <div className="split">
        <h3>
          <Flag />
          My portfolio
        </h3>
        <span className="badge">{statusLabel[r.status]}</span>
      </div>
      {r.portfolio ? (
        <h2>
          {r.portfolio} · {name(r.allotted_committee)}
        </h2>
      ) : (
        <p>
          {r.review_note ||
            (locked
              ? "Your place is approved. Your committee and portfolio will appear here after allotment."
              : "The team is reviewing your registration.")}
        </p>
      )}
      <div className="item">
        <h4>{r.institution}</h4>
        <p>
          {[name(r.first_choice), name(r.second_choice)]
            .filter(Boolean)
            .join(" / ")}{" "}
          · {r.preference} · {r.experience}
        </p>
      </div>
      {delegatesOpen && !locked && (
        <a
          className="btn line small"
          href="/dashboard/delegate?tab=registration"
        >
          Edit registration
        </a>
      )}
    </section>
  );
}
