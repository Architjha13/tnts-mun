"use client";
import { useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, IdCard, X } from "lucide-react";
import {
  application,
  commitment,
  commitmentNotes,
  departments,
  draft,
  genders,
  maskBirth,
  outstation,
  stageIssues,
  stages,
  strengths,
  travel,
  type Draft,
  type Field,
} from "@/lib/applications";
import { placeholders } from "@/lib/model";
import { CandidatePass } from "./pass";
import { RegionPicker } from "./regions";
import { Seal } from "./seal";

const titles = [
  "Identity",
  "Origin & institution",
  "Craft & department",
  "The pitch & logistics",
  "Declaration & oath",
];
type Issues = Partial<Record<Field, string>>;
type TextKey = Exclude<Field, "declaration_accepted" | "standards_agreed">;
function Conditional({
  show,
  children,
}: {
  show: boolean;
  children: ReactNode;
}) {
  const quiet = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: quiet ? 0 : 0.22 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
export function ApplicationForm({preview:adminPreview=false}:{preview?:boolean}) {
  const [data, set] = useState<Draft>(draft);
  const [step, stage] = useState(0),
    [direction, dir] = useState(1);
  const [issues, errors] = useState<Issues>({});
  const [secondary, second] = useState(false);
  const [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [code, sealed] = useState("");
  const website = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const head = useRef<HTMLHeadingElement>(null);
  const preview = useRef<HTMLDialogElement>(null);
  const quiet = useReducedMotion();
  const away = outstation(data.city, data.state);
  function change(k: Field, v: string | boolean) {
    if (sending.current) return;
    const next = { ...data, [k]: v };
    if (!outstation(next.city, next.state)) next.willing_to_travel = "";
    if (next.was_referred !== "Yes") next.referred_by = "";
    if (k === "primary_department" && v === next.secondary_department)
      next.secondary_department = "";
    set(next);
    errors((old) => ({ ...old, [k]: undefined }));
    fail("");
  }
  function go(n: number) {
    if (sending.current) return;
    dir(n > step ? 1 : -1);
    stage(n);
    errors({});
    fail("");
    second(false);
    requestAnimationFrame(() => {
      head.current?.focus({ preventScroll: true });
      if ((head.current?.getBoundingClientRect().top ?? 200) < 170)
        head.current
          ?.closest(".dossier")
          ?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }
  function next() {
    if (step === 4 || sending.current) return;
    const invalid = stageIssues(data, step);
    const first = Object.keys(invalid)[0];
    if (first) {
      errors(invalid);
      if (first === "secondary_department") second(true);
      if (first === "primary_department") second(false);
      requestAnimationFrame(() => {
        const target = document.getElementById(first);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: "nearest" });
      });
      return;
    }
    go(step + 1);
  }
  async function submit() {
    if (sending.current || step !== 4 || !data.declaration_accepted) return;
    const final = { ...data, standards_agreed: true };
    const checked = application.safeParse(final);
    if (!checked.success) {
      const index = stages.findIndex((keys) =>
        keys.includes(checked.error.issues[0].path[0] as Field),
      );
      if (index >= 0) {
        go(index);
        errors(stageIssues(final, index));
      }
      return;
    }
    sending.current = true;
    lock(true);
    fail("");
    try {
      const response = await fetch("/api/secretariat/apply"+(adminPreview?"?preview=1":""), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: final, website: website.current?.value ?? "" }),
      }).then(r => r.json());
      if (response.preview) {
        fail("Preview passed. No application saved or email sent.");
      } else if (response.code) {
        sealed(response.code);
        requestAnimationFrame(() => {
          head.current?.focus({ preventScroll: true });
          head.current
            ?.closest(".dossier")
            ?.scrollIntoView({ block: "start", behavior: "instant" });
        });
        return;
      }
      else fail(response.error || "Please try again.");
    } catch {
      fail("Connection interrupted. Please check your connection and retry.");
    }
    sending.current = false;
    lock(false);
  }
  function issue(k: Field) {
    return (
      issues[k] && (
        <span className="issue" id={k + "-issue"} role="alert">
          {issues[k]}
        </span>
      )
    );
  }
  function field(
    k: TextKey,
    label: string,
    hint: string,
    max: number,
    type = "text",
  ) {
    return (
      <label className={"dField d-" + k}>
        <span>{label}</span>
        <span className="dInput">
          {k === "phone" && <b>+91</b>}
          <input
            id={k}
            name={k}
            type={type}
            inputMode={k === "dob" || k === "phone" ? "numeric" : undefined}
            autoComplete={
              k === "full_name"
                ? "name"
                : k === "dob"
                  ? "bday"
                  : k === "phone"
                    ? "tel-national"
                    : k === "email"
                      ? "email"
                      : "off"
            }
            value={data[k]}
            placeholder={hint}
            maxLength={max}
            aria-invalid={!!issues[k]}
            aria-describedby={issues[k] ? k + "-issue" : undefined}
            onChange={(e) => {
              const value = e.target.value;
              change(
                k,
                k === "dob"
                  ? maskBirth(value)
                  : k === "phone"
                    ? value.replace(/^\+91/, "").replace(/\D/g, "").slice(0, 10)
                    : value,
              );
            }}
          />
        </span>
        {issue(k)}
      </label>
    );
  }
  function options(
    k: TextKey,
    label: string,
    choices: readonly string[],
    kind = "",
    notes?: string[],
  ) {
    return (
      <fieldset id={k} tabIndex={-1} className={"dOptions " + kind}>
        <legend>{label}</legend>
        <div>
          {choices.map((s, i) => (
            <button
              key={s}
              type="button"
              aria-pressed={data[k] === s}
              onClick={() => change(k, s)}
            >
              {s}
              {notes && <small>{notes[i]}</small>}
            </button>
          ))}
        </div>
        {issue(k)}
      </fieldset>
    );
  }
  function essay(
    k: "why_join" | "department_strengths",
    label: string,
    hint: string,
  ) {
    const words = data[k].trim().split(/\s+/).filter(Boolean).length;
    return (
      <label className="dField essay">
        <span>{label}</span>
        <textarea
          id={k}
          name={k}
          aria-invalid={!!issues[k]}
          placeholder={hint}
          maxLength={2000}
          value={data[k]}
          onChange={(e) => change(k, e.target.value)}
        />
        <small>
          {words} {words === 1 ? "word" : "words"} · {data[k].length} / 2000
        </small>
        {issue(k)}
      </label>
    );
  }
  if (code)
    return (
      <section className="dossier receipt">
        <div>
          <div className="dTag">[ Chapter II // Application received ]</div>
          <h1 ref={head} tabIndex={-1}>
            Dossier <em>sealed.</em>
          </h1>
          <p>
            Thank you, {data.full_name}. Your application is pending review.
          </p>
          <p className="refCode">{code}</p>
          <p>
            Save your pass before leaving this page. It includes your name,
            location and institution. Share it only if you want those details
            public.
          </p>
          <a className="textLink" href="/">
            Back to TNTS MUN <ArrowRight />
          </a>
        </div>
        <CandidatePass data={data} code={code} />
      </section>
    );
  const pref = secondary ? "secondary_department" : "primary_department";
  return (
    <section className="dossier">
      <div className="dFocus">
        <div className="dMast">
          <span className="dTag">[ Secretariat // 2027 ]</span>
          <button
            type="button"
            className="mobilePass"
            onClick={() => preview.current?.showModal()}
          >
            <IdCard /> View pass
          </button>
          <span className="dTag fileType">Classified dossier</span>
        </div>
        <div className="dProgress">
          <span>Stage 0{step + 1} / 05</span>
          <div>
            {titles.map((s, i) => (
              <i key={s} className={i <= step ? "filled" : ""} />
            ))}
          </div>
        </div>
        <form
          method="post"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              e.target instanceof HTMLInputElement &&
              e.target.type !== "checkbox" &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              if (!e.repeat) next();
            }
          }}
        >
          <input ref={website} name="website" type="text" tabIndex={-1} aria-hidden="true" autoComplete="off" className="intakeTrap" />
          <motion.div
            key={step}
            className="dChapter"
            initial={quiet ? false : { opacity: 0, x: direction * 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          >
            <h1 ref={head} tabIndex={-1}>
              {titles[step]}
              <em>.</em>
            </h1>
            {step === 0 && (
              <>
                <p className="dSub">
                  Apply once per email. No portal account needed. Only admins
                  can review your answers.
                </p>
                <div className="dPair">
                  {field("full_name", "Full Name", placeholders.name, 80)}
                  {field(
                    "email",
                    "Email Address",
                    placeholders.email,
                    254,
                    "email",
                  )}
                  {field("dob", "Date of Birth", "MM/DD/YYYY", 10)}
                  {field(
                    "phone",
                    "Contact Number (WhatsApp enabled)",
                    "98765 43210",
                    16,
                    "tel",
                  )}
                </div>
                {options("gender", "Gender", genders)}
              </>
            )}
            {step === 1 && (
              <>
                <div className="dPair">
                  {field("city", "City", "New Delhi", 90)}
                  <RegionPicker
                    value={data.state}
                    onChange={(v) => change("state", v)}
                    error={issues.state}
                  />
                </div>
                {field(
                  "institution",
                  "Institution / School / College Name",
                  "School or college name",
                  140,
                )}
                {field(
                  "grade_year",
                  "Current Grade / Year of Study",
                  "Class 11 or 1st Year UG",
                  60,
                )}
              </>
            )}
            {step === 2 && (
              <>
                <div className="dPrefs">
                  <div className="prefSlots">
                    {(
                      ["primary_department", "secondary_department"] as const
                    ).map((k, i) => (
                      <button
                        id={k}
                        type="button"
                        key={k}
                        aria-pressed={secondary === !!i}
                        onClick={() => second(!!i)}
                      >
                        <span>
                          {i ? "02 // Secondary" : "01 // Primary"} department
                        </span>
                        <strong>{data[k] || "Select a department"}</strong>
                      </button>
                    ))}
                  </div>
                  <div
                    className="departmentTiles"
                    role="group"
                    aria-label={
                      secondary
                        ? "Secondary preferred department"
                        : "Primary preferred department"
                    }
                  >
                    {departments.map((s) => (
                      <button
                        type="button"
                        key={s}
                        aria-pressed={data[pref] === s}
                        disabled={secondary && s === data.primary_department}
                        onClick={() => {
                          change(pref, s);
                          if (!secondary) second(true);
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  {issue("primary_department")}
                  {issue("secondary_department")}
                </div>
                {options(
                  "strongest_area",
                  "Strongest Area of Work",
                  strengths,
                  "skills",
                )}
                {options(
                  "commitment_level",
                  "How committed can you be to pre-summit work (meetings, deadlines, coordination)?",
                  commitment,
                  "commitment",
                  commitmentNotes,
                )}
              </>
            )}
            {step === 3 && (
              <>
                {essay(
                  "why_join",
                  "Why do you want to join the Secretariat of The Near Touch Summit 2027?",
                  "What makes this team matter to you?",
                )}
                {essay(
                  "department_strengths",
                  "What strengths or skills make you a good fit for your preferred department?",
                  "Tell us about something you have done.",
                )}
                {field(
                  "portfolio_url",
                  "Portfolio / LinkedIn / Instagram URL (optional)",
                  "https://",
                  500,
                  "url",
                )}
                <Conditional show={away}>
                  {options(
                    "willing_to_travel",
                    "Are you available for the tentative dates of the conference and willing to travel to Delhi?",
                    travel,
                    "travel",
                  )}
                </Conditional>
                {options(
                  "was_referred",
                  "Were you referred about TNTS through someone? If yes, please tell us their name.",
                  ["Yes", "No"],
                )}
                <Conditional show={data.was_referred === "Yes"}>
                  {field(
                    "referred_by",
                    "Referrer's name",
                    placeholders.name,
                    80,
                  )}
                </Conditional>
              </>
            )}
            {step === 4 && (
              <>
                <div className="dReview">
                  {[
                    data.full_name,
                    data.institution,
                    data.primary_department + " / " + data.secondary_department,
                    "Pitch & logistics",
                  ].map((s, i) => (
                    <button
                      type="button"
                      key={i}
                      disabled={busy}
                      onClick={() => go(i)}
                    >
                      <Check />
                      <span>{s}</span>
                      <u>Edit</u>
                    </button>
                  ))}
                </div>
                <label className="declaration">
                  <input
                    type="checkbox"
                    id="declaration_accepted"
                    disabled={busy}
                    checked={data.declaration_accepted}
                    onChange={(e) =>
                      change("declaration_accepted", e.target.checked)
                    }
                  />
                  I hereby declare that all information provided is accurate and
                  understand that Secretariat positions are voluntary.
                </label>
                <p className="oath">
                  Do you agree to uphold the professional and behavioral
                  standards of The Near Touch Summit 2027?
                </p>
                <Seal
                  enabled={data.declaration_accepted}
                  busy={busy}
                  submit={submit}
                />
                {error && (
                  <div className="issue" role="alert">
                    {error}
                  </div>
                )}
              </>
            )}
          </motion.div>
          <div className="dActions">
            {step > 0 ? (
              <button
                type="button"
                className="btn line"
                disabled={busy}
                onClick={() => go(step - 1)}
              >
                <ArrowLeft /> Back
              </button>
            ) : (
              <span className="dTag">Chapter II // Delhi</span>
            )}
            {step < 4 && (
              <button className="btn" type="submit">
                Next <ArrowRight />
              </button>
            )}
          </div>
        </form>
      </div>
      <aside className="dStudio">
        <div className="dTag">
          <i /> Live candidate pass
        </div>
        <CandidatePass data={data} />
        <small>TNTS MUN // APPLICATION ONLY</small>
      </aside>
      <dialog
        className="dPreview"
        ref={preview}
        data-lenis-prevent=""
        aria-label="Live candidate pass"
      >
        <button
          className="icon"
          aria-label="Close preview"
          type="button"
          onClick={() => preview.current?.close()}
        >
          <X />
        </button>
        <CandidatePass data={data} />
      </dialog>
    </section>
  );
}
