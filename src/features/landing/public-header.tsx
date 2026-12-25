"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { IconButton } from "@/components/ui/primitives";
import { ThemeMenu } from "@/components/layout/theme-menu";

function SectionLinks() {
  return <>
    <a href="#home">Home</a>
    <a href="#features">Features</a>
    <a href="#how-it-works">How It Works</a>
  </>;
}

export function PublicHeader() {
  return <header className="public-header">
    <div className="landing-width">
      <Brand />
      <nav aria-label="Main" className="wide-nav"><SectionLinks /></nav>
      <div className="public-tools">
        <ThemeMenu />
        <Link href="/login" className="btn primary sign-in">Sign In</Link>
        <IconButton className="menu-button" label="Navigation menu" popoverTarget="public-menu">
          <Menu aria-hidden="true" />
        </IconButton>
      </div>
      <nav popover="auto" id="public-menu" className="public-popover" aria-label="Mobile"
        onClick={event => {
          if ((event.target as Element).closest("a")) event.currentTarget.hidePopover();
        }}>
        <IconButton label="Close menu" popoverTarget="public-menu" popoverTargetAction="hide">
          <X aria-hidden="true" />
        </IconButton>
        <SectionLinks />
        <Link href="/login" className="btn primary">Sign In</Link>
      </nav>
    </div>
  </header>;
}
