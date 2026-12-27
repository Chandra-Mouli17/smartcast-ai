import { Text, useDisplayLocale, Label, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui/primitives";
import { bloodGroups, calculateAge, type MedicalProfileService } from "@/services/medical-profile";
import type { PatientMedicalProfile, PersonalDetails } from "@/types/medical-profile";
import { dateLabel, EditForm, field, Fields } from "./controls";

export function PatientDetails({ profile, service, today }: {
  profile: PatientMedicalProfile; service: MedicalProfileService; today: Date | null;
}) {
  const locale = useDisplayLocale();
  const copy = useCopy();
  const [editing, setEditing] = useState<"personal" | "emergency" | null>(null);
  const [notice, setNotice] = useState("");
  const personalHeading = useRef<HTMLHeadingElement>(null);
  const emergencyHeading = useRef<HTMLHeadingElement>(null);
  const { personal, emergency } = profile;
  const age = today ? calculateAge(personal.birthDate, today) : null;
  function close(message: string) {
    (editing === "personal" ? personalHeading : emergencyHeading).current?.focus();
    setEditing(null);
    setNotice(message);
  }

  return <>
    <p className="wallet-feedback" role="status"><Label source={notice} /></p>
    <Card className="wallet-section">
      <h2 ref={personalHeading} tabIndex={-1}><Text id="medicalHistory.personal_information" /></h2>
      {editing === "personal" ? <EditForm title="Edit personal information" cancel={() => close("Edit cancelled.")} save={form => {
        service.savePersonal({
          name: field(form, "name"), birthDate: field(form, "birthDate"), gender: field(form, "gender"),
          bloodGroup: field(form, "bloodGroup") as PersonalDetails["bloodGroup"],
        });
        close("Personal information saved.");
      }}>
        <Input name="name" label="Full name" defaultValue={personal.name} maxLength={100} required />
        <Input type="date" name="birthDate" label="Date of birth" defaultValue={personal.birthDate} />
        <Input name="gender" label="Gender (optional)" defaultValue={personal.gender} maxLength={60} />
        <Select name="bloodGroup" label="Blood group" defaultValue={personal.bloodGroup}>
          <option value=""><Text id="common.not_recorded" /></option>
          {bloodGroups.map(group => <option key={group}>{group}</option>)}
        </Select>
      </EditForm> : <>
        <Fields items={[
          ["Full name", personal.name], ["Date of birth", dateLabel(personal.birthDate, locale)],
          ["Age", age === null ? "" : copy("{age} years", { age })], ["Gender", personal.gender],
          ["Blood group", personal.bloodGroup], ["Patient reference ID", profile.reference],
          ["Registered phone number", profile.registeredPhone],
        ]} />
        <div className="wallet-actions">
          <Button variant="outline" disabled={editing !== null} onClick={() => { setNotice(""); setEditing("personal"); }}><Text id="medicalHistory.edit_personal_information" /></Button>
          <Link className="btn outline" href="/patient/profile"><Text id="common.account_settings" /></Link>
        </div>
      </>}
    </Card>
    <Card className="wallet-section">
      <h2 ref={emergencyHeading} tabIndex={-1}><Text id="medicalHistory.emergency_contact" /></h2>
      {editing === "emergency" ? <EditForm title="Edit emergency contact" cancel={() => close("Edit cancelled.")} save={form => {
        service.saveEmergency({ name: field(form, "name"), relationship: field(form, "relationship"), phone: field(form, "phone") });
        close("Emergency contact saved.");
      }}>
        <Input name="name" label="Contact name" defaultValue={emergency.name} maxLength={100} />
        <Input name="relationship" label="Relationship" defaultValue={emergency.relationship} maxLength={60} />
        <Input name="phone" type="tel" label="Contact phone number" defaultValue={emergency.phone} maxLength={16} />
      </EditForm> : <>
        <Fields items={[["Contact name", emergency.name], ["Relationship", emergency.relationship], ["Contact phone number", emergency.phone]]} />
        <Button variant="outline" disabled={editing !== null} onClick={() => { setNotice(""); setEditing("emergency"); }}><Text id="medicalHistory.edit_emergency_contact" /></Button>
      </>}
    </Card>
  </>;
}
