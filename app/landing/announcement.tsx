"use client";
import { useState } from "react";
import { Pause, Play } from "lucide-react";

export function Announcement({open,team,live}:{open:boolean;team:boolean;live:boolean}) {
  const message = "CHAPTER II // "+(live?"LIVE":"COMING SOON")+" · SECRETARIAT APPLICATIONS "+(team?"OPEN":"CLOSED")+" · "+(open?"PARTICIPANT REGISTRATION OPEN":"DELEGATE REGISTRATION COMING SOON")+" · FIRST-DROP WAITLIST OPEN.";
  const [stopped, set] = useState(false);
  return (
    <div
      className={"bulletin" + (stopped ? " stopped" : "")}
      role="region"
      aria-label="Registration announcement"
    >
      <span className="liveLight" aria-hidden="true" />
      <div className="newsViewport">
        <div className="newsRail">
          {[0, 1].map((copy) => (
            <div
              key={copy}
              className="newsGroup"
              aria-hidden={copy ? true : undefined}
            >
              {[0, 1, 2].map((i) => (
                <span key={i} aria-hidden={i ? true : undefined}>
                  {message}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <button
        aria-label={stopped ? "Play announcement" : "Pause announcement"}
        type="button"
        onClick={() => set(!stopped)}
      >
        {stopped ? <Play /> : <Pause />}
      </button>
    </div>
  );
}
