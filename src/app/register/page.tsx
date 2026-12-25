import { Registration } from "@/features/auth/entry";
import { parseRole } from "@/lib/auth";

export const metadata = { title: "Register" };

export default async function Page({ searchParams }: {searchParams: Promise<{role?: string | string[]}>}) {
  return <Registration role={parseRole((await searchParams).role) ?? "patient"} />;
}
