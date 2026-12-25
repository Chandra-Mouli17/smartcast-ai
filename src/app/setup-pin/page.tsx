import { PinSetup } from "@/features/auth/verification";
import { getRoute } from "@/constants/routes";

export const metadata = { title: getRoute("/setup-pin").title };

export default function Page() {
  return <PinSetup />;
}
