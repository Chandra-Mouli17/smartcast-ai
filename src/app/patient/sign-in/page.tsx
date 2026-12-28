import { Login } from "@/features/auth/entry";

export const metadata = { title: "Patient Portal" };

export default function Page() {
  return <Login role="patient" connected={process.env.SMARTCAST_CONNECTED === "true"} />;
}
