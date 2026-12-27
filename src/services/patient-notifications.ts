import { samplePatientReference } from "../data/mock/accounts.ts";
import { sampleTreatment } from "../data/mock/medical-profile.ts";
import type { PortalSession } from "../types/portal-access.ts";
import { authorize } from "./portal-access.ts";

/** Patient-facing fixtures have no dependency on the clinician alert store. */
export function patientNotices(session: PortalSession | null, preview: boolean, now = Date.now()) {
  const patientId = samplePatientReference;
  const available = preview && !session;
  const notices: { title: string; message: string; date?: string }[] = [];
  if (available || authorize(session, { patientId, permission: "followup.read" }, [], now) === "allowed") {
    if (sampleTreatment.followUp) notices.push({ title: "Follow-up reminder", message: "Planned review date in your sample treatment record",
      date: sampleTreatment.followUp });
  }
  if (available || authorize(session, { patientId, permission: "treatment.read" }, [], now) === "allowed") {
    notices.push({ title: "Care update", message: sampleTreatment.notes });
  }
  return notices;
}
