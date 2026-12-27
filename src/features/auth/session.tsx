"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/primitives";
import { samplePatientReference } from "@/data/mock/accounts";
import { signInPath } from "@/lib/auth";
import { createMockAuth } from "@/services/mock-auth";
import { createSymptomDiaryService } from "@/services/symptom-diary";
import { createMedicalRecordService } from "@/services/medical-records";
import { createMedicalProfileService } from "@/services/medical-profile";
import { createTelemetryProvider } from "@/services/telemetry-stream";
import { createAppointments } from "@/services/appointments";
import type { PortalSession } from "@/types/portal-access";
import type { AuthService, Session } from "@/types/auth";
import type { DeviceMode } from "@/types/telemetry";
import { DeviceDemo } from "@/features/device/demo";

function createScope(session: Session | null, access: PortalSession | null = null, active = () => true) {
  const patient = session?.role === "patient" ? session : null;
  const includeFixtures = session === null || patient?.identity.reference === samplePatientReference;
  const source = createTelemetryProvider({
    fixed: typeof window !== "undefined" && new URLSearchParams(window.location.search).get("simulation") === "fixed",
  });
  if (patient && !patient.paired) source.setMode("unpaired");
  return {
    appointments: createAppointments(access, { active, preview: session === null }),
    medicalProfile: createMedicalProfileService(patient?.identity),
    medicalRecords: createMedicalRecordService({ includeFixtures, patientId: patient?.identity.reference ?? samplePatientReference }),
    symptomDiary: createSymptomDiaryService({ includeFixtures }),
    source,
  };
}

type DemoContext = Omit<ReturnType<typeof createScope>, "source"> & {
  service: AuthService;
  session: Session | null;
  access: PortalSession | null;
  sessionExpired: boolean;
  setSession: (value: Session | null) => void;
  reset: () => void;
};
const Demo = createContext<DemoContext | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [service, setService] = useState(() => createMockAuth());
  const [scope, setScope] = useState(() => createScope(null));
  const [session, updateSession] = useState<Session | null>(null);
  const active = useRef<Session | null>(null);
  const [expired, setExpired] = useState(false);
  const [scenario, setScenario] = useState<DeviceMode | null>(null);
  const access = service.resolveSession(session);
  const { source, ...patientServices } = scope;

  function setSession(next: Session | null) {
    if (next && !service.resolveSession(next)) throw new Error("Start a new demo sign-in.");
    if (!next) service.revokeSession();
    active.current = next;
    updateSession(next);
    setScope(next ? createScope(next, service.resolveSession(next), () => active.current === next && !!service.resolveSession(next)) : createScope(null));
    setExpired(false);
    setScenario(null);
  }

  function reset() {
    setSession(null);
    setService(createMockAuth());
  }

  useEffect(() => {
    if (!session) return;
    function expire() {
      if (active.current !== session || service.resolveSession(session)) return;
      service.revokeSession();
      active.current = null;
      updateSession(null);
      setScope(createScope(null));
      setScenario(null);
      setExpired(true);
    }
    const timer = setTimeout(expire, access ? Math.max(0, access.expiresAt - Date.now()) : 0);
    window.addEventListener("focus", expire);
    return () => { clearTimeout(timer); window.removeEventListener("focus", expire); };
  }, [access, service, session]);

  const skipped = session?.role === "patient" && !session.paired;
  const mode = scenario ?? (skipped ? "unpaired" : "connected");
  return <Demo.Provider value={{ ...patientServices, service, session: access ? session : null, access,
    sessionExpired: expired || (session !== null && !access), setSession, reset }}>
    <DeviceDemo.Provider value={{ mode, skipped, source, select(next) {
      source.setMode(next);
      setScenario(next);
    } }}>{children}</DeviceDemo.Provider>
  </Demo.Provider>;
}

export function useDemo() {
  const value = useContext(Demo);
  if (!value) throw new Error("DemoProvider is missing");
  return value;
}

export function SessionControls({ doctor = false }: { doctor?: boolean }) {
  const copy = useCopy();
  const { service, session, setSession, reset } = useDemo();
  const router = useRouter();
  const role = doctor ? "doctor" : "patient";
  const current = session?.role === role ? session : null;
  return <div className="grid gap-3">
    <p className="muted">{!current ? copy("Public demo. No active account for this portal.")
      : current.role === "doctor" ? `Clinical demo account · ${current.review}.`
      : copy(current.paired ? copy("Patient demo · Sample device paired.") : copy("Patient demo · Device pairing skipped. You can explore a separate sample device."))}</p>
    <div className="flex flex-wrap gap-3">
      {current ? <Button onClick={async () => {
        await service.signOut();
        setSession(null);
        router.replace(signInPath(role));
      }}><Text id="common.sign_out" /></Button> : <Button onClick={() => router.push(signInPath(role))}><Text id="authentication.demo_sign_in" /></Button>}
      <Button variant="outline" onClick={() => { reset(); router.replace("/login"); }}><Text id="common.reset_demo" /></Button>
    </div>
  </div>;
}
