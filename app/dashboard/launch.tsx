"use client";
import { useRouter } from "next/navigation";
import { useState,useRef } from "react";
import { formats,names,switches,competition,type Flag,type Settings,type Competition } from "@/lib/chapter";
import { PreviewSwitch,useCommand } from "./control";
import "./launch.css";

const labels:Record<Flag,[string,string,string,string]>={
  secretariat_apps_open:["Secretariat applications","Closed","Open","Controls the dossier form and new submissions."],
  chapter2_committees_live:["Chapter II committees & formats","Hidden · Chapter I archive","Live","Shows published competitions. Hiding them also blocks registration."],
  delegate_apps_open:["Delegate & participant registrations","Locked","Open","Accepts entries for visible, published competitions."],
  chapter2_edition_live:["Chapter II edition status","Pre-launch","Officially live","Changes the public edition badge only."],
};
export function Launch({flags}:{flags:Settings}){
  const router=useRouter();
  const [selected,select]=useState<Flag>("secretariat_apps_open");
  const modal=useRef<HTMLDialogElement>(null);
  const {busy,notice,post}=useCommand();
  const target=flags[selected]?1:2;
  if(!flags.updated_at) return <p className="notice">Settings unavailable. Refresh to reconnect.</p>;
  return <section className="stack launchAdmin mission">
    <div className="split missionTitle"><h3>Launch Control</h3><small>[ MISSION CONTROL // CH. II ]</small></div>
    <p>Each switch takes effect on the next page load. Changes never send announcements.</p>
    <div className="controlBoard">
      {switches.map((key,i)=>{
        const [label,off,on,help]=labels[key];
        const prepare=key==="chapter2_committees_live"?"formats":key==="delegate_apps_open"?"delegates":"";
        return <div key={key} className="switchUnit" data-live={flags[key]}>
          <div className="split">
            <span className="micro">0{i+1} / <b>{flags[key]?(key==="delegate_apps_open"&&!flags.chapter2_committees_live?"ARMED":"LIVE"):"STANDBY"}</b></span>
            <button className="lever" role="switch" aria-label={label} aria-checked={flags[key]} disabled={busy}
              onClick={()=>{select(key);modal.current?.showModal();}}><span/></button>
          </div>
          <h4>{label}</h4><p><strong>{flags[key]?on:off}</strong> · {help}</p>
          {prepare && <a className="textLink" href={"/dashboard/admin?tab=announcements&prepare="+prepare}>Prepare Waitlist Announcement ↗</a>}
        </div>;
      })}
    </div>
    {flags.delegate_apps_open&&!flags.chapter2_committees_live && <p className="notice">Registration is armed but blocked until competitions are visible.</p>}
    <div className="split missionTime"><small>LAST UPDATED / {new Date(flags.updated_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</small>
      <button className="textLink" onClick={()=>router.refresh()}>Refresh settings</button></div>
    <p role="status">{notice}</p>
    <PreviewSwitch register/>
    <dialog ref={modal} className="mailConfirm" aria-label="Confirm public setting">
      <div className="stack"><div className="micro">[ PUBLIC CHANGE ]</div>
        <h3>{labels[selected][0]}</h3>
        <strong>{labels[selected][target===1?2:1]} → {labels[selected][target]}</strong>
        <p>{labels[selected][3]}</p>
        {selected==="chapter2_committees_live" && flags.delegate_apps_open && <p className="notice">This will also {flags[selected]?"block":"enable"} public registration.</p>}
        {selected==="delegate_apps_open" && !flags.chapter2_committees_live && <p>Registration stays blocked while formats are hidden.</p>}
        <div className="row">
          <button className="btn small" disabled={busy} onClick={async()=>{
            await post("settings",{key:selected,value:!flags[selected],version:flags.updated_at});
            modal.current?.close();
          }}>Confirm change</button>
          <button className="textLink" disabled={busy} onClick={()=>modal.current?.close()}>Cancel</button>
        </div>
      </div>
    </dialog>
  </section>;
}

export function Manager({items}:{items:Competition[]}){
  const [revision,resetEditor]=useState(0);
  const [edit,choose]=useState<Competition|null>(null);
  const modal=useRef<HTMLDialogElement>(null);
  const {busy,notice,post,say}=useCommand();
  function open(item:Competition|null){say("");resetEditor(n=>n+1);choose(item);modal.current?.showModal();}
  async function save(form:FormData){
    const fields=Object.fromEntries(form) as Record<string,unknown>;
    for(const k of ["team_size_min","team_size_max","display_order","capacity","fee_inr"]) fields[k]=fields[k]===""?null:Number(fields[k]);
    if(!fields.background_guide_url) fields.background_guide_url=null;
    const parsed=competition.safeParse(fields);
    if(!parsed.success) return say("Check "+(parsed.error.issues[0].path.join(" ")||"team size and capacity")+".");
    if((edit?.status==="published"||fields.status==="published") && !window.confirm("This may affect live listings. Save changes?")) return;
    const result=await post("competitions",edit?{action:"edit",id:edit.id,version:edit.updated_at,fields:parsed.data}:{action:"create",fields:parsed.data});
    if(result) modal.current?.close();
  }
  return <section className="stack launchAdmin">
    <div className="split"><h3>Committees &amp; Formats</h3><button className="btn small" onClick={()=>open(null)}>+ Add competition</button></div>
    <p>Lower display numbers appear first. Only published entries appear in preview. Launch Control sets public visibility.</p>
    <PreviewSwitch/>
    <div role="status">{notice}</div>
    {!items.length && <p className="notice">No competitions yet. Start with a draft.</p>}
    {items.map(c=><article key={c.id} className="panel stack">
      <div className="split"><small>{c.display_order} / {names[c.format]} · {c.short_code}</small><span className="badge">{c.status}</span></div>
      <h3>{c.name}</h3>
      <div className="row"><button className="btn small line" onClick={()=>open(c)}>Edit / reorder</button>
        <button className="textLink" disabled={busy} onClick={async()=>{
          if(window.confirm("Delete "+c.name+"? This cannot be undone.")) await post("competitions",{action:"delete",id:c.id,version:c.updated_at});
        }}>Delete</button>
      </div>
    </article>)}
    <dialog ref={modal} data-lenis-prevent="" className="mailConfirm editorDialog" aria-label="Competition editor">
      <form className="stack" key={revision} onSubmit={e=>{e.preventDefault();void save(new FormData(e.currentTarget));}}>
        <div className="split"><h3>{edit?"Edit competition":"New competition"}</h3><button type="button" className="textLink" onClick={()=>modal.current?.close()}>Close</button></div>
        <div className="seasonGrid">
          <label>Name<input name="name" required maxLength={130} defaultValue={edit?.name}/></label>
          <label>Short code<input name="short_code" required maxLength={24} defaultValue={edit?.short_code}/></label>
          <label>Slug<input name="slug" required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="lowercase-with-hyphens" defaultValue={edit?.slug}/></label>
          <label>Format<select name="format" defaultValue={edit?.format}>{formats.map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label>
        </div>
        <label>Agenda<textarea name="agenda" rows={3} maxLength={2000} defaultValue={edit?.agenda}/></label>
        <label>Description<textarea name="description" rows={4} maxLength={3000} defaultValue={edit?.description}/></label>
        <label>Background guide (HTTPS)<input name="background_guide_url" type="url" defaultValue={edit?.background_guide_url||""}/></label>
        <small>Team sizes include the lead. Set both to 2 for pairs, or 2 to 3 for teams with an optional third member.</small>
        <div className="seasonGrid">
          <label>Minimum team size<input required name="team_size_min" type="number" min={1} max={50} defaultValue={edit?.team_size_min??1}/></label>
          <label>Maximum team size<input required name="team_size_max" type="number" min={1} max={50} defaultValue={edit?.team_size_max??1}/></label>
          <label>Capacity in people (optional)<input name="capacity" type="number" min={1} defaultValue={edit?.capacity??""}/></label>
          <label>Fee in INR (optional)<input name="fee_inr" type="number" min={0} defaultValue={edit?.fee_inr??""}/></label>
          <label>Display order<input required name="display_order" type="number" defaultValue={edit?.display_order??((items.at(-1)?.display_order??0)+10)}/></label>
          <label>Visibility<select name="status" defaultValue={edit?.status||"draft"}><option value="draft">Draft</option><option value="published">Published</option></select></label>
        </div>
        <div role="alert">{notice}</div><button disabled={busy} className="btn small">Save competition</button>
      </form>
    </dialog>
  </section>;
}
