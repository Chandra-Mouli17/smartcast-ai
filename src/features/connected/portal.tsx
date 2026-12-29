"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ThemeMenu } from "@/components/layout/theme-menu";
import { LanguageMenu } from "@/components/ui/language-selector";
import { Text, useCopy } from "@/components/ui/language-provider";
import { Button, Card, ErrorState, IconButton, Input, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { signInPath } from "@/lib/auth";
import { load, send } from "@/services/connected/client";
import type { Role } from "@/types/auth";
import type { Command, Workspace } from "@/types/connected";
import { Wallet, type Module } from "./wallet";
import { Cases, Notices } from "./cases";
import { Reports } from "./reports";
import "../portal/clinical-review.css";
import "../portal/clinical-reports.css";
import "./portal.css";

function SignIn({role, busy, login}: {role:Role; busy:boolean; login:(command:Command)=>void}) {
  const copy = useCopy();
  return <Card className="auth-card connected-login">
    <div className="auth-title">
      <ShieldCheck className="portal-icon" aria-hidden="true" />
      <h2><Text id="connected.signInHeading" /></h2>
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      login({op:"login",role,email:String(fields.get("email")),password:String(fields.get("password")),
        code:String(fields.get("code") ?? "")});
      event.currentTarget.reset();
    }}>
      <fieldset disabled={busy}>
        <Input label="Email" type="email" name="email" autoComplete="username" required maxLength={254} />
        <Input label="Password" type="password" name="password" autoComplete="current-password" required maxLength={256} />
        {role === "doctor" && <Input name="code" label="Authenticator code" inputMode="numeric" autoComplete="one-time-code"
          pattern="[0-9]{6}" maxLength={6} required />}
        <Button type="submit">{busy ? <Spinner /> : copy("Sign In")}</Button>
      </fieldset>
    </form>
    <Link className="text-action" href={signInPath(role)}><Text id="connected.demo" /></Link>
  </Card>;
}

export function ConnectedPortal({role}: {role:Role}) {
  const copy = useCopy();
  const [state,setState] = useState<Workspace | null>(null);
  const [busy,setBusy] = useState(true);
  const [error,setError] = useState("");
  const [module,setModule] = useState<Module>("overview");
  const doctor = role === "doctor";
  const selected = state?.selection;
  const patient = selected?.patient;
  const unread = state?.notices.filter(item => !item.read_at).length ?? 0;
  const sessionId = state?.identity.id;

  useEffect(() => {
    let active = true;
    load().then(data => {
      if (active && data.identity.role === role) setState(data);
    }).catch(() => undefined).finally(() => { if (active) setBusy(false); });
    const clear = () => { setState(null); setModule("overview"); };
    window.addEventListener("pagehide",clear);
    return () => { active = false; window.removeEventListener("pagehide",clear); };
  },[role]);

  useEffect(() => {
    if (!sessionId) return;
    const timer = window.setTimeout(() => {
      setState(null);
      setModule("overview");
    }, 30 * 60 * 1000);
    return () => window.clearTimeout(timer);
  },[sessionId]);

  async function run(task:()=>Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await task(); }
    catch {
      setError(state ? "Check your access and try again." : "Check your sign-in details and try again.");
      if (state) {
        const refreshed = await load(patient).catch(() => null);
        setState(refreshed?.identity.id === state.identity.id ? refreshed : null);
        if (!refreshed || refreshed.identity.id !== state.identity.id) setModule("overview");
      }
    } finally { setBusy(false); }
  }

  async function refresh(id = patient) {
    const data = await load(id);
    if (data.identity.role !== role || state && state.identity.id !== data.identity.id) throw new Error();
    setState(data);
  }

  function open(next:Module) {
    setModule(next);
    setError("");
    requestAnimationFrame(() => document.getElementById("module-title")?.focus());
  }

  const save = (command:Command) => run(async () => {
    await send(command);
    await refresh();
  });
  const allowed = (scope:string) => !doctor || selected?.permissions.includes(scope) === true;
  const context = {state:state!,patient:patient!,doctor,busy,save,run,allowed,open,module};

  return <div className="auth-frame portal-frame connected">
    <a className="skip" href="#main-content"><Text id="common.skip_to_main_content" /></a>
    <header>
      <Brand />
      <div className="portal-tools">
        <StatusBadge tone="info"><Text id="connected.connected" /></StatusBadge>
        {state && <IconButton label={copy("Notifications") + " (" + unread + ")"} disabled={busy}
          onClick={() => open("notifications")}><Bell aria-hidden="true" />{unread > 0 && unread}</IconButton>}
        <LanguageMenu /><ThemeMenu />
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>
      <div className="portal-actions justify-between">
        <h1>{copy(doctor ? "Doctor Portal" : "Patient Portal")}</h1>
        {state && <div className="portal-actions">
          <Button variant="outline" disabled={busy} onClick={() => run(() => refresh())}>Refresh</Button>
          <Button variant="outline" disabled={busy} onClick={() => run(async () => {
            setState(null);
            setModule("overview");
            await send({op:"logout"});
          })}>Sign out</Button>
        </div>}
      </div>
      <p className="muted"><Text id="monitoring.fictional_demo_use_sample_information_only" /></p>
      {error && <ErrorState>{copy(error)}</ErrorState>}
      {!state ? busy ? <Spinner /> : <SignIn role={role} busy={busy} login={command => run(async () => {
        await send(command);
        await refresh();
        open("overview");
      })} /> : <>
        <Card className="portal-card">
          <h2>{state.identity.name}</h2>
          {doctor && <div className="grid gap-3">
            <p>{copy("Assigned patients")} · {state.roster.length}</p>
            {selected && <Select label="Select patient" value={patient} disabled={busy} onChange={event => {
              const id = event.target.value;
              void run(async () => { await refresh(id); open("overview"); });
            }}>{state.roster.map(item => <option key={item.patient} value={item.patient}>{item.name}</option>)}</Select>}
          </div>}
          {selected && <nav className="portal-actions" aria-label={copy(doctor ? "Doctor" : "Patient")}>
            <Button disabled={busy} variant={module === "overview" ? "primary" : "outline"}
              onClick={() => open("overview")}>{copy(doctor ? "Doctor dashboard" : "Smart Wallet")}</Button>
            {allowed("appointments") && <Button disabled={busy} variant="outline" onClick={() => open("appointments")}>Appointments</Button>}
            {allowed("alerts") && <Button disabled={busy} variant="outline" onClick={() => open("alerts")}>Alerts</Button>}
            {doctor && allowed("reports") && <Button disabled={busy} variant="outline" onClick={() => open("reports")}>Reports</Button>}
          </nav>}
        </Card>
        {selected ? <section className="clinical-review" key={patient + module} aria-busy={busy}>
          {module === "notifications" ? <Notices {...context} /> :
            module === "appointments" || module === "alerts" ? <Cases {...context} /> :
            module === "reports" ? <Reports {...context} /> : <Wallet {...context} />}
        </section> : <Card>{copy("No assigned patients")}</Card>}
      </>}
    </main>
  </div>;
}
