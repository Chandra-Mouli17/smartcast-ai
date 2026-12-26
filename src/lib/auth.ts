import type { PatientProfile, ProfessionalProfile, Role } from "../types/auth.ts";

export const countries = [
  { code: "+91", name: "India", digits: 10 },
  { code: "+1", name: "US / CA", digits: 10 },
  { code: "+44", name: "UK", digits: 10 },
  { code: "+971", name: "UAE", digits: 9 },
];

export function parseRole(role: string | string[] | undefined): Role | null {
  return role === "doctor" || role === "patient" ? role : null;
}

export function signInPath(role: Role) {
  return role === "patient" ? "/patient/sign-in" : "/doctor/sign-in";
}

export function dashboard(role: Role) {
  return role === "patient" ? "/patient/dashboard" : "/doctor/dashboard";
}

export function phoneNumber(prefix: string, raw: string) {
  const country = countries.find(c => c.code === prefix);
  const local = raw.replace(/[ ()-]/g, "");
  if (!country || !/^\d+$/.test(local) || local.length !== country.digits) {
    throw new Error(`Enter a ${country?.digits ?? 10}-digit sample mobile number without the country code.`);
  }
  return prefix + local;
}

export function validatePin(pin: string, confirm = pin) {
  if (!/^\d{4}$/.test(pin)) throw new Error("Enter exactly four digits for your demo PIN.");
  if (pin !== confirm) throw new Error("The PINs do not match. Enter the same four digits in both fields.");
}

export function validatePatient(profile: PatientProfile) {
  if (profile.name.trim().length < 2) throw new Error("Enter a fictional name of at least two characters.");
  if (!Number.isInteger(profile.age) || profile.age < 1 || profile.age > 120) {
    throw new Error("Enter a sample age in whole years from 1 to 120.");
  }
  if (profile.emergency && !/^\+?\d{7,15}$/.test(profile.emergency.replace(/[ ()-]/g, ""))) {
    throw new Error("Enter 7 to 15 digits for the fictional emergency contact or leave it blank.");
  }
}

export function validateDoctor(profile: ProfessionalProfile) {
  if (Object.values(profile).some(value => value.trim().length < 2)) {
    throw new Error("Complete all four fields with fictional professional details.");
  }
  if (!/^[A-Za-z0-9/-]{3,32}$/.test(profile.registration)) {
    throw new Error("Use 3 to 32 letters, digits, hyphens or slashes for the registration number.");
  }
}
