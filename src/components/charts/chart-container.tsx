import { Card } from "@/components/ui/primitives";
import type { ReactNode } from "react";

export function ChartContainer({title, children, table}: {title: string; children: ReactNode; table: ReactNode}) {
  return <Card>
    <h2>{title}</h2>
    <div className="chart">{children}</div>
    <details><summary>View data table</summary>
      <div className="table-wrap" role="region" aria-label={title} tabIndex={0}>{table}</div>
    </details>
  </Card>;
}
