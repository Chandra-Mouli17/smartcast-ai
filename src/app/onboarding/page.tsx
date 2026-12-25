import { Onboarding } from "@/features/auth/onboarding";
import { getRoute } from "@/constants/routes";

export const metadata = { title: getRoute("/onboarding").title };

export default function Page() {
  return <Onboarding />;
}
