import { Login } from "@/features/auth/entry";

export const metadata = { title: "Patient sign-in", description: "Sign in or explore the patient portal with a preview account." };

export default function Page() {
  return <Login role="patient" connected={process.env.SMARTCAST_CONNECTED === "true"} />;
}
