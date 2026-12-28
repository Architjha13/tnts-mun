import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
const base="https://tnts-mun.vercel.app",email=randomUUID()+"@example.invalid";
const page=await (await fetch(base+"/forgot-password")).text();
assert(page.includes("resetCard")&&!page.includes("Email recovery is temporarily unavailable"));
console.log("Recovery form enabled");
for(const [path,fields,status,expected] of [
 ["auth/forgot-password",{email},200,"If an account exists"],
 ["auth/reset-password",{email,otp:"000000",newPassword:randomUUID()},400,"Invalid or expired reset code."],
 ["admin/users/reset-password",{email,mode:"send_otp"},403,"Admin access required."]]){
 const res=await fetch(base+"/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(fields)});
 const ok=(await res.text()).includes(expected);
 console.log("PROBE",path,res.status,ok);assert.equal(res.status,status);assert(ok);
}