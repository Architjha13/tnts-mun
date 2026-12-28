import { taskAction } from "@/lib/hq";
import { adminPost,fail,reply } from "@/src/lib/api";
import { notifyHQ } from "@/src/lib/mailer";

export const maxDuration=300;
export const POST=adminPost(taskAction,async(db,x)=>{
  const tasks=db.from("secretariat_tasks");
  if(x.action==="assign"){
    const {title,description,department,assignee_roster_id,priority,due_at}=x;
    let roster=db.from("secretariat_roster").select("id").eq("department",department).eq("active",true);
    if(assignee_roster_id) roster=roster.eq("id",assignee_roster_id);
    if(!(await roster.limit(1).maybeSingle()).data) return fail("Choose an active member or department.");
    const {data,error}=await tasks.insert({title,description,department,assignee_roster_id,priority,due_at})
      .select("id,task_code").single();
    if(error||!data) return fail("Could not assign task.",409);
    return reply({ok:true,message:data.task_code+" assigned."+(x.notify?" "+await notifyHQ(db,"assignment",data.id):"")});
  }
  if(x.action==="remind") return reply({ok:true,message:await notifyHQ(db,"reminder",x.id)});
  const change=x.action==="complete"?{status:"completed"}:{status:"in_progress",admin_feedback:x.feedback};
  const {data,error}=await tasks.update(change).eq("id",x.id).eq("updated_at",x.version)
    .eq("status","in_review").select("id").maybeSingle();
  return error||!data?fail("This submission changed. Refresh to review it.",409):reply({ok:true});
});
