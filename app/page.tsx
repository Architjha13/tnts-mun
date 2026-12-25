import { Darkroom } from "./landing/darkroom";
import { CalendarDays, MapPin, ArrowUpRight } from "lucide-react";
import { dates, venue } from "@/lib/site";
import { embed } from "@/lib/media";
import { DelegateButton } from "./landing/season";
import { Highlights } from "./landing/highlights";
import { Community } from "./landing/community";
import { Legacy } from "./landing/legacy";
import { Waitlist } from "./landing/waitlist";
import { FAQ, Timeline } from "./landing/weekend";
import { MagneticButton, Watermark } from "./landing/effects";
import { delegatesOpen } from "@/lib/season";
import { Globe } from "./landing/globe";
export default function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="summit-title">
        <div className="heroMesh" aria-hidden="true" />
        <div className="crimsonLight" aria-hidden="true" />
        <Watermark text="THE NEAR TOUCH SUMMIT" />
        <div className="wrap stage">
          <Globe />
          <span className="locator" title="HANSRAJ COLLEGE // DU NORTH CAMPUS">
            {`28°40'44" N   77°12'37" E`}
          </span>
          <div className="intro">
            <div className="kicker">
              [ CHAPTER II // DELHI ] <i /> Multi-format youth summit
            </div>
            <h1 id="summit-title">
              <span>
                <b>The Near</b>
              </span>{" "}
              <span>
                <b>Touch</b>
              </span>{" "}
              <span>
                <b>Summit</b>
              </span>
            </h1>
            {(dates || venue) && (
              <div className="details">
                {dates && (
                  <span>
                    <CalendarDays />
                    {dates}
                  </span>
                )}
                {venue && (
                  <span>
                    <MapPin />
                    {venue}
                  </span>
                )}
              </div>
            )}
            <p className="chapterLead">
              MUN, Debates, Moot Court and Youth Parliament. Apply to the
              Secretariat or <a href="/#waitlist">join the Chapter II waitlist</a>.
            </p>
            <div className="row">
              <MagneticButton>
                <a className="btn register" href="/secretariat-apply">
                  Secretariat Applications <ArrowUpRight />
                </a>
              </MagneticButton>
              <DelegateButton />
            </div>
          </div>
        </div>
      </section>
      {!delegatesOpen && <Waitlist />}
      <Highlights video={embed(process.env.RECAP_URL)} />
      <Legacy />
      <Darkroom />
      <Timeline />
      <FAQ />
      <Community />
    </>
  );
}
