"use client";

import { Text, Label } from "@/components/ui/language-provider";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, ErrorState } from "@/components/ui/primitives";
import { localInputTime } from "@/services/symptom-diary";

export const field = (form: FormData, key: string) => String(form.get(key) ?? "");

export function utcInput(data: FormData, name: string) {
  const value = field(data, name);
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && localInputTime(date) === value ? date.toISOString() : "";
}

export function CareForm({ children, label, confirmation, onSave, cancel }: {
  children?: ReactNode;
  label: string;
  confirmation?: string;
  onSave: (key: string, form: FormData) => void;
  cancel?: () => void;
}) {
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelConfirm = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const message = useRef<HTMLDivElement>(null);
  const pending = useRef<FormData | null>(null);
  const saving = useRef(false);
  const key = useRef<string | null>(null);
  const title = useId();

  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") as HTMLAnchorElement | null : null;
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
          link.target === "_blank" || (link.pathname === location.pathname && link.search === location.search)) return;
      if (!window.confirm("Leave this form and discard unsaved changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);

  function save(data: FormData) {
    if (saving.current) return;
    saving.current = true;
    try {
      key.current ??= crypto.randomUUID();
      onSave(key.current, data);
      setError("");
      setDirty(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The change could not be saved.");
      requestAnimationFrame(() => message.current?.focus());
      saving.current = false;
    }
  }

  return <form className="care-form" noValidate onChange={() => setDirty(true)} onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!confirmation) { save(data); return; }
    pending.current = data;
    dialog.current?.showModal();
    cancelConfirm.current?.focus();
  }}>
    {children}
    {error && <div ref={message} tabIndex={-1}><ErrorState>{error}</ErrorState></div>}
    <div className="review-actions">
      <Button ref={trigger} type="submit">{label}</Button>
      {cancel && <Button variant="outline" onClick={() => {
        if (!dirty || window.confirm("Close this form and discard unsaved changes?")) cancel();
      }}><Text id="recordsUI.close_editor" /></Button>}
    </div>
    {confirmation && <dialog ref={dialog} className="review-dialog" aria-labelledby={title}
      onClose={() => { pending.current = null; trigger.current?.focus(); }}>
      <h3 id={title}><Label source={confirmation} /></h3>
      <div className="review-actions">
        <Button ref={cancelConfirm} variant="outline" onClick={() => dialog.current?.close()}><Text id="portalUI.cancel_confirmation" /></Button>
        <Button onClick={() => {
          const data = pending.current;
          pending.current = null;
          dialog.current?.close();
          if (data) save(data);
        }}><Text id="common.confirm" /></Button>
      </div>
    </dialog>}
  </form>;
}
