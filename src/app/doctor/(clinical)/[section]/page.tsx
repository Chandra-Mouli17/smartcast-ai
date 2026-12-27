import { notFound } from "next/navigation";
import { clinicalSections } from "@/constants/clinical-routes";
import { Card } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";
import { samples } from "@/data/mock/accounts";

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ section: "settings" }, { section: "profile" }];
}

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const match = clinicalSections.find(item => item.key === section);
  if (!match || (match.key !== "settings" && match.key !== "profile")) notFound();
  const clinician = samples.professional;
  return <Card className="review-card">
    {match.key === "settings" ? <>
      <h2>Appearance</h2><ThemeSelector />
    </> : <>
      <h2>Clinician profile</h2><h3>{clinician.name}</h3>
      <p>{clinician.speciality} · {clinician.clinic}</p>
      <p>Demo registration {clinician.registration}</p>
    </>}
    <p>{match.description}</p>
  </Card>;
}
