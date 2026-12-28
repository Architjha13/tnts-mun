import { ReplayIntro } from "./intro";
import { CopyEmail } from "./copy-email";
import { communityUrls } from "@/lib/media";
import { ArrowUpRight } from "lucide-react";
import { DelhiTime, MagneticButton } from "./effects";

import { Wordmark } from "./header";

function BrandIcon({ network }: { network: string }) {
  if (network === "linkedin")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M5.2 8.6H1.6V21h3.6V8.6ZM3.4 2.4a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2ZM22 13.8c0-3.7-1.9-5.6-4.7-5.6a4.3 4.3 0 0 0-4 2.1V8.6H9.5V21h3.8v-6.1c0-1.6.3-3.3 2.5-3.3 2.1 0 2.3 2 2.3 3.4v6H22v-7.2Z" />
      </svg>
    );
  return network === "instagram" ? (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="3" y="3" width="18" height="18" rx="5.2" />
      <circle cx="12" cy="12" r="4.3" />
      <circle cx="17.45" cy="6.55" r="1.25" stroke="none" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        d="M3 21l1.42-4.6A9.34 9.34 0 1 1 8 20.04L3 21Z"
      />
      <path d="M8.2 6.8c.33-.36.61-.4.96-.4h.55c.23.02.39.05.54.47l.97 2.36c.12.31.04.53-.15.8l-.73.89c-.15.18-.18.3-.04.56a8.93 8.93 0 0 0 3.35 3.04c.31.14.51.15.69-.11l.94-1.19c.2-.26.44-.23.79-.11l2.08 1c.31.14.45.21.45.47.03.56-.18 1.58-.77 2.07-.75.62-1.9.99-3 .61-1.66-.53-3.58-1.35-5.36-3.3-1.74-1.86-2.22-3.28-2.24-4.47-.02-1.12.39-2.1.97-2.69Z" />
    </svg>
  );
}
function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "footerLinks" : "socials"}>
      {communityUrls().map((item, i) => {
        const body = (
          <>
            <span className="networkIcon">
              <BrandIcon network={item.brand} />
            </span>
            <span>
              <b>{item.label}</b>
              {(!compact || !item.url) && <small>{item.text}</small>}
            </span>
          </>
        );
        const props = {
          className: "network " + item.brand,
          "data-reveal": compact ? undefined : i * 70,
        };
        return item.url ? (
          <MagneticButton key={item.brand}>
            <a
              key={item.brand}
              {...props}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {body}
              {!compact && <ArrowUpRight />}
            </a>
          </MagneticButton>
        ) : (
          <button
            key={item.brand}
            {...props}
            type="button"
            disabled
            title="WHATSAPP_COMMUNITY_URL"
          >
            {body}
          </button>
        );
      })}
    </div>
  );
}
export function Community() {
  return (
    <section id="community">
      <div className="wrap">
        <h2 data-reveal="">
          Join our <em>community</em>
        </h2>
        <SocialLinks />
      </div>
    </section>
  );
}
export const OFFICIAL_CONTACT_EMAIL = "theneartouchsummit@gmail.com";
export function Footer({delegatesOpen,team}:{delegatesOpen:boolean;team:boolean}) {
  return (
    <footer className="pressFooter">
      <div className="wrap endGrid">
        <div>
          <h2>Explore</h2>
          <a href="/">Home</a>
          <a href={delegatesOpen ? "/register" : "/#waitlist"}>
            {delegatesOpen ? "Delegate registration" : "First-Drop waitlist"}
          </a>
          <a href="/#past-conferences">Past conferences</a>
          <a href="/#secretariat">Chapter I Secretariat</a>
          <a href="/#weekend">48 Hours at TNTS</a>
          <a href="/#faq">FAQs</a>
          <a href="/secretariat-apply">{team?"Secretariat Applications":"Secretariat Closed"}</a>
          <a href="/login">Account access</a>
        </div>
        <div>
          <h2>Socials</h2>
          <SocialLinks compact />
        </div>
        <div>
          <h2>Official contact</h2>
          <div className="summitContact">
            <a href={"mailto:" + OFFICIAL_CONTACT_EMAIL}>
              {OFFICIAL_CONTACT_EMAIL}
            </a>
            <CopyEmail email={OFFICIAL_CONTACT_EMAIL} />
          </div>
          <DelhiTime />
          <ReplayIntro />
        </div>
      </div>
      <a className="pressWord" href="/" aria-label="TNTS MUN home page">
        <svg viewBox="0 0 1200 165" aria-hidden="true">
          <text
            x="600"
            y="147"
            textAnchor="middle"
            textLength="1182"
            lengthAdjust="spacingAndGlyphs"
          >
            TNTS MUN
          </text>
        </svg>
      </a>
      <div className="wrap imprint">
        <Wordmark />
        <span>© {new Date().getFullYear()} The Near Touch Summit</span>
        <a href="#main">Back to top ↑</a>
      </div>
    </footer>
  );
}
