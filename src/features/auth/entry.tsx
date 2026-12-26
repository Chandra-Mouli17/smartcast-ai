"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages, PhoneCall, Stethoscope, UserRound, UsersRound } from "lucide-react";
import { Button, Input } from "@/components/ui/primitives";
import { LanguageSelector } from "@/components/ui/language-selector";
import { PortalLinks } from "@/features/landing/portal-links";
import { ExploreLink } from "@/features/device/demo";
import { samples } from "@/data/mock/accounts";
import { dashboard, phoneNumber, signInPath, validateDoctor, validatePin } from "@/lib/auth";
import type { Purpose, Role } from "@/types/auth";
import { AuthForm, PhoneFields, PinField, Screen, useTask } from "./controls";
import { useFlow } from "./flow";
import { useDemo } from "./session";

function SampleNumber({ number, fill, pin }: {number: string; fill: () => void; pin?: string}) {
  return <div className="sample">
    <span className="sample-login">
      <span>Demo <strong>+91 {number}</strong></span>
      {pin && <span>Default PIN <strong>{pin}</strong></span>}
    </span>
    <button type="button" className="text-action" onClick={fill}>Fill example</button>
  </div>;
}

export function Login({ role }: {role: Role | null}) {
  const { flow, go } = useFlow();
  const { service, setSession } = useDemo();
  const [phone, setPhone] = useState({ prefix: "+91", number: "" });
  const [pin, setPin] = useState("");
  const task = useTask();
  const router = useRouter();

  if (!role) return <Screen icon={UsersRound} title="Choose your portal" subtitle="Select an account type to try the sign-in demo.">
    <PortalLinks />
    <Link className="text-action" href="/">Back to SmartCast AI</Link>
  </Screen>;

  if (role === "patient" && flow?.purpose === "recovery") return <PhoneStep purpose="recovery" />;
  const doctor = role === "doctor";
  const example = doctor ? samples.doctor : samples.patient;
  async function login() {
    const number = phoneNumber(phone.prefix, phone.number);
    if (doctor) {
      const challenge = await service.requestCode(number, "doctor-login");
      go({ purpose:"doctor-login", phone, challenge }, "/verify-otp");
    } else {
      validatePin(pin);
      const session = await service.signIn(number, pin);
      setPin("");
      setSession(session);
      router.replace(dashboard(session.role));
    }
  }
  return <Screen icon={doctor ? Stethoscope : UserRound} title={doctor ? "Doctor Portal" : "Patient Portal"}
    subtitle={doctor ? "Clinical demo sign-in for approved accounts. Use the displayed sample code. Professional verification is simulated." : "Sign in with a sample mobile number and PIN."}>
    <AuthForm task={task} label={doctor ? "Get demo code" : "Sign in"} action={login}>
      <SampleNumber number={example} pin={doctor ? "" : samples.pin} fill={() => {
        setPhone({prefix:"+91",number:example});
        if (!doctor) setPin(samples.pin);
      }} />
      <PhoneFields phone={phone} change={setPhone} />
      {!doctor && <>
        <PinField label="PIN" value={pin} change={setPin} />
        <button type="button" className="text-action forgot" onClick={() => {
          setPin("");
          go({purpose:"recovery", phone});
        }}>Forgot PIN?</button>
      </>}
    </AuthForm>
    <p className="auth-inline">{doctor ? "Need clinical access?" : "New here?"}{" "}
      <Link className="text-action" href={"/register?role=" + role} onClick={() => go(null)}>
        {doctor ? "Request doctor access" : "Register as a patient"}
      </Link></p>
    <div className="auth-links">
      <Link className="text-action" href={signInPath(doctor ? "patient" : "doctor")} onClick={() => go(null)}>
        Switch to {doctor ? "patient" : "doctor"}
      </Link>
      {doctor ? <Link className="text-action" href={dashboard(role)}>Explore doctor demo</Link>
        : <ExploreLink className="text-action">Explore patient demo</ExploreLink>}
    </div>
  </Screen>;
}

function PhoneStep({purpose}: {purpose: Exclude<Purpose, "doctor-login">}) {
  const {flow, go} = useFlow();
  const {service} = useDemo();
  const [phone, setPhone] = useState(flow?.phone ?? {prefix:"+91",number:""});
  const task = useTask();
  const recovery = purpose === "recovery";
  const sample = recovery ? samples.patient : purpose === "doctor" ? samples.newDoctor : samples.newPatient;
  async function send() {
    const challenge = await service.requestCode(phoneNumber(phone.prefix,phone.number), purpose);
    go({ ...flow, purpose, phone, challenge }, "/verify-otp");
  }
  return <Screen icon={PhoneCall} title={recovery ? "Forgot PIN?" : "Your mobile number"}
    subtitle={recovery ? "Verify the phone number of your demo patient account." : "Use a fictional number to try phone verification."}
    step={recovery ? [1,3] : purpose === "doctor" ? [2,4] : [2,6]} back={() => go(null)}>
    <AuthForm task={task} action={send} label="Get demo code">
      <SampleNumber number={sample} fill={() => setPhone({prefix:"+91",number:sample})} />
      <PhoneFields phone={phone} change={setPhone} />
    </AuthForm>
    <button className="text-action" type="button" onClick={() => go(null, signInPath(purpose === "doctor" ? "doctor" : "patient"))}>
      Return to sign in
    </button>
  </Screen>;
}

function ProfessionalDetails() {
  const {go} = useFlow();
  const task = useTask();
  const [details, setDetails] = useState({name:"", registration:"", clinic:"", speciality:""});
  const labels = {name:"Name", registration:"Professional registration number", clinic:"Hospital or clinic", speciality:"Specialisation"};
  return <Screen icon={Stethoscope} title="Doctor access request" step={[1,4]} back={() => go(null, signInPath("doctor"))}
    subtitle="Submit fictional details for a simulated review. A request remains pending and does not grant clinical access.">
    <AuthForm task={task} label="Continue" action={async () => {
      validateDoctor(details);
      go({purpose:"doctor", professional:details});
    }}>
      <button className="text-action" type="button" onClick={() => setDetails(samples.professional)}>Fill sample profile</button>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(key =>
        <Input required autoComplete="off" key={key} label={labels[key]} maxLength={80} value={details[key]}
          onChange={e => setDetails({...details,[key]:e.target.value})} />)}
    </AuthForm>
  </Screen>;
}

export function Registration({role}: {role: Role}) {
  const {flow, go} = useFlow();
  if (flow?.purpose === role) return <PhoneStep purpose={role} />;
  if (role === "doctor") return <ProfessionalDetails />;
  return <Screen title="Choose your language" icon={Languages} step={[1,6]} back={() => go(null,signInPath("patient"))}>
    <LanguageSelector />
    <Button onClick={() => go({purpose:"patient"})}>Continue</Button>
  </Screen>;
}
