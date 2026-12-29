import { Text, Label } from "@/components/ui/language-provider";
import { notFound } from "next/navigation";
import { clinicalSections } from "@/constants/clinical-routes";
import { Card } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";
import { LanguageSelector } from "@/components/ui/language-selector";
import { samples } from "@/data/mock/accounts";

export const dynamicParams = false;
export function generateStaticParams() {
  return [{ section: "settings" }, { section: "profile" }];
}

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const match = clinicalSections.find(item => item.key === section);
  return match ? { title: match.title, description: match.description } : {};
}

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const match = clinicalSections.find(item => item.key === section);
  if (!match || (match.key !== "settings" && match.key !== "profile")) notFound();
  const clinician = samples.professional;
  return <Card className="review-card">
    {match.key === "settings" ? <>
      <h2><Text id="common.appearance" /></h2><ThemeSelector />
      <LanguageSelector />
    </> : <>
      <h2><Text id="doctor.clinician_profile" /></h2><h3>{clinician.name}</h3>
      <p><Label source={clinician.speciality} /> · {clinician.clinic}</p>
      <p><Text id="recordsUI.demo_registration" /> {clinician.registration}</p>
    </>}
    <p><Label source={match.description} /></p>
  </Card>;
}
