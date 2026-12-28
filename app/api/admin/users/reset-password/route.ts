import { z } from "zod";
import { adminPost,fail,reply } from "@/src/lib/api";
import { service,available,allowed,emailField,issue,newSecret,lookup,temporary,step } from "@/src/lib/recovery";
import { recoveryEmail } from "@/src/lib/mailer";

export const maxDuration=60;
const form=z.discriminatedUnion("mode",[
  z.strictObject({mode:z.literal("send_otp"),email:emailField}),
  z.strictObject({mode:z.literal("set_temp_password"),email:emailField,password:newSecret.optional(),notify:z.boolean().default(false)})
]);
export const POST=adminPost(form,async(session,input,req,adminId)=>{
  if(!available())return fail("Recovery is offline. Configure the server service role key.",503);
  const db=service(),{email,mode}=input;
  const {data:log,error}=await db.from("admin_audit_logs").insert({
    admin_id:adminId,action:"password_reset",target_email:email,metadata:{mode,state:"requested"}
  }).select("id").single();
  if(error||!log)return fail("Audit service unavailable. No action taken.",503);
  const logId=log.id;
  async function record(state:string){
    const {error}=await db.from("admin_audit_logs").update({metadata:{mode,state}}).eq("id",logId);
    if(error)console.warn("Could not finalize recovery audit");
  }
  if(!await allowed(db,req,"manual",email)||mode==="send_otp"&&!await allowed(db,req,"request",email)){
    await record("limited");return fail("Too many requests. Retry in 15 minutes.",429);
  }
  const uid=await lookup(db,email);
  if(!uid){await record("not_found");return fail("No matching account.",404);}
  if(mode==="send_otp"){
    const sent=await issue(db,email,uid);
    await record(sent?"sent":"unconfirmed");
    return sent?reply({message:"Gmail accepted the reset code."}):fail("Email unavailable or daily limit reached.",503);
  }
  const {data:target}=await session.from("profiles").select("role").eq("id",uid).single();
  if(!target||!["delegate","secretariat"].includes(target.role)){
    await record("restricted");return fail("Temporary passwords are limited to delegates and Secretariat members.",403);
  }
  const password=input.password??temporary();
  if(await step(db,"cancel",{email,uid})!=="ok"){await record("changed");return fail("Account changed. Refresh first.",409);}
  const result=await db.auth.admin.updateUserById(uid,{password});
  if(result.error){await record("failed");return fail("Password update failed. Choose a different password or check configuration.");}
  let notified=false;
  try{
    if(input.notify&&await step(db,"notice",{}))notified=await recoveryEmail(email);
    await record(input.notify?(notified?"changed_notified":"changed_notice_unconfirmed"):"changed");
  }catch{console.warn("Recovery follow-up unavailable");}
  return reply({temporaryPassword:password,message:input.notify?(notified?"Notice sent.":"Password changed. Notice unconfirmed."):"Password changed. No notice sent."});
});
