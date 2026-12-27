"use client";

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
      <Link className="portal-back" href="/doctor/alerts">Back to Alert Center</Link>
      <Link className="portal-back" href={`/doctor/alerts?patient=${patientId}`} prefetch={false}>Patient alert history</Link>
    </div>
    <Card className="review-card">
      <div className="clinical-intro"><h2 ref={heading} tabIndex={-1}>{id}</h2>
        <StatusBadge tone="info">Simulated data · Session only</StatusBadge></div>
      <AlertPreview alert={alert} patientName={patientName + " · " + patientId} />
      <dl className="review-fields">
        <Detail label="Workflow">{current}</Detail>
        <Detail label="Clinician">{clinicianLabel(actorId)}</Detail>
        <Detail label="Source">{alert.source === "device-service" ? "Device service" : "Clinician"}</Detail>
        <Detail label="Occurrence"><ClinicalTime value={alert.observations[0]?.observedAt} precise /></Detail>
        <Detail label="Recorded"><ClinicalTime value={alert.createdAt} precise /></Detail>
        <Detail label="Notification">{alert.read ? "Read" : "Unread"}</Detail>
      </dl>
      <nav className="patient-links" aria-label="Clinical workspaces">
        {profile && <Link className="patient-jump" href={patientProfilePath(patientId)} prefetch={false}>Clinical profile</Link>}
        {profile && <Link className="patient-jump" href={`/doctor/reports?patient=${patientId}&type=alerts`} prefetch={false}>Alert report</Link>}
        {service.canReadAnalytics(patientId) && <Link className="patient-jump" href={patientAnalyticsPath(patientId)} prefetch={false}>Advanced sensor analytics</Link>}
        {service.canReadTimeline(patientId) && <Link className="patient-jump" href={patientTimelinePath(patientId)} prefetch={false}>Clinical timeline</Link>}
        {service.care.can(patientId, "notes.read") && <Link className="patient-jump" href={patientCarePath(patientId, "clinical-notes")} prefetch={false}>Clinical notes</Link>}
        {service.care.can(patientId, "treatment.read") && <Link className="patient-jump" href={patientCarePath(patientId, "treatment")} prefetch={false}>Treatment management</Link>}
      </nav>
    </Card>
    <Card className="review-card">
      <h3>Clinical actions</h3>
      {notice && <p role="status">{notice}</p>}
      {alert.resolved ? <p>This alert is resolved. Its history remains available.</p> : editor ?
        <><h4 ref={formHeading} tabIndex={-1}>{actions[editor.step][0]}</h4>
          <CareForm key={editor.step} label="Review action" confirmation={actions[editor.step][1]} cancel={() => finish("Editor closed.")}
            onSave={(token, data) => {
              service.submitAlert({ alertId: id, patientId, step: editor.step, version: editor.version, token,
                confirmed: true, note: field(data, "note"), ...(recipient && editor.step === "escalate" ? { recipientId: recipient.id } : {}) });
              finish(actionLabels[editor.step] + ".");
            }}>
            {editor.step === "escalate" && <p>Simulated in-app delivery to {recipient?.name} ({recipient?.id}). No external message is sent.</p>}
            {editor.step !== "acknowledge" && <Textarea name="note" label={noteLabels[editor.step] + " (required)"} maxLength={1000} rows={3} required />}
          </CareForm></> :
        <><div className="review-actions">
          {current === "New" ? <Button onClick={() => open("acknowledge")}>Acknowledge alert</Button> :
            <Button onClick={() => open("review")}>Record clinical review</Button>}
          {reviewed && <Button variant="outline" onClick={() => open("resolve")}>Resolve alert</Button>}
          {!alert.escalations.length && recipient && <Button variant="outline" onClick={() => open("escalate")}>Request escalation</Button>}
        </div>
        {current === "Under review" && !reviewed && <p>Document a review note before resolving this alert.</p>}
        {!alert.escalations.length && !recipient && <p>No eligible escalation recipient is available for this patient.</p>}
        {alert.escalations.length > 0 && <p>Simulated escalation recorded. Clinical review remains separate.</p>}</>}
    </Card>
    {device && <Card className="review-card"><h3>Device context</h3>
      <FreshnessStatus freshness={device.freshness} />
      {sample ? <><p>{device.previous ? "Previous" : "Latest"} simulated packet · <ClinicalTime value={sample.recordedAt} precise /></p>
        <dl className="review-fields">
          <Detail label="FSR raw ADC">{measurement(sample.fsr[0]?.rawAdc, "ADC counts")}</Detail>
          <Detail label="BME280 temperature">{measurement(sample.environment.temperatureCelsius, "°C")}</Detail>
          <Detail label="Humidity">{measurement(sample.environment.relativeHumidityPercent, "% RH")}</Detail>
        </dl></> : <p>No mapped sensor readings available.</p>}
    </Card>}
    <Card className="review-card">
      <h3>Notification delivery history</h3>
      {delivery.length ? <ul className="clinical-list">{delivery.map(item => <li key={item.attempt}>
        Simulated {item.channel} · {item.status} · Attempt {item.attempt} · <ClinicalTime value={item.updatedAt} precise />
      </li>)}</ul> : <p>No delivery recorded.</p>}
      <h3>Alert history</h3>
      {history.length ? <ol className="clinical-list">{history.map(item => <li key={item.id}>
        <strong>{actionLabels[item.step]}</strong>
        <p>{item.previous} → {item.resulting} · {clinicianLabel(item.actorId)} · <ClinicalTime value={item.at} precise /></p>
        {item.recipientId && <p>{escalationClinician.name} ({item.recipientId}) · Simulated {item.delivery?.channel} delivery · {item.delivery?.status}</p>}
        {item.note && <p className="care-text">{item.note}</p>}
      </li>)}</ol> : <p>No clinical actions recorded.</p>}
    </Card>
  </div>;
}
