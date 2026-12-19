import { MagneticButton } from "./effects";
import { LockKeyhole, ArrowUpRight } from "lucide-react";
import { delegatesOpen } from "@/lib/season";

export function DelegateButton() {
  if (delegatesOpen)
    return (
      <MagneticButton>
        <a className="btn line" href="/registration">
          Delegate registration <ArrowUpRight />
        </a>
      </MagneticButton>
    );
  return (
    <MagneticButton>
      <a
        href="/#waitlist"
        className="delegateTooltip"
        aria-label="Delegate registration opening soon. Join the First-Drop waitlist"
      >
        <span className="btn line">
          <LockKeyhole /> Opening Soon
        </span>
        <span role="tooltip">
          Delegate registration is paused. Join the waitlist.
        </span>
      </a>
    </MagneticButton>
  );
}
export function ClosedRegistration() {
  return (
    <div className="auth">
      <section className="panel authPanel">
        <div className="kicker">Delegate registration</div>
        <h1>Opening Soon</h1>
        <p>
          Delegate registration is paused while we prepare the next edition. You
          can apply to join the Secretariat now.
        </p>
        <div className="stack">
          <a href="/#waitlist" className="btn line">
            Join the First-Drop waitlist
          </a>
          <a href="/secretariat-apply" className="btn">
            Secretariat Applications <ArrowUpRight />
          </a>
          <a href="/login" className="textLink">
            Log in to an existing account
          </a>
        </div>
      </section>
    </div>
  );
}
