import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

test("Recovery privileges, limits, expiry, retries and single use", async t => {
  const db=new PGlite();
  t.after(()=>db.close());
  const run=q=>db.exec(q);
  await run("create role service_role bypassrls;create role anon; create role authenticated;create schema auth;create table auth.users(id uuid primary key,deleted_at timestamptz,is_sso_user boolean default false,email_confirmed_at timestamptz,last_sign_in_at timestamptz,email text,raw_user_meta_data jsonb,created_at timestamptz default now()); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;",);
  for(const path of ["TNTS-setup","migrations/create_secretariat_applications","migrations/create_waitlist",
    "migrations/upgrade_secretariat_applications","migrations/security_hardening_and_emails","migrations/security_hardening_and_emails"])
    await run(readFileSync("supabase/"+path+".sql","utf8"));

  const sql=readFileSync("supabase/migrations/password_reset_otp.sql","utf8");
  await run(sql);await run(sql);
  const uid=randomUUID(),email="test@example.org",admin=randomUUID();
  await run(`insert into auth.users(id,email,raw_user_meta_data) values ('${uid}','${email}','{"full_name":"Test Person"}'),('${admin}','admin@example.org','{"full_name":"Admin Person"}');
    update profiles set role='admin' where id='${admin}';
    insert into admin_audit_logs(admin_id,action) values('${admin}','test')`);
  const step=async(op,p={})=>(await db.query("select recovery_step($1,$2) as v",[op,JSON.stringify({email,uid,ip:"local",fingerprint:"abc",...p})])).rows[0].v;
  const lookup="select get_auth_user_id_by_email(' TEST@EXAMPLE.ORG ') as id";
  for(const role of ["anon","authenticated"]){
    await run("reset role;set role "+role);
    for(const q of [lookup,"select * from password_reset_otps","insert into admin_audit_logs(action) values('test')"])await assert.rejects(run(q),e=>e.code==="42501");
    await assert.rejects(step("read"));
  }
  await run(`set request.jwt.claim.sub='${uid}'`);
  assert.equal((await db.query("select * from admin_audit_logs")).rows.length,0);
  await run(`set request.jwt.claim.sub='${admin}'`);
  assert.equal((await db.query("select * from admin_audit_logs")).rows.length,1);
  await run("reset role;set role service_role");
  assert.equal((await db.query(lookup)).rows[0].id,uid);
  for(let i=0;i<4;i++)assert.equal(await step("request"),i===3?"limited":"ok");
  for(let i=0;i<31;i++)assert.equal(await step("verify"),i===30?"limited":"ok");
  const issue=()=>step("issue",{salt:"x".repeat(32),hash:"f".repeat(64)});
  await issue();const first=await step("read");await issue();
  assert.equal(await step("consume",first),"invalid");
  const active=await step("read");
  for(let i=1;i<=5;i++)assert.equal(await step("miss",active),i===5?"locked":"invalid");
  assert.equal(await step("consume",active),"locked");
  await issue();const fresh=await step("read");
  const results=await Promise.all([step("consume",fresh),step("consume",fresh)]);
  assert.equal(results.filter(x=>x.uid===uid).length,1);
  await issue();await run("update password_reset_otps set expires_at=now()");
  assert.equal(await step("read"),"invalid");
  await issue();await step("cancel");assert.equal(await step("read"),"invalid");
});
