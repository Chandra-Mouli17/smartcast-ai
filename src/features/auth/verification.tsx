"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, MessageSquareText, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { dashboard, signInPath, validatePin } from "@/lib/auth";
import type { Challenge } from "@/types/auth";
import { AuthForm, PinField, Restart, Screen, useTask } from "./controls";
import { useFlow, type Flow, type Phone } from "./flow";
import { useDemo } from "./session";

export function Verification() {
  const { flow } = useFlow();
  if (!flow?.challenge || !flow.phone) return <Restart />;
  return <CodeForm key={flow.challenge.id} flow={flow} challenge={flow.challenge} phone={flow.phone} />;
}

function CodeForm({flow, challenge, phone}: {flow: Flow; challenge: Challenge; phone: Phone}) {
  const copy = useCopy();
  const {go} = useFlow();
  const {service, setSession} = useDemo();
  const task = useTask();
  const [code, setCode] = useState("");
  const [clock, setClock] = useState(() => Date.now());
  const router = useRouter();
  const { purpose, professional } = flow;
  const recovery = purpose === "recovery";
  const doctorLogin = purpose === "doctor-login";
  const remaining = Math.max(0, Math.ceil((challenge.resendAt - clock) / 1000));
  const expired = clock >= challenge.expiresAt;
  useEffect(() => {
    if (expired) return;
    const timer = setInterval(() => setClock(Date.now()), 500);
    return () => clearInterval(timer);
  }, [expired]);

  function changeNumber() {
    if (doctorLogin) return go(null, signInPath("doctor"));
    const next = { purpose, phone, ...(professional && {professional}) };
    go(next, recovery ? signInPath("patient") : "/register?role=" + purpose);
  }

  async function verify() {
    if (!/^\d{6}$/.test(code)) throw new Error("Enter all six digits of the demo code.");
    const proof = await service.verify(challenge.id, code);
    if (doctorLogin) {
      const session = await service.doctorSignIn(proof);
      setSession(session);
      router.replace(dashboard(session.role));
    } else if (purpose === "doctor" && professional) {
      const session = await service.requestDoctorAccess(proof, professional);
      setSession(session);
      go({purpose, pending:true}, "/onboarding");
    } else go({ purpose, proof, phone }, "/setup-pin");
  }

  return <Screen title={copy("Verify your number")} icon={MessageSquareText}
    step={doctorLogin ? [2,2] : recovery ? [2,3] : [3,purpose === "doctor" ? 4 : 6]} back={changeNumber}
    subtitle={copy("Simulated OTP for {phone}. No SMS was sent.", { phone: phone.prefix + " ••••••" + phone.number.slice(-4) })}>
    <AuthForm task={task} action={verify} label={purpose === "doctor" ? copy("Verify and request review") : copy("Verify code")}>
      <p className="sample" role="status">{expired ? copy("This code has expired. Request a new code.") :
        <><Text id="authentication.demo_code" /> <strong>{challenge.demoCode}</strong> · <Text id="authentication.valid_for_2_minutes" /></>}</p>
      <label className="otp-field"><Text id="authentication.six_digit_code" />
        <span className="otp-slots">
          <input required aria-label={copy("Six-digit code")} type="text" autoComplete="off" inputMode="numeric"
            value={code} onChange={e => setCode(e.target.value.replace(/\D/g,"").slice(0,6))} />
        </span>
      </label>
    </AuthForm>
    <div className="auth-links">
      <button type="button" className="text-action" onClick={changeNumber} disabled={task.busy}><Text id="authentication.change_mobile_number" /></button>
      <button type="button" className="text-action" disabled={remaining > 0 || task.busy} onClick={() => task.run(async () => {
        go({...flow,challenge:await service.resend(challenge.id)});
      })}>{remaining ? copy("Resend in {seconds}s", { seconds: remaining }) : copy("Resend code")}</button>
    </div>
  </Screen>;
}

export function PinSetup() {
  const copy = useCopy();
  const {flow,go} = useFlow();
  const {service, setSession} = useDemo();
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const task = useTask();
  if (done) return <Screen title={copy("Demo PIN updated")} icon={CircleCheck} subtitle={copy("Use your new PIN until you refresh or reset this demo.")}>
    <Button onClick={() => go(null,signInPath("patient"))}><Text id="authentication.return_to_sign_in" /></Button>
  </Screen>;
  if (!flow?.proof || (flow.purpose !== "patient" && flow.purpose !== "recovery")) return <Restart />;
  const {purpose, phone, proof} = flow;
  const recovery = purpose === "recovery";
  async function save() {
    validatePin(pin,confirm);
    if (recovery) {
      await service.resetPin(proof,pin);
      setSession(null);
      setDone(true);
    } else go({...flow, purpose, pin}, "/onboarding");
    setPin("");
    setConfirm("");
  }
  return <Screen title={recovery ? copy("Reset your PIN") : copy("Create your PIN")} icon={KeyRound} step={recovery ? [3,3] : [4,6]}
    back={() => go({purpose,...(phone && {phone})},recovery ? signInPath("patient") : "/register?role=patient")}
    subtitle={copy("Choose four digits only for this demo. Never reuse a real PIN.")}>
    <AuthForm task={task} action={save} label={recovery ? copy("Reset PIN") : copy("Continue")}>
      <PinField label="New PIN" value={pin} change={setPin} />
      <PinField label="Confirm PIN" value={confirm} change={setConfirm} />
    </AuthForm>
  </Screen>;
}
