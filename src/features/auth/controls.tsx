"use client";

import { Text, useCopy, Label } from "@/components/ui/language-provider";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Info, type LucideIcon } from "lucide-react";
import { Alert, Button, Card, IconButton, Input, Select, Spinner } from "@/components/ui/primitives";
import { countries } from "@/lib/auth";
import type { Phone } from "./flow";

export function Screen({ title, icon: Icon, children, step, back, subtitle }: {
  title: string; icon: LucideIcon; children: ReactNode;
  step?: [number, number]; back?: () => void; subtitle?: string;
}) {
  const copy = useCopy();
  return <Card className="auth-card">
    {step && <div className="step-row">
      {back && <button className="text-action" type="button" onClick={back}><ArrowLeft aria-hidden="true" /><Text id="common.back" /></button>}
      <span>{copy("Step {current} of {total}", { current:step[0], total:step[1] })}</span>
      <progress aria-label={copy("Setup progress")} value={step[0]} max={step[1]} />
    </div>}
    <div className="auth-title">
      <span className="tile green"><Icon aria-hidden="true" /></span>
      <h1>{copy(title)}</h1>
      {subtitle && <p className="muted">{subtitle}</p>}
    </div>
    {children}
  </Card>;
}

export function Restart() {
  const copy = useCopy();
  return <Screen icon={Info} title={copy("Start a new demo")} subtitle={copy("No active setup was found. Refreshing clears this demo’s temporary details.")}>
    <Link className="btn primary" href="/register"><Text id="authentication.register_a_patient" /></Link>
    <Link className="btn outline" href="/login"><Text id="landing.choose_your_portal" /></Link>
  </Screen>;
}

// Keep feedback visible during local simulations and cancel late UI transitions on exit.
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  useEffect(() => () => { active.current = false; }, []);
  async function run(action: () => Promise<void>, delay = 300) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError("");
    try {
      await new Promise(resolve => setTimeout(resolve, delay));
      if (active.current) await action();
    } catch (reason) {
      if (active.current) setError(reason instanceof Error ? reason.message : "Try the demo again.");
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function AuthForm({ children, action, label, pending = "Checking…", task }: {
  children: ReactNode; action: () => Promise<void>; label: string; pending?: string; task: ReturnType<typeof useTask>;
}) {
  return <form noValidate autoComplete="off" onSubmit={event => {
    event.preventDefault();
    void task.run(action);
  }}>
    <fieldset disabled={task.busy}>
      {children}
      {task.error && <Alert tone="danger"><Label source={task.error} /></Alert>}
      <Button type="submit">{task.busy ? <Spinner label={pending} /> : <><Label source={label} /><ArrowRight aria-hidden="true" /></>}</Button>
    </fieldset>
  </form>;
}

export function PinField({ label, value, change }: {label: string; value: string; change: (value: string) => void}) {
  const copy = useCopy();
  const [shown, show] = useState(false);
  return <div className="pin-field">
    <Input label={label} type={shown ? "text" : "password"} inputMode="numeric" autoComplete="off"
      placeholder={copy("4 digits")} required maxLength={4} value={value}
      onChange={event => change(event.target.value.replace(/\D/g,""))} />
    <IconButton label={copy((shown ? "Hide " : "Show ") + label)} aria-pressed={shown} onClick={() => show(!shown)}>
      {shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
    </IconButton>
  </div>;
}

export function PhoneFields({ phone, change }: {phone: Phone; change: (next: Phone) => void}) {
  const copy = useCopy();
  return <div className="phone-fields">
    <Select label={copy("Country")} value={phone.prefix} onChange={e => change({...phone, prefix:e.target.value})}>
      {countries.map(({code, name}) => <option key={code} value={code}><Label source={name} /> {code}</option>)}
    </Select>
    <Input label={copy("Mobile number")} inputMode="tel" autoComplete="off" type="tel" required placeholder={copy("Sample number")}
      value={phone.number} onChange={e => change({...phone, number:e.target.value})} />
  </div>;
}
