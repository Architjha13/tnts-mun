import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export type HQKind = "access" | "assignment" | "reminder";
export type Kind = HQKind | "delegate" | "allotment" | "welcome" | "receipt" | "accepted" | "rejected" | "broadcast" | "test";
export type Job = {
  id: string; name: string; email: string; code?: string; department?: string;
  competition?:string; portfolio?:string;
  priority?:string; due?:string|null;
  subject?: string; body?: string;
};

export function signedId(id: string, secret: string) {
  if (secret.length < 32) throw Error("Signing unavailable");
  return id + "." + createHmac("sha256",secret).update("waitlist-v1:"+id).digest("base64url");
}
export function verifyId(value: string, secret: string) {
  const id=value.split(".")[0];
  if (!z.uuid().safeParse(id).success || secret.length<32) return null;
  const actual=Buffer.from(value), expected=Buffer.from(signedId(id,secret));
  return actual.length===expected.length && timingSafeEqual(actual,expected) ? id : null;
}

const escape = (s: string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");

export function containsGroupInvite(value: string) {
  return /chat\.whatsapp\.com\//i.test(value);
}

export function validInvite(value: string) {
  return /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{20,32}(?:\?[A-Za-z0-9_=&%-]+)?$/.test(value);
}

export function letter(kind: Kind, job: Job, secret: string, invite: string) {
  const {code,department}=job;
  const name = containsGroupInvite(job.name) ? "there" : job.name;
  if (["broadcast","test","delegate","allotment","access","assignment","reminder"].includes(kind) &&
      [job.subject,job.body,job.competition,job.portfolio].some(value => containsGroupInvite(value || ""))) {
    throw Error("Group invites are restricted to acceptance mail");
  }
  const origin="https://tnts-mun.vercel.app";
  const unsubscribe=kind==="welcome" || kind==="broadcast"
    ? origin+"/api/waitlist/unsubscribe?token="+signedId(job.id,secret) : "";
  let subject="", title="", lines:string[]=[], cta="", link="";
  switch(kind) {
    case "access":
      subject="Your TNTS HQ access is ready";
      title="Welcome to the Chapter II Secretariat.";
      lines=["Sign in with this email address to view your credentials, notices and assigned tasks. If you need an account, sign up with this address and verify your email first."];
      cta="Open TNTS HQ";link=origin+"/hq";
      break;
    case "assignment":
    case "reminder":
      title=(job.subject||"").replace(/[\r\n]/g," ");
      subject="[TNTS HQ] "+(kind==="assignment"?"Task Assigned: ":"Reminder: ")+title;
      lines=[code+"  /  "+job.priority?.toUpperCase(),
        job.due?"Due "+new Date(job.due).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST":"No set deadline",
        job.body||""];
      cta="View task in HQ";link=origin+"/hq";
      break;
    case "delegate":
      subject="Chapter II registration received | "+code;
      title="Registration received.";
      lines=["Thank you for registering for "+job.competition+".",
        "Your registration code: "+code,
        "Keep this code for your records. Our team will review your entry and email your allotment separately."];
      break;
    case "allotment":
      subject="Chapter II allotment confirmed | "+code;
      title="Your allotment is confirmed.";
      lines=["Registration code: "+code,"Your portfolio or team assignment: "+job.portfolio,
        "Please keep this confirmation for check-in. Reply to this email if your details need correcting."];
      break;
    case "welcome":
      subject="You're on the Chapter II First-Drop Waitlist";
      title="You're on the list.";
      lines=["Your place on the Chapter II First-Drop Waitlist is confirmed.",
        "You'll be among the first to hear when we announce MUN committees, new competition formats and delegate registration dates.",
        "We'll send the registration link when it opens. You'll still need to register to take part."];
      break;
    case "receipt":
      subject="TNTS Secretariat application received | "+code;
      title="Dossier received.";
      lines=["We've received your application for the Chapter II Secretariat.",
        "Application code: "+code+"\nPreferred department: "+department,
        "Keep this reference with your Candidate Pass. Our team will review your answers and contact you by email about the next step."];
      break;
    case "accepted":
      if (!validInvite(invite)) throw Error("Invite unavailable");
      subject="Welcome to the Chapter II Secretariat";
      title="Welcome to the team.";
      lines=["Congratulations! You've been selected for the Chapter II Secretariat in "+department+".",
        "Join the private team group for onboarding, introductions and your first briefing. Please keep this invitation private."];
      cta="Join the Secretariat on WhatsApp"; link=invite;
      break;
    case "rejected":
      subject="Your Chapter II Secretariat application";
      title="Thank you for applying.";
      lines=["Thank you for the time and thought you put into your application. We couldn't offer you a Secretariat position this round.",
        "We'd be glad to hear from you in a future cycle. We'd also love to see you on the floor as a delegate or participant when Chapter II opens."];
      cta="Join the Chapter II waitlist"; link=origin+"/#waitlist";
      break;
    default:
      title=job.subject!;
      subject=(kind==="test"?"[TEST] ":"")+title;
      lines=[job.body!];
  }
  const parts=["Hi "+name+",", ...lines];
  const text=[title,...parts,link && cta+": "+link,"The Near Touch Summit",
    unsubscribe && "Unsubscribe: "+unsubscribe].filter(Boolean).join("\n\n");
  const html=`<!doctype html><html lang="en"><body style="margin:0;background:#0c0c0e">
    <table role="presentation" width="100%" bgcolor="#0c0c0e" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#18181b;border-top:4px solid #cf1533">
    <tr><td style="padding:32px 24px;color:#faf9f7;font:16px/1.6 Arial,sans-serif;overflow-wrap:anywhere">
    <b style="color:#ff6479;font:700 13px monospace">TNTS // CHAPTER II</b>
    <h1 style="font:700 30px/1.18 Arial,sans-serif">${escape(title)}</h1>
    ${parts.map(p=>"<p>"+escape(p).replace(/\r?\n/g,"<br>")+"</p>").join("")}
    ${link?`<p style="margin:28px 0"><a href="${escape(link)}" style="display:inline-block;padding:14px 18px;background:#c20d2a;color:white;text-decoration:none;font-weight:bold">${escape(cta)}</a></p>`:""}
    <p style="border-top:1px solid #444;padding-top:20px;font-size:13px">The Near Touch Summit
    ${unsubscribe?` &nbsp; <a href="${escape(unsubscribe)}" style="color:#faf9f7">Unsubscribe</a>`:""}</p>
    </td></tr></table></td></tr></table></body></html>`;
  return {subject,text,html,headers:unsubscribe ? {
    "List-Unsubscribe":"<"+unsubscribe+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"
  }:undefined};
}
