import { revalidatePath } from "next/cache";
import { z } from "zod";
import { switches } from "@/lib/chapter";
import { adminPost,fail,reply } from "@/src/lib/api";

export const POST=adminPost(z.strictObject({
  key:z.enum(switches),value:z.boolean(),version:z.iso.datetime({offset:true}),
}),async(db,{key,value,version})=>{
  const {data,error}=await db.from("site_settings").update({[key]:value})
    .eq("id",1).eq("updated_at",version).select("updated_at").maybeSingle();
  if(error||!data) return fail("Settings changed or unavailable. Refresh before retrying.",409);
  revalidatePath("/","layout");
  revalidatePath("/secretariat-apply");
  revalidatePath("/register");
  return reply({ok:true});
});
