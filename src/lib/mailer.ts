import "server-only";
import { createTransport } from "nodemailer";
import { z } from "zod";
import { letter, type Job, type Kind, type HQKind } from "./letters";
import type { DB } from "@/lib/db";

const official = "theneartouchsummit@gmail.com";
const user = process.env.GMAIL_USER?.trim().toLowerCase() || official;
const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g,"");
const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET || "";
export function configured(kind: Kind) {
  if (user!==official || !pass) return false;
  return !["welcome","broadcast"].includes(kind) || secret.length>=32;
}
function transport() {
  return createTransport({
    host:"smtp.gmail.com", port:465, secure:true, auth:{user, pass:pass!},
    connectionTimeout:6000, greetingTimeout:6000, socketTimeout:12000,
    disableFileAccess:true, disableUrlAccess:true,
  });
}

export async function dispatch(db: DB, op: string, payload: Record<string,unknown>) {
  const {data,error}=await db.rpc(payload.kind==="delegate" || payload.kind==="allotment" ? "delegate_mail" : "mail_dispatch",{proof:process.env.TNTS_MAIL_KEY,op,payload});
  if (error || !data?.state) throw Error("Delivery service unavailable");
  return data as Job & {state:string};
}

async function send(kind:Kind,job:Job,invite = "") {
  if (!z.email().max(254).safeParse(job.email).success) return "failed";
  try {
    const message=letter(kind,job,secret,invite);
    const info=await transport().sendMail({
      from:{name:"The Near Touch Summit",address:official},
      to:{address:job.email,name:""}, ...message,
    });
    return info.accepted.length===1 ? "sent" : "failed";
  } catch(error) {
    // An interrupted connection after DATA may already have delivered. Never replay it.
    const e=error as {code?:string;responseCode?:number};
    console.warn("TNTS SMTP delivery issue",kind);
    return (e.responseCode && e.responseCode>=400) || ["EAUTH","EDNS","EENVELOPE"].includes(e.code||"")
      ? "failed" : "uncertain";
  }
}
export async function testMessage(db:DB, subject:string, body:string) {
  if(!configured("test")) return "configuration";
  const quota=await dispatch(db,"test",{});
  if(quota.state!=="sending") return quota.state;
  return send("test",{id:"",email:official,name:"TNTS team",subject,body});
}
export async function deliver(db:DB,kind:Exclude<Kind,"test"|HQKind>,input:Record<string,unknown>,op="claim",invite="") {
  if (kind==="accepted" && (op!=="decision" || input.send!==true || !invite))
    throw Error("Acceptance delivery unavailable");
  const job=await dispatch(db,op,{...input,kind,ready:configured(kind)});
  if(job.state!=="sending") return job.state;
  const outcome=await send(kind,job,kind==="accepted" ? invite : "");
  try {
    return (await dispatch(db,"finish",{kind,id:job.id,campaign:input.campaign,outcome})).state;
  } catch {
    console.error("TNTS delivery receipt unavailable",kind);
    return "uncertain";
  }
}

// A database claim binds the recipient list to the active roster and reserves Gmail quota.
// Only aggregate results leave this module.
export async function notifyHQ(db:DB,kind:HQKind,target:string) {
  if(!configured(kind)) return "Email unavailable. Check Gmail configuration.";
  try {
    const {data,error}=await db.rpc("hq_claim",{proof:process.env.TNTS_MAIL_KEY,target,kind});
    if(error||!data) return "Notification unavailable.";
    if(data.state==="cooldown") return "No email sent. Check task status or wait one hour between notifications.";
    if(data.state==="limited") return "Daily mail limit reached.";
    if(data.state!=="sending") return "No active recipients.";
    const recipients=data.recipients as {email:string;name:string}[];
    let sent=0;
    for(let i=0;i<recipients.length;i+=3){
      const batch=await Promise.all(recipients.slice(i,i+3).map(person=>send(kind,{
        ...person,id:target,subject:data.subject,body:data.body,code:data.code,priority:data.priority,due:data.due
      })));
      sent+=batch.filter(s=>s==="sent").length;
    }
    return "Gmail accepted "+sent+" of "+recipients.length+" notifications.";
  } catch { return "Delivery unconfirmed. Check Gmail Sent."; }
}
