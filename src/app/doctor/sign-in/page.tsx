import { Login } from "@/features/auth/entry";

export const metadata = { title: "Doctor Portal" };

export default function Page() {
  return <Login role="doctor" connected={process.env.SMARTCAST_CONNECTED === "true"} />;
}
