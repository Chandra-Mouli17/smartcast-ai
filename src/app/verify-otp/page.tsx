import { Verification } from "@/features/auth/verification";
import { getRoute } from "@/constants/routes";

export const metadata = { title: getRoute("/verify-otp").title };

export default function Page() {
  return <Verification />;
}
