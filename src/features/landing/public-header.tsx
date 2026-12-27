"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { IconButton } from "@/components/ui/primitives";
import { ThemeMenu } from "@/components/layout/theme-menu";
import { LanguageMenu } from "@/components/ui/language-selector";

function SectionLinks() {
  return <>
    <a href="#home"><Text id="common.home" /></a>
    <a href="#features"><Text id="landing.features" /></a>
    <a href="#how-it-works"><Text id="landing.how_it_works" /></a>
  </>;
}

export function PublicHeader() {
  const copy = useCopy();
  return <header className="public-header">
    <div className="landing-width">
      <Brand />
      <nav aria-label={copy("Main")} className="wide-nav"><SectionLinks /></nav>
      <div className="public-tools">
        <LanguageMenu />
        <ThemeMenu />
        <Link href="/login" className="btn primary sign-in"><Text id="landing.sign_in" /></Link>
        <IconButton className="menu-button" label={copy("Navigation menu")} popoverTarget="public-menu">
          <Menu aria-hidden="true" />
        </IconButton>
      </div>
      <nav popover="auto" id="public-menu" className="public-popover" aria-label={copy("Mobile")}
        onClick={event => {
          if ((event.target as Element).closest("a")) event.currentTarget.hidePopover();
        }}>
        <IconButton label={copy("Close menu")} popoverTarget="public-menu" popoverTargetAction="hide">
          <X aria-hidden="true" />
        </IconButton>
        <SectionLinks />
        <Link href="/login" className="btn primary"><Text id="landing.sign_in" /></Link>
      </nav>
    </div>
  </header>;
}
