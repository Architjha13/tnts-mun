import { CalendarDays, MapPin } from "lucide-react";
import { Impact } from "./stats";
import { CommitteeDeck } from "./deck";
export function Legacy({archive}:{archive:boolean}) {
  return (
    <section className="legacy" aria-labelledby="chapter">
      <div className="wrap">
        <div className="legacyLead" data-reveal="">
          <div>
            <div className="kicker">
              Chapter I Archive <i /> TNTS MUN 2026
            </div>
            <h2 id="chapter">
              The first <em>chapter</em>
            </h2>
            <p className="tagline">Redefining Youth Diplomacy</p>
          </div>
          <div className="when">
            <span>
              <CalendarDays /> July 11-12, 2026
            </span>
            <span>
              <MapPin />
              <span>
                Hansraj College, University of Delhi
                <small>North Campus, Delhi</small>
              </span>
            </span>
          </div>
        </div>
        <Impact />
      </div>
      {archive && <CommitteeDeck />}
    </section>
  );
}
