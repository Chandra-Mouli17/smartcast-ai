import { samplePatientReference, samples } from "../data/mock/accounts.ts";
import { DEMO_DEVICE_ID } from "../data/mock/telemetry.ts";
import { validateDoctor, validatePatient, validatePin } from "../lib/auth.ts";
import type { AuthService, Challenge, Purpose } from "../types/auth.ts";

type Request = { phone: string; purpose: Purpose };
type Pending = Request & Challenge & { demoCode: string };

// One isolated adapter per mounted provider. Nothing here survives a new document.
export function createMockAuth(now = Date.now): AuthService {
  const phone = "+91" + samples.patient;
  const patients = new Map([[phone, { pin: samples.pin, paired: true,
    identity: { phone, name: samples.profile.name, emergencyPhone: "", reference: samplePatientReference },
  }]]);
  let patientSerial = 1;
  const doctors = new Set(["+91" + samples.doctor]);
  let challenge: Pending | undefined;
  let grant: (Request & { proof: string }) | undefined;
  let serial = 0;

  function issue(request: Request, code: string): Challenge {
    const time = now();
    const details = { id: String(++serial), demoCode: code, expiresAt: time + 120000, resendAt: time + 30000 };
    challenge = { ...request, ...details };
    grant = undefined;
    return details;
  }

  function check(proof: string, purpose: Purpose) {
    if (!grant || grant.proof !== proof || grant.purpose !== purpose) {
      throw new Error("Verify your demo number again to continue.");
    }
    return grant.phone;
  }

  return {
    async signIn(phone, pin) {
      validatePin(pin);
      const account = patients.get(phone);
      if (!account || account.pin !== pin) throw new Error("The mobile number or PIN is incorrect. Try the demo details or reset your PIN.");
      return { role: "patient", paired: account.paired, identity: { ...account.identity } };
    },
    async requestCode(phone, purpose) {
      const known = purpose === "doctor" || purpose === "doctor-login" ? doctors.has(phone) : patients.has(phone);
      if (purpose === "doctor-login" || purpose === "recovery") {
        if (!known) throw new Error("No demo account matches this number. Use the sample number or register first.");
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
      grant = { phone: challenge.phone, purpose: challenge.purpose, proof: String(++serial) };
      challenge = undefined;
      return grant.proof;
    },
    async resetPin(proof, pin) {
      const phone = check(proof, "recovery");
      validatePin(pin);
      const account = patients.get(phone);
      if (!account) throw new Error("Start PIN recovery again.");
      account.pin = pin;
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
      return { role: "patient", paired, identity: { ...identity } };
    },
    async registerDoctor(proof, profile) {
      const phone = check(proof, "doctor");
      validateDoctor(profile);
      doctors.add(phone);
      grant = undefined;
      return { role: "doctor", review: "pending" };
    },
    async doctorSignIn(proof) {
      check(proof, "doctor-login");
      grant = undefined;
      return { role: "doctor", review: "pending" };
    },
    async pair(proof, code) {
      check(proof, "patient");
      if (code.trim().toUpperCase() !== samples.device) throw new Error("Device not found. Check the sample code and retry.");
      return DEMO_DEVICE_ID;
    },
    async signOut() {
      grant = undefined;
      challenge = undefined;
    },
  };
}
