import { Text, Label } from "@/components/ui/language-provider";
import { samples } from "@/data/mock/accounts";
import { sampleDoctors } from "@/data/mock/portal-accounts";
import type { ClinicalAuditEvent } from "@/types/clinical-care";
import { ClinicalTime } from "./patient-display";

export function clinicianDisplayName(id: string) {
  return id === sampleDoctors[0].id ? samples.professional.name : null;
}

export function clinicianLabel(id: string) {
  const name = clinicianDisplayName(id);
  return name ? `${name} (${id})` : id;
}

export function CareAudit({ events }: { events: readonly ClinicalAuditEvent[] }) {
  return <details className="card care-disclosure">
    <summary><Text id="clinicalUI.session_action_history" /></summary>
    {events.length ? <ol className="clinical-list">{events.map(event => <li key={event.id}>
      <strong><Label source={event.action} /></strong>
      <p className="muted">{clinicianLabel(event.authorId)} · <ClinicalTime value={event.recordedAt} precise /></p>
    </li>)}</ol> : <p><Text id="clinicalUI.no_actions_recorded_in_this_demo_session" /></p>}
  </details>;
}
