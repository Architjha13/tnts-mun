"use client";
import { useState,useEffect } from "react";
import { type Task,type Notice,type Member,stages,deliverable } from "@/lib/hq";
import { useCommand } from "../dashboard/control";

const date=(value:string)=>new Date(value).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST";
const label=(s:string)=>s.replaceAll("_"," ");
type Mode="admin"|"preview"|"member";

function Post({item:n,admin}:{item:Notice;admin:boolean}){
  const {busy,post,notice}=useCommand();
  return <article className="deskCard" data-pinned={n.pinned}>
    <div className="split deskMeta"><span>{n.pinned?"PINNED / ":""}{n.department}</span><time>{date(n.created_at)}</time></div>
    <h3>{n.title}</h3><p>{n.body}</p>
    {admin&&<button disabled={busy} className="textLink" onClick={()=>post("notices",{action:"pin",id:n.id,pinned:!n.pinned})}>{n.pinned?"Unpin":"Pin to top"}</button>}
    {notice&&<p role="status">{notice}</p>}
  </article>;
}
export function Bulletin({items,admin=false}:{items:Notice[];admin?:boolean}){
  return items.length?<div className="seasonGrid">{items.map(n=><Post key={n.id} item={n} admin={admin}/>)}</div>:<p className="deskMeta">No notices yet.</p>;
}
function clock(due:string,now:number){
  const minutes=Math.ceil((Date.parse(due)-now)/60000);
  if(minutes<=0)return "Overdue";
  if(minutes<60)return minutes+"m left";
  if(minutes<1440)return Math.floor(minutes/60)+"h "+minutes%60+"m left";
  return Math.floor(minutes/1440)+"d "+Math.floor(minutes%1440/60)+"h left";
}
function Ticket({item:t,mode,person,now}:{item:Task;mode:Mode;person?:string;now:number}){
  const {busy,post,notice,say}=useCommand(mode==="member"?"hq":"admin");
  const ref={id:t.id,version:t.updated_at};
  const editable=t.status==="assigned"||t.status==="in_progress";
  const blocked=!!t.last_notified_at&&now>0&&Date.parse(t.last_notified_at)+3600000>now;
  const link=deliverable.safeParse(t.deliverable_url).data;
  return <article className="deskCard" data-priority={t.priority}>
    <div className="split deskMeta">
      <span>{t.task_code} / {t.department} / {t.assignee_roster_id?person||"Individual":"Shared"}</span>
      <span className="deskTag">{label(t.status)}</span>
    </div>
    <h3>{t.title}</h3>
    <div className="deskMeta"><b>{t.priority}</b> · {t.due_at?date(t.due_at):"No deadline"}
      {t.due_at&&t.status!=="completed"&&now>0?" / "+clock(t.due_at,now):""}</div>
    <p>{t.description}</p>
    {link&&<a href={link} className="textLink" target="_blank" rel="noopener noreferrer nofollow">View submission ↗</a>}
    {t.member_note&&<p>Member note · {t.member_note}</p>}
    {t.admin_feedback&&<div className="revision"><small>ADMIN FEEDBACK</small><p>{t.admin_feedback}</p></div>}
    {mode==="member"&&editable&&<details key={t.updated_at}>
      <summary>Update task / Submit work</summary>
      <form className="stack" onSubmit={e=>{
        e.preventDefault();const data=new FormData(e.currentTarget);
        const url=deliverable.safeParse(data.get("link"));
        if(!url.success)return say("Enter a valid HTTP or HTTPS link.");
        void post("tasks",{...ref,status:"in_review",deliverable_url:url.data,member_note:String(data.get("note")).trim()||null});
      }}>
        {!t.assignee_roster_id&&<small>This task has one shared submission for your department.</small>}
        {t.status==="assigned"&&<button type="button" disabled={busy} className="textLink" onClick={()=>post("tasks",{...ref,status:"in_progress"})}>Mark in progress ↗</button>}
        <label>Deliverable link<input required type="url" name="link" maxLength={1500} defaultValue={link} placeholder="https://"/></label>
        <label>Note to the admin<textarea name="note" maxLength={2000} defaultValue={t.member_note||""}/></label>
        <button className="btn small" disabled={busy}>Submit for Review ↗</button>
      </form>
    </details>}
    {mode==="admin"&&t.status!=="completed"&&<>
      {t.status==="in_review"&&<div className="row">
        <button className="btn small" disabled={busy} onClick={()=>post("tasks",{...ref,action:"complete"})}>Approve &amp; Complete</button>
        <details><summary>Request Revision</summary>
          <form className="stack" onSubmit={e=>{e.preventDefault();void post("tasks",{...ref,action:"revise",feedback:new FormData(e.currentTarget).get("feedback")});}}>
            <label>Feedback<textarea name="feedback" required maxLength={2000}/></label>
            <button className="btn small line" disabled={busy}>Return for revision</button>
          </form>
        </details>
      </div>}
      <div className="split"><button disabled={busy||blocked} className="textLink" onClick={()=>post("tasks",{action:"remind",id:t.id})}>{blocked?"Reminder on cooldown":"Send Reminder ↗"}</button>
        {t.last_notified_at&&<small>Last notification attempt · {date(t.last_notified_at)}</small>}</div>
    </>}
    {notice&&<p role="status">{notice}</p>}
  </article>;
}
export function Board({items,mode,members=[]}:{items:Task[];mode:Mode;members?:Member[]}){
  const [filter,pick]=useState("all"),[now,tick]=useState(0);
  useEffect(()=>{tick(Date.now());const timer=setInterval(()=>tick(Date.now()),60000);return ()=>clearInterval(timer);},[]);
  const list=items.filter(t=>filter==="all"||filter===t.status);
  return <div className="stack">
    <div className="launchPills">{["all",...stages].map(k=><button key={k} aria-pressed={filter===k} onClick={()=>pick(k)}>{label(k).toUpperCase()}</button>)}</div>
    {!list.length&&<p className="deskMeta">No tasks in this view.</p>}
    {list.map(t=><Ticket key={t.id} mode={mode} now={now} item={t} person={members.find(m=>m.id===t.assignee_roster_id)?.full_name}/>)}
  </div>;
}
