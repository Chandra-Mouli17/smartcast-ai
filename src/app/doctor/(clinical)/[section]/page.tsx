import { notFound } from "next/navigation";
import { clinicalSections } from "@/constants/clinical-routes";
import { Card } from "@/components/ui/primitives";

export const dynamicParams = false;
export function generateStaticParams() {
  return clinicalSections.filter(({ key }) => key !== "patients" && key !== "monitoring" && key !== "alerts" && key !== "appointments").map(({ key }) => ({ section: key }));
}

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const match = clinicalSections.find(item => item.key === section);
  if (!match || match.key === "patients" || match.key === "monitoring" || match.key === "alerts" || match.key === "appointments") notFound();
  return <Card className="portal-card"><h2>Coming soon</h2><p>{match.description}</p></Card>;
}
