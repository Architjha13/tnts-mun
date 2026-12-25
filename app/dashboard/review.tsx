"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { statuses } from "@/lib/applications";

type Props = {
  id:string; version:string; current:string; primary:string; secondary:string;
  accepted:string|null; rejected:string|null; assigned:string|null; canAccept:boolean;
};
const messages: Record<string,string> = {
  conflict:"This dossier changed or a result is in progress. Check the latest status.",
  duplicate:"Status saved. Previous notification found. No duplicate sent.",
  saved:"Status saved without email.", sent:"Status saved. Gmail accepted the email.",
  failed:"Status saved. Email failed. Check Gmail settings before retrying.",
  uncertain:"Status saved. Delivery unconfirmed. Check Gmail Sent before taking further action.",
  configuration:"Status saved. Email held because Gmail or the onboarding invite is missing. Submit again once configured.",
  limited:"Status saved. Daily send limit reached. Retry tomorrow.",
};
export function Review(p:Props) {
  const [status,setStatus]=useState(p.current), [send,setSend]=useState(true);
  const [dept,setDept]=useState(p.assigned || p.primary);
  const [busy,setBusy]=useState(false),[note,setNote]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  const router=useRouter();
  const result=status==="accepted" || status==="rejected";
  const previous=status==="accepted"?p.accepted:p.rejected;
  const blocked=["sent","sending","uncertain"].includes(previous || "");
  async function save() {
    if(busy) return;
    setBusy(true); setNote("");
    try {
      const res=await fetch("/api/admin/secretariat/status",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({id:p.id,version:p.version,status,send:result && send && !blocked,
          department:status==="accepted"?dept:undefined}),
      });
      const data=await res.json();
      setNote(messages[data.state] || data.error || "Refresh to check this update.");
    } catch {setNote("Connection interrupted. Check the saved status before retrying.");}
    finally {dialog.current?.close();setBusy(false);router.refresh();}
  }
  function confirm() {
    if(!result) return void save();
    setSend(!blocked && (status!=="accepted" || p.canAccept));
    dialog.current?.showModal();
  }
  return <div className="stack">
    <small>Acceptance: {p.accepted || "No log"} · Rejection: {p.rejected || "No log"}</small>
    <label>Application status
      <select disabled={busy} value={status} onChange={e=>{setStatus(e.target.value);setNote("");}}>
        {statuses.map(s=><option value={s} key={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}
      </select>
    </label>
    {status==="accepted" && <label>Accepted department
      <select value={dept} disabled={blocked || busy} onChange={e=>setDept(e.target.value)}>
        <option>{p.primary}</option><option>{p.secondary}</option>
      </select>
    </label>}
    <button type="button" className="btn small" disabled={busy} onClick={confirm}>Update status</button>
    <div role="status">{note}</div>
    <dialog ref={dialog} className="mailConfirm" aria-label="Confirm status" data-lenis-prevent=""
      onCancel={e=>{if(busy)e.preventDefault();}}>
      <div className="stack">
        <h3>Update status to {status.toUpperCase()}{send?" and send result email":""}?</h3>
        {status==="accepted" && <p>{dept}</p>}
        {blocked && <p className="notice">{previous==="sent"?"An email for this status was already sent.":"Delivery is unresolved. Check Gmail Sent."} Duplicate email disabled.</p>}
        {status==="accepted" && !p.canAccept && <p className="notice">The private WhatsApp invite or Gmail settings are missing. Save the status now, then return here to send once configured.</p>}
        <label className="mailToggle"><input type="checkbox" checked={send} disabled={blocked || busy || (status==="accepted" && !p.canAccept)}
          onChange={e=>setSend(e.target.checked)}/> Send result email</label>
        <div className="row"><button className="btn small" disabled={busy} onClick={save}>
          {busy?"Saving...":send?"Confirm and send":"Save status only"}</button>
          <button className="textLink" disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</button>
        </div>
      </div>
    </dialog>
  </div>;
}
