// Disposable PostgreSQL only. Emulate the two Supabase roles and auth.uid().
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
test("Sign-up, grants, RLS, committee scope and review transitions", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const id = (n) => "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const run = (q) => db.exec(q);
  const val = async (q) => Object.values((await db.query(q)).rows[0])[0];
  const act = (n) =>
    run(
      "reset role;set role authenticated; set request.jwt.claim.sub='" +
        id(n) +
        "';",
    );
  const deny = (q) =>
    assert.rejects(run(q), (e) => ["42501", "23505", "23514"].includes(e.code));
  await run(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key, email text,raw_user_meta_data jsonb,created_at timestamptz default now());
 create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
  await run(readFileSync("supabase/TNTS-setup.sql", "utf8"));
  await run(`insert into auth.users(id,email,raw_user_meta_data)
 select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,i||'@example.invalid',
 jsonb_build_object('full_name','Test '||i,'role','admin') from generate_series(1,1002) i`);
  assert.equal(
    await val("select count(*) from profiles where role='delegate'"),
    1002,
  );
  await run(`insert into committees (id,name,agenda,accepting) values
 ('${id(7)}','Test A','Test agenda',true), ('${id(8)}','Test B','Test agenda',false);
 update profiles set role='admin' where id='${id(3)}';
 update profiles set role='secretariat' where id in ('${id(4)}','${id(6)}');
 update profiles set role='executive_board', committee_id='${id(7)}' where id='${id(5)}';
 set role anon`);
  assert.equal(await val("select health_check()"), 1);
  await deny("select * from registrations");
  await deny("select export_signups()");
  await act(1);
  assert.equal(await val("select count(*) from profiles"), 1);
  await deny("update profiles set role='admin'");
  await deny("update profiles set email='other@example.invalid'");
  await deny("update profiles set committee_id=null");
  await deny("select export_signups()");
  await run("update profiles set full_name='Name changed'");
  const apply = `insert into registrations(institution,experience,first_choice,preference) values('School','First conference','${id(7)}','Test seat')`;
  await deny(apply.replace(id(7), id(8)));
  await deny(
    apply
      .replace("institution,", "user_id,institution,")
      .replace("values(", "values('" + id(2) + "',"),
  );
  await run(apply);
  await deny("update registrations set status='approved'");
  await deny("update registrations set portfolio='Mine'");
  await act(2);
  assert.equal(await val("select count(*) from registrations"), 0);
  await run(apply);
  await act(3);
  assert.equal(await val("select count(*) from registrations"), 2);
  await run(
    `update registrations set status='changes_requested', review_note='Revise preference' where user_id='${id(1)}'`,
  );
  await act(1);
  await run("update registrations set preference='New choice'");
  assert.equal(await val("select status from registrations"), "submitted");
  await act(3);
  await run("update registrations set status='approved'");
  const seat = `update registrations set status='allotted',allotted_committee='${id(7)}',portfolio='Seat A' where user_id='${id(1)}'`;
  await run(seat);
  await deny(seat.replace(id(1), id(2)).replace("Seat A", "  seAt    A "));
  await run(seat.replace(id(1), id(2)).replace(id(7), id(8)));
  const rows = await val("select export_signups()");
  assert.equal(rows.length, 1002);
  assert.equal(rows.filter((x) => x.portfolio).length, 2);
  await run(
    `insert into assignments(assignee,kind,department,title,instructions,due) values('${id(4)}','Task','Operations','Test','Test instructions',current_date)`,
  );
  await act(1);
  await run("update registrations set preference='Changed'");
  assert.equal(await val("select preference from registrations"), "New choice");
  assert.equal(await val("select count(*) from board_roster()"), 0);
  await act(5);
  assert.equal(await val("select count(*) from registrations"), 0);
  assert.equal(await val("select count(*) from board_roster()"), 1);
  await deny("select export_signups()");
  await act(4);
  await deny("update assignments set title='Override'");
  await run("update assignments set completed=true");
  assert.equal(await val("select completed from assignments"), true);
  assert.equal(await val("select count(*) from registrations"), 0);
  await act(6);
  assert.equal(await val("select count(*) from assignments"), 0);
  await run(
    "reset role;update profiles set role='delegate' where id='" + id(3) + "'",
  );
  await act(3);
  await deny("select export_signups()");
});
