import { z } from "zod";
import { readBody } from "@/src/lib/api";
import { intakeDb } from "@/src/lib/intake";
import { dispatch } from "@/src/lib/mailer";
import { verifyId } from "@/src/lib/letters";

const respond=(msg:string,status=200)=>new Response(msg,{status,headers:{
  "Cache-Control":"private, no-store","Referrer-Policy":"no-referrer",
  "X-Robots-Tag":"noindex, nofollow","Content-Type":"text/plain; charset=utf-8"
}});
async function unsubscribe(req:Request) {
  try {
    const params=new URL(req.url).searchParams;
    const token=z.string().length(80).safeParse(params.get("token"));
    const id=token.success && params.getAll("token").length===1 &&
      verifyId(token.data,process.env.EMAIL_UNSUBSCRIBE_SECRET||"");
    if(!id) return respond("Invalid unsubscribe link.",400);
    await dispatch(intakeDb(),"unsubscribe",{id});
    return respond("You've unsubscribed from The Near Touch Summit waitlist. You won't receive further waitlist announcements.");
  } catch {return respond("Unable to unsubscribe right now. Please try again.",503);}
}
export async function GET(req:Request) {
  if(/prefetch/i.test(req.headers.get("purpose")||req.headers.get("sec-purpose")||"")) return respond("",400);
  return unsubscribe(req);
}
export function HEAD() { return respond(""); }
export async function POST(req:Request) {
  const form=z.literal("List-Unsubscribe=One-Click").safeParse(await readBody(req,256).catch(()=>null));
  return form.success ? unsubscribe(req) : respond("Invalid request.",400);
}
