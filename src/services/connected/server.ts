import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { documentSamples } from "../../data/mock/medical-documents.ts";
import type { Assignment, Case, Command, Entry, Identity, Notice, Sources, Workspace } from "../../types/connected";
import { databaseReport } from "./report.ts";

const bucket = "smartcast-private";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireAccess(check: unknown): asserts check {
  if (!check) throw new Error("Denied");
}

function result<T>(response: { data: T; error: unknown }) {
  requireAccess(!response.error && response.data != null);
  return response.data;
}

function client(token?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  requireAccess(url && key && key.startsWith("sb_publishable_"));
  const endpoint = new URL(url);
  requireAccess(endpoint.protocol === "https:" && endpoint.hostname.endsWith(".supabase.co") &&
    url.replace(/\/$/,"") === endpoint.origin);
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: token ? { Authorization: "Bearer " + token } : {},
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) }),
    },
  });
}

async function identity(db: SupabaseClient, token: string) {
  const {data: {user}, error} = await db.auth.getUser(token);
  requireAccess(!error);
  requireAccess(user?.email_confirmed_at);
  const account = result(await db.rpc("sc_identity").single()) as Identity;
  requireAccess(account.id === user.id && account.authorized && account.status === "active");
  return account;
}

export async function login(command: Extract<Command,{op:"login"}>) {
  const { role, email, password, code } = command;
  requireAccess((role === "patient" || role === "doctor") && typeof email === "string" && email.length <= 254
    && typeof password === "string" && password.length > 0 && password.length <= 256);
  const db = client();
  const signed = await db.auth.signInWithPassword({email,password});
  let session = signed.data.session;
  requireAccess(!signed.error && session);
  if (role === "doctor") {
    requireAccess(typeof code === "string" && /^\d{6}$/.test(code));
    const factors = result(await db.auth.mfa.listFactors());
    requireAccess(factors.totp.length === 1);
    result(await db.auth.mfa.challengeAndVerify({factorId:factors.totp[0]!.id,code}));
    const verified = await db.auth.getSession();
    session = verified.data.session;
    requireAccess(!verified.error && session);
  }
  const account = await identity(db,session.access_token);
  requireAccess(account.role === role);
  const seconds = Math.min(1800, (session.expires_at ?? 0) - Math.ceil(Date.now()/1000));
  requireAccess(seconds > 0);
  return { token: session.access_token, seconds };
}

export async function logout(token: string) {
  const {error} = await client().auth.admin.signOut(token,"local");
  requireAccess(!error);
}

async function rosterFor(db: SupabaseClient, actor: Identity): Promise<Assignment[]> {
  if (actor.role === "patient") return [{ patient:actor.id, name:actor.name, permissions:[] }];
  const links = result(await db.from("sc_assignments").select("patient,permissions").eq("doctor",actor.id));
  const accounts = result(await db.from("sc_accounts").select("id,name").eq("role","patient").order("name"));
  return accounts.flatMap(account => {
    const link = links.find(row => row.patient === account.id);
    return link ? [{ ...link, name:account.name }] : [];
  });
}

async function workspace(db: SupabaseClient, actor: Identity, roster: Assignment[], selection: Assignment | null): Promise<Workspace> {
  const state: Workspace = { identity:actor,roster,selection,records:[],cases:[],notices:[] };
  if (!selection) return state;
  const [records,cases,notices] = await Promise.all([
    db.from("sc_records").select("*").eq("patient",selection.patient).order("created_at",{ascending:false}),
    db.from("sc_cases").select("*").eq("patient",selection.patient).order("created_at",{ascending:false}),
    db.from("sc_notices").select("id,case_id,state,read_at,revision,created_at").eq("recipient",actor.id)
      .order("created_at",{ascending:false}),
  ]);
  state.records = result(records) as Entry[];
  state.cases = result(cases) as Case[];
  state.notices = (result(notices) as Notice[]).filter(row => state.cases.some(item => item.id === row.case_id));
  return state;
}

async function document(db: SupabaseClient, actor: Identity, command: Extract<Command,{op:"document"}>) {
  const {id,patient,sample,title,upload} = command;
  requireAccess(uuid.test(id) && Object.hasOwn(documentSamples,sample) && typeof upload === "boolean");
  const file = documentSamples[sample];
  const original = await readFile(join(process.cwd(),"public",file.path));
  requireAccess(original.length === file.bytes);
  const path = [patient,id,sample].join("/");
  const storage = db.storage.from(bucket);
  const mime = { PDF:"application/pdf", JPEG:"image/jpeg", PNG:"image/png" }[file.format];
  if (upload) {
    requireAccess(actor.role === "patient" && typeof title === "string" && title.trim().length > 0 && title.length <= 120);
    const {error} = await db.from("sc_records").insert({id,patient,kind:"document",title:sample,body:title.trim()});
    // A retry may find the same immutable metadata after an interrupted upload.
    requireAccess(!error || error.code === "23505");
  }
  const verify = async () => {
    const row = result(await db.from("sc_records").select("title,body").eq("patient",patient)
      .eq("kind","document").eq("id",id).single());
    requireAccess(row.title === sample && (!upload || row.body === title.trim()));
  };
  await verify();
  if (upload) {
    const { error } = await storage.upload(path,original,{contentType:mime,upsert:false});
    if (!error) return {saved:true};
  }
  const blob = result(await storage.download(path));
  requireAccess(blob.size === file.bytes && original.equals(Buffer.from(await blob.arrayBuffer())));
  await verify();
  return upload ? {saved:true} : new Response(original, {headers:{
    "Content-Type":mime, "Content-Disposition":'attachment; filename="'+file.filename+'"',
    "Cache-Control":"private, no-store", "Content-Security-Policy":"sandbox",
  }});
}

export async function execute(token: string, command: Exclude<Command,{op:"login"|"logout"}>) {
  const db = client(token);
  const actor = await identity(db,token);
  const roster = await rosterFor(db,actor);
  const selection = command.patient === undefined ? roster[0] : roster.find(row => row.patient === command.patient);
  if (command.op === "load") {
    requireAccess(selection || command.patient === undefined);
    return workspace(db,actor,roster,selection ?? null);
  }
  requireAccess(selection && selection.patient === command.patient);
  const patient = selection.patient;
  const doctor = actor.role === "doctor";
  const allowed = (scope:string) => !doctor || selection.permissions.includes(scope);
  switch (command.op) {
    case "save": {
      const {kind, title, body, previous, value, diastolic, pain, draft, observed_at} = command.record;
      requireAccess(kind && (doctor ? ["treatment","note"] : ["details","history","diary","vitals"]).includes(kind));
      requireAccess(allowed(kind === "note" ? "notes" : kind));
      requireAccess(typeof title === "string" && typeof body === "string" && (!previous || uuid.test(previous)));
      const {error} = await db.from("sc_records").insert({patient,kind,title,body,previous,value,diastolic,pain,draft,observed_at});
      requireAccess(!error);
      break;
    }
    case "change": {
      const {action,id,revision,body,slot} = command;
      requireAccess(typeof action === "string" && (!id || uuid.test(id)));
      if (id) {
        const item = result(await db.from("sc_cases").select("kind,revision").eq("id",id).eq("patient",patient).single());
        requireAccess((item.revision === revision || action === "read") && allowed(item.kind));
      } else {
        requireAccess(doctor ? ["confirm","receive"].includes(action) && allowed(action === "receive" ? "alerts" : "appointments") : action === "request");
      }
      result(await db.rpc("sc_change",{target:patient,action,expected:revision ?? 0,item:id ?? null,message:body ?? null,slot:slot ?? null}));
      break;
    }
    case "document":
      requireAccess(allowed("records"));
      return document(db,actor,command);
    case "report": {
      requireAccess(doctor && allowed("reports") && typeof command.exporting === "boolean" && (!command.exporting || allowed("export")));
      const data = result(await db.rpc("sc_report",{target:patient,exporting:command.exporting})) as Sources;
      return databaseReport(data,patient,actor,new Date());
    }
    default: throw new Error("Denied");
  }
  return workspace(db,actor,roster,selection);
}
