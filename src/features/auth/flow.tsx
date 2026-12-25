"use client";

import { createContext, startTransition, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/layout/brand";
import { ThemeMenu } from "@/components/layout/theme-menu";
import { StatusBadge } from "@/components/ui/primitives";
import type { Challenge, PatientProfile, ProfessionalProfile, Purpose } from "@/types/auth";
import { useDemo } from "./session";
import "./auth.css";

export type Phone = { prefix: string; number: string };
export type Flow = {
  purpose: Purpose;
  phone?: Phone;
  professional?: ProfessionalProfile;
  challenge?: Challenge;
  proof?: string;
  pin?: string;
  profile?: PatientProfile;
  pending?: boolean;
};

type State = {
  flow: Flow | null;
  go: (next: Flow | null, path?: string) => void;
};
const Onboarding = createContext<State | null>(null);

export function useFlow() {
  const state = useContext(Onboarding);
  if (!state) throw new Error("Missing authentication workflow");
  return state;
}

export function AuthFrame({ children }: {children: ReactNode}) {
  const [flow, setFlow] = useState<Flow | null>(null);
  const [revision, setRevision] = useState(0);
  const { reset } = useDemo();
  const router = useRouter();
  function go(next: Flow | null, path?: string) {
    if (path) {
      startTransition(() => {
        setFlow(next);
        router.replace(path);
      });
    } else {
      setFlow(next);
      window.scrollTo(0, 0);
      document.querySelector<HTMLElement>("#main-content")?.focus();
    }
  }
  return <Onboarding.Provider value={{flow, go}}>
    <div className="auth-frame">
      <a href="#main-content" className="skip">Skip to main content</a>
      <header><Brand /><div className="flex items-center gap-3">
        <StatusBadge tone="positive">Demo mode</StatusBadge><ThemeMenu />
      </div></header>
      <main id="main-content" tabIndex={-1} key={revision}>
        {children}
        <div className="auth-foot">
          <p>Use fictional details only. No SMS or real accounts.</p>
          <button type="button" className="text-action" onClick={() => {
            reset();
            setRevision(revision + 1);
            go(null, "/login");
          }}>Reset demo</button>
        </div>
      </main>
    </div>
  </Onboarding.Provider>;
}
