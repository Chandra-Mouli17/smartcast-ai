import { clinicalRoutes } from "./clinical-routes.ts";

export const symptomDiaryPath = "/patient/wallet/symptom-diary";

export const routes = [
  { href: "/", title: "SmartCast AI", group: "public", description: "Explore the research prototype and choose a portal or patient demo." },
  { href: "/login", title: "Login", group: "public", description: "Try patient or doctor sign-in with a fictional account." },
  { href: "/patient/sign-in", title: "Patient Portal", group: "public", description: "Sign in to a fictional patient account." },
  { href: "/doctor/sign-in", title: "Doctor Portal", group: "public", description: "Enter the separate clinical sign-in demo." },
  { href: "/register", title: "Register", group: "public", description: "Start a patient or doctor demonstration." },
  { href: "/verify-otp", title: "Verify phone number", group: "public", description: "Enter the simulated code shown on screen. No SMS is sent." },
  { href: "/setup-pin", title: "Set up PIN", group: "public", description: "Create or reset a four-digit demo PIN." },
  { href: "/onboarding", title: "Onboarding", group: "public", description: "Try a sample patient profile and device pairing or view a simulated doctor review request." },
  { href: "/patient/dashboard", title: "Home", group: "patient", description: "Review your simulated SmartCast device, readings and recent activity." },
  { href: "/patient/monitoring", title: "Monitoring", group: "patient", description: "Review a sample of cast sensor readings." },
  { href: "/patient/battery", title: "Battery", group: "patient", description: "Check simulated device charge and battery history." },
  { href: "/patient/wallet", title: "Smart Wallet", group: "patient", description: "View the fictional medical profile, vital signs and cast treatment." },
  { href: "/patient/wallet/patient-details", title: "Patient details", group: "wallet", description: "Review personal information and emergency contact." },
  { href: "/patient/wallet/medical-history", title: "Medical history", group: "wallet", description: "Review and update patient-reported history." },
  { href: "/patient/wallet/vital-signs", title: "Vital signs", group: "wallet", description: "View and enter fictional vital signs." },
  { href: "/patient/wallet/treatment", title: "Cast & Treatment", group: "wallet", description: "Review the cast, care team and follow-up." },
  { href: "/patient/wallet/medical-records", title: "Medical records", group: "wallet", description: "Browse and manage fictional medical documents." },
  { href: symptomDiaryPath, title: "Symptom diary", group: "wallet", description: "Record and review fictional symptoms over time." },
  { href: "/patient/wallet/appointments", title: "Appointments & follow-ups", group: "wallet", description: "Review fictional bookings and requests." },
  { href: "/patient/profile", title: "Profile", group: "patient", description: "Manage account, language and appearance preferences." },
  { href: "/doctor/dashboard", title: "Doctor dashboard", group: "doctor", description: "Verify the clinical demo portal boundary." },
  { href: "/doctor/patient-view", title: "Patient View", group: "doctor", description: "Open a relationship-scoped read-only clinical preview." },
  ...clinicalRoutes,
  { href: "/notifications", title: "Notifications", group: "shared", description: "Preview a recent simulated device update." },
  { href: "/settings", title: "Settings", group: "shared", description: "Review preferences for this browser." },
] as const;

export type AppPath = (typeof routes)[number]["href"];
export const patientRoutes = routes.filter(route => route.group === "patient");

export function getRoute(path: AppPath) {
  const route = routes.find((item) => item.href === path);
  if (!route) throw new Error(`Route is not registered: ${path}`);
  return route;
}
