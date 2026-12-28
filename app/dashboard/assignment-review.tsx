"use client";
import { useRef,useState } from "react";
import { payments,allocations,type Delegate } from "@/lib/chapter";
import { useCommand } from "./control";

export function AssignmentReview({entry:d,choices}:{entry:Delegate;choices:string}){
  const edit=useRef<HTMLDialogElement>(null),confirm=useRef<HTMLDialogElement>(null);
  const [payment,pay]=useState<string>(d.payment_status),[status,pick]=useState<string>(d.allotment_status);
  const [portfolio,assign]=useState(d.allotted_portfolio||""),[send,toggle]=useState(false);
  const blocked=["sent","sending","uncertain"].includes(d.allotment_delivery||"");
  const {busy,notice,say,post}=useCommand();
  async function save(email:boolean){
    const data=await post("delegates",{id:d.id,version:d.updated_at,payment,status,portfolio,send:email});
    confirm.current?.close();
    if(data?.state) say(data.state==="saved"?"Saved without email.":data.state==="sent"?"Saved. Gmail accepted the confirmation.":"Saved. Email status: "+data.state+".");
  }
  return <>
    <button className="textLink" onClick={()=>{pay(d.payment_status);pick(d.allotment_status);assign(d.allotted_portfolio||"");say("");edit.current?.showModal();}}>Review ↗</button>
    <dialog ref={edit} className="mailConfirm editorDialog" aria-label="Review registration" data-lenis-prevent="">
      <div className="stack">
        <div className="split"><span className="micro">{d.registration_code}</span><button className="textLink" onClick={()=>edit.current?.close()}>Close</button></div>
        <h3>{d.full_name}</h3>
        <p>{d.email} · {d.phone_whatsapp}<br/>{d.institution} · {d.city_state}</p>
        <strong>{choices}</strong><p>{d.experience_summary}</p>
        {d.team_members.map(m=><p key={m.email}>{m.full_name} · {m.email} · {m.phone_whatsapp}</p>)}
        <strong>Payment reference · {d.payment_reference||"None"}</strong>
        <small>Receipt: {d.receipt_delivery||"No log"} · Allotment email: {d.allotment_delivery||"No log"} {d.last_emailed_at}</small>
        <div className="seasonGrid">
          <label>Payment<select value={payment} onChange={e=>pay(e.target.value)}>{payments.map(k=><option value={k} key={k}>{k.replaceAll("_"," ")}</option>)}</select></label>
          <label>Allotment<select value={status} onChange={e=>pick(e.target.value)}>{allocations.map(k=><option key={k}>{k}</option>)}</select></label>
        </div>
        <label>Portfolio or team assignment<input value={portfolio} maxLength={200} onChange={e=>assign(e.target.value)} placeholder="Competition and assignment"/></label>
        <p role="status">{notice}</p>
        <button className="btn small" disabled={busy||status==="allotted"&&!portfolio.trim()} onClick={()=>{
          if(status!=="allotted") return void save(false);
          toggle(!blocked);confirm.current?.showModal();
        }}>{status==="allotted"?"Review allotment":"Save changes"}</button>
      </div>
    </dialog>
    <dialog ref={confirm} className="mailConfirm" aria-label="Confirm allotment" data-lenis-prevent="">
      <div className="stack">
        <h3>Confirm allotment{send?" and send email":""}?</h3>
        <p>{d.full_name} · {d.email}</p>
        <div className="mailPreview"><small>TNTS // CHAPTER II</small><h3>Your allotment is confirmed.</h3>
          <p>Hi {d.full_name},</p><p>Registration code: {d.registration_code}</p>
          <p>Your portfolio or team assignment: {portfolio.trim()}</p>
          <p>Please keep this confirmation for check-in. Reply to this email if your details need correcting.</p>
        </div>
        {blocked && <p className="notice">Already sent or unconfirmed. Duplicate delivery disabled.</p>}
        <label className="mailToggle"><input type="checkbox" checked={send} disabled={busy||blocked} onChange={e=>toggle(e.target.checked)}/> Email team lead</label>
        <div className="row"><button className="btn small" disabled={busy} onClick={()=>save(send)}>{send?"Confirm and send":"Save only"}</button>
          <button className="textLink" disabled={busy} onClick={()=>confirm.current?.close()}>Cancel</button></div>
      </div>
    </dialog>
  </>;
}
