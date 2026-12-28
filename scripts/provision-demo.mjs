// Run only in the operator's own terminal. The Supabase admin credential stays in this process.
import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { createClient } from "@supabase/supabase-js";
import { samples } from "../src/data/mock/accounts.ts";

const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
const ref = url.hostname.split(".")[0];
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const options = {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const email = { patient:"ari.sample@smartcast.example", doctor:"mira.sample@smartcast.example" };

function cli(name) {
  const command = "npx --yes supabase@3.8.0 " + name;
  const shell = process.platform === "win32" ? "cmd.exe" : "/bin/sh";
  const args = process.platform === "win32" ? ["/d","/s","/c",'"'+command+'"'] : ["-c",command];
  return JSON.parse(execFileSync(shell,args,{encoding:"utf8",stdio:["ignore","pipe","pipe"],windowsVerbatimArguments:true}));
}

function requireData({data,error}) {
  if (error || !data) throw new Error("Provisioning failed");
  return data;
}

async function prompt(label) {
  process.stdout.write(label + " ");
  const input = createInterface({input:process.stdin,terminal:true,output:new Writable({
    write(_chunk,_encoding,done) { done(); },
  })});
  try { return await input.question(""); }
  finally { input.close(); process.stdout.write("\n"); }
}

async function provision() {
  if (!process.stdin.isTTY || !process.stdout.isTTY || !/^[a-z]{20}$/.test(ref)
    || url.origin !== "https://" + ref + ".supabase.co") throw new Error();
  const project = cli("projects list -o json").projects.find(p => p.ref === ref);
  if (project?.name !== "SmartCast-AI" || project.region !== "ap-south-1") throw new Error();
  const keys = cli("projects api-keys --reveal --remote=" + ref + " -o json");
  const secret = keys.find(key => key.type === "secret")?.api_key;
  if (!keys.some(key => key.type === "publishable" && key.api_key === publishable)
    || !secret?.startsWith("sb_secret_")) throw new Error();
  const admin = createClient(url.origin, secret, options);
  const existing = requireData(await admin.auth.admin.listUsers()).users;
  const accounts = {};
  for (const role of ["patient","doctor"]) {
    const address = email[role];
    const password = await prompt("Choose or re-enter the fictional " + role + " password (16+ characters, hidden)");
    if (password.length < 16) throw new Error();
    if (!existing.some(user => user.email === address)) {
      requireData(await admin.auth.admin.createUser({email:address,password,email_confirm:true}));
    }
    const userClient = createClient(url.origin,publishable,options);
    const {user} = requireData(await userClient.auth.signInWithPassword({email:address,password}));
    accounts[role] = user.id;
    if (role === "doctor") {
      const factors = requireData(await userClient.auth.mfa.listFactors());
      let factor = factors.totp[0];
      if (!factor) {
        const enrollment = requireData(await userClient.auth.mfa.enroll({factorType:"totp",issuer:"SmartCast AI"}));
        console.log("Add this one-time setup key to your authenticator as a time-based account. Keep it private.");
        console.log(enrollment.totp.secret);
        factor = enrollment;
      }
      const code = await prompt("Enter the six-digit authenticator code (hidden)");
      requireData(await userClient.auth.mfa.challengeAndVerify({factorId:factor.id,code}));
    }
    await userClient.auth.signOut();
  }
  const {patient,doctor} = accounts;
  if (![patient,doctor].every(id => /^[0-9a-f-]{36}$/.test(id))) throw new Error();
  // Only the operator's CLI session can grant roles. Preserve suspensions and revocations.
  const sql = `begin;
    insert into public.sc_accounts(id,name,role,status,registration,verified_at) values
    ('${patient}','${samples.profile.name}','patient','active',null,null),
    ('${doctor}','${samples.professional.name}','doctor','active','${samples.professional.registration}',now())
    on conflict do nothing;
    insert into public.sc_assignments(patient,doctor,active,permissions)
    select p.id,d.id,true,array['medical','diary','records','treatment','notes','appointments','alerts','reports','export']
    from public.sc_accounts p,public.sc_accounts d
    where p.id='${patient}' and p.role='patient' and p.status='active'
      and d.id='${doctor}' and d.role='doctor' and d.status='active'
    on conflict do nothing;
    commit;`;
  cli('db query --remote='+ref+' --yes "'+sql.replace(/\s+/g," ")+'"');
  const check = `select a.active and d.status='active' and p.status='active' as ready from public.sc_assignments a
    join public.sc_accounts p on p.id=a.patient join public.sc_accounts d on d.id=a.doctor
    where a.patient='${patient}' and a.doctor='${doctor}'`;
  const result = cli('db query --remote='+ref+' --read-only "'+check.replace(/\s+/g," ")+'"');
  if (!result.rows[0]?.ready) throw new Error();
  console.log("Fictional accounts ready.",email);
}

provision().catch(() => {
  console.error("Setup stopped. Check the local configuration, CLI authorization, passwords and authenticator code.");
  process.exitCode = 1;
});
