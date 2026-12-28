import { z } from "zod";
import { json,reply,fail,unavailable } from "@/src/lib/api";
import { service,emailField,newSecret,allowed,consume } from "@/src/lib/recovery";

const form=z.strictObject({email:emailField,otp:z.string().regex(/^[0-9]{6}$/),newPassword:newSecret});
export async function POST(req:Request){
  try{
    const input=form.safeParse(await json(req));
    if(!input.success)return fail("Enter a valid email, six digits and a password of 8 to 128 characters.");
    const {email,otp,newPassword}=input.data,db=service();
    if(!await allowed(db,req,"verify",email))return fail("Too many attempts. Try again in 15 minutes.",429);
    const result=await consume(db,email,otp);
    if(result==="locked")return fail("Too many incorrect attempts. Request a new code.",429);
    if(!result.uid)return fail("Invalid or expired reset code.");
    const {error}=await db.auth.admin.updateUserById(result.uid,{password:newPassword});
    if(error)return fail("Password could not be saved. Request a new code and choose a different password.");
    return reply({message:"Password updated. Sign in with your new password."});
  }catch{return unavailable();}
}
