export type AlertSeverity = "critical" | "warning" | "informational" | "technical";
export type AlertSource = "validated-algorithm" | "clinician" | "device-service";
export type AlertChannel = "in-app" | "web-push" | "email" | "sms";

export interface AlertObservation {
  readonly id: string;
  readonly kind: "device-observation" | "clinician-observation";
  readonly observedAt: string;
}
export interface AlertDelivery {
  readonly channel: AlertChannel;
  readonly status: "queued" | "sent" | "delivered" | "failed" | "cancelled";
  readonly attempt: number;
  readonly updatedAt: string;
}
export interface AlertRecipient {
  readonly accountId: string;
  readonly audience: "doctor" | "patient";
  readonly delivery: readonly AlertDelivery[];
}
type ClinicalAction = { readonly actorId: string; readonly at: string };
export interface ClinicalAlert {
  readonly id: string;
  readonly patientId: string;
  readonly deviceId: string;
  readonly source: AlertSource;
  readonly severity: AlertSeverity;
  readonly observations: readonly AlertObservation[];
  readonly createdAt: string;
  readonly recipients: readonly AlertRecipient[];
  readonly acknowledgment: { readonly status: "unacknowledged" } |
    ({ readonly status: "acknowledged" } & ClinicalAction);
  readonly review: { readonly status: "pending" } |
    ({ readonly status: "in-review" | "reviewed" } & ClinicalAction);
  readonly escalations: readonly (ClinicalAction & { readonly recipientId: string; readonly reasonCode: string })[];
  readonly resolutions: readonly (ClinicalAction & { readonly outcome: "resolved" | "reopened"; readonly reasonCode: string })[];
}
