"use client";
import { useState, useTransition } from "react";
import type { WaitlistPage } from "@/lib/waitlist";
import { readWaitlist } from "./waitlist-action";
import { Export } from "./form";

export function WaitlistAdmin({ initial }: { initial: WaitlistPage | null }) {
  const [text, setText] = useState(""),
    [criteria, setCriteria] = useState({ term: "", page: 1 });
  const [data, setData] = useState(initial),
    [failed, fail] = useState(!initial);
  const [busy, start] = useTransition();
  function load(term: string, page: number) {
    start(async () => {
      try {
        const result = await readWaitlist(term, page);
        fail(!result);
        if (result) {
          setCriteria({ term, page });
          setData(result);
        }
      } catch {
        fail(true);
      }
    });
  }
  return (
    <section className="stack waitAdmin" aria-busy={busy}>
      <div className="split">
        <h3>Waitlist{data && " (" + data.total + ")"}</h3>
        <Export scope="waitlist" />
      </div>
      <p>
        Search by name, email or WhatsApp number. Export CSV includes everyone
        on the list.
      </p>
      <form
        className="applicantFilters"
        onSubmit={(e) => {
          e.preventDefault();
          load(text.trim(), 1);
        }}
      >
        <label>
          Search waitlist
          <input
            type="search"
            placeholder="Search by name, email or phone"
            maxLength={254}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button disabled={busy} className="btn small">
          {busy ? "Loading..." : "Search"}
        </button>
        <button
          disabled={busy}
          type="button"
          className="textLink"
          onClick={() => {
            setText("");
            load("", 1);
          }}
        >
          Clear
        </button>
      </form>
      {failed && (
        <p role="alert" className="notice">
          Could not load the waitlist. Please refresh and try again.
        </p>
      )}
      {data && (
        <>
          <p role="status">
            {data.matches} {data.matches === 1 ? "entry" : "entries"}
            {criteria.term && ' matching "' + criteria.term + '"'} · Page{" "}
            {criteria.page} of {Math.max(1, Math.ceil(data.matches / 25))}
          </p>
          {data.rows.map((row) => (
            <div className="waitContact" key={row.id}>
              <div>
                <strong>{row.full_name}</strong>
                <small>{row.email}</small>
                <small>{row.unsubscribed_at ? "Unsubscribed" : "Subscribed"} · Welcome: {row.welcome_delivery || "No log"}</small>
              </div>
              <span>{row.whatsapp_number || "No WhatsApp number"}</span>
              <time dateTime={row.created_at}>
                {new Date(row.created_at).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}{" "}
                IST
              </time>
            </div>
          ))}
          <div className="row">
            {criteria.page > 1 && (
              <button
                className="textLink"
                disabled={busy}
                onClick={() => load(criteria.term, criteria.page - 1)}
              >
                Previous page
              </button>
            )}
            {criteria.page * 25 < data.matches && (
              <button
                disabled={busy}
                className="textLink"
                onClick={() => load(criteria.term, criteria.page + 1)}
              >
                Next page
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
