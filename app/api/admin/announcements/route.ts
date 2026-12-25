import { containsGroupInvite } from "@/src/lib/letters";
import { z } from "zod";
import { adminPost, fail, reply } from "@/src/lib/api";
import { configured, deliver, dispatch, testMessage } from "@/src/lib/mailer";

export const maxDuration=120;
const content={
  subject:z.string().trim().min(1).max(150).regex(/^[^\x00-\x1f\x7f]+$/),
  body:z.string().trim().min(1).max(6000).regex(/^[^\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+$/),
};
const schema=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("test"),...content}),
  z.strictObject({action:z.literal("create"),...content,campaign:z.uuid(),expected:z.int().positive()}),
  z.strictObject({action:z.literal("batch"),campaign:z.uuid()}),
]);
export const POST=adminPost(schema,async(db,data)=>{
  if (data.action !== "batch" && [data.subject,data.body].some(containsGroupInvite))
    return fail("Remove WhatsApp group invites from waitlist announcements.");
  if(data.action==="test") return reply({state:await testMessage(db,data.subject,data.body)});
  if(!configured("broadcast")) return reply({state:"configuration"});
  if(data.action==="create") {
    const {count,error}=await db.from("waitlist").select("id",{head:true,count:"exact"}).is("unsubscribed_at",null);
    if(error||count!==data.expected) return fail("The audience changed. Refresh and confirm the new count.",409);
    const {state}=await dispatch(db,"create",data);
    return reply({state});
  }
  // One recipient claimed immediately before each send. No transaction spans SMTP.
  let sent=0;
  const until=Date.now()+65000;
  while(sent<5 && Date.now()<until) {
    const state=await deliver(db,"broadcast",{campaign:data.campaign});
    if(state!=="sent") return reply({state,sent});
    sent++;
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  return reply({state:"more",sent});
});
