"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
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
      <span><Text id="common.demo" /> <strong>+91 {number}</strong></span>
      {pin && <span><Text id="authentication.default_pin" /> <strong>{pin}</strong></span>}
    </span>
    <button type="button" className="text-action" onClick={fill}><Text id="authentication.fill_example" /></button>
  </div>;
}

export function Login({ role, connected = false }: {role: Role | null; connected?: boolean}) {
  const copy = useCopy();
  const { flow, go } = useFlow();
  const { service, setSession } = useDemo();
  const [phone, setPhone] = useState({ prefix: "+91", number: "" });
  const [pin, setPin] = useState("");
  const task = useTask();
  const router = useRouter();

  if (!role) return <Screen icon={UsersRound} title={copy("Choose your portal")} subtitle={copy("Select an account type to try the sign-in demo.")}>
    <PortalLinks />
    <Link className="text-action" href="/"><Text id="authentication.back_to_smartcast_ai" /></Link>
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
  return <Screen icon={doctor ? Stethoscope : UserRound} title={doctor ? copy("Doctor Portal") : copy("Patient Portal")}
    subtitle={doctor ? copy("Clinical demo sign-in for approved accounts. Use the displayed sample code. Professional verification is simulated.") : copy("Sign in with a sample mobile number and PIN.")}>
    {connected && <Link className="btn outline" href={`/${role}/records`} prefetch={false}>
      <Text id="connected.portal" />
    </Link>}
    <AuthForm task={task} label={doctor ? copy("Get demo code") : copy("Sign in")} action={login}>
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
        }}><Text id="authentication.forgot_pin" /></button>
      </>}
    </AuthForm>
    <p className="auth-inline">{doctor ? copy("Need clinical access?") : copy("New here?")}{" "}
      <Link className="text-action" href={"/register?role=" + role} onClick={() => go(null)}>
        {doctor ? copy("Request doctor access") : copy("Register as a patient")}
      </Link></p>
    <div className="auth-links">
      <Link className="text-action" href={signInPath(doctor ? "patient" : "doctor")} onClick={() => go(null)}>
        {copy(doctor ? "Switch to patient" : "Switch to doctor")}
      </Link>
      {doctor ? <Link className="text-action" href={dashboard(role)}><Text id="authentication.explore_doctor_demo" /></Link>
        : <ExploreLink className="text-action"><Text id="authentication.explore_patient_demo" /></ExploreLink>}
    </div>
  </Screen>;
}

function PhoneStep({purpose}: {purpose: Exclude<Purpose, "doctor-login">}) {
  const copy = useCopy();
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
  return <Screen icon={PhoneCall} title={recovery ? copy("Forgot PIN?") : copy("Your mobile number")}
    subtitle={recovery ? copy("Verify the phone number of your demo patient account.") : copy("Use a fictional number to try phone verification.")}
    step={recovery ? [1,3] : purpose === "doctor" ? [2,4] : [2,6]} back={() => go(null)}>
    <AuthForm task={task} action={send} label={copy("Get demo code")}>
      <SampleNumber number={sample} fill={() => setPhone({prefix:"+91",number:sample})} />
      <PhoneFields phone={phone} change={setPhone} />
    </AuthForm>
    <button className="text-action" type="button" onClick={() => go(null, signInPath(purpose === "doctor" ? "doctor" : "patient"))}>
      <Text id="authentication.return_to_sign_in" />
    </button>
  </Screen>;
}

function ProfessionalDetails() {
  const copy = useCopy();
  const {go} = useFlow();
  const task = useTask();
  const [details, setDetails] = useState({name:"", registration:"", clinic:"", speciality:""});
  const labels = {name:"Name", registration:"Professional registration number", clinic:"Hospital or clinic", speciality:"Specialisation"};
  return <Screen icon={Stethoscope} title={copy("Doctor access request")} step={[1,4]} back={() => go(null, signInPath("doctor"))}
    subtitle={copy("Submit fictional details for a simulated review. A request remains pending and does not grant clinical access.")}>
    <AuthForm task={task} label={copy("Continue")} action={async () => {
      validateDoctor(details);
      go({purpose:"doctor", professional:details});
    }}>
      <button className="text-action" type="button" onClick={() => setDetails(samples.professional)}><Text id="authentication.fill_sample_profile" /></button>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(key =>
        <Input required autoComplete="off" key={key} label={labels[key]} maxLength={80} value={details[key]}
          onChange={e => setDetails({...details,[key]:e.target.value})} />)}
    </AuthForm>
  </Screen>;
}

export function Registration({role}: {role: Role}) {
  const copy = useCopy();
  const {flow, go} = useFlow();
  if (flow?.purpose === role) return <PhoneStep purpose={role} />;
  if (role === "doctor") return <ProfessionalDetails />;
  return <Screen title={copy("Choose your language")} icon={Languages} step={[1,6]} back={() => go(null,signInPath("patient"))}>
    <LanguageSelector />
    <Button onClick={() => go({purpose:"patient"})}><Text id="common.continue" /></Button>
  </Screen>;
}
