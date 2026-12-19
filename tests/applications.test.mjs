import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import {
  application,
  departments,
  travel,
  regions,
  draft,
  stageIssues,
  maskBirth,
} from "../lib/applications.ts";
import { toCsv } from "../lib/csv.ts";
import { committees } from "../src/data/committees.ts";

test("Edition I deck order, JSP expansion and agenda content", () => {
  assert.deepEqual(
    committees.map((c) => c.index),
    ["A♠", "K♥", "Q♦", "J♣", "10♠", "9♥", "8♦", "7♣"],
  );
  assert.equal(committees[6].name, "Joint Session of Parliament");
  assert.equal(committees[7].agenda, "Journalism, Caricature, Photography");
  assert.equal(new Set(committees.map((c) => c.agenda)).size, 8);
  for (const c of committees) {
    assert(c.brief && c.name && c.agenda && c.acronym);
    assert.equal(c.context.match(/[.?!](?: |$)/g)?.length, 2);
  }
});

test("Secretariat CSV exports all application fields and protects spreadsheet cells", () => {
  const csv = toCsv(
    [
      {
        pitch: "=1+1",
        phone: "+919000000000",
        experience: 'line 1\n"line 2"',
        status: "accepted",
        role: "must stay private",
      },
    ],
    true,
  );
  assert(
    csv.includes(
      '"id","full_name","email","phone","institution","class_year","primary_department","secondary_department","experience","portfolio_url","pitch","status","created_at","updated_at"\r\n',
    ),
  );
  assert(
    csv.includes(
      '"application_code","dob","gender","city","state","grade_year"',
    ),
  );
  assert(csv.includes('"declaration_accepted","standards_agreed"'));
  assert(csv.includes(`"'=1+1","accepted"`));
  assert(csv.includes(`"'+919000000000"`));
  assert(csv.includes('"line 1\n""line 2"""'));
  assert(!csv.includes("must stay private"));
});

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
test("Application validation, normalisation and allowed fields", () => {
  const result = application.parse({ ...input, status: "accepted" });
  assert.equal(result.phone, "+919000000000");
  assert.equal(result.email, "user@example.invalid");
  assert.equal(result.portfolio_url, null);
  assert(!("status" in result));
  assert(
    application.safeParse({
      ...input,
      portfolio_url: "https://www.linkedin.com/in/name",
    }).success,
  );
  for (const change of [
    { email: "incomplete" },
    { full_name: " " },
    { phone: "abcd" },
    { primary_department: input.secondary_department },
    { secondary_department: "other" },
    { why_join: "     " },
    { portfolio_url: "javascript:alert(1)" },
    { department_strengths: "<script>" },
    { dob: "02/29/2009" },
    { dob: "04/31/2007" },
    { dob: "13/01/2002" },
    { dob: "01/01/2099" },
    { gender: "" },
    { phone: "123456789" },
    { state: "Unknown" },
    { declaration_accepted: false },
    { standards_agreed: false },
    { was_referred: "Yes" },
    { state: "Goa", city: "Panaji" },
  ])
    assert(!application.safeParse({ ...input, ...change }).success);
});

test("Travel and referral branches clear hidden values and reject missing choices", () => {
  assert.equal(new Set(regions).size, 36);
  assert.equal(maskBirth("02292008"), "02/29/2008");
  assert.equal(application.parse(input).dob, "2008-02-29");
  for (const [state, city, away] of [
    ["Delhi (NCT)", "Other", false],
    ["Goa", "New DELHI", false],
    ["Goa", "Panaji", true],
  ]) {
    const d = {
      ...input,
      state,
      city,
      willing_to_travel: travel[0],
      referred_by: "Hidden",
    };
    assert.equal(
      application.parse(d).willing_to_travel,
      away ? travel[0] : null,
    );
    assert.equal(application.parse(d).referred_by, null);
    assert.equal(
      !!stageIssues({ ...d, willing_to_travel: "" }, 3).willing_to_travel,
      away,
    );
  }
  assert(Object.keys(stageIssues(draft, 0)).length === 5);
  assert(
    stageIssues({ ...input, primary_department: input.secondary_department }, 2)
      .secondary_department,
  );
});
test("Public submit only, duplicate protection, admin reviews, export and season pause", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const sql = (q) => db.exec(q),
    val = async (q) => Object.values((await db.query(q)).rows[0])[0];
  const fail = (q, code = "42501") =>
    assert.rejects(sql(q), (e) => e.code === code);
  const uid = (n) => "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const act = (n) =>
    sql(
      "reset role; set role authenticated;set request.jwt.claim.sub='" +
        uid(n) +
        "';",
    );
  await sql(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key, email text,raw_user_meta_data jsonb,created_at timestamptz default now());
 create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`);
  await sql(readFileSync("supabase/TNTS-setup.sql", "utf8"));
  await sql(
    readFileSync(
      "supabase/migrations/create_secretariat_applications.sql",
      "utf8",
    ),
  );
  await sql(`insert into auth.users(id,email,raw_user_meta_data) select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,i||'@example.invalid','{"full_name":"Testing"}' from generate_series(1,4) i;
 insert into committees(id,name,agenda,accepting)values('${uid(8)}','Test A','Test agenda',true);
 update profiles set role='admin' where id='${uid(4)}';
 update profiles set role='secretariat' where id='${uid(2)}';
 update profiles set role='executive_board',committee_id='${uid(8)}' where id='${uid(3)}';set role anon`);
  const table = "secretariat_applications";
  const original = `insert into ${table}(full_name,email,phone,institution,class_year,primary_department,secondary_department,experience,pitch)
 values('Test','original@example.invalid','+919000000000','School','X','Tech & Web','Design & Creative','First event','I want to help.')`;
  await sql(original);
  await sql("reset role");
  const upgrade = readFileSync(
    "supabase/migrations/upgrade_secretariat_applications.sql",
    "utf8",
  );
  await sql(upgrade);
  await sql(upgrade);
  assert.equal(await val("select pitch from " + table), "I want to help.");
  assert.equal(await val("select dob from " + table), null);
  await sql("set role anon");
  await fail(original);
  const payload = application.parse(input);
  const insert =
    "insert into " +
    table +
    "(" +
    Object.keys(payload).join(",") +
    ") values(" +
    Object.values(payload)
      .map((v) => (v == null ? "null" : "'" + v + "'"))
      .join(",") +
    ")";
  await sql(insert);
  await fail(insert.replace("user@", "USER@"), "23505");
  await fail(
    insert
      .replace("user@", "other@")
      .replace("Tech & Web", "Sponsorships & Finance"),
    "23514",
  );
  await fail(
    insert.replace("user@", "other@").replace("'true'", "'false'"),
    "23514",
  );
  await fail(
    insert
      .replace("user@", "other@")
      .replace("'New Delhi'", "'Panaji'")
      .replace("'Delhi (NCT)'", "'Goa'"),
    "23514",
  );
  await fail(
    insert.replace("user@", "other@").replace("'2008-02-29'", "null"),
    "23514",
  );
  await fail(
    insert
      .replace("user@", "other@")
      .replace("standards_agreed)", "standards_agreed,status)")
      .replace(/\)$/, " ,'accepted')"),
  );
  const read = "select count(*) from " + table,
    review = "update " + table + " set status='shortlisted'",
    del = "delete from " + table,
    exp = "select export_secretariat_applications()";
  for (const q of [read, review, del, exp]) await fail(q);
  for (const n of [1, 2, 3]) {
    await act(n);
    await sql(insert.replace("user@", n + "@"));
    await sql(review);
    await sql(del);
    assert.equal(await val(read), 0);
    await fail(exp);
  }
  await act(1);
  await fail(
    `insert into registrations(institution,experience,first_choice,preference)values('College','First conference','${uid(8)}','Test')`,
  );
  await act(4);
  assert.equal(await val(read + " where status='pending'"), 5);
  await sql(review);
  assert.equal(await val(read + " where status='shortlisted'"), 5);
  await fail("update " + table + " set full_name='Tamper'");
  const exported = await val(exp);
  assert.equal(exported.length, 5);
  assert.equal(new Set(exported.map((r) => r.application_code)).size, 5);
  assert(
    exported.every((r) => /^TNTS-27-[A-F0-9]{14}$/.test(r.application_code)),
  );
  assert.equal(exported.filter((r) => r.standards_agreed).length, 4);
  assert(toCsv(exported, true).includes("2008-02-29"));
  await sql(del);
  assert.equal(await val(read), 0);
});
