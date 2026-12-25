"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createMockAuth } from "@/services/mock-auth";
import type { AuthService, Session } from "@/types/auth";
import { Button } from "@/components/ui/primitives";

interface DemoContext {
  service: AuthService;
  session: Session | null;
  setSession: (value: Session | null) => void;
  reset: () => void;
}
const Demo = createContext<DemoContext | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [service, setService] = useState(() => createMockAuth());
  const [session, setSession] = useState<Session | null>(null);
  function reset() {
    setService(createMockAuth());
    setSession(null);
  }
  return <Demo.Provider value={{ service, session, setSession, reset }}>{children}</Demo.Provider>;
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
      : current.paired ? "Patient demo · Sample device paired." : "Patient demo · Device pairing skipped. Dashboard readings are simulated."}</p>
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
