import { rosterAction } from "@/lib/hq";
import { adminPost,fail,reply } from "@/src/lib/api";
import { notifyHQ } from "@/src/lib/mailer";

export const maxDuration=60;
export const POST=adminPost(rosterAction,async(db,input)=>{
  const roster=db.from("secretariat_roster");
  if(input.action==="revoke"){
    const {data,error}=await roster.update({active:false}).eq("id",input.id)
      .eq("active",true).eq("updated_at",input.version).select("id").maybeSingle();
    return error||!data?fail("Record changed. Refresh before revoking.",409):reply({ok:true,message:"Access revoked."});
  }
  const {application,notify,email,full_name,designation,department}=input;
  if(application){
    const {data}=await db.from("secretariat_applications").select("email")
      .eq("id",application).eq("status","accepted").maybeSingle();
    if(!data?.email||data.email.trim().toLowerCase()!==email) return fail("Check acceptance and email first.",409);
  }
  const {data:existing,error:lookup}=await roster.select("id,active").eq("email",email).maybeSingle();
  if(lookup) return fail("Could not check roster.",503);
  if(existing?.active) return fail("This email already has active access.",409);
  const entry={email,full_name,designation,department,active:true};
  const query=existing?roster.update(entry).eq("id",existing.id).eq("active",false):roster.insert(entry);
  const {data,error}=await query.select("id,user_id").single();
  if(error||!data) return fail("Could not grant access. Refresh the roster.",409);
  const message=data.user_id?"Access granted.":"Access granted. Waiting for verified sign-in.";
  return reply({ok:true,message:message+(notify?" "+await notifyHQ(db,"access",data.id):"")});
});
