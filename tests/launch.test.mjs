import { application, departments } from "../lib/applications.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { toCsv } from "../lib/csv.ts";

test("Chapter II gates, preview boundaries, capacity and duplicate-safe mail", async t => {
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
  await run(`reset role;set role anon;set request.headers='{"x-tnts-intake":"fixture"}'`);
  assert.equal(await one("select * from chapter2_competitions"),undefined);
  const insert=`insert into delegate_registrations(id,registration_code,full_name,email,phone_whatsapp,institution,city_state,format,primary_competition_id,experience_summary)
   values('${id}','TNTS-DEL-0123456789ABCD','Test Delegate','fixture@example.invalid','919000000001','Test school','Delhi','mun','${campaign}','First time')`;
  await assert.rejects(run(insert));
  await run("reset role;set role authenticated;update site_settings set chapter2_committees_live=true, delegate_apps_open=true,secretariat_apps_open=false;reset role");
  await run(migration);
  await run("set role anon");
  assert.equal((await db.query("select * from chapter2_competitions")).rows.length,1);
  await run(insert);
  await assert.rejects(run(insert.replace(id,randomUUID()).replace('fixture@','second@').replace('ABCD','ABCE')),e=>e.code==="P0001");
  const mail=async(op,p)=>(await db.query("select delegate_mail('fixture',$1,$2) as m",[op,JSON.stringify({id,ready:true,...p})])).rows[0].m;
  assert.equal((await mail('claim',{kind:'delegate'})).state,'sending');
  assert.equal((await mail('finish',{kind:'delegate',outcome:'sent'})).state,'sent');
  assert.equal((await mail('claim',{kind:'delegate'})).state,'duplicate');
  await run("reset role;set role authenticated");
  const decide=async()=>mail("decision",{kind:"allotment",version:(await one("select updated_at::text as v from delegate_registrations")).v,status:"allotted",payment:"verified",portfolio:"Test seat",send:true});
  assert.equal((await decide()).portfolio,"Test seat");
  assert.equal((await mail('finish',{kind:'allotment',outcome:'sent'})).state,'sent');
  assert.equal((await decide()).state,'duplicate');
  assert.equal((await one("select * from site_settings")).updated_by,admin);
  assert.equal((await one("select * from site_settings")).secretariat_apps_open,false);
});
