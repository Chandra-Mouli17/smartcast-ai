"use client";

import { Text, useCopy, Label } from "@/components/ui/language-provider";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button, Card, StatusBadge, Textarea } from "@/components/ui/primitives";
import { patientAnalyticsPath, patientCarePath, patientProfilePath, patientTimelinePath } from "@/constants/clinical-routes";
import { escalationClinician } from "@/data/mock/portal-accounts";
import { actionLabels, phase } from "@/services/clinical-alerts";
import type { AlertStep } from "@/types/clinical-alert";
import { AlertDenied } from "./alert-center";
import { CareForm, field } from "./care-form";
import { clinicianLabel } from "./care-history";
import { useClinicalDashboard } from "./clinical-workspace";
import { AlertPreview } from "./dashboard";
import { ClinicalTime, FreshnessStatus, measurement, PatientDetail as Detail } from "./patient-display";

const actions = {
  acknowledge: ["Acknowledge alert", "Confirm acknowledgment? The alert stays unresolved."],
  review: ["Record clinical review", "Save this review in the clinician session?"],
  escalate: ["Request escalation", "Confirm simulated escalation? No external message will be sent."],
  resolve: ["Resolve alert", "Confirm resolution? This removes the alert from unresolved counts."],
} as const;
const noteLabels = { review: "Review note", escalate: "Escalation reason", resolve: "Resolution reason" };

export function AlertDetail({ id }: { id: string }) {
  const copy = useCopy();
  const { service } = useClinicalDashboard();
  const detail = service.alertDetail(id);
  const [editor, setEditor] = useState<{ step: AlertStep; version: number } | null>(null);
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  if (!detail) return <AlertDenied />;
  const { alert, patientName, actorId, recipient, device } = detail;
  const { patientId, history = [] } = alert;
  const current = phase(alert);
  const delivery = alert.recipients.find(item => item.accountId === actorId && item.audience === "doctor")?.delivery ?? [];
  const profile = service.patientProfile(patientId);
  const reviewed = history.some(item => item.step === "review" && item.note);
  const sample = device?.latest;
  function open(step: AlertStep) {
    setEditor({ step, version: history.length });
    setNotice("");
    requestAnimationFrame(() => formHeading.current?.focus());
  }
  function finish(message: string) {
    setEditor(null);
    setNotice(message);
    requestAnimationFrame(() => heading.current?.focus());
  }
  return <div className="clinical-review care-workspace">
    <div className="patient-links">
      <Link className="portal-back" href="/doctor/alerts"><Text id="alertUI.back_to_alert_center" /></Link>
      <Link className="portal-back" href={`/doctor/alerts?patient=${patientId}`} prefetch={false}><Text id="monitoring.patient_alert_history" /></Link>
    </div>
    <Card className="review-card">
      <div className="clinical-intro"><h2 ref={heading} tabIndex={-1}>{id}</h2>
        <StatusBadge tone="info"><Text id="recordsUI.simulated_data_session_only" /></StatusBadge></div>
      <AlertPreview alert={alert} patientName={patientName + " · " + patientId} />
      <dl className="review-fields">
        <Detail label={copy("Workflow")}>{current}</Detail>
        <Detail label={copy("Clinician")}>{clinicianLabel(actorId)}</Detail>
        <Detail label={copy("Source")}>{alert.source === "device-service" ? copy("Device service") : copy("Clinician")}</Detail>
        <Detail label={copy("Occurrence")}><ClinicalTime value={alert.observations[0]?.observedAt} precise /></Detail>
        <Detail label={copy("Recorded")}><ClinicalTime value={alert.createdAt} precise /></Detail>
        <Detail label={copy("Notification")}>{alert.read ? copy("Read") : copy("Unread")}</Detail>
      </dl>
      <nav className="patient-links" aria-label={copy("Clinical workspaces")}>
        {profile && <Link className="patient-jump" href={patientProfilePath(patientId)} prefetch={false}><Text id="doctor.clinical_profile" /></Link>}
        {profile && <Link className="patient-jump" href={`/doctor/reports?patient=${patientId}&type=alerts`} prefetch={false}><Text id="alerts.alert_report" /></Link>}
        {service.canReadAnalytics(patientId) && <Link className="patient-jump" href={patientAnalyticsPath(patientId)} prefetch={false}><Text id="doctor.advanced_sensor_analytics" /></Link>}
        {service.canReadTimeline(patientId) && <Link className="patient-jump" href={patientTimelinePath(patientId)} prefetch={false}><Text id="doctor.clinical_timeline" /></Link>}
        {service.care.can(patientId, "notes.read") && <Link className="patient-jump" href={patientCarePath(patientId, "clinical-notes")} prefetch={false}><Text id="doctor.clinical_notes" /></Link>}
        {service.care.can(patientId, "treatment.read") && <Link className="patient-jump" href={patientCarePath(patientId, "treatment")} prefetch={false}><Text id="doctor.treatment_management" /></Link>}
      </nav>
    </Card>
    <Card className="review-card">
      <h3><Text id="clinicalUI.clinical_actions" /></h3>
      {notice && <p role="status"><Label source={notice} /></p>}
      {alert.resolved ? <p><Text id="alertUI.this_alert_is_resolved_its_history_remains_available" /></p> : editor ?
        <><h4 ref={formHeading} tabIndex={-1}>{actions[editor.step][0]}</h4>
          <CareForm key={editor.step} label={copy("Review action")} confirmation={actions[editor.step][1]} cancel={() => finish("Editor closed.")}
            onSave={(token, data) => {
              service.submitAlert({ alertId: id, patientId, step: editor.step, version: editor.version, token,
                confirmed: true, note: field(data, "note"), ...(recipient && editor.step === "escalate" ? { recipientId: recipient.id } : {}) });
              finish(actionLabels[editor.step] + ".");
            }}>
            {editor.step === "escalate" && <p><Text id="alertUI.simulated_in_app_delivery_to" /> {recipient?.name} ({recipient?.id}). <Text id="statusUI.no_external_message_is_sent" /></p>}
            {editor.step !== "acknowledge" && <Textarea name="note" label={`${copy(noteLabels[editor.step])} (${copy("Required")})`} maxLength={1000} rows={3} required />}
          </CareForm></> :
        <><div className="review-actions">
          {current === "New" ? <Button onClick={() => open("acknowledge")}><Text id="alerts.acknowledge_alert" /></Button> :
            <Button onClick={() => open("review")}><Text id="alertUI.record_clinical_review" /></Button>}
          {reviewed && <Button variant="outline" onClick={() => open("resolve")}><Text id="alerts.resolve_alert" /></Button>}
          {!alert.escalations.length && recipient && <Button variant="outline" onClick={() => open("escalate")}><Text id="alertUI.request_escalation" /></Button>}
        </div>
        {current === "Under review" && !reviewed && <p><Text id="alertUI.document_a_review_note_before_resolving_this_alert" /></p>}
        {!alert.escalations.length && !recipient && <p><Text id="alertUI.no_eligible_escalation_recipient_is_available_for_this_patient" /></p>}
        {alert.escalations.length > 0 && <p><Text id="alertUI.simulated_escalation_recorded_clinical_review_remains_separate" /></p>}</>}
    </Card>
    {device && <Card className="review-card"><h3><Text id="analyticsUI.device_context" /></h3>
      <FreshnessStatus freshness={device.freshness} />
      {sample ? <><p>{device.previous ? copy("Previous") : copy("Latest")} <Text id="statusUI.simulated_packet" /> · <ClinicalTime value={sample.recordedAt} precise /></p>
        <dl className="review-fields">
          <Detail label={copy("FSR raw ADC")}>{measurement(sample.fsr[0]?.rawAdc, "ADC counts")}</Detail>
          <Detail label={copy("BME280 temperature")}>{measurement(sample.environment.temperatureCelsius, "°C")}</Detail>
          <Detail label={copy("Humidity")}>{measurement(sample.environment.relativeHumidityPercent, "% RH")}</Detail>
        </dl></> : <p><Text id="analyticsUI.no_mapped_sensor_readings_available" /></p>}
    </Card>}
    <Card className="review-card">
      <h3><Text id="alertUI.notification_delivery_history" /></h3>
      {delivery.length ? <ul className="clinical-list">{delivery.map(item => <li key={item.attempt}>
        <Text id="common.simulated" /> <Label source={item.channel} /> · <Label source={item.status} /> · <Text id="alertUI.attempt" /> {item.attempt} · <ClinicalTime value={item.updatedAt} precise />
      </li>)}</ul> : <p><Text id="alertUI.no_delivery_recorded" /></p>}
      <h3><Text id="reports.alert_history" /></h3>
      {history.length ? <ol className="clinical-list">{history.map(item => <li key={item.id}>
        <strong><Label source={actionLabels[item.step]} /></strong>
        <p>{item.previous} → {item.resulting} · {clinicianLabel(item.actorId)} · <ClinicalTime value={item.at} precise /></p>
        {item.recipientId && <p>{escalationClinician.name} ({item.recipientId}) · <Text id="common.simulated" /> <Label source={item.delivery?.channel ?? ""} /> <Text id="alerts.delivery" /> · <Label source={item.delivery?.status ?? ""} /></p>}
        {item.note && <p className="care-text">{item.note}</p>}
      </li>)}</ol> : <p><Text id="clinicalUI.no_clinical_actions_recorded" /></p>}
    </Card>
  </div>;
}
