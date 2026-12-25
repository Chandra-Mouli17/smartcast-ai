export const routes = [
  { href: "/", title: "SmartCast AI", group: "public", description: "Explore the research prototype and choose a portal or patient demo." },
  { href: "/login", title: "Login", group: "public", description: "Phone login will be introduced in the authentication phase. No sign-in is active." },
  { href: "/register", title: "Register", group: "public", description: "Patient and verified doctor account registration will be implemented later." },
  { href: "/verify-otp", title: "Verify phone number", group: "public", description: "OTP verification is a placeholder. No messages are sent or codes collected." },
  { href: "/setup-pin", title: "Set up PIN", group: "public", description: "Secure PIN setup and recovery require future server-side authentication controls." },
  { href: "/onboarding", title: "Onboarding", group: "public", description: "Language selection, consent and secure device pairing will be introduced later." },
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
