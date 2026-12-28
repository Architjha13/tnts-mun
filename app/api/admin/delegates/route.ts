import { z } from "zod";
import { allocations,payments } from "@/lib/chapter";
import { adminPost,reply } from "@/src/lib/api";
import { deliver } from "@/src/lib/mailer";
import { containsGroupInvite } from "@/src/lib/letters";

export const maxDuration=60;
const schema=z.strictObject({
  id:z.uuid(),version:z.iso.datetime({offset:true}),payment:z.enum(payments),
  status:z.enum(allocations),portfolio:z.string().trim().max(200).regex(/^[^<>\x00-\x1f]*$/).refine(v=>!containsGroupInvite(v)),send:z.boolean()
}).refine(d=>d.status==="allotted"?!!d.portfolio:!d.send);
export const POST=adminPost(schema,async(db,input)=>{
  const state=await deliver(db,"allotment",input,"decision");
  return reply({state},state==="conflict"?409:200);
});
