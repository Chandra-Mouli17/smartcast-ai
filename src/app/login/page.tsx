import { Login } from "@/features/auth/entry";
import { parseRole } from "@/lib/auth";

export const metadata = { title: "Login" };

export default async function Page({ searchParams }: {searchParams: Promise<{role?: string | string[]}>}) {
  const role = parseRole((await searchParams).role);
  return <Login key={role ?? "choose"} role={role} />;
}
