import { Login } from "@/features/auth/entry";

export const metadata = { title: "Doctor Portal" };

export default function Page() {
  return <Login role="doctor" />;
}
