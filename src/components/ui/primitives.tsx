import type { ComponentProps, ReactNode } from "react";
import { AlertCircle, Info, Inbox, LoaderCircle, TriangleAlert } from "lucide-react";

type ButtonProps = ComponentProps<"button"> & { variant?: "primary" | "outline" };
export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return <button type="button" className={`btn ${variant} ${className}`} {...props} />;
}
export function IconButton({ label, className = "", ...props }: ComponentProps<"button"> & { label: string }) {
  return <button type="button" aria-label={label} className={"icon-button " + className} {...props} />;
}

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={"card " + className} {...props} />;
}

type Tone = "positive" | "info" | "warning" | "danger" | "neutral";
type Message = { children: ReactNode; tone?: Tone };
export function StatusBadge({ children, tone = "neutral" }: Message) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function Alert({ children, tone = "info" }: Message) {
  const Icon = tone === "danger" ? AlertCircle : tone === "warning" ? TriangleAlert : Info;
  return <div className={"notice " + tone} role={tone === "danger" ? "alert" : "status"}>
    <Icon aria-hidden="true" /><div>{children}</div>
  </div>;
}

type Labelled = { label: string };
export function Input({label, ...props}: Labelled & ComponentProps<"input">) {
  return <label className="field">{label}<input {...props} /></label>;
}
export function Select({label, ...props}: Labelled & ComponentProps<"select">) {
  return <label className="field">{label}<select {...props} /></label>;
}
export function Textarea({label, ...props}: Labelled & ComponentProps<"textarea">) {
  return <label className="field">{label}<textarea {...props} /></label>;
}
type ToggleProps = Labelled & Omit<ComponentProps<"input">, "type">;
export function Checkbox({label, ...props}: ToggleProps) {
  return <label className="toggle"><input {...props} type="checkbox" />{label}</label>;
}
export function Switch(props: ToggleProps) {
  return <Checkbox {...props} role="switch" />;
}
export function Spinner({ label = "Loading" }: { label?: string }) {
  return <span role="status" className="inline-flex items-center gap-2"><LoaderCircle className="spin" aria-hidden="true" />{label}</span>;
}
export function Skeleton() {
  return <div aria-hidden="true" className="skeleton" />;
}
export function EmptyState({ title, children, icon = <Inbox aria-hidden="true" /> }:
  { title: string; children: ReactNode; icon?: ReactNode }) {
  return <div className="empty">{icon}<h2>{title}</h2><div className="muted">{children}</div></div>;
}
export function ErrorState({ children }: { children: ReactNode }) {
  return <Alert tone="danger">{children}</Alert>;
}
export function ProgressBar({label, value}: Labelled & {value: number}) {
  return <label className="field">{label}<progress value={value} max={100}>{value}%</progress></label>;
}
