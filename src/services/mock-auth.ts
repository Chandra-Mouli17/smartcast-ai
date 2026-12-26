import { samplePatientReference, samples } from "../data/mock/accounts.ts";
import { sampleDoctors } from "../data/mock/portal-accounts.ts";
import type { DoctorVerification, PortalActor, PortalSession } from "../types/portal-access.ts";
import { DEMO_DEVICE_ID } from "../data/mock/telemetry.ts";
import { validateDoctor, validatePatient, validatePin } from "../lib/auth.ts";
import type { AuthService, Challenge, Purpose, Session } from "../types/auth.ts";

type Request = { phone: string; purpose: Purpose };
type Pending = Request & Challenge & { demoCode: string };
export const demoSessionDuration = 30 * 60_000;

// One isolated adapter per mounted provider. Nothing here survives a new document.
export function createMockAuth(now = Date.now): AuthService {
  const phone = "+91" + samples.patient;
  const patients = new Map([[phone, { pin: samples.pin, paired: true,
    identity: { phone, name: samples.profile.name, emergencyPhone: "", reference: samplePatientReference },
  }]]);
  let patientSerial = 1;
  const doctors = new Map<string, { id: string; verification: DoctorVerification }>(
    sampleDoctors.map(({ number, id, verification }) => ["+91" + number, { id, verification }]),
  );
  let applicantSerial = 0;
  let active: { session: Session; claims: PortalSession } | undefined;
  let challenge: Pending | undefined;
  let grant: (Request & { proof: string; expiresAt: number }) | undefined;
  let serial = 0;

  function issue(request: Request, code: string): Challenge {
    const time = now();
    const details = { id: String(++serial), demoCode: code, expiresAt: time + 120000, resendAt: time + 30000 };
    challenge = { ...request, ...details };
    grant = undefined;
    return details;
  }

  function check(proof: string, purpose: Purpose) {
    if (!grant || grant.proof !== proof || grant.purpose !== purpose || now() >= grant.expiresAt) {
      throw new Error("Verify your demo number again to continue.");
    }
    return grant.phone;
  }

  function issueSession<T extends Session>(session: T, actor: PortalActor): T {
    Object.freeze(session);
    active = { session, claims: Object.freeze({ actor: Object.freeze(actor), expiresAt: now() + demoSessionDuration }) };
    return session;
  }

  function physicianSession(doctor: { id: string; verification: DoctorVerification }) {
    return issueSession({ role: "doctor", review: doctor.verification }, {
      id: doctor.id, role: "doctor", verification: doctor.verification,
      status: doctor.verification === "suspended" ? "suspended" : "active",
    });
  }

  return {
    async signIn(phone, pin) {
      validatePin(pin);
      const account = patients.get(phone);
      if (!account || account.pin !== pin) throw new Error("The mobile number or PIN is incorrect. Try the demo details or reset your PIN.");
      const patientId = account.identity.reference;
      return issueSession({ role: "patient", paired: account.paired, identity: Object.freeze({ ...account.identity }) },
        { id: patientId, patientId, role: "patient", status: "active" });
    },
    async requestCode(phone, purpose) {
      if (!["patient", "doctor", "recovery", "doctor-login"].includes(purpose)) throw new Error("Invalid demo sign-in request.");
      const known = purpose === "doctor" || purpose === "doctor-login" ? doctors.has(phone) : patients.has(phone);
      if (purpose === "doctor-login" || purpose === "recovery") {
        if (!known) throw new Error("No demo account matches this number. Use a listed demo number.");
      } else if (known) throw new Error("This demo number already has an account. Sign in or choose another sample number.");
      return issue({phone, purpose}, "123456");
    },
    async resend(id) {
      if (challenge?.id !== id) throw new Error("Start a new phone verification.");
      if (now() < challenge.resendAt) throw new Error("Wait for the resend countdown.");
      return issue({ phone: challenge.phone, purpose: challenge.purpose },
        challenge.demoCode === "123456" ? "654321" : "123456");
    },
    async verify(id, code) {
      if (!challenge || challenge.id !== id || now() >= challenge.expiresAt) {
        throw new Error("This code has expired. Request a new code.");
      }
      if (code !== challenge.demoCode) throw new Error("Incorrect code. Check the six demo digits and try again.");
      grant = { phone: challenge.phone, purpose: challenge.purpose, proof: String(++serial), expiresAt: now() + 15 * 60_000 };
      challenge = undefined;
      return grant.proof;
    },
    async resetPin(proof, pin) {
      const phone = check(proof, "recovery");
      validatePin(pin);
      const account = patients.get(phone);
      if (!account) throw new Error("Start PIN recovery again.");
      account.pin = pin;
      active = undefined;
      grant = undefined;
    },
    async registerPatient(proof, pin, profile, device) {
      const phone = check(proof, "patient");
      validatePin(pin);
      validatePatient(profile);
      if (device !== null && device !== DEMO_DEVICE_ID) throw new Error("Try pairing again.");
      const paired = device !== null;
      const identity = { phone, name: profile.name.trim(), emergencyPhone: profile.emergency.trim(),
        reference: "DEMO-P" + String(++patientSerial).padStart(3, "0") };
      patients.set(phone, { pin, paired, identity });
      grant = undefined;
      return issueSession({ role: "patient", paired, identity: Object.freeze({ ...identity }) },
        { id: identity.reference, patientId: identity.reference, role: "patient", status: "active" });
    },
    async requestDoctorAccess(proof, profile) {
      const phone = check(proof, "doctor");
      validateDoctor(profile);
      if (doctors.has(phone)) throw new Error("This number already has a demo account.");
      const applicant = { id: "DEMO-APPLICANT-" + ++applicantSerial, verification: "pending" } as const;
      doctors.set(phone, applicant);
      grant = undefined;
      return physicianSession(applicant);
    },
    async doctorSignIn(proof) {
      const phone = check(proof, "doctor-login");
      const doctor = doctors.get(phone);
      if (!doctor) throw new Error("No clinical demo account matches this number.");
      grant = undefined;
      return physicianSession(doctor);
    },
    async pair(proof, code) {
      check(proof, "patient");
      if (code.trim().toUpperCase() !== samples.device) throw new Error("Device not found. Check the sample code and retry.");
      return DEMO_DEVICE_ID;
    },
    resolveSession(session) {
      return session && active?.session === session && now() < active.claims.expiresAt ? active.claims : null;
    },
    revokeSession() { active = undefined; },
    async signOut() {
      active = undefined;
      grant = undefined;
      challenge = undefined;
    },
  };
}
