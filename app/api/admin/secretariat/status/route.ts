import { z } from "zod";
import { department, reviewStatus } from "@/lib/applications";
import { validInvite } from "@/src/lib/letters";
import { adminPost, fail, reply } from "@/src/lib/api";
import { deliver, dispatch } from "@/src/lib/mailer";

export const maxDuration=60;
const schema=z.strictObject({
  id:z.uuid(),version:z.iso.datetime({offset:true}),status:reviewStatus,
  send:z.boolean(),department:department.optional()
}).refine(v=>v.status==="accepted"?!!v.department:!v.department);

export const POST=adminPost(schema,async(db,{status,...input})=>{
  // adminPost has verified the session and the database role. Keep the
  // private URL separate from RPC arguments, logs and response data.
  let state: string;
  if (status === "accepted" && input.send) {
    const invite = process.env.SECRETARIAT_WHATSAPP_URL?.trim() || "";
    if (!validInvite(invite)) {
      return fail("Acceptance email blocked. The private WhatsApp invite is missing or invalid. Status unchanged. Configure the production invite and redeploy, or save without email.", 503);
    }
    state = await deliver(db, "accepted", input, "decision", invite);
  } else if (status === "rejected" && input.send) {
    state = await deliver(db, "rejected", input, "decision");
  } else {
    const saved = await dispatch(db, "decision", { ...input, send: false, kind: status });
    state = saved.state;
  }
  return reply({state},state==="conflict"?409:200);
});
