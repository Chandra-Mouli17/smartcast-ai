import { useState } from "react";
import { useLocale } from "next-intl";
import { Label, useCopy } from "@/components/ui/language-provider";
import { Button, Card } from "@/components/ui/primitives";
import { download, report } from "@/services/connected/client";
import type { Report } from "@/types/clinical-reports";
import { ReportPreview } from "../portal/report-preview";
import type { Context } from "./wallet";

export function Reports({patient,allowed,busy,run,state}:Context) {
  const [preview,setPreview] = useState<{state:Context["state"]; report:Report}>();
  const snapshot = preview?.state === state ? preview.report : undefined;
  const locale = useLocale();
  const copy = useCopy();
  return <>
    <h2 id="module-title" tabIndex={-1}><Label source="Reports Center" /></h2>
    <Card className="portal-card reports">
      <div className="portal-actions">
        <Button disabled={busy} onClick={() => run(async () => {
          setPreview(undefined);
          setPreview({state,report:await report(patient,false)});
        })}>Generate report</Button>
        {snapshot && allowed("export") && <Button variant="outline" disabled={busy} onClick={() => run(async () => {
          const current = await report(patient,true);
          const pdf = await (await import("@/services/report-pdf")).reportPdf(current,locale,copy);
          // A changed source or revoked section invalidates the pending export.
          const verified = await report(patient,true);
          if (JSON.stringify(verified.blocks) !== JSON.stringify(current.blocks)) throw new Error();
          download(new Blob([new Uint8Array(pdf)],{type:"application/pdf"}),"SmartCast-AI-" + current.id + ".pdf");
          setPreview({state,report:current});
        })}>Download PDF</Button>}
      </div>
      {snapshot && <ReportPreview report={snapshot} />}
    </Card>
  </>;
}
