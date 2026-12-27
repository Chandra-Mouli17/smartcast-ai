import { Text } from "@/components/ui/language-provider";
import { Card } from "@/components/ui/primitives";
import { useState, type ReactNode } from "react";

export function ChartContainer({title, children, table, controls, empty}: {
  title:string; children:ReactNode; table:ReactNode | (() => ReactNode); controls?:ReactNode; empty?:boolean;
}) {
  const [expanded,setExpanded] = useState(false);
  return <Card>
    {controls ? <div className="trend-header"><h2>{title}</h2>{controls}</div> : <h2>{title}</h2>}
    <div className="chart">{empty ? <p className="muted"><Text id="monitoring.no_readings_available_for_this_range" /></p> : children}</div>
    {!empty && <details onToggle={event=>setExpanded(event.currentTarget.open)}><summary><Text id="common.view_data_table" /></summary>
      <div className="table-wrap" role="region" aria-label={title} tabIndex={0}>
        {typeof table === "function" ? expanded && table() : table}
      </div>
    </details>}
  </Card>;
}
