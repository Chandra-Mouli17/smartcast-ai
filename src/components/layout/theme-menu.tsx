"use client";

import { SunMoon } from "lucide-react";
import { IconButton } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";

export function ThemeMenu() {
  return <>
    <IconButton label="Choose theme" popoverTarget="public-theme"><SunMoon aria-hidden="true" /></IconButton>
    <div popover="auto" id="public-theme" className="public-popover" onClick={event => {
      if ((event.target as Element).closest("button")) event.currentTarget.hidePopover();
    }}>
      <ThemeSelector />
    </div>
  </>;
}
