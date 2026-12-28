import { after } from "next/server";
import { z } from "zod";
import { json,reply,fail } from "@/src/lib/api";
import { service,emailField,allowed,lookup,issue,available } from "@/src/lib/recovery";

export const maxDuration=60;
const form=z.strictObject({email:emailField,website:z.string().max(500).optional()});
export async function POST(req:Request){
  const input=form.safeParse(await json(req));
  if(!input.success)return fail("Enter a valid email address.");
  const {email,website}=input.data;
  // Keep all account-dependent work out of the response timing.
  if(!website&&available())after(async()=>{
    try{
      const db=service();
      if(!await allowed(db,req,"request",email))return;
      const uid=await lookup(db,email);
      if(uid&&!await issue(db,email,uid))console.warn("Recovery mail unavailable");
    }catch{console.error("Recovery request unavailable");}
  });
  return reply({message:"If an account exists for that email, a 6-digit reset code has been sent."});
}
