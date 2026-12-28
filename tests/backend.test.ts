import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";

const db = new PGlite();
const patient = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";
const doctor = "10000000-0000-4000-8000-000000000003";
const pending = "10000000-0000-4000-8000-000000000004";
const migrations = new URL("../supabase/migrations/", import.meta.url);

before(async () => {
  // PostgreSQL executes the real migrations. Only the hosted Auth and Storage interfaces are fixtures.
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create table auth.sessions(id uuid primary key,user_id uuid,aal text,not_after timestamptz);
    create table auth.mfa_factors(user_id uuid,status text,factor_type text);
    create function auth.jwt() returns jsonb language sql stable as $$
      select current_setting('request.jwt.claims')::jsonb
    $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    grant usage on schema auth to authenticated,anon;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text, name text, primary key(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated,anon;
    grant select,insert,update,delete on storage.objects to authenticated,anon;
  `);
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  }
  await db.exec(`
    insert into auth.users values ('${patient}'),('${other}'),('${doctor}'),('${pending}');
    insert into auth.mfa_factors values ('${doctor}','verified','totp'),('${pending}','verified','totp');
    insert into sc_accounts(id,name,role,status,registration,verified_at) values
      ('${patient}','Ari Sample','patient','active',null,null),
      ('${other}','Second Sample','patient','active',null,null),
      ('${doctor}','Dr Mira Sample','doctor','active','DEMO-104',now()),
      ('${pending}','Pending Sample','doctor','pending',null,null);
    insert into sc_assignments values ('${doctor}','${patient}',true,
      '{medical,diary,records,treatment,notes,appointments,alerts,reports,export}'),
      ('${pending}','${patient}',true,'{medical}');
  `);
});

test("storage requires visible document metadata and exact patient path", async () => {
  await as(patient);
  const result = await db.query<{id:string}>("insert into sc_records(patient,kind,title,body) values(auth.uid(),'document','lab','Sample') returning id");
  const name = patient + "/" + result.rows[0]!.id + "/lab";
  const upload = (key:string) => db.query("insert into storage.objects values('smartcast-private',$1)",[key]);
  await assert.rejects(upload(name + "/extra"));
  await upload(name);
  await as(other);
  assert.deepEqual((await db.query("select name from storage.objects")).rows,[]);
  await as(doctor);
  assert.deepEqual((await db.query("select name from storage.objects")).rows,[{name}]);
  await db.exec("reset role; update sc_assignments set permissions='{medical,notes,reports}'");
  await as(doctor);
  assert.deepEqual((await db.query("select name from storage.objects")).rows,[]);
  await db.exec("reset role; update sc_assignments set permissions='{medical,diary,records,treatment,notes,appointments,alerts,reports,export}'");
});
test("reports exclude drafts and apply section and export grants at each read", async () => {
  await as(doctor);
  await db.exec(`insert into sc_records(patient,kind,body,draft) values
    ('${patient}','note','Confidential draft',true),('${patient}','note','Final note',false),
    ('${patient}','treatment','Plan',false) on conflict do nothing;`);
  const report = (exporting:boolean) => db.query("select sc_report($1,$2)",[patient,exporting]);
  await db.exec("reset role; update sc_assignments set permissions='{notes,reports}'");
  await as(doctor);
  const content = JSON.stringify((await report(false)).rows);
  assert.match(content,/Final note/);
  assert.doesNotMatch(content,/Confidential draft|Plan/);
  await assert.rejects(report(true));
  await as(patient);
  await assert.rejects(report(false));
  await db.exec("reset role; update sc_assignments set active=false");
  await as(doctor);
  await assert.rejects(report(false));
});

async function change(action:string, item:string|null = null, revision=0, target=patient) {
  const slot = action === "request" || action === "confirm" ? "2099-01-01T12:00:00Z" : null;
  const result = await db.query<{id:string}>("select sc_change($1,$2,$3,$4,'Fictional exercise',$5) as id",
    [target,action,revision,item,slot]);
  return result.rows[0]!.id;
}
test("appointment requests, conflicts, stale revisions and recipient checks", async () => {
  await as(patient);
  const first = await change("request");
  const second = await change("request");
  await assert.rejects(change("confirm",first,1));
  await assert.rejects(change("read",first,1));
  await as(doctor);
  await change("read",first,1);
  await change("confirm",first,1);
  await assert.rejects(change("confirm",second,1));
  await assert.rejects(change("decline",first,1));
  await as(other);
  assert.deepEqual(await ids("sc_notices"),[]);
  await assert.rejects(change("cancel",first,2));
  await as(patient);
  await change("read",first,2);
  assert.equal((await db.query<{state:string}>("select state from sc_cases where id=$1",[first])).rows[0]?.state,"confirmed");
});
test("alert lifecycle is independent of notification reads and checks current assignment", async () => {
  await as(doctor);
  const alert = await change("receive");
  await assert.rejects(change("resolve",alert,1));
  await as(patient);
  await change("read",alert,1);
  await assert.rejects(change("acknowledge",alert,1));
  await as(doctor);
  await change("acknowledge",alert,1);
  await change("review",alert,2);
  await change("escalate",alert,3);
  await db.exec("reset role; update sc_assignments set active=false");
  await as(doctor);
  assert.deepEqual(await ids("sc_cases"),[]);
  await assert.rejects(change("resolve",alert,4));
  await db.exec("reset role; update sc_assignments set active=true");
  await as(doctor);
  await change("resolve",alert,4);
});

test("wallet isolation, omissions and immutable clinician revisions", async () => {
  await as(patient,"aal1");
  await db.exec(`
    insert into sc_records(patient,kind,title,body) values
      (auth.uid(),'details','Ari Sample','Example Clinic'),
      (auth.uid(),'history','allergies','Fictional history'),
      (auth.uid(),'diary','','Observation without a score');
    insert into sc_records(patient,kind,title,value) values (auth.uid(),'vitals','height',170);
  `);
  assert.equal((await db.query<{pain:number|null}>("select pain from sc_records where kind='diary'")).rows[0]?.pain,null);
  await assert.rejects(db.query("insert into sc_records(patient,kind,body) values(auth.uid(),'note','spoof')"));
  await assert.rejects(db.query("insert into sc_records(patient,kind,body) values($1,'history','spoof')",[other]));
  await assert.rejects(db.query("update sc_records set body='spoof'"));
  await as(other);
  assert.deepEqual(await ids("sc_records"),[]);
  await as(doctor);
  assert.equal((await ids("sc_records")).length,4);
  await db.exec(`insert into sc_records(patient,kind,body,draft) values
    ('${patient}','note','Draft',true),('${patient}','treatment','Plan one',false);
    insert into sc_records(patient,kind,body,previous)
      select patient,kind,'Plan two',id from sc_records where kind='treatment';`);
  await assert.rejects(db.query("insert into sc_records(patient,kind,body,previous) select patient,kind,'Stale',id from sc_records where body='Plan one'"));
  await assert.rejects(db.query("insert into sc_records(patient,kind,body) values($1,'note','Unauthorised')",[other]));
  await as(patient);
  assert.equal((await ids("sc_records")).length,6);
  await assert.rejects(db.query("delete from sc_records"));
});
after(() => db.close());
beforeEach(async () => {
  await db.exec(`reset role;
    truncate sc_notices,sc_cases,sc_records,storage.objects;
    update sc_assignments set active=true,permissions='{medical,diary,records,treatment,notes,appointments,alerts,reports,export}'
      where doctor='${doctor}';`);
});

async function as(id: string, aal = "aal2") {
  const session = crypto.randomUUID();
  await db.exec(`reset role; insert into auth.sessions values ('${session}','${id}','${aal}',null);
    set role authenticated; set request.jwt.claims = '{"sub":"${id}","session_id":"${session}","aal":"${aal}","user_metadata":{"role":"doctor"}}';`);
}
async function ids(table: string) {
  const {rows} = await db.query<{id:string}>("select id from " + table + " order by id");
  return rows.map(row => row.id);
}
test("identity, verification and assignments are operator-controlled", async () => {
  await db.exec("set role anon");
  await assert.rejects(db.query("select * from sc_accounts"));
  await assert.rejects(db.query("select * from sc_identity()"));
  await as(patient, "aal1");
  assert.deepEqual(await ids("sc_accounts"), [patient]);
  await assert.rejects(db.query("update sc_accounts set role='doctor'"));
  await assert.rejects(db.query("insert into sc_assignments values (auth.uid(),auth.uid(),true,'{}')"));
  await as(pending);
  assert.deepEqual(await ids("sc_accounts"), []);
  await as(doctor,"aal1");
  assert.deepEqual(await ids("sc_accounts"), []);
  await as(doctor);
  assert.deepEqual(await ids("sc_accounts"), [patient,doctor]);
  await assert.rejects(db.query("update sc_assignments set active=true"));
});

test("removed sessions, expired sessions and removed factors fail closed", async () => {
  await as(doctor);
  await db.exec("reset role; delete from auth.sessions; set role authenticated");
  assert.deepEqual(await ids("sc_accounts"),[]);
  await as(patient);
  await db.exec("reset role; update auth.sessions set not_after=now(); set role authenticated");
  assert.deepEqual(await ids("sc_accounts"),[]);
  await as(doctor);
  await db.exec("reset role; update auth.mfa_factors set status='unverified'; set role authenticated");
  assert.deepEqual(await ids("sc_accounts"),[]);
  await db.exec("reset role; update auth.mfa_factors set status='verified'");
});
