import { checkEntry, registration } from "../lib/chapter.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

test("Chapter II gates, preview boundaries, capacity and duplicate-safe mail", async t => {
  const db=new PGlite();
  t.after(()=>db.close());
  const run=q=>db.exec(q);
  await run("create role anon; create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,created_at timestamptz default now()); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;",);
  for(const path of ["TNTS-setup","migrations/create_secretariat_applications","migrations/create_waitlist",
    "migrations/upgrade_secretariat_applications","migrations/security_hardening_and_emails","migrations/security_hardening_and_emails"])
    await run(readFileSync("supabase/"+path+".sql","utf8"));
  const user=randomUUID(), admin=randomUUID(), campaign=randomUUID(), id=randomUUID(), other=randomUUID();
  await run(`insert into auth.users(id,email,raw_user_meta_data) values
    ('${user}','test@example.invalid','{"full_name":"Test Student"}'),
    ('${admin}','staff@example.invalid','{"full_name":"Test Staff"}');
    update profiles set role='admin' where id='${admin}';
    insert into tnts_private.mail_config(digest) values(sha256(convert_to('fixture','UTF8')));
    set role anon;`);

  await run("reset role");
  const migration=readFileSync("supabase/migrations/chapter2_launch_control.sql","utf8");
  await run(migration);
  const one=async q=>(await db.query(q)).rows[0];
  await run("set role anon");
  const seed=await one("select * from site_settings");
  assert(seed.secretariat_apps_open && !seed.chapter2_committees_live && !seed.delegate_apps_open && !seed.chapter2_edition_live);
  await assert.rejects(run("update site_settings set delegate_apps_open=true"));
  await assert.rejects(run("select * from delegate_registrations"));
  await run(`reset role; set role authenticated;set request.jwt.claim.sub='${user}';update site_settings set chapter2_edition_live=true`);
  assert.equal((await one("select * from site_settings")).chapter2_edition_live,false);
  await run(`set request.jwt.claim.sub='${admin}';
    insert into chapter2_competitions(id,slug,name,short_code,format,status,capacity) values
    ('${campaign}','test','Test Council','TC','mun','published',1),
    ('${other}','hidden','Hidden','HD','mun','draft',null)`);
  await assert.rejects(run("delete from site_settings"));
  await run(`reset role;reset request.jwt.claim.sub;set role anon;set request.headers='{"x-tnts-intake":"fixture"}'`);
  assert.equal(await one("select * from chapter2_competitions"),undefined);
  const insert=`insert into delegate_registrations(id,registration_code,full_name,email,phone_whatsapp,institution,city_state,format,primary_competition_id,experience_summary)
   values('${id}','TNTS-DEL-0123456789ABCD','Test Delegate','fixture@example.invalid','919000000001','Test school','Delhi','mun','${campaign}','First time')`;
  await assert.rejects(run(insert));
  await run(`reset role;set role authenticated;set request.jwt.claim.sub='${admin}';update site_settings set chapter2_committees_live=true, delegate_apps_open=true,secretariat_apps_open=false;reset role;reset request.jwt.claim.sub`);
  await run(migration);
  await run("set role anon");
  assert.equal((await db.query("select * from chapter2_competitions")).rows.length,1);
  await run(insert);
  await assert.rejects(run(insert.replace(id,randomUUID()).replace('fixture@','second@').replace('ABCD','ABCE')),e=>e.code==="P0001");
  const mail=async(op,p)=>(await db.query("select delegate_mail('fixture',$1,$2) as m",[op,JSON.stringify({id,ready:true,...p})])).rows[0].m;
  assert.equal((await mail('claim',{kind:'delegate'})).state,'sending');
  assert.equal((await mail('finish',{kind:'delegate',outcome:'sent'})).state,'sent');
  assert.equal((await mail('claim',{kind:'delegate'})).state,'duplicate');
  await assert.rejects(mail('decision',{kind:'allotment'}));
  await run(`reset role;set role authenticated;set request.jwt.claim.sub='${user}'`);
  assert.equal(await one("select * from delegate_registrations"),undefined);
  await assert.rejects(mail('decision',{kind:'allotment'}));
  await run(`set request.jwt.claim.sub='${admin}'`);
  const decide=async()=>mail("decision",{kind:"allotment",version:(await one("select updated_at::text as v from delegate_registrations")).v,status:"allotted",payment:"verified",portfolio:"Test seat",send:true});
  assert.equal((await decide()).portfolio,"Test seat");
  assert.equal((await mail('finish',{kind:'allotment',outcome:'sent'})).state,'sent');
  assert.equal((await decide()).state,'duplicate');
  assert.equal((await one("select * from site_settings")).updated_by,admin);
  assert.equal((await one("select * from site_settings")).secretariat_apps_open,false);
});

test("Registration checks team sizes, unique preferences and protected fields",()=>{
  const id=randomUUID(), second=randomUUID(), third=randomUUID();
  const contact={full_name:"Test Person",email:"Lead@example.org",phone_whatsapp:"+91 90000 00000"};
  const lead=registration.parse({...contact,format:"mun",institution:"College",city_state:"Delhi",
    primary_competition_id:id,preference_2_id:second,preference_3_id:third,
    experience_summary:"New participant",team_members:[],payment_reference:null});
  assert.equal(lead.email,"lead@example.org");
  for(const field of ["allotment_status","payment_status","registration_code"])
    assert(!registration.safeParse({...lead,[field]:"verified"}).success);
  const items=[id,second,third].map(id=>({id,status:"published",format:"mun",team_size_min:1,team_size_max:1}));
  assert.equal(checkEntry(lead,items),"");
  assert(checkEntry({...lead,preference_2_id:id},items));
  assert(checkEntry(lead,[...items.slice(0,2),{...items[2],status:"draft"}]));
  for(const format of ["bp_debate","moot_court"]){
    const team=[{...items[0],format,team_size_min:2,team_size_max:format==="bp_debate"?2:3}];
    const entry={...lead,format,preference_2_id:null,preference_3_id:null};
    assert(checkEntry(entry,team));
    assert(checkEntry({...entry,team_members:[lead]},team));
    const pair={...entry,team_members:[{...contact,email:"partner@example.org"}]};
    assert.equal(checkEntry(pair,team),"");
    const trio={...pair,team_members:[...pair.team_members,{...contact,email:"third@example.org"}]};
    assert.equal(checkEntry(trio,team)==="",format==="moot_court");
  }
});
