export const appointmentTypes = ["Initial consultation", "Routine follow-up", "Cast review", "Cast replacement",
  "Cast removal assessment", "Other consultation"] as const;
export const appointmentStates = ["Requested", "Confirmed", "Rescheduling requested", "Cancellation requested",
  "Completed", "Cancelled", "Missed", "Declined"] as const;
export type AppointmentStatus = typeof appointmentStates[number];
export type AppointmentType = typeof appointmentTypes[number];
export type Slot = { startsAt: string; endsAt: string; timezone: string };
export type Booking = Slot & {
  type: AppointmentType;
  purpose: string;
  mode: "In person" | "Remote";
  location: string;
  instructions: string;
};
export type AppointmentAction = "create" | "request" | "accept" | "decline" | "reschedule" | "cancel" |
  "complete" | "miss" | "request-change" | "request-cancel" | "withdraw";
export interface Revision {
  id: string;
  action: AppointmentAction;
  actorId: string;
  at: string;
  previous: AppointmentStatus | null;
  status: AppointmentStatus;
  slot: Slot;
  previousSlot?: Slot;
  reason: string;
}
export interface Appointment extends Booking {
  id: string;
  patientId: string;
  clinicianId: string;
  status: AppointmentStatus;
  createdAt: string;
  updatedAt: string;
  version: number;
  proposed: Slot | null;
  requestReason: string;
  requiresFollowUp: boolean;
  history: Revision[];
}
export interface AppointmentCommand {
  action: AppointmentAction;
  patientId: string;
  id?: string;
  version?: number;
  booking?: Booking;
  slot?: Slot;
  reason?: string;
  requiresFollowUp?: boolean;
  confirmed: boolean;
  token: string;
}
export interface AppointmentNotice {
  id: string;
  appointmentId: string;
  patientId: string;
  title: string;
  read: boolean;
}
