import { Login } from "@/features/auth/entry";

export const metadata = { title: "Doctor sign-in", description: "Sign in or use a preview account to explore the clinical workspace." };

export default function Page() {
  return <Login role="doctor" connected={process.env.SMARTCAST_CONNECTED === "true"} />;
}
