"use client";
import { useState } from "react";
import { formats,names } from "@/lib/formats.mjs";
import type { Competition } from "@/lib/chapter";
import { CommitteeDeck } from "./deck";

export function Listings({items,preview,open}:{items:Competition[];preview:boolean;open:boolean}){
  const [filter,setFilter]=useState("all"),[archive,toggle]=useState(false);
  const visible=items.filter(c=>filter==="all"||c.format===filter);
  return <section id="competitions" className="seasonPage">
    <div className="wrap stack">
      <div className="micro">[ CHAPTER II // {preview?"ADMIN PREVIEW":"COMPETITIONS"} ]</div>
      <div className="split"><h2>Committees <em>&amp; Formats</em></h2>
        <button className="archiveKey" aria-expanded={archive} onClick={()=>toggle(!archive)}>{archive?"[ BACK TO CHAPTER II ]":"[ VIEW CHAPTER I ARCHIVE ]"}</button>
      </div>
      {!archive && <>
        <div className="launchPills">{(["all",...formats] as const).map(k=><button key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>
          {k==="all"?"ALL":k==="bp_debate"?"BP DEBATE":names[k].toUpperCase()}
        </button>)}</div>
        <div className="seasonGrid">
          {visible.map(c=><article className="eventPrint stack" key={c.id} id={"format-"+c.slug}>
            <div className="split micro"><span>{names[c.format]}</span><b>{c.short_code}</b></div>
            <h3>{c.name}</h3>
            {c.agenda && <strong>{c.agenda}</strong>}
            {c.description && <p>{c.description}</p>}
            <small>Team size {c.team_size_min}{c.team_size_max!==c.team_size_min?" to "+c.team_size_max:""}
              {c.capacity!=null?" · "+c.capacity+" places":""}{c.fee_inr!=null?" · "+(c.fee_inr?"₹"+c.fee_inr:"Free"):""}</small>
            <div className="row">
              {c.background_guide_url?.startsWith("https://") && <a className="textLink" target="_blank" rel="noopener noreferrer" href={c.background_guide_url}>Background guide ↗</a>}
              <a className="btn small" href={open||preview?"/register?event="+encodeURIComponent(c.slug)+(preview?"&preview=1":""):"/#waitlist"}>
                {preview?"Preview registration":open?"Register":"Join waitlist"} ↗</a>
            </div>
          </article>)}
        </div>
        {!visible.length && <p className="notice">No published competitions in this selection yet.</p>}
      </>}
    </div>
    {archive && <CommitteeDeck historical/>}
  </section>;
}
