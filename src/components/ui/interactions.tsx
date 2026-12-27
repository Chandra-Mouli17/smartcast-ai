"use client";

import { useCopy } from "@/components/ui/language-provider";
import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { Button, IconButton } from "./primitives";

type Trigger = { label: string; children: ReactNode };

export function Dialog({ label, title, children }: Trigger & { title: string }) {
  const copy = useCopy();
  const id = useId();
  const modal = useRef<HTMLDialogElement>(null);
  return <>
    <Button variant="outline" onClick={() => modal.current?.showModal()}>{label}</Button>
    <dialog ref={modal} aria-labelledby={id}>
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 id={id}>{title}</h2>
        <IconButton label={copy("Close dialog")} onClick={() => modal.current?.close()}><X aria-hidden="true" /></IconButton>
      </div>
      {children}
    </dialog>
  </>;
}

// Native auto popovers provide light dismissal, Escape and keyboard focus order.
export function Dropdown({ label, children }: Trigger) {
  const id = useId();
  return <>
    <Button variant="outline" popoverTarget={id}>{label}<ChevronDown aria-hidden="true" /></Button>
    <div popover="auto" className="dropdown" id={id} onClick={e => {
      if ((e.target as Element).closest("a,button")) e.currentTarget.hidePopover();
    }}>{children}</div>
  </>;
}

export function Tooltip({label, children}: Trigger) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  return <span className="tooltip" onMouseEnter={() => setDismissed(false)} onFocus={() => setDismissed(false)}
    onKeyDown={e => { if (e.key === "Escape") setDismissed(true); }}>
    <button type="button" aria-describedby={id}>{label}</button>
    <span role="tooltip" hidden={dismissed} id={id}>{children}</span>
  </span>;
}

type Tab = { label: string; content: ReactNode };
export function Tabs({label, items}: {label: string; items: readonly [Tab, ...Tab[]]}) {
  const id = useId();
  const [active, setActive] = useState(0);
  return <div>
    <div role="tablist" aria-label={label} className="tabs">
      {items.map(({ label }, index) => <button type="button" role="tab" key={label}
        id={id + "-tab-" + index} aria-selected={index === active} aria-controls={id + "-panel-" + index}
        tabIndex={index === active ? 0 : -1} onClick={() => setActive(index)}
        onKeyDown={e => {
          const count = items.length;
          const keys: Record<string, number> = {
            Home: 0, End: count - 1, ArrowRight: (index + 1) % count, ArrowLeft: (index + count - 1) % count,
          };
          const next = keys[e.key];
          if (next === undefined) return;
          e.preventDefault();
          setActive(next);
          document.getElementById(id + "-tab-" + next)?.focus();
        }}>{label}</button>)}
    </div>
    {items.map(({ label, content }, index) => <div key={label} role="tabpanel" tabIndex={0}
      id={id + "-panel-" + index} aria-labelledby={id + "-tab-" + index} hidden={index !== active}
      className="pt-4">{content}</div>)}
  </div>;
}
