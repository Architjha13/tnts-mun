"use client";
import { AdminRecovery } from "./recovery";
import { useRef,useState } from "react";
import { departments } from "@/lib/applications";
import { type Member,priorities } from "@/lib/hq";
import { useCommand } from "./control";

type Applicant={id:string;full_name:string;email:string;department:string};
export function Grant({applicant:a}:{applicant?:Applicant}){
  const modal=useRef<HTMLDialogElement>(null);
  const {busy,notice,say,post}=useCommand();
  return <>
    <button className="btn small" onClick={()=>{say("");modal.current?.showModal();}}>{a?"Grant HQ Access":"Add Member Manually"}</button>
    {notice&&<small role="status">{notice}</small>}
    <dialog ref={modal} className="mailConfirm" data-lenis-prevent="" aria-label="Grant HQ access">
      <form className="stack" onSubmit={async e=>{
        e.preventDefault();const form=e.currentTarget,data=new FormData(form);
        if(await post("roster",{...Object.fromEntries(data),action:"grant",application:a?.id||null,notify:data.has("notify")})){
          form.reset();modal.current?.close();
        }
      }}>
        <div className="micro">[ SECRETARIAT / CLEARANCE ]</div>
        <h3>Grant HQ access?</h3>
        <label>Full name<input required name="full_name" maxLength={100} defaultValue={a?.full_name}/></label>
        <label>Verified account email<input required name="email" type="email" readOnly={!!a?.email} defaultValue={a?.email}/></label>
        <label>Department<input required name="department" maxLength={100} list="team-options" defaultValue={a?.department}/></label>
        <label>Designation<input required name="designation" maxLength={100} defaultValue="Secretariat Member"/></label>
        <label className="mailToggle"><input type="checkbox" name="notify" defaultChecked/> Email access instructions</label>
        {notice&&<small role="alert">{notice}</small>}
        <div className="row"><button disabled={busy} className="btn small">Confirm grant</button>
          <button type="button" className="textLink" onClick={()=>modal.current?.close()}>Cancel</button></div>
      </form>
    </dialog>
  </>;
}
export function Roster({members}:{members:Member[]}){
  const {busy,post,notice}=useCommand();
  return <section className="stack">
    <div className="split"><h3>Active roster ({members.length})</h3><Grant/></div>
    <datalist id="team-options">{Array.from(new Set([...departments,...members.map(m=>m.department)])).map(d=><option key={d}>{d}</option>)}</datalist>
    {notice&&<p role="status">{notice}</p>}
    {members.map(m=><div key={m.id} className="credential split">
      <div><b>{m.full_name}</b><p>{m.email}</p><small>{m.department} / {m.designation} · {m.user_id?"Linked":"Awaiting verified account"}</small></div>
      <button disabled={busy} className="textLink" onClick={()=>{
        if(window.confirm("Revoke HQ access for "+m.full_name+"?")) void post("roster",{action:"revoke",id:m.id,version:m.updated_at});
      }}>Revoke Access</button>
      <AdminRecovery address={m.email}/>
    </div>)}
  </section>;
}

export function Dispatcher({members}:{members:Member[]}){
  const [mode,set]=useState("member");
  const {busy,post,notice,say}=useCommand();
  const teams=Array.from(new Set(members.map(m=>m.department)));
  const task=mode!=="notice",solo=mode==="member";
  return <section className="deskCard">
    <div className="deskMeta">01 / DISPATCH</div>
    <div className="launchPills">{["member","department","notice"].map((v,i)=><button key={v} aria-pressed={mode===v} onClick={()=>{set(v);say("");}}>{["Specific Member","Entire Department","HQ Notice"][i]}</button>)}</div>
    {task&&!members.length?<p>Add a member to the roster below before assigning tasks.</p>:
    <form key={mode} className="stack" onSubmit={async e=>{
      e.preventDefault();const form=e.currentTarget,data=new FormData(form);
      const fields=Object.fromEntries(data),person=members.find(m=>m.id===fields.target);
      const common={title:fields.title,department:solo?person?.department:fields.target};
      const result=task?await post("tasks",{...common,action:"assign",assignee_roster_id:solo?person?.id:null,
        description:fields.body,priority:fields.priority,due_at:fields.due?new Date(fields.due+":00+05:30").toISOString():null,notify:data.has("notify")}):
        await post("notices",{...common,action:"publish",body:fields.body,pinned:data.has("pinned")});
      if(result)form.reset();
    }}>
      <label>{solo?"Member":"Department"}<select name="target" required>
        {!task&&<option value="ALL">All departments</option>}
        {solo?members.map(m=><option value={m.id} key={m.id}>{m.full_name} / {m.department} / {m.email}</option>):
          (task?teams:Array.from(new Set([...departments,...teams]))).map(d=><option key={d}>{d}</option>)}
      </select></label>
      {mode==="department"&&<small>One shared task and submission for the whole department.</small>}
      <label>Title<input name="title" minLength={2} maxLength={140} required/></label>
      <label>{task?"Description":"Message"}<textarea rows={3} name="body" required minLength={2} maxLength={4000}/></label>
      {task?<><div className="seasonGrid">
        <label>Priority<select name="priority" defaultValue="normal">{priorities.map(p=><option key={p}>{p}</option>)}</select></label>
        <label>Due date and time (IST)<input type="datetime-local" name="due" max="9999-12-31T23:59"/></label>
      </div>
      <label className="mailToggle"><input type="checkbox" name="notify" defaultChecked/> Send Email Notification</label></>:
        <label className="mailToggle"><input type="checkbox" name="pinned"/> Pin to top</label>}
      <button disabled={busy} className="btn small">{busy?"Saving...":task?"Assign Task ↗":"Publish Notice ↗"}</button>
    </form>}
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
