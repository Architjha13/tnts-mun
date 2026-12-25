"use client";
import { useRef, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, LoaderCircle } from "lucide-react";
import { placeholders } from "@/lib/model";
import { waitlistEntry } from "@/lib/waitlist";
import { MagneticButton } from "./effects";

function WaitForm() {
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    reduced = useReducedMotion();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget,
      data = new FormData(form);
    setError("");
    const parsed = waitlistEntry.safeParse(Object.fromEntries(data));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = form.elements.namedItem(String(issue.path[0]));
      if (field instanceof HTMLInputElement) field.focus();
      setError(issue.message);
      return;
    }
    setBusy(true);
    lock.current = true;
    try {
      const website = data.get("website");
      data.delete("website");
      const result = await fetch("/api/waitlist", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: Object.fromEntries(data), website }),
      }).then(r => r.json());
      if (result.success) {
        setDone(true);
        return;
      }
      setError(result.error || "Please check your details.");
    } catch {
      setError("Check your connection and try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (done)
    return (
      <motion.div
        className="waitSuccess"
        role="status"
        initial={reduced ? false : { y: 15, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
      >
        <Check aria-hidden="true" />
        <div>
          <h3>You're on the First-Drop list.</h3>
          <p>
            Watch your inbox for the launch alert. You'll still need to register
            when applications open.
          </p>
        </div>
      </motion.div>
    );
  return (
    <form
      className="waitForm"
      onSubmit={submit}
      method="post"
      aria-busy={busy}
      onInput={() => {
        if (error) setError("");
      }}
    >
      <input name="website" type="text" tabIndex={-1} aria-hidden="true" autoComplete="off" className="intakeTrap" />
      <label>
        Full name
        <input
          name="full_name"
          placeholder={placeholders.name}
          required
          autoComplete="name"
          minLength={2}
          maxLength={80}
        />
      </label>
      <label>
        Email address
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder={placeholders.email}
          maxLength={254}
        />
      </label>
      <label>
        WhatsApp number (optional)
        <input
          name="whatsapp_number"
          autoComplete="tel"
          type="tel"
          inputMode="tel"
          placeholder="+91 98765 43210"
          maxLength={32}
        />
      </label>
      <MagneticButton>
        <button type="submit" className="btn" disabled={busy}>
          {busy ? (
            <>
              Joining... <LoaderCircle className="spin" />
            </>
          ) : (
            <>
              Notify Me First <ArrowUpRight />
            </>
          )}
        </button>
      </MagneticButton>
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      <small>
        TNTS will use these details for launch and registration updates.
      </small>
    </form>
  );
}

export function Waitlist() {
  return (
    <section id="waitlist" aria-labelledby="dropTitle" tabIndex={-1}>
      <div className="wrap waitWrap">
        <div data-reveal="" className="dropIntro">
          <div className="micro">[ CHAPTER II // FIRST-DROP WAITLIST ]</div>
          <h2 id="dropTitle">
            Don't Miss <em>the Drop.</em>
          </h2>
          <p>
            Get Chapter II committee announcements, competition formats and
            registration dates by email. Delegate registration opens later.
            Joining the waitlist does not reserve a seat.
          </p>
        </div>
        <WaitForm />
      </div>
    </section>
  );
}
