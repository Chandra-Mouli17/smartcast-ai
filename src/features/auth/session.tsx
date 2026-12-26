"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createMockAuth } from "@/services/mock-auth";
import { samplePatientReference } from "@/data/mock/accounts";
import { createSymptomDiaryService } from "@/services/symptom-diary";
import type { SymptomDiaryService } from "@/types/symptom-diary";
import { createMedicalRecordService } from "@/services/medical-records";
import type { MedicalRecordService } from "@/types/medical-document";
import { createMedicalProfileService, type MedicalProfileService } from "@/services/medical-profile";
import type { AuthService, Session } from "@/types/auth";
import { Button } from "@/components/ui/primitives";
import type { DeviceMode } from "@/types/telemetry";
import { DeviceDemo } from "@/features/device/demo";
import { createTelemetryProvider } from "@/services/telemetry-stream";

interface DemoContext {
  service: AuthService;
  session: Session | null;
  medicalProfile: MedicalProfileService;
  medicalRecords: MedicalRecordService;
  symptomDiary: SymptomDiaryService;
  setSession: (value: Session | null) => void;
  reset: () => void;
}
const Demo = createContext<DemoContext | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [service, setService] = useState(() => createMockAuth());
  const [medicalProfile, setMedicalProfile] = useState(() => createMedicalProfileService());
  const [medicalRecords, setMedicalRecords] = useState(() => createMedicalRecordService());
  const [symptomDiary, setSymptomDiary] = useState(() => createSymptomDiaryService());
  const [session, updateSession] = useState<Session | null>(null);
  const [source] = useState(() => createTelemetryProvider({
    fixed:typeof window !== "undefined" && new URLSearchParams(window.location.search).get("simulation") === "fixed",
  }));
  const [scenario, setScenario] = useState<DeviceMode | null>(null);
  function select(next:DeviceMode) {
    source.setMode(next);
    setScenario(next);
  }
  const auth = useMemo(() => {
    function setSession(next: Session | null) {
      updateSession(next);
      setMedicalProfile(createMedicalProfileService(next?.role === "patient" ? next.identity : undefined));
      const includeFixtures = next === null || (next.role === "patient" && next.identity.reference === samplePatientReference);
      setMedicalRecords(createMedicalRecordService({ includeFixtures }));
      setSymptomDiary(createSymptomDiaryService({ includeFixtures }));
      source.setMode(next?.role === "patient" && !next.paired ? "unpaired" : "connected");
      setScenario(null);
    }
    function reset() {
      setService(createMockAuth());
      setSession(null);
    }
    return { service, session, medicalProfile, medicalRecords, symptomDiary, setSession, reset };
  }, [service, session, source, medicalProfile, medicalRecords, symptomDiary]);
  const skipped = session?.role === "patient" && !session.paired;
  const mode = scenario ?? (skipped ? "unpaired" : "connected");
  return <Demo.Provider value={auth}>
    <DeviceDemo.Provider value={{mode,select,skipped,source}}>{children}</DeviceDemo.Provider>
  </Demo.Provider>;
}

export function useDemo() {
  const value = useContext(Demo);
  if (!value) throw new Error("DemoProvider is missing");
  return value;
}

export function SessionControls({ doctor = false }: { doctor?: boolean }) {
  const { service, session, setSession, reset } = useDemo();
  const router = useRouter();
  const role = doctor ? "doctor" : "patient";
  const current = session?.role === role ? session : null;
  return <div className="grid gap-3">
    <p className="muted">{!current ? "Public demo. No active account for this portal."
      : current.role === "doctor" ? "Demo request pending. Professional credentials have not been verified."
      : current.paired ? "Patient demo · Sample device paired." : "Patient demo · Device pairing skipped. You can explore a separate sample device."}</p>
    <div className="flex flex-wrap gap-3">
      {current ? <Button onClick={async () => {
        await service.signOut();
        setSession(null);
        router.replace("/login?role=" + role);
      }}>Sign out</Button> : <Button onClick={() => router.push("/login?role=" + role)}>Demo sign in</Button>}
      <Button variant="outline" onClick={() => { reset(); router.replace("/login"); }}>Reset demo</Button>
    </div>
  </div>;
}
