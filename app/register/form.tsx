"use client";
import { useRef, useEffect, useState } from "react";
import { formats,names,registration,checkEntry,type Competition } from "@/lib/chapter";
function Contact({prefix=""}:{prefix?:string}){
  return <>
    <label>Full name<input required minLength={2} maxLength={80} name={prefix+"full_name"}/></label>
    <label>Email<input required type="email" maxLength={254} name={prefix+"email"}/></label>
    <label>WhatsApp number<input required type="tel" maxLength={32} placeholder="+91 98765 43210" name={prefix+"phone_whatsapp"}/></label>
  </>;
}
export function RegistrationForm({items,initial,preview}:{items:Competition[];initial?:string;preview:boolean}){
  const receipt=useRef<HTMLDivElement>(null);
  const [item,pick]=useState(items.find(i=>i.slug===initial)||items[0]);
  const [size,resize]=useState(item.team_size_min);
  const [error,fail]=useState(""),[code,done]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{if(code) receipt.current?.focus();},[code]);
  function choose(c:Competition){pick(c);resize(c.team_size_min);fail("");}
  const alternatives=items.filter(c=>c.format===item.format && c.id!==item.id && c.team_size_min<=size && c.team_size_max>=size);
  if(code) return <div ref={receipt} tabIndex={-1} role="status" className="entryReceipt stack">
    <div className="micro">[ DOSSIER 03 // {preview?"VALIDATION":"FILED"} ]</div>
    <h3>{preview?"Validation passed. No record or email created.":"Registration received"}</h3>
    <strong>{code}</strong><p>{item.name} · {names[item.format]}</p>
    {preview?<button className="btn" onClick={()=>done("")}>Test another entry</button>:<p>Save this code. Your allotment will be confirmed separately.</p>}
  </div>;
  return <form className="panel stack chapterForm" onSubmit={async e=>{
    e.preventDefault();
    if(busy) return;
    const d=new FormData(e.currentTarget);
    const val=(k:string)=>String(d.get(k)||"").trim();
    const person=(p:string)=>({full_name:val(p+"full_name"),email:val(p+"email"),phone_whatsapp:val(p+"phone_whatsapp")});
    const fields={...person(""),format:item.format,primary_competition_id:item.id,
      preference_2_id:val("p2")||null,preference_3_id:val("p3")||null,
      institution:val("institution"),city_state:val("city"),payment_reference:val("utr")||null,
      experience_summary:val("experience"),team_members:Array.from({length:size-1},(_,i)=>person(i+"_"))};
    const parsed=registration.safeParse(fields);
    if(!parsed.success) return fail("Check "+parsed.error.issues[0].path.join(" ").replaceAll("_"," ")+".");
    const message=checkEntry(parsed.data,items);
    if(message) return fail(message);
    setBusy(true);fail("");
    try{
      const res=await fetch("/api/register"+(preview?"?preview=1":""),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fields,website:val("website")})});
      const data=await res.json();
      if(res.ok && data.code) done(data.code); else fail(data.error||"Could not save. Try again.");
    }catch{fail("Connection interrupted. Check your inbox before retrying.");}
    finally{setBusy(false);}
  }}>
    <input className="intakeTrap" name="website" autoComplete="off" tabIndex={-1} aria-hidden="true"/>
    <div className="micro">01 / Choose a format</div>
    <div className="formatKeys" role="group" aria-label="Competition format">
      {formats.map((k,i)=>{
        const option=items.find(c=>c.format===k);
        return <button type="button" disabled={!option} key={k} aria-pressed={k===item.format}
          onClick={()=>option&&choose(option)}><small>0{i+1} / {!option?"CLOSED":item.format===k?"SELECTED":"OPEN"}</small>
          {k==="bp_debate"?"BP Debate":names[k]}</button>;
      })}
    </div>
    <div className="seasonGrid">
      <label>First choice<select value={item.id} onChange={e=>choose(items.find(c=>c.id===e.target.value)!)}>
        {items.filter(c=>c.format===item.format).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      {item.team_size_max>1 && <label>Team size including you<select value={size} onChange={e=>resize(Number(e.target.value))}>
        {Array.from({length:item.team_size_max-item.team_size_min+1},(_,i)=><option key={i}>{i+item.team_size_min}</option>)}
      </select></label>}
      {["mun","youth_parliament"].includes(item.format) && [2,3].map(n=>alternatives.length>=n-1 && <label key={item.id+n}>Preference {n} (optional)
        <select name={"p"+n}><option value="">None</option>{alternatives.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </label>)}
    </div>
    <div className="micro">02 / Your details</div>
    <div className="seasonGrid"><Contact/>
      <label>Institution<input name="institution" required minLength={2} maxLength={140}/></label>
      <label>City and state<input name="city" required minLength={2} maxLength={140}/></label>
    </div>
    {Array.from({length:size-1},(_,i)=><div key={i} className="stack"><strong>Team member {i+2}</strong><div className="seasonGrid"><Contact prefix={i+"_"}/></div></div>)}
    <div className="micro">03 / Experience &amp; submission</div>
    <label>Experience summary<textarea name="experience" placeholder="First time? Tell us what interests you." required minLength={2} maxLength={1800} rows={4}/></label>
    {!!item.fee_inr && <label key={item.id}>Fee ₹{item.fee_inr} · UPI reference if paid (optional)<input name="utr" minLength={4} maxLength={64}/></label>}
    <p role="alert">{error}</p>
    <button disabled={busy} className="btn">{busy?"Checking...":preview?"Validate preview":"Submit registration"} ↗</button>
  </form>;
}
