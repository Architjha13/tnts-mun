import { revalidatePath } from "next/cache";
import { z } from "zod";
import { competition } from "@/lib/chapter";
import { adminPost,fail,reply } from "@/src/lib/api";

const identity={id:z.uuid(),version:z.iso.datetime({offset:true})};
const schema=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("create"),fields:competition}),
  z.strictObject({action:z.literal("edit"),...identity,fields:competition}),
  z.strictObject({action:z.literal("delete"),...identity}),
]);
export const POST=adminPost(schema,async(db,x)=>{
  const table=db.from("chapter2_competitions");
  const query=x.action==="create"?table.insert(x.fields):
    (x.action==="delete"?table.delete():table.update(x.fields)).eq("id",x.id).eq("updated_at",x.version);
  const {data,error}=await query.select("id").maybeSingle();
  if(error?.code==="23503") return fail("This competition has registrations. Move it to draft instead.",409);
  if(error?.code==="23505") return fail("That slug is already used.",409);
  if(error||!data) return fail("The record changed. Refresh before retrying.",409);
  revalidatePath("/","layout");
  revalidatePath("/register");
  return reply({ok:true});
});
