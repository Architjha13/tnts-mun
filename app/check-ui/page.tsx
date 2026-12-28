import { notFound } from "next/navigation";
import { Board,Bulletin } from "../hq/board";
import { Dispatcher,Roster } from "../dashboard/team";
import { Launch } from "../dashboard/launch";
import { RegistrationForm } from "../register/form";
import { Listings } from "../landing/listings";
import { formats,names } from "@/lib/chapter";
import "../dashboard/mail.css";
import "../hq/desk.css";
export const dynamic="force-dynamic";
export default function Check(){
 if(process.env.HQ_FIXTURE!=="1")notFound();
 const updated_at="2026-12-28T14:00:00.000Z";
 const items=formats.map((format,i)=>({
 id:"fae457e4-7187-425b-9de4-81b9f30618b"+i,slug:"example-"+i,name:names[format]+" "+i,format,short_code:"CODE"+i,
 team_size_min:i===1||i===2?2:1,team_size_max:i===1?2:i===2?3:1,agenda:"Example",description:"Test only",capacity:10,fee_inr:null,display_order:i,background_guide_url:null,status:"published" as const,updated_at}));
 const members=[{id:items[0].id,user_id:items[0].id,full_name:"Demo Member",email:"example@example.invalid",designation:"Operations Lead",department:"Logistics",updated_at}];
 const tasks=[{id:items[1].id,updated_at,description:"Test task",task_code:"TSK-001",title:"Prepare the delegate register",department:"Logistics",assignee_roster_id:members[0].id,
 status:"assigned" as const,priority:"urgent" as const,due_at:"2027-01-01T05:00:00.000Z",deliverable_url:null,member_note:null,admin_feedback:null,last_notified_at:null}];
 return <div className="wrap stack">
 <Launch flags={{updated_at,secretariat_apps_open:false,chapter2_committees_live:false,delegate_apps_open:false,chapter2_edition_live:false}}/>
 <div className="desk stack"><Dispatcher members={members}/><Roster members={members}/><Bulletin items={[]}/><Board mode="member" items={tasks}/></div>
 <RegistrationForm items={items} preview/><Listings items={items} open={false} preview/></div>;
}