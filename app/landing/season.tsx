import { MagneticButton } from "./effects";
import { LockKeyhole, ArrowUpRight } from "lucide-react";


export function DelegateButton({delegatesOpen=false}:{delegatesOpen?:boolean}) {
  if (delegatesOpen)
    return (
      <MagneticButton>
        <a className="btn line" href="/register">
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
