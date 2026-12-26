import type {
  EmergencyContact, HistoryDraft, HistoryEntry, HistoryKind, HistoryStatus, PatientMedicalProfile,
  PersonalDetails, VitalKind, VitalMeasurement, WalletIdentity,
} from "../types/medical-profile.ts";
import { sampleHistory, sampleMedicalIdentity, sampleTreatment, sampleVitals } from "../data/mock/medical-profile.ts";
import { samplePatientReference, samples } from "../data/mock/accounts.ts";

export const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export const historyLabels: Record<HistoryKind, string> = {
  history: "Previous medical history", conditions: "Existing conditions", surgeries: "Previous surgeries",
  allergies: "Allergies", medications: "Current medications", injuries: "Previous fractures or injuries",
  hospitalisations: "Previous hospitalisations",
};
export const historyKinds = Object.keys(historyLabels) as HistoryKind[];
export const historyStatuses: Record<HistoryStatus, string> = {
  "not-recorded": "Not recorded", "not-known": "Not known", "none-reported": "None reported",
};
export const vitalLabels: Record<VitalKind, { label: string; unit: string }> = {
  heartRate: { label: "Heart rate", unit: "bpm" },
  bloodPressure: { label: "Blood pressure", unit: "mmHg" },
  temperature: { label: "Body temperature", unit: "°C" },
  oxygen: { label: "Oxygen saturation", unit: "%" },
  respiratoryRate: { label: "Respiratory rate", unit: "breaths/min" },
  height: { label: "Height", unit: "cm" },
  weight: { label: "Weight", unit: "kg" },
};
export const vitalKinds = Object.keys(vitalLabels) as VitalKind[];
export type WalletScenario = "sample" | "missing" | "error";
export type WalletSnapshot =
  | { status: "loading" | "error"; scenario: WalletScenario }
  | { status: "ready"; scenario: WalletScenario; profile: PatientMedicalProfile };

export interface MedicalProfileService {
  getSnapshot: () => WalletSnapshot;
  subscribe: (listener: () => void) => () => void;
  open: (scenario: WalletScenario) => void;
  savePersonal: (details: PersonalDetails) => void;
  saveEmergency: (contact: EmergencyContact) => void;
  saveHistory: (kind: HistoryKind, draft: HistoryDraft, id?: string) => void;
  deleteHistory: (kind: HistoryKind, id: string) => void;
  setHistoryStatus: (kind: HistoryKind, status: HistoryStatus) => void;
  addVital: (kind: VitalKind, value: string, diastolic: string, localTime: string, notes: string) => void;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function calculateAge(birthDate: string, today: Date) {
  if (!validDate(birthDate)) return null;
  const date = new Date(birthDate);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const monthNow = today.getMonth() + 1;
  const beforeBirthday = monthNow < month || (monthNow === month && today.getDate() < day);
  const age = today.getFullYear() - year - Number(beforeBirthday);
  return age >= 0 ? age : null;
}

export function latestVital(records: VitalMeasurement[], kind: VitalKind) {
  return records.reduce<VitalMeasurement | undefined>((latest, record) => {
    if (record.kind !== kind) return latest;
    return !latest || Date.parse(record.takenAt) >= Date.parse(latest.takenAt) ? record : latest;
  }, undefined);
}

export function calculateBmi(profile: PatientMedicalProfile, today: Date) {
  const age = calculateAge(profile.personal.birthDate, today);
  const height = latestVital(profile.vitals, "height");
  const weight = latestVital(profile.vitals, "weight");
  if (age === null || age < 18 || !height || !weight) return null;
  const value = weight.value / (height.value / 100) ** 2;
  return Number.isFinite(value) ? { value, height, weight } : null;
}

const example: WalletIdentity = {
  reference: samplePatientReference, name: samples.profile.name, phone: "+91" + samples.patient, emergencyPhone: "",
};

function makeProfile(identity: WalletIdentity, populated: boolean): PatientMedicalProfile {
  const history = {} as PatientMedicalProfile["history"];
  for (const kind of historyKinds) {
    history[kind] = {
      status: populated && kind === "conditions" ? "none-reported"
        : populated && kind === "surgeries" ? "not-known" : "not-recorded",
      records: populated ? sampleHistory.filter(entry => entry.kind === kind).map(entry => ({ ...entry })) : [],
    };
  }
  return {
    reference: identity.reference, registeredPhone: identity.phone,
    personal: { name: identity.name, gender: "", ...(populated ? sampleMedicalIdentity : { birthDate: "", bloodGroup: "" }) },
    emergency: populated ? { name: "Sam Sample", relationship: "Sibling", phone: "+910000000008" }
      : { name: "", relationship: "", phone: identity.emergencyPhone },
    history, vitals: populated ? sampleVitals.map(reading => ({ ...reading })) : [],
    treatment: populated ? { ...sampleTreatment } : null,
  };
}

export function medicalProfileFixture(identity: WalletIdentity) {
  return makeProfile(identity, identity.reference === example.reference);
}

function shortText(value: string, limit: number) {
  const trimmed = value.trim();
  if (trimmed.length > limit) throw new Error(`Use ${limit} characters or fewer.`);
  return trimmed;
}

function positiveNumber(input: string, label: string) {
  const value = Number(input);
  if (!input.trim() || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Enter a positive number for ${label.toLowerCase()}.`);
  }
  return value;
}

export function createMedicalProfileService(identity = example, now = () => new Date()): MedicalProfileService {
  const sample = medicalProfileFixture(identity);
  const missing = makeProfile(identity, false);
  let snapshot: WalletSnapshot = { status: "ready", scenario: "sample", profile: sample };
  let serial = 0;
  let loadVersion = 0;
  const profiles = { sample, missing };
  const listeners = new Set<() => void>();

  function publish(next: WalletSnapshot) {
    snapshot = next;
    listeners.forEach(listener => listener());
  }

  function update(transform: (profile: PatientMedicalProfile) => PatientMedicalProfile) {
    if (snapshot.status !== "ready" || snapshot.scenario === "error") throw new Error("Open a medical profile first.");
    const { profile, scenario } = snapshot;
    profiles[scenario] = transform(profile);
    publish({ status: "ready", scenario, profile: profiles[scenario] });
  }

  function updateHistory(kind: HistoryKind, transform: (section: PatientMedicalProfile["history"][HistoryKind]) =>
    PatientMedicalProfile["history"][HistoryKind]) {
    update(profile => ({ ...profile, history: { ...profile.history, [kind]: transform(profile.history[kind]) } }));
  }

  function findEditable(records: HistoryEntry[], id: string) {
    if (records.find(record => record.id === id)?.source !== "Patient-reported") {
      throw new Error("Only patient-reported records can be changed.");
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    open(scenario) {
      const version = ++loadVersion;
      publish({ status: "loading", scenario });
      setTimeout(() => {
        if (version !== loadVersion) return;
        publish(scenario === "error" ? { status: "error", scenario }
          : { status: "ready", scenario, profile: profiles[scenario] });
      }, 300);
    },
    savePersonal(details) {
      const name = shortText(details.name, 100);
      if (!name) throw new Error("Enter the patient's full name.");
      if (details.birthDate && calculateAge(details.birthDate, now()) === null) {
        throw new Error("Enter a valid date of birth that is today or earlier.");
      }
      if (details.bloodGroup && !bloodGroups.includes(details.bloodGroup)) throw new Error("Choose a listed blood group.");
      const gender = shortText(details.gender, 60);
      update(profile => ({ ...profile, personal: { ...details, name, gender } }));
    },
    saveEmergency(contact) {
      const name = shortText(contact.name, 100);
      const relationship = shortText(contact.relationship, 60);
      const phone = contact.phone.trim();
      if (phone && !/^\+?[0-9]{7,15}$/.test(phone)) throw new Error("Enter 7 to 15 phone digits with an optional + prefix.");
      update(profile => ({ ...profile, emergency: { name, relationship, phone } }));
    },
    saveHistory(kind, draft, id) {
      const name = shortText(draft.name, 120);
      if (!name) throw new Error("Enter a name for the record.");
      const when = draft.when.trim();
      if (kind === "surgeries" && when && !validDate(when) && !/^[1-9]\d{3}$/.test(when)) {
        throw new Error("Enter a date as YYYY-MM-DD or a four-digit year.");
      }
      const base = { id: id ?? `history-${++serial}`, source: "Patient-reported" as const, name, notes: shortText(draft.notes, 500) };
      const record: HistoryEntry = kind === "allergies" ? { ...base, kind, reaction: shortText(draft.reaction, 180) }
        : kind === "surgeries" ? { ...base, kind, when } : { ...base, kind };
      updateHistory(kind, section => {
        if (id) findEditable(section.records, id);
        return { status: "not-recorded", records: id
          ? section.records.map(entry => entry.id === id ? record : entry) : [...section.records, record] };
      });
    },
    deleteHistory(kind, id) {
      updateHistory(kind, section => {
        findEditable(section.records, id);
        return { ...section, records: section.records.filter(entry => entry.id !== id) };
      });
    },
    setHistoryStatus(kind, status) {
      updateHistory(kind, section => {
        if (section.records.length) throw new Error("This section contains recorded information.");
        return { ...section, status };
      });
    },
    addVital(kind, rawValue, rawDiastolic, localTime, notes) {
      const takenAt = new Date(localTime);
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localTime) || !validDate(localTime.slice(0, 10))
          || !Number.isFinite(takenAt.getTime()) || takenAt > now()) {
        throw new Error("Enter a valid measurement date and time that is now or earlier.");
      }
      const value = positiveNumber(rawValue, kind === "bloodPressure" ? "systolic pressure" : vitalLabels[kind].label);
      if (kind === "oxygen" && value > 100) throw new Error("Oxygen saturation cannot exceed 100%.");
      const base = { id: `vital-${++serial}`, source: "Patient-reported" as const, value,
        takenAt: takenAt.toISOString(), notes: shortText(notes, 500) };
      const entry: VitalMeasurement = kind === "bloodPressure"
        ? { ...base, kind, diastolic: positiveNumber(rawDiastolic, "diastolic pressure") } : { ...base, kind };
      update(profile => ({ ...profile, vitals: [...profile.vitals, entry] }));
    },
  };
}
