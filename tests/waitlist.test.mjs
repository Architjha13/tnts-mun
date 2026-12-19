import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { waitlistEntry } from "../lib/waitlist.ts";
import { toCsv } from "../lib/csv.ts";

test("Waitlist trims, validates and never accepts server-only fields", () => {
  const form = {
    full_name: " Test Participant ",
    email: " HELLO@example.INVALID ",
    whatsapp_number: "+91 90000-00000",
    role: "admin",
    created_at: "2001",
  };
  const clean = waitlistEntry.parse(form);
  assert.deepEqual(clean, {
    full_name: "Test Participant",
    email: "hello@example.invalid",
    whatsapp_number: "+919000000000",
  });
  for (const phone of ["", undefined])
    assert.equal(
      waitlistEntry.parse({ ...form, whatsapp_number: phone }).whatsapp_number,
      null,
    );
  for (const change of [
    { full_name: " " },
    { full_name: "<iframe>" },
    { email: "a" },
    { whatsapp_number: "text" },
    { whatsapp_number: "123" },
  ])
    assert(!waitlistEntry.safeParse({ ...form, ...change }).success);
});
test("Waitlist public insert, admin-only reads, searches, export and deletes", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const run = (q) => db.exec(q),
    value = async (q) => Object.values((await db.query(q)).rows[0])[0];
  const deny = (q, code = "42501") =>
    assert.rejects(run(q), (e) => e.code === code);
  const id = "50000000-0000-4000-8000-000000000001";
  await run(
    "create role anon; create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,created_at timestamptz default now()); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;",
  );
  for (const path of [
    "TNTS-setup.sql",
    "migrations/create_secretariat_applications.sql",
    "migrations/create_waitlist.sql",
  ])
    await run(readFileSync("supabase/" + path, "utf8"));
  await run(
    "insert into auth.users(id,email,raw_user_meta_data)values('" +
      id +
      "','a@example.invalid','{\"full_name\":\"Test Admin\"}');set role anon",
  );
  const insert =
    "insert into waitlist(full_name,email) values(' Test Name ','One@example.invalid')";
  await run(insert);
  await deny(
    insert.replace("One@", " one@").replace("invalid'", "invalid '"),
    "23505",
  );
  await deny(insert.replace("One@", "bad"), "23514");
  await deny(
    "insert into waitlist(full_name,email,created_at) values ('Bad time','b@example.invalid',now())",
  );
  const page = "select waitlist_page('',1)",
    get = "select count(*) from waitlist",
    dump = "select export_waitlist()",
    del = "delete from waitlist",
    change = "update waitlist set full_name='Forged'";
  for (const q of [page, get, dump, del, change]) await deny(q);
  await run(
    "reset role; set role authenticated;set request.jwt.claim.sub='" +
      id +
      "';",
  );
  await run(
    "insert into waitlist(full_name,email) select 'Name', i||'@example.invalid' from generate_series(1,1001) i",
  );
  await run(del);
  assert.equal(await value(get), 0);
  for (const q of [page, dump, change]) await deny(q);
  await run(
    "reset role; update profiles set role='admin' where id='" +
      id +
      "'; set role authenticated;",
  );
  await deny(change);
  const result = await value(page);
  assert.equal(result.total, 1002);
  assert.equal(result.rows.length, 25);
  assert.equal((await value("select waitlist_page('one@',1)")).matches, 1);
  assert.equal((await value("select waitlist_page('TEST NAME',1)")).matches, 1);
  assert.equal((await value("select waitlist_page('%',1)")).matches, 0);
  assert.equal((await value("select waitlist_page('',41)")).rows.length, 2);
  const rows = await value(dump);
  assert.equal(rows.length, 1002);
  assert.equal(rows[0].email, "one@example.invalid");
  const csv = toCsv(rows, "waitlist");
  assert.equal(csv.split("\r\n").length, 1004);
  assert(
    csv.startsWith(
      '\uFEFF"id","full_name","email","whatsapp_number","created_at"',
    ),
  );
  await run(del);
  assert.equal(await value(get), 0);
});
