import { application, departments } from "../lib/applications.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

test("Verified roster binding, department isolation, task permissions, cooldown and revocation", async t => {
  const db=new PGlite();
  t.after(()=>db.close());
  const run=q=>db.exec(q);
  await run("create role anon; create role authenticated;create schema auth;create table auth.users(id uuid primary key,email_confirmed_at timestamptz,last_sign_in_at timestamptz,email text,raw_user_meta_data jsonb,created_at timestamptz default now()); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;",);
  for(const path of ["TNTS-setup","migrations/create_secretariat_applications","migrations/create_waitlist",
    "migrations/upgrade_secretariat_applications","migrations/security_hardening_and_emails","migrations/security_hardening_and_emails"])
    await run(readFileSync("supabase/"+path+".sql","utf8"));
  await run(readFileSync("supabase/migrations/chapter2_launch_control.sql","utf8"));
  const migration=readFileSync("supabase/migrations/secretariat_hq_and_tasks.sql","utf8");
  await run(migration);
  const [admin,user,other,peer,guest]=Array.from({length:5},()=>randomUUID());
  const rows=async q=>(await db.query(q)).rows;
  const one=async q=>(await rows(q))[0];
  const login=id=>run(`reset role;set role authenticated;set request.jwt.claim.sub='${id}'`);
  const add=(id,email,confirmed=true)=>run(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
    ('${id}','${email}@example.org',${confirmed?'now()':'null'},'{"full_name":"Test Staff"}')`);
  await add(admin,"admin");await add(other,"other");await add(peer,"peer");await add(guest,"guest");
  await run(`update profiles set role='admin' where id='${admin}';
    insert into tnts_private.mail_config(digest) values(sha256(convert_to('fixture','UTF8')));
    set role anon`);
  for(const table of ['secretariat_roster','secretariat_tasks','hq_notices'])await assert.rejects(rows("select * from "+table));
  await login(admin);
  await run(`insert into secretariat_roster(email,full_name,department,designation) values
    ('lead@example.org','Lead Person','Media','Head'),('other@example.org','Other Person','Ops','Head'),
    ('peer@example.org','Peer Person','Media','Member'),('admin@example.org','Test Admin','Ops','Admin');
    insert into hq_notices(title,body,department) values('All','News','ALL'),('Media','Updates','Media'),('Ops','News','Ops');
    insert into secretariat_tasks(title,description,department,assignee_roster_id)
      select full_name,'Test task',department,id from secretariat_roster;
    insert into secretariat_tasks(title,description,department) values('Shared','Team task','Media'),('Ops','Other','Ops');`);
  await run(`set request.headers='{"x-tnts-intake":"fixture"}'`);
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

  const competition=randomUUID();
  await run(`insert into waitlist(id,full_name,email) values ('${randomUUID()}','Test Student','test@example.invalid');
    insert into chapter2_competitions(id,name,short_code,format,slug,status) values('${competition}','Test Event','TE','mun','test-event','published');
    insert into delegate_registrations(registration_code,full_name,email,phone_whatsapp,institution,city_state,format,primary_competition_id,experience_summary)
     values('TNTS-DEL-0123456789ABCD','Test Delegate','fixture@example.invalid','919000000001','Test school','Delhi','mun','${competition}','First time')`);
  const campaign={campaign:randomUUID(),subject:"Test",body:"Test release",expected:1};
  await db.query("select mail_dispatch('fixture','create',$1)",[JSON.stringify(campaign)]);
  await run(`set request.headers='{}'`);
  const privateTables=['secretariat_applications','delegate_registrations','waitlist','waitlist_broadcasts','waitlist_broadcast_logs'];
  for(const table of privateTables)assert.equal((await rows("select * from "+table)).length,1,table);
  const task=(await one("select id from secretariat_tasks where title='Lead Person'")).id;
  const claim=kind=>one(`select hq_claim('fixture','${task}','${kind}') as job`);
  const shared=await one("select id from secretariat_tasks where title='Shared'");
  assert.equal((await one(`select hq_claim('fixture','${shared.id}','assignment') as job`)).job.recipients.length,2);
  assert.equal((await claim("assignment")).job.recipients.length,1);
  assert.equal((await claim("reminder")).job.state,"cooldown");
  assert.equal((await one(`select role from profiles where id='${admin}'`)).role,"admin");
  await run("reset role");await add(user,"Lead",false);
  await login(user);
  assert.equal((await one("select role from profiles")).role,"delegate");
  for(const table of ['secretariat_roster','secretariat_tasks','hq_notices'])assert.equal((await rows("select * from "+table)).length,0);
  await run(`reset role;update auth.users set email_confirmed_at=now() where id='${user}'`);
  await run(migration);
  await login(user);
  assert.equal((await one("select role from profiles")).role,"secretariat");
  assert.equal((await rows("select * from secretariat_roster")).length,1);
  assert.equal((await rows("select * from hq_notices")).length,2);
  assert.deepEqual((await rows("select title from secretariat_tasks order by title")).map(r=>r.title),["Lead Person","Shared"]);
  await assert.rejects(run("update profiles set role='admin'"));
  await assert.rejects(claim("reminder"));
  for(const rpc of ['export_waitlist','export_secretariat_applications','export_signups','mail_overview'])
    await assert.rejects(rows("select "+rpc+"()"));
  for(const table of privateTables){
    assert.equal((await rows("select * from "+table)).length,0);
    assert.equal((await one(`select count(*)::int n from pg_policies where schemaname='public' and tablename='${table}' and cmd in ('ALL','SELECT') and qual not like '%is_admin%'`)).n,0);
  }
  for(const q of ["update site_settings set delegate_apps_open=true","update secretariat_roster set designation='Boss'","delete from secretariat_tasks","update hq_notices set pinned=true"])
    assert.equal((await rows(q+" returning id")).length,0);
  const change=expr=>run(`update secretariat_tasks set ${expr} where id='${task}'`);
  for(const expr of ["status='completed'","status='in_progress',priority='urgent'","status='in_progress',admin_feedback='ok'","status='in_progress',due_at=now()","status='in_review',deliverable_url='javascript:alert(1)'"]) await assert.rejects(change(expr));
  await change("status='in_progress'");
  await change("status='in_review',deliverable_url='https://example.org/file',member_note='Done'");
  await login(admin);await change("status='in_progress',admin_feedback='Revise'");
  await login(user);await change("status='in_review'");
  await login(admin);await change("status='completed'");
  await login(user);await change("status='in_progress'");
  assert.equal((await one(`select status from secretariat_tasks where id='${task}'`)).status,"completed");
  await login(admin);await run(`update secretariat_roster set active=false where user_id='${user}'`);
  await login(user);assert.equal((await one("select role from profiles")).role,"delegate");
  assert.equal((await rows("select * from secretariat_tasks")).length,0);
  await run(`reset role;update auth.users set last_sign_in_at=now() where id='${user}';
    update auth.users set email='changed@example.org' where id='${peer}'`);
  assert.equal((await rows("select * from profiles where role='secretariat'")).length,1);
});

import { submission, deliverable, taskAction, rosterAction } from "../lib/hq.ts";
import { letter } from "../src/lib/letters.ts";

test("HQ validates links, status, privilege fields and task input",()=>{
  const data={id:randomUUID(),version:new Date().toISOString(),status:"in_review",deliverable_url:"https://example.org/docs?q=2",member_note:null};
  assert(submission.safeParse(data).success);
  for(const url of ["javascript:alert(1)","data:text/html,bad","//example.org","https://test@test.org","https://bad host","https://a:99999/"])
    assert(!deliverable.safeParse(url).success);
  assert(deliverable.safeParse("http://example.org/").success);
  assert(!submission.safeParse({...data,status:"completed"}).success);
  assert(!submission.safeParse({...data,priority:"urgent"}).success);
  assert(!taskAction.safeParse({action:"remind",id:data.id,email:"other@example.org"}).success);
  assert(!rosterAction.safeParse({action:"grant",role:"admin"}).success);
});
test("Internal alerts escape content and link only to HQ",()=>{
  const job={name:"Test <person>",subject:"Task & Co",body:"<img>",code:"TSK-001",priority:"normal",due:new Date().toISOString()};
  for(const kind of ["assignment","access","reminder"]){
    const result=letter(kind,job,"","");
    assert(!result.html.includes("<person>")&&!result.html.includes("<img>"));
    assert(!result.headers&&!result.html.includes("Unsubscribe"));
    assert.equal(result.html.match(/href=/g).length,1);
    assert(result.text.includes("https://tnts-mun.vercel.app/hq"));
    if(kind!=="access")assert(result.text.includes("TSK-001")&&result.subject.startsWith("[TNTS HQ]"));
  }
});
