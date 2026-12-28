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
import { settings, accepting } from "@/lib/launch";
import { Globe } from "./landing/globe";
import { previewAllowed,catalog } from "@/lib/launch";
import { database } from "@/lib/db";
import { PreviewNotice } from "./launch-wall";
import { Listings } from "./landing/listings";
export default async function Home({searchParams}:{searchParams:Promise<{preview?:string}>}) {
  const flags=await settings();
  const preview=await previewAllowed((await searchParams).preview);
  const live=preview||flags.chapter2_committees_live;
  const items=live?await catalog(await database()):[];
  const team=flags.secretariat_apps_open;
  const delegatesOpen=accepting(flags);
  return (
    <>
      {preview && <PreviewNotice/>}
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
              [ CHAPTER II // {flags.chapter2_edition_live?"LIVE":"COMING SOON"} ] <i /> Multi-format youth summit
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
              MUN, Debates, Moot Court and Youth Parliament.{" "}
              {live ? <a href="#competitions">Explore Chapter II formats</a> : <a href="/#waitlist">Join the Chapter II waitlist</a>}.
            </p>
            <div className="row">
              <MagneticButton>
                <a className="btn register" href="/secretariat-apply">
                  {team?"Secretariat Applications":"Secretariat Closed"} <ArrowUpRight />
                </a>
              </MagneticButton>
              <DelegateButton delegatesOpen={delegatesOpen}/>
            </div>
          </div>
        </div>
      </section>
      {live && <Listings items={items} preview={preview} open={delegatesOpen}/>}
      <Waitlist />
      <Highlights video={embed(process.env.RECAP_URL)} />
      <Legacy archive={!live}/>
      <Darkroom team={team}/>
      <Timeline />
      <FAQ />
      <Community />
    </>
  );
}
