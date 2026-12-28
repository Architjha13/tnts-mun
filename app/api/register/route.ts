import { randomUUID,randomBytes } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { settings,previewAllowed,catalog,accepting } from "@/lib/launch";
import { database } from "@/lib/db";
import { registration,checkEntry } from "@/lib/chapter";
import { intakeDb,rateLimit } from "@/src/lib/intake";
import { reply,fail,json,unavailable } from "@/src/lib/api";
import { deliver } from "@/src/lib/mailer";

export const runtime="nodejs";
export const maxDuration=60;
export async function POST(req:Request) {
  try {
    const params=new URL(req.url).searchParams;
    const preview=params.has("preview");
    if(preview && !(await previewAllowed(params.get("preview")))) return fail("Admin preview required.",403);
    if(!preview && !accepting(await settings())) return fail("Chapter II registration is closed.",403);
    const form=z.strictObject({website:z.string().max(500),fields:z.unknown()}).safeParse(await json(req));
    if(!form.success) return fail("Check your form.");
    const code="TNTS-DEL-"+randomBytes(7).toString("hex").toUpperCase();
    if(form.data.website) return reply({code});
    const entry=registration.safeParse(form.data.fields);
    if(!entry.success) return fail("Check "+entry.error.issues[0].path.join(" ").replaceAll("_"," ")+".");
    const db=intakeDb();
    if(!preview && (await rateLimit(req,db,entry.data.email)).state!=="ok")
      return fail("Too many attempts. Retry in 15 minutes.",429);
    const problem=checkEntry(entry.data,await catalog(await database()));
    if(problem) return fail(problem);
    if(preview) return reply({preview:true,code:"TNTS-DEL-PREVIEW"});
    const id=randomUUID();
    const {error}=await db.from("delegate_registrations").insert({...entry.data,id,registration_code:code});
    if(error?.code==="42501") return fail("Registration is closed.",403);
    if(error?.code==="23505") return fail("This email is already registered for this competition.",409);
    if(error?.code==="P0001") return fail("There are not enough places left for this entry.",409);
    if(error) return unavailable();
    after(async()=>{
      try {
        const state=await deliver(db,"delegate",{id});
        if(state!=="sent") console.warn("Delegate receipt",state);
      } catch {console.error("Delegate receipt unavailable");}
    });
    return reply({code});
  } catch {return unavailable();}
}
