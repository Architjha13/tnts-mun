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
