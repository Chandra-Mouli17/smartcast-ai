import { PatientHome } from "@/features/device/patient-home";
import { readDevice } from "@/services/sensor-service";
import "@/features/device/device.css";

export const metadata = { title: "Home" };

export default async function Page() {
  return <PatientHome history={await readDevice()} />;
}
