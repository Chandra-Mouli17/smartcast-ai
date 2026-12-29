"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Clock3, Radio, UserRound } from "lucide-react";
import { Alert, Button, Input, Spinner } from "@/components/ui/primitives";
import { dashboard, validatePatient } from "@/lib/auth";
import { samples } from "@/data/mock/accounts";
import type { PatientProfile } from "@/types/auth";
import { AuthForm, Restart, Screen, useTask } from "./controls";
import { useFlow } from "./flow";
import { useDemo } from "./session";

export function Onboarding() {
  const copy = useCopy();
  const {flow, go} = useFlow();
  const router = useRouter();
  if (flow?.purpose === "doctor" && flow.pending) {
    return <Screen title={copy("Review requested")} icon={Clock3} step={[4,4]}>
      <Alert><Text id="authentication.pending_simulated_verification_request" /></Alert>
      <p><Text id="authentication.this_demo_does_not_verify_professional_credentials_no_request_was_sent_to_a_real_reviewer" /></p>
      <Button onClick={() => router.replace(dashboard("doctor"))}><Text id="authentication.open_doctor_demo" /></Button>
    </Screen>;
  }
  if (flow?.purpose !== "patient" || !flow.pin || !flow.proof || !flow.phone) return <Restart />;
  const {purpose, proof, phone, pin, profile} = flow;
  if (!profile) return <Profile back={() => go({purpose,proof,phone},"/setup-pin")}
    submit={details => go({...flow, profile:details})} />;
  return <PairDevice profile={profile} proof={proof} pin={pin} back={() => go({purpose,proof,phone,pin})} />;
}

function Profile({back,submit}: {back: () => void; submit: (profile: PatientProfile) => void}) {
  const copy = useCopy();
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [emergency, setEmergency] = useState("");
  const task = useTask();
  return <Screen title={copy("Sample patient profile")} icon={UserRound} step={[5,6]} back={back}
    subtitle={copy("Use a fictional name and age. Leave out real personal or medical information.")}>
    <AuthForm task={task} label={copy("Continue")} action={async () => {
      const profile = {name:name.trim(), age:Number(age), emergency:emergency.trim()};
      validatePatient(profile);
      submit(profile);
    }}>
      <button type="button" className="text-action" onClick={() => {
        setName(samples.profile.name);
        setAge(String(samples.profile.age));
        setEmergency("");
      }}><Text id="authentication.fill_sample_profile" /></button>
      <Input label={copy("Name")} required autoComplete="off" value={name} maxLength={80} onChange={e => setName(e.target.value)} />
      <Input label={copy("Age in years")} inputMode="numeric" required autoComplete="off" value={age} maxLength={3}
        onChange={e => setAge(e.target.value.replace(/\D/g,""))} />
      <Input label={copy("Emergency contact (optional)")} autoComplete="off" type="tel" value={emergency} onChange={e => setEmergency(e.target.value)} />
    </AuthForm>
  </Screen>;
}

function PairDevice({profile,proof,pin,back}: {profile: PatientProfile; proof: string; pin: string; back: () => void}) {
  const copy = useCopy();
  const {service, setSession} = useDemo();
  const [code, setCode] = useState("");
  const [device, setDevice] = useState<string | null>(null);
  const task = useTask();
  const router = useRouter();
  function finish() {
    void task.run(async () => {
      const session = await service.registerPatient(proof, pin, profile, device);
      setSession(session);
      router.replace(dashboard(session.role));
    });
  }
  return <Screen title={device ? copy("Device paired") : copy("Pair your SmartCast AI device")} icon={device ? CircleCheck : Radio} step={[6,6]}
    back={back} subtitle={copy("Simulated pairing only. No nearby devices are scanned.")}>
    {device ? <>
      <Alert tone="positive">{copy("Simulated pairing with {device}.", { device })}</Alert>
      <Button disabled={task.busy} onClick={finish}><Text id="authentication.open_patient_dashboard" /></Button>
    </> : <>
      <div className="sample"><Text id="authentication.device_code" /> <strong>{samples.device}</strong>
        <button className="text-action" type="button" onClick={() => setCode(samples.device)}><Text id="authentication.fill_example" /></button>
      </div>
      <form onSubmit={event => {
        event.preventDefault();
        void task.run(async () => setDevice(await service.pair(proof,code)), 1050);
      }}>
        <fieldset disabled={task.busy}>
          <Input label={copy("Device identification code")} autoComplete="off" value={code} maxLength={32}
            onChange={event => setCode(event.target.value)} />
          {task.busy && <progress aria-label={copy("Pairing progress")} />}
          <Button type="submit">{task.busy ? <Spinner label={copy("Connecting…")} /> : task.error ? copy("Retry pairing") : copy("Pair device")}</Button>
        </fieldset>
      </form>
      <button type="button" className="text-action" onClick={finish} disabled={task.busy}><Text id="authentication.skip_for_now" /></button>
    </>}
    {task.error && <Alert tone="danger">{task.error}</Alert>}
  </Screen>;
}
