import { z } from "zod";
import { department, reviewStatus } from "@/lib/applications";
import { adminPost, reply } from "@/src/lib/api";
import { deliver, dispatch } from "@/src/lib/mailer";

export const maxDuration=60;
const schema=z.strictObject({
  id:z.uuid(),version:z.iso.datetime({offset:true}),status:reviewStatus,
  send:z.boolean(),department:department.optional()
}).refine(v=>v.status==="accepted"?!!v.department:!v.department);

export const POST=adminPost(schema,async(db,{status,...input})=>{
  const state=status==="accepted"||status==="rejected"
    ? await deliver(db,status,input,"decision")
    : (await dispatch(db,"decision",{...input,send:false,kind:status})).state;
  return reply({state},state==="conflict"?409:200);
});
