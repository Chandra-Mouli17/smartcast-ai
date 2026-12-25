export const routes = [
  { href: "/", title: "SmartCast AI", group: "public", description: "Explore the research prototype and choose a portal or patient demo." },
  { href: "/login", title: "Login", group: "public", description: "Try patient or doctor sign-in with a fictional account." },
  { href: "/register", title: "Register", group: "public", description: "Start a patient or doctor demonstration." },
  { href: "/verify-otp", title: "Verify phone number", group: "public", description: "Enter the simulated code shown on screen. No SMS is sent." },
  { href: "/setup-pin", title: "Set up PIN", group: "public", description: "Create or reset a four-digit demo PIN." },
  { href: "/onboarding", title: "Onboarding", group: "public", description: "Try a sample patient profile and device pairing or view a simulated doctor review request." },
  { href: "/patient/dashboard", title: "Home", group: "patient", description: "Explore the SmartCast patient preview." },
  { href: "/patient/monitoring", title: "Monitoring", group: "patient", description: "Review a sample of cast sensor readings." },
  { href: "/patient/battery", title: "Battery", group: "patient", description: "Check the device charge and charging state." },
  { href: "/patient/wallet", title: "Smart Wallet", group: "patient", description: "Dated clinical records, prescriptions and consent-based sharing will be introduced later. No patient records are stored." },
  { href: "/patient/profile", title: "Profile", group: "patient", description: "Manage account, language and appearance preferences." },
  { href: "/doctor/dashboard", title: "Doctor dashboard", group: "doctor", description: "Assigned patients will appear here after secure clinician sign-in and assignment." },
  { href: "/notifications", title: "Notifications", group: "shared", description: "No alerts have been generated. Alert history and acknowledgement will be implemented in a later phase." },
  { href: "/settings", title: "Settings", group: "shared", description: "Review preferences for this browser." },
] as const;

export type AppPath = (typeof routes)[number]["href"];
export const patientRoutes = routes.filter(route => route.group === "patient");

export function getRoute(path: AppPath) {
  const route = routes.find((item) => item.href === path);
  if (!route) throw new Error(`Route is not registered: ${path}`);
  return route;
}
