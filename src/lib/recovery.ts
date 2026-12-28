import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHash,createHmac,randomBytes,randomInt,timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { url } from "@/lib/env";
import { configured,recoveryEmail } from "./mailer";

export const emailField=z.string().trim().toLowerCase().pipe(z.email().max(254));
export const newSecret=z.string().min(8).max(128).refine(v=>v.trim().length>=8);
export const available=()=>Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()&&url);
export function service(){
  if(!available())throw Error("Recovery unavailable");
  return createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
}
type Client=ReturnType<typeof service>;
export async function step(db:Client,op:string,p:Record<string,unknown>){
  const {data,error}=await db.rpc("recovery_step",{op,p});
  if(error||data==null)throw Error("Recovery unavailable");
  return data;
}
export async function allowed(db:Client,req:Request,op:"request"|"verify"|"manual",email:string){
  const ip=(req.headers.get("x-vercel-forwarded-for")||req.headers.get("x-real-ip")||"local").split(",")[0].trim();
  const token=(value:string)=>createHmac("sha256",process.env.SUPABASE_SERVICE_ROLE_KEY!).update(value).digest("hex");
  return await step(db,op,{ip:token(ip),fingerprint:token(email)})==="ok";
}
export async function lookup(db:Client,email:string):Promise<string|null>{
  const {data,error}=await db.rpc("get_auth_user_id_by_email",{p_email:email});
  if(error)throw Error("Lookup unavailable");
  return data;
}
const digest=(salt:string,code:string)=>createHash("sha256").update(salt+code).digest();
export async function issue(db:Client,email:string,uid:string){
  if(!configured("test"))return false;
  const code=String(randomInt(100000,1000000)),salt=randomBytes(24).toString("hex");
  const state=await step(db,"issue",{email,uid,salt,hash:digest(salt,code).toString("hex")});
  return state==="ok" && await recoveryEmail(email,code);
}
export async function consume(db:Client,email:string,code:string){
  const row=await step(db,"read",{email});
  if(typeof row==="string")return row;
  const match=timingSafeEqual(digest(row.salt,code),Buffer.from(row.hash,"hex"));
  return step(db,match?"consume":"miss",{id:row.id,email});
}
export const temporary=()=>"TNTS-"+randomBytes(6).toString("base64url")+"-"+randomBytes(6).toString("base64url");
