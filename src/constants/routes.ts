export const routes = [
  { href: "/", title: "SmartCast AI", group: "public", description: "A frontend foundation for cast monitoring with simulated telemetry." },
  { href: "/login", title: "Login", group: "public", description: "Phone login will be introduced in the authentication phase. No sign-in is active." },
  { href: "/register", title: "Register", group: "public", description: "Patient and verified doctor account registration will be implemented later." },
  { href: "/verify-otp", title: "Verify phone number", group: "public", description: "OTP verification is a placeholder. No messages are sent or codes collected." },
  { href: "/setup-pin", title: "Set up PIN", group: "public", description: "Secure PIN setup and recovery require future server-side authentication controls." },
  { href: "/onboarding", title: "Onboarding", group: "public", description: "Language selection, consent and secure device pairing will be introduced later." },
  { href: "/patient/dashboard", title: "Patient dashboard", group: "patient", description: "Explore the SmartCast monitoring and Smart Wallet demonstration pages." },
  { href: "/patient/monitoring", title: "SmartCast monitoring", group: "patient", description: "Fixed synthetic sensor samples demonstrate the future telemetry service contract." },
  { href: "/patient/wallet", title: "Smart Wallet", group: "patient", description: "Dated clinical records, prescriptions and consent-based sharing will be introduced later. No patient records are stored." },
  { href: "/doctor/dashboard", title: "Doctor dashboard", group: "doctor", description: "Assigned-patient access and dated clinical observations require future authentication, authorisation and database policies." },
  { href: "/notifications", title: "Notifications", group: "shared", description: "No alerts have been generated. Alert history and acknowledgement will be implemented in a later phase." },
  { href: "/settings", title: "Settings", group: "shared", description: "Account settings and English, Malayalam, Tamil, Hindi and Telugu language support are planned. No preferences are saved yet." },
] as const;

export type AppPath = (typeof routes)[number]["href"];

export function getRoute(path: AppPath) {
  const route = routes.find((item) => item.href === path);
  if (!route) throw new Error(`Route is not registered: ${path}`);
  return route;
}
