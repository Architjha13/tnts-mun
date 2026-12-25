import "server-only";
import { randomUUID, randomBytes, createHmac } from "node:crypto";
import { after } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { key, url } from "@/lib/env";
import { application, draft } from "@/lib/applications";
import { waitlistEntry } from "@/lib/waitlist";
import { fail, reply, json, unavailable } from "./api";
import { deliver, dispatch } from "./mailer";
import { z } from "zod";

// No cookies, logged-in privileges or service key on public intake.
export function intakeDb() {
  const proof=process.env.TNTS_MAIL_KEY;
  if(!proof || proof.length<32) throw Error("Intake unavailable");
  return createClient(url,key,{global:{headers:{"x-tnts-intake":proof}},
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
const envelope=z.strictObject({website:z.string().max(500),fields:z.record(z.string(),z.unknown())});
export async function submit(req:Request,kind:"welcome"|"receipt") {
  try {
    const parsed=envelope.safeParse(await json(req));
    if(!parsed.success) return fail("Check your details.");
    const dossier=kind==="receipt";
    const code="TNTS-27-"+randomBytes(7).toString("hex").toUpperCase();
    const ok=()=>reply(dossier?{code}:{success:true});
    if(parsed.data.website) return ok();
    const fields=parsed.data.fields;
    if(dossier && Object.keys(fields).some(k=>!Object.hasOwn(draft,k))) return fail("Check your answers.");
    const input=(dossier?application:waitlistEntry.strict()).safeParse(fields);
    if(!input.success) return fail("Check your answers and try again.");
    const db=intakeDb();
    const ip=req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-real-ip") || "local";
    const hash=(s:string)=>createHmac("sha256",process.env.TNTS_MAIL_KEY!).update(s).digest("hex");
    const limit=await dispatch(db,"limit",{ip:hash(ip.split(",")[0].trim()),email:hash(input.data.email)});
    if(limit.state!=="ok") return fail("Too many attempts. Please try again in 15 minutes.",429);
    const id=randomUUID();
    const {error}=await db.from(dossier?"secretariat_applications":"waitlist")
      .insert({...input.data,id,...(dossier?{application_code:code}:{})});
    if(error?.code==="23505") return dossier
      ? fail("An application already exists for this email. No second application was saved.",409) : ok();
    if(error) return unavailable();
    // Commit the response independently of Gmail. Vercel keeps the task alive after response.
    after(async()=>{
      try {
        const state=await deliver(db,kind,{id});
        if(state!=="sent") console.warn("TNTS intake email",kind,state);
      } catch {console.error("TNTS intake email unavailable",kind);}
    });
    return ok();
  } catch {return unavailable();}
}
