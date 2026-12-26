import type { WalletIdentity } from "./medical-profile";
import type { DoctorVerification, PortalSession } from "./portal-access";

export type Role = "patient" | "doctor";
export type Purpose = "patient" | "doctor" | "recovery" | "doctor-login";
export type PatientProfile = { name: string; age: number; emergency: string };
export type ProfessionalProfile = { name: string; registration: string; clinic: string; speciality: string };
export type Session =
  | { role: "patient"; paired: boolean; identity: WalletIdentity }
  | { role: "doctor"; review: DoctorVerification };
export interface Challenge {
  id: string;
  expiresAt: number;
  resendAt: number;
  demoCode?: string;
}
export interface AuthService {
  signIn(phone: string, pin: string): Promise<Session>;
  requestCode(phone: string, purpose: Purpose): Promise<Challenge>;
  resend(id: string): Promise<Challenge>;
  verify(id: string, code: string): Promise<string>;
  resetPin(proof: string, pin: string): Promise<void>;
  registerPatient(proof: string, pin: string, profile: PatientProfile, device: string | null): Promise<Session>;
  requestDoctorAccess(proof: string, profile: ProfessionalProfile): Promise<Session>;
  doctorSignIn(proof: string): Promise<Session>;
  pair(proof: string, code: string): Promise<string>;
  resolveSession(session: Session | null): PortalSession | null;
  revokeSession(): void;
  signOut(): Promise<void>;
}
