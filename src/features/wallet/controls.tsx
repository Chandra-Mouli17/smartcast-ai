
import { Label, Text, useCopy } from "@/components/ui/language-provider";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, ErrorState } from "@/components/ui/primitives";

export const missing = "Not recorded";

export function dateLabel(value: string, locale: string) {
  return value ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value)) : missing;
}

export function localDateTime(value: string, locale: string) {
  const date = new Date(value);
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function Fields({ items }: { items: [string, ReactNode][] }) {
  return <dl className="wallet-fields">
    {items.map(([label, value]) => <div key={label}><dt><Label source={label} /></dt><dd>{!value || value === missing ? <Label source={missing} /> : value}</dd></div>)}
  </dl>;
}

export function EditForm({ title, children, cancel, save, submitLabel = "Save" }: {
  title: string; children: ReactNode; cancel: () => void; save: (form: FormData) => void; submitLabel?: string;
}) {
  const copy = useCopy();
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
  }, []);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  return <form ref={formRef} className="wallet-form" noValidate aria-label={copy(title)} onSubmit={event => {
    event.preventDefault();
    try {
      save(new FormData(event.currentTarget));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save. Try again.");
      errorRef.current?.focus();
    }
  }}>
    {error && <div ref={errorRef} tabIndex={-1}><ErrorState>{error}</ErrorState></div>}
    {children}
    <div className="wallet-actions">
      <Button type="submit">{submitLabel}</Button><Button variant="outline" onClick={cancel}><Text id="common.cancel" /></Button>
    </div>
  </form>;
}

export function field(form: FormData, name: string) {
  return String(form.get(name) ?? "");
}
