import { noticeAction } from "@/lib/hq";
import { adminPost,fail,reply } from "@/src/lib/api";

export const POST=adminPost(noticeAction,async(db,x)=>{
  const notices=db.from("hq_notices");
  const query=x.action==="pin"?notices.update({pinned:x.pinned}).eq("id",x.id):
    notices.insert({title:x.title,body:x.body,department:x.department,pinned:x.pinned});
  const {data,error}=await query.select("id").maybeSingle();
  return error||!data?fail("Could not save notice.",409):reply({ok:true});
});
