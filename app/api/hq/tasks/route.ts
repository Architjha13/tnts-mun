import { clearance } from "@/lib/desk";
import { submission } from "@/lib/hq";
import { reply,fail,json,unavailable } from "@/src/lib/api";

export async function POST(req:Request){
  try{
    const desk=await clearance();
    if(!desk?.member) return fail("Active Secretariat membership required.",403);
    const parsed=submission.safeParse(await json(req));
    if(!parsed.success) return fail("Check the task details and HTTP or HTTPS link.");
    const {id,version,...changes}=parsed.data;
    const {db,member}=desk;
    const {data:task}=await db.from("secretariat_tasks").select("department,assignee_roster_id").eq("id",id).maybeSingle();
    if(!task || (task.assignee_roster_id?task.assignee_roster_id!==member.id:task.department!==member.department))
      return fail("Assignment required.",403);
    const {data,error}=await db.from("secretariat_tasks").update(changes)
      .eq("id",id).eq("updated_at",version).in("status",["assigned","in_progress"]).select("id").maybeSingle();
    return error||!data?fail("This task changed. Refresh before submitting.",409):reply({ok:true});
  } catch {return unavailable();}
}
