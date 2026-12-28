import "server-only";
import { cache } from "react";
import { account,collect,type DB } from "./db";
import type { Member,Task,Notice } from "./hq";

export const clearance=cache(async()=>{
  const session=await account();
  if(!session) return null;
  const {profile,db}=session;
  const admin=profile.role==="admin";
  const member=profile.role==="secretariat"?(await db.from("secretariat_roster")
    .select("id,full_name,department,designation").eq("user_id",profile.id).eq("active",true)
    .maybeSingle<Pick<Member,"id"|"full_name"|"department"|"designation">>()).data:null;
  return {admin,member,db,profile};
});
export const roster=(db:DB)=>collect<Member>((a,b)=>db.from("secretariat_roster")
  .select("id,user_id,email,full_name,department,designation,updated_at",{count:"exact"})
  .eq("active",true).order("full_name").order("id").range(a,b));
export const notices=(db:DB)=>collect<Notice>((a,b)=>db.from("hq_notices")
  .select("id,title,body,department,pinned,created_at",{count:"exact"})
  .order("pinned",{ascending:false}).order("created_at",{ascending:false}).order("id").range(a,b));
export const tasks=(db:DB)=>collect<Task>((a,b)=>db.from("secretariat_tasks")
  .select("id,task_code,title,description,department,assignee_roster_id,priority,status,due_at,deliverable_url,member_note,admin_feedback,last_notified_at,updated_at",{count:"exact"})
  .order("created_at",{ascending:false}).order("id").range(a,b));
