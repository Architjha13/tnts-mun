import assert from "node:assert/strict";
const url="https://tnts-mun.vercel.app";
for(let i=0;i<25;i++){
 if((await (await fetch(url+"/forgot-password")).text()).includes('resetCard'))break;
 await new Promise(r=>setTimeout(r,5000));
}
const email="recovery-check@example.invalid";
for(const [path,status,body,match] of [
 ["/api/health",200,null,"ok"],["/forgot-password",200,null,"resetCard"],["/login",200,null,"Forgot password?"],["/login?notice=changed",200,null,"Password updated. Sign in with your new password."],
 ["/admin?tab=recovery",307],["/api/auth/forgot-password",200,{email,website:"trap"},"If an account exists"],["/api/auth/forgot-password",200,{email},"If an account exists"],["/api/auth/forgot-password",400,{email:"invalid"}],
 ["/api/auth/reset-password",400,{email,otp:"bad",newPassword:"bad"}],["/api/admin/users/reset-password",403,{email,mode:"send_otp"}]
]){
const r=await fetch(url+path,{redirect:"manual",...(body?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{})});
const html=await r.text();
console.log("TEST",path,r.status,!match||html.includes(match));
assert.equal(r.status,status);if(match)assert(html.includes(match));assert(!html.includes("SUPABASE_SERVICE_ROLE_KEY"));
}