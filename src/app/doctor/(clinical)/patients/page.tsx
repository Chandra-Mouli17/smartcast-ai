import { PatientDirectory } from "@/features/portal/patient-directory";

export const metadata = { title: "Patients", description: "Search assigned patients and review their fictional clinical profiles." };

export default function Page() {
  return <PatientDirectory />;
}
