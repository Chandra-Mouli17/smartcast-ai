import { NotificationPreview } from "@/features/device/notification";
import { readDevice } from "@/services/sensor-service";
import "@/features/device/device.css";

export const metadata = { title:"Notifications" };

export default async function Page() {
  return <NotificationPreview history={await readDevice()} />;
}
