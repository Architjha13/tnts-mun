import {registerHooks} from "node:module";
import {pathToFileURL} from "node:url";
import {randomUUID,createHash} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";

// Node isolates test files. All external effects are in-memory, including Auth and SMTP.
test("Recovery endpoints use neutral replies, hashed codes, verified admins and one-time secrets",async()=>{
  const uid=randomUUID(),email="account@example.invalid",outbox=[],logs=[],jobs=[];
  let admin=false,otp,password;
  const session={from:()=>({select:()=>({eq:()=>({single:()=>({data:{role:"delegate"}})})})})};
  const db={
    auth:{admin:{updateUserById:(id,fields)=>{assert.equal(id,uid);password=fields.password;return {error:null};}}},
    from:table=>{
      assert.equal(table,"admin_audit_logs");
      return {insert:item=>{logs.push(item);return {select:()=>({single:()=>({data:{id:randomUUID()}})})};},
        update:item=>{logs.push(item);return {eq:()=>({error:null})};}};
    },
    rpc:(name,{op,p,p_email})=>{
      if(name==="get_auth_user_id_by_email")return {data:p_email===email?uid:null};
      if(op==="issue")otp=p;
      if(op==="read")return {data:otp||"invalid"};
      if(op==="consume"){otp=null;return {data:{uid}};}
      if(op==="miss")return {data:"invalid"};
      return {data:"ok"};
    }
  };
  globalThis.fixture={db,account:()=>admin?{db:session,profile:{role:"admin",id:randomUUID()}}:null,
    after:fn=>jobs.push(fn),sendMail:m=>{outbox.push(m);return {accepted:[email]};}};
  const stubs={
    "server-only":"",
    "next/server":"export const after=globalThis.fixture.after",
    "@/lib/env":"export const url='https://example.invalid'",
    "@/lib/db":"export const account=globalThis.fixture.account",
    "@supabase/supabase-js":"export const createClient=()=>globalThis.fixture.db",
    "nodemailer":"export const createTransport=()=>globalThis.fixture"
  };
  registerHooks({resolve(spec,ctx,next){
    if(Object.hasOwn(stubs,spec))return {shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(stubs[spec])};
    if(spec.startsWith("@/"))return {shortCircuit:true,url:pathToFileURL(spec.slice(2)+".ts").href};
    if(spec==="."+"/api"||spec==="."+"/mailer"||spec==="."+"/letters")return {shortCircuit:true,url:new URL(spec+".ts",ctx.parentURL).href};
    return next(spec,ctx);
  }});
  process.env.SUPABASE_SERVICE_ROLE_KEY="fixture";
  process.env.GMAIL_USER="theneartouchsummit@gmail.com";
  process.env.GMAIL_APP_PASSWORD="fixture";
  const forgot=await import("../app/api/auth/forgot-password/route.ts");
  const reset=await import("../app/api/auth/reset-password/route.ts");
  const manual=await import("../app/api/admin/users/reset-password/route.ts");
  const post=async(route,body)=>{
    const res=await route.POST(new Request("https://example.invalid/",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}));
    while(jobs.length)await jobs.shift()();
    return {status:res.status,...await res.json()};
  };
  const neutral=await post(forgot,{email:"nobody@example.invalid"});
  assert.deepEqual(await post(forgot,{email,website:"bot"}),neutral);
  assert.equal(outbox.length,0);
  assert.deepEqual(await post(forgot,{email}),neutral);
  const code=outbox[0].text.match(/[0-9]{6}/)[0];
  assert.equal(otp.hash,createHash("sha256").update(otp.salt+code).digest("hex"));
  const fields={email,otp:code,newPassword:"Sample test only"};
  assert.equal((await post(reset,{...fields,otp:"000000"})).status,400);
  assert.equal((await post(reset,fields)).status,200);
  assert.equal(password,fields.newPassword);
  assert.equal((await post(reset,fields)).status,400);
  const action={email,mode:"set_temp_password",notify:true};
  assert.equal((await post(manual,action)).status,403);
  admin=true;
  assert.equal((await post(manual,{email,mode:"send_otp"})).status,200);
  const result=await post(manual,action);
  assert.equal(result.status,200);assert.equal(result.temporaryPassword,password);
  assert(!JSON.stringify([logs,outbox]).includes(password));
  assert.equal(logs.length,4);
});
