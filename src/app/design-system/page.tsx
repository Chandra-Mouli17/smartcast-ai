import { notFound } from "next/navigation";
import Link from "next/link";
import { Dialog, Dropdown, Tabs, Tooltip } from "@/components/ui/interactions";
import {
  Alert, Button, Card, Checkbox, EmptyState, ErrorState, Input, ProgressBar, Select,
  Skeleton, Spinner, StatusBadge, Switch, Textarea,
} from "@/components/ui/primitives";

export default function DesignSystem() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <div className="two-up">
    <Card className="stack">
      <h2>Form controls</h2>
      <Input label="Sample field" placeholder="Example" />
      <Select label="Time format"><option>24 hours</option><option>12 hours</option></Select>
      <Textarea label="Sample text" />
      <Checkbox label="Example checkbox" />
      <Switch label="Example switch" />
      <Button disabled>Disabled button</Button>
    </Card>
    <Card className="stack">
      <h2>Interactions</h2>
      <Tabs label="Component states" items={[
        {label:"Loading", content:<><Spinner /><Skeleton /></>},
        {label:"Empty", content:<EmptyState title="No items">Example empty state</EmptyState>},
      ]} />
      <Dialog label="Open dialog" title="Example dialog">Press Escape or use the close button.</Dialog>
      <Dropdown label="Examples">
        <Link href="/patient/monitoring">Sensor metrics and chart</Link>
        <Link href="/patient/battery">Battery and connectivity</Link>
      </Dropdown>
      <Tooltip label="About this preview">Controls here use temporary examples.</Tooltip>
      <ProgressBar label="Sample progress" value={60} />
      <div><StatusBadge tone="positive">Complete</StatusBadge></div>
      <Alert>Preview only. Nothing is submitted.</Alert>
      <Alert tone="warning">Example warning</Alert>
      <ErrorState>Example error message</ErrorState>
    </Card>
  </div>;
}
