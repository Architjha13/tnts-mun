"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Campaign = {
  id:string; subject:string; created_at:string; queued:number; total:number;
  sent:number; skipped:number; failed:number; unresolved:number;
};
const notices:Record<string,string>={
  complete:"Queue complete. Check the delivery totals below.",
  sent:"Gmail accepted the test message for the official TNTS inbox.",
  limited:"Rolling 24-hour limit reached. Resume later when capacity returns.",
  uncertain:"Gmail did not confirm delivery. Check Sent. Unconfirmed recipients are never retried automatically.",
  failed:"Delivery failed. Check your Gmail account before resuming.",
  duplicate:"This announcement already exists. Resume it in the delivery log.",
  configuration:"Check Gmail and unsubscribe settings before sending.",
  paused:"Paused. Resume from the delivery log.",
};
async function post(input:object) {
  const res=await fetch("/api/admin/announcements",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),
  });
  const data=await res.json();
  if(!res.ok) throw Error("Request failed");
  return data as {state:string;sent?:number};
}
export function Announcements({audience,campaigns,prepare}:{audience:number;campaigns:Campaign[];prepare?:string}) {
  const draft = prepare==="formats"
    ? ["Chapter II committees and formats are live","Explore the competitions and agendas for Chapter II at https://tnts-mun.vercel.app/#competitions"]
    : prepare==="delegates" ? ["Chapter II registration is open","Choose your competition and register at https://tnts-mun.vercel.app/register"] : ["",""];
  const [subject,title]=useState(draft[0]),[body,write]=useState(draft[1]);
  const [busy,start]=useState(""),[note,show]=useState("");
  const [selected,select]=useState<Campaign|null>(null);
  const confirm=useRef<HTMLDialogElement>(null),pause=useRef(false);
  const router=useRouter();
  const valid=!!(subject.trim() && body.trim());
  function ask(item:Campaign|null) {
    select(item); confirm.current?.showModal();
  }
  async function run(test:boolean) {
    if(busy) return;
    confirm.current?.close();
    start(test?"test":"send"); pause.current=false; show("Preparing...");
    try {
      if(test) {
        const result=await post({action:"test",subject,body});
        show(notices[result.state] || "Test unavailable.");
        return;
      }
      const campaign=selected?.id || crypto.randomUUID();
      if(!selected) {
        const result=await post({action:"create",subject,body,campaign,expected:audience});
        if(result.state!=="queued") {show(notices[result.state] || "Check the delivery log.");return;}
      }
      let sent=0;
      while(!pause.current && sent<350) {
        show("Gmail accepted "+sent+" this run. Keep this tab open or pause to continue later.");
        const result=await post({action:"batch",campaign});
        sent+=result.sent || 0;
        if(result.state!=="more") {
          show(notices[result.state] || "Check the delivery log.");
          return;
        }
      }
      show(pause.current?notices.paused:"Run complete. Check the queue before resuming tomorrow.");
    } catch {show("Sending stopped. Refresh and check the audience and delivery log before continuing.");}
    finally {start("");router.refresh();}
  }
  return <section className="stack mailDesk">
    <div className="split"><h3>Announcements</h3><span className="badge">{audience} subscribed</span></div>
    <p>Send Chapter II news to subscribed waitlist members. Up to 350 broadcast attempts per rolling 24 hours, shared across announcements.</p>
    {draft[0] && <p className="notice">Prepared draft only. Verify the public page is open before sending.</p>}
    <div className="panel stack">
      <label>Subject<input maxLength={150} value={subject} disabled={!!busy} onChange={e=>title(e.target.value)} /></label>
      <label>Announcement body<textarea rows={7} maxLength={6000} value={body} disabled={!!busy} onChange={e=>write(e.target.value)} /></label>
      <article className="mailPreview" aria-label="Live email preview">
        <small>TNTS // CHAPTER II</small>
        <h3>{subject || "Subject"}</h3>
        <p>Hi [full name],</p>
        <p>{body || "Your announcement will appear here."}</p>
        <div>The Near Touch Summit · <u>Unsubscribe</u></div>
      </article>
      <div className="row">
        <button className="btn small line" disabled={!valid||!!busy} onClick={()=>run(true)}>Send Test to Myself</button>
        <button className="btn small" disabled={!valid||!!busy||!audience} onClick={()=>ask(null)}>Send to Waitlist</button>
      </div>
      <small>Tests go only to the official TNTS Gmail inbox. WhatsApp group invites are blocked in announcements.</small>
    </div>
    <p role="status">{note}</p>
    {busy==="send" && <button className="textLink" onClick={()=>{pause.current=true;show("Pausing after this batch...");}}>Pause after this batch</button>}
    <h3>Delivery log</h3>
    {!campaigns.length && <p>No announcements sent yet.</p>}
    {campaigns.map(c=><article className="panel stack" key={c.id}>
      <small>{new Date(c.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</small>
      <strong>{c.subject}</strong>
      <p>{c.total} recipients · {c.sent} sent · {c.queued} queued · {c.skipped} unsubscribed · {c.failed} failed · {c.unresolved} sending or unconfirmed</p>
      {!!c.queued && <button className="btn small line" disabled={!!busy} onClick={()=>ask(c)}>Resume remaining</button>}
    </article>)}
    <dialog ref={confirm} className="mailConfirm" aria-label="Confirm announcement" data-lenis-prevent="">
      <div className="stack">
        <small>CHAPTER II // WAITLIST</small>
        <h3>{selected?.subject || subject}</h3>
        <p>{selected?"Resume for":"Queue for"} {selected?.queued ?? audience} recipients? Each message is sent individually. New unsubscribes will be skipped.</p>
        <div className="row">
          <button className="btn small" disabled={!!busy} onClick={()=>run(false)}>Confirm and send</button>
          <button className="textLink" onClick={()=>confirm.current?.close()}>Cancel</button>
        </div>
      </div>
    </dialog>
  </section>;
}
