import { application, departments } from "../lib/applications.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { toCsv } from "../lib/csv.ts";

test("Gateway, profile lock, admin decisions, broadcast claims, suppression and rolling quota", async t => {
  const db=new PGlite();
  t.after(()=>db.close());
  const run=q=>db.exec(q);
  await run("create role anon; create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,created_at timestamptz default now()); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;",);
  for(const path of ["TNTS-setup","migrations/create_secretariat_applications","migrations/create_waitlist",
    "migrations/upgrade_secretariat_applications","migrations/security_hardening_and_emails","migrations/security_hardening_and_emails"])
    await run(readFileSync("supabase/"+path+".sql","utf8"));
  const user=randomUUID(), admin=randomUUID(), campaign=randomUUID(), id=randomUUID(), other=randomUUID();
  const dispatch=async(op,p={},proof='fixture')=>(await db.query(
    "select public.mail_dispatch($1,$2,$3) as r",[proof,op,JSON.stringify(p)])).rows[0].r;
  const overview=async()=>(await db.query("select mail_overview() as r")).rows[0].r;
  await run(`insert into auth.users(id,email,raw_user_meta_data) values
    ('${user}','test@example.invalid','{"full_name":"Test Student"}'),
    ('${admin}','staff@example.invalid','{"full_name":"Test Staff"}');
    update profiles set role='admin' where id='${admin}';
    insert into tnts_private.mail_config(digest) values(sha256(convert_to('fixture','UTF8')));
    set role anon;`);
  const row=`insert into waitlist(id,full_name,email) values
    ('${id}','Test Student','test@example.invalid'),('${other}','Other Student','other@example.invalid')`;
  await assert.rejects(run(row));
  await assert.rejects(dispatch("limit",{},"bad"));
  await run(`set request.headers='{"x-tnts-intake":"fixture"}'`);
  await run(row);
  await assert.rejects(run('select * from waitlist'));
  await assert.rejects(run('select * from waitlist_broadcast_logs'));
  await assert.rejects(dispatch('create',{campaign}));
  for(let i=0;i<5;i++) assert.equal((await dispatch("limit",{ip:"a",email:"a"})).state,i<4?"ok":"limited");
  const welcome={id,kind:"welcome",ready:true};
  assert.equal((await dispatch("claim",welcome)).state,"sending");
  assert.equal((await dispatch("claim",welcome)).state,"duplicate");
  assert.equal((await dispatch("finish",{...welcome,outcome:"failed"})).state,"failed");
  await run(`reset role; grant update(role) on profiles to authenticated;
    set role authenticated;set request.jwt.claim.sub='${user}'`);
  await assert.rejects(run(`update profiles set role='admin' where id='${user}'`));
  await assert.rejects(overview());
  await assert.rejects(dispatch("test"));
  await run(`set request.jwt.claim.sub='${admin}'`);
  const input = {
  full_name: "Test Applicant",
  email: " User@Example.invalid ",
  phone: "9000000000",
  dob: "02/29/2008",
  gender: "Prefer not to say",
  city: "New Delhi",
  state: "Delhi (NCT)",
  strongest_area: "Operations",
  commitment_level: "Balanced",
  willing_to_travel: "",
  was_referred: "No",
  referred_by: "",
  declaration_accepted: true,
  standards_agreed: true,
  institution: "Test College",
  grade_year: "Year 1",
  primary_department: departments[2],
  secondary_department: departments[5],
  department_strengths: "First event",
  portfolio_url: "",
  why_join: "I enjoy organising conferences.",
};
  const clean=application.parse(input);
  await db.query("insert into secretariat_applications("+Object.keys(clean).join(",")+") values("+Object.keys(clean).map((_,i)=>"$"+(i+1)).join(",")+")",Object.values(clean));
  const a=(await db.query("select * from secretariat_applications")).rows[0];
  const accept={id:a.id,kind:"accepted",department:clean.primary_department,send:true,version:a.updated_at,ready:true};
  const version=async()=>(await db.query("select updated_at::text as v from secretariat_applications")).rows[0].v;
  accept.version=await version();
  assert.equal((await dispatch("decision",accept)).state,"sending");
  assert.equal((await dispatch("finish",{id:a.id,kind:"accepted",outcome:"sent"})).state,"sent");
  assert.equal((await dispatch("decision",{...accept,version:await version()})).state,"duplicate");
  assert.equal((await dispatch("decision",{...accept,version:await version(),kind:"rejected",send:false})).state,"saved");
  assert.equal((await db.query("select last_emailed_status s from secretariat_applications")).rows[0].s,"accepted");
  const post={campaign,subject:'Test',body:'Test release',expected:2};
  assert.equal((await dispatch("create",post)).state,"queued");
  assert.equal((await dispatch("create",{...post,campaign:randomUUID()})).state,"duplicate");
  await dispatch("unsubscribe",{id});
  const batch={campaign,kind:"broadcast",ready:true};
  assert.equal((await dispatch("claim",batch)).id,other);
  assert.equal((await dispatch("finish",{...batch,id:other,outcome:"sent"})).state,"sent");
  assert.equal((await dispatch("claim",batch)).state,"complete");
  const summary=(await overview()).campaigns[0];
  assert.equal(summary.sent,1);
  assert.equal(summary.skipped,1);
  await run("reset role;insert into tnts_private.mail_meter(kind) select 'broadcast' from generate_series(1,349)");
  assert.equal((await db.query("select tnts_private.reserve_slot('broadcast') ok")).rows[0].ok,false);
  await run("update tnts_private.mail_meter set reserved_at=now()-interval '25 hours'");
  assert.equal((await db.query("select tnts_private.reserve_slot('broadcast') ok")).rows[0].ok,true);
});
test("CSV resists invisible formula prefixes",()=>{
  assert(toCsv([{full_name:"\u200b\t=1"}]).includes("'\u200b\t=1"));
});

import { signedId, verifyId, letter } from "../src/lib/letters.ts";
test("Every email escapes user input, includes plain text and isolates private links",()=>{
  const secret="x".repeat(32), invite="https://chat.whatsapp.com/FictionalInviteOnly1234";
  const id=randomUUID(), token=signedId(id,secret);
  assert.equal(verifyId(token,secret),id);
  assert.equal(verifyId(token+"x",secret),null);
  assert.equal(verifyId(token,"z".repeat(32)),null);
  for(const kind of ["test","broadcast","welcome","receipt","delegate","allotment","accepted","rejected"]) {
    const m=letter(kind,{id,name:"<img> & Pat",code:"TNTS-27-1234",department:"Tech & Web",subject:"<img>",body:"<img>\nLine 2"},secret,invite);
    assert(!m.html.includes("<img>"));
    assert(m.html.includes("&lt;img&gt;"));
    assert(m.text.includes("Pat"));
    assert.equal(m.html.includes(invite),kind==="accepted");
    assert.equal(m.text.includes(invite),kind==="accepted");
    assert.equal(m.html.includes("Join the Secretariat on WhatsApp"),kind==="accepted");
    assert.equal(m.html.includes(token),kind==="welcome"||kind==="broadcast");
  }
});

import { createTransport } from "nodemailer";
test("Nodemailer produces multipart MIME and one-click headers without a network connection",async()=>{
  const mail=createTransport({streamTransport:true,buffer:true});
  const info=await mail.sendMail({
    from:"test@example.invalid",to:{name:"",address:"person@example.invalid"},
    ...letter("welcome",{id:randomUUID(),name:"Test Student"},"s".repeat(48),"")
  });
  const raw=info.message.toString();
  assert.match(raw,/multipart\/alternative/);
  assert.match(raw,/text\/plain/);
  assert.match(raw,/text\/html/);
  assert.match(raw,/List-Unsubscribe-Post: List-Unsubscribe=One-Click/i);
});

test("Only acceptance mail supports private invites, including escaped query parameters",()=>{
  const example="https://chat.whatsapp.com/FictionalInviteOnly1234?source=example&mode=test";
  const job={id:randomUUID(),name:"Example",department:"Operations"};
  for(const bad of ["","http://chat.whatsapp.com/no","https://chat.whatsapp.com.invalid/example",example+'"']) {
    assert.throws(()=>letter("accepted",job,"",bad),/Invite unavailable/);
  }
  for(const kind of ["broadcast","test"]) {
    assert.throws(()=>letter(kind,{...job,subject:"News",body:example},"s".repeat(48),""),/Group invites/);
  }
  const mail=letter("accepted",job,"",example);
  assert(mail.text.includes(example));
  assert(mail.html.includes(example.replace("&","&amp;")));
  const route=readFileSync("app/api/admin/secretariat/status/route.ts","utf8");
  assert.match(route,/adminPost\(schema,[\s\S]*status === "accepted" && input.send[\s\S]*process\.env\.SECRETARIAT_WHATSAPP_URL/);
  assert(!readFileSync("src/lib/mailer.ts","utf8").includes("SECRETARIAT_WHATSAPP_URL"));
});
