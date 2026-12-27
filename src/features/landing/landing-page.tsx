"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import Image from "next/image";
import {
  Activity, ArrowRight, BatteryCharging, ChartNoAxesCombined, CirclePlay, Cpu, FlaskConical,
  Radio, ScanLine, ShieldPlus, Thermometer, UsersRound, Wallet,
} from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ExploreLink } from "@/features/device/demo";
import { PublicHeader } from "./public-header";
import { PortalLinks } from "./portal-links";
import "./landing.css";

const features = [
  { icon: Activity, title: "Cast monitoring", text: "Explore sample readings for contact force, temperature, humidity and movement." },
  { icon: BatteryCharging, title: "Device status", text: "Check the simulated battery level, charging status and device connection." },
  { icon: Wallet, title: "Smart Wallet", text: "A planned space for your prescriptions, reports and checkup history." },
  { icon: UsersRound, title: "Connected care", text: "Share trends with your treating doctor once authorised access is available." },
];

const steps = [
  { icon: ScanLine, title: "Collect", text: "Sensors on the cast would measure movement, local contact force and conditions around the cast." },
  { icon: Cpu, title: "Transmit", text: "An ESP32-C3 chip would send the sensor readings over Wi-Fi." },
  { icon: ChartNoAxesCombined, title: "Organise", text: "The platform would process readings and arrange them by time to show changes." },
  { icon: UsersRound, title: "Review", text: "Patients and authorised doctors would review the readings and trends in their portals." },
];

export function LandingPage() {
  const copy = useCopy();
  return <div className="landing" id="home">
    <a href="#main-content" className="skip"><Text id="common.skip_to_main_content" /></a>
    <PublicHeader />
    <main id="main-content" tabIndex={-1}>
      <section className="intro" aria-labelledby="intro-title">
        <div className="landing-width">
          <div className="intro-text">
            <span className="research-label"><FlaskConical aria-hidden="true" /><Text id="landing.research_prototype" /></span>
            <h1 id="intro-title"><Text id="landing.smarter_cast" /> <span><Text id="landing.monitoring" /></span></h1>
            <p><Text id="landing.smartcast_ai_is_designed_to_bring_orthopaedic_cast_sensor_readings_health_records_and_communicat" /></p>
            <div className="intro-actions">
              <a className="btn primary" href="#portals"><Text id="landing.get_started" /> <ArrowRight aria-hidden="true" /></a>
              <ExploreLink className="btn outline">
                <CirclePlay aria-hidden="true" /><Text id="landing.explore_demo" />
              </ExploreLink>
            </div>
          </div>
          <figure className="concept">
            <Image src="/cast.svg" width={600} height={340} preload
              alt={copy("Concept for a teal orthopaedic cast with an attached sensor module")} />
            <span className="reading-label temperature"><Thermometer aria-hidden="true" /><Text id="landing.temperature" /></span>
            <span className="reading-label motion"><Radio aria-hidden="true" /><Text id="landing.movement" /></span>
            <figcaption><Text id="landing.device_concept_illustration" /></figcaption>
          </figure>
        </div>
      </section>
      <section className="landing-width public-section" id="features" aria-labelledby="features-heading" tabIndex={-1}>
        <h2 id="features-heading"><Text id="landing.key_features" /></h2>
        <ul className="feature-list">
          {features.map(({ icon: Icon, title, text }) => <li key={title}>
            <span className="tile"><Icon aria-hidden="true" /></span>
            <h3>{copy(title)}</h3><p>{copy(text)}</p>
          </li>)}
        </ul>
      </section>
      <section className="process public-section" id="how-it-works" aria-labelledby="process-heading" tabIndex={-1}>
        <div className="landing-width">
          <h2 id="process-heading"><Text id="landing.how_it_works" /></h2>
          <p className="section-note"><Text id="landing.the_demo_uses_simulated_readings_here_s_how_the_planned_device_would_work" /></p>
          <ol className="step-list">
            {steps.map(({ icon: Icon, title, text }, index) => <li key={title}>
              <div className="step-icon"><Icon aria-hidden="true" /></div>
              <h3>{index + 1}. {copy(title)}</h3><p>{copy(text)}</p>
            </li>)}
          </ol>
        </div>
      </section>
      <section className="landing-width public-section" id="portals" aria-labelledby="portals-heading" tabIndex={-1}>
        <h2 id="portals-heading"><Text id="landing.choose_your_portal" /></h2>
        <p className="section-note"><Text id="landing.preview_the_sign_in_page_for_your_role_both_demos_are_public_and_contain_no_personal_health_reco" /></p>
        <PortalLinks />
      </section>
    </main>
    <footer className="public-footer">
      <div className="landing-width">
        <div className="footer-row">
          <Brand />
          <nav aria-label={copy("Footer")}>
            <a href="#home"><Text id="common.home" /></a>
            <a href="#features"><Text id="landing.features" /></a>
            <a href="#how-it-works"><Text id="landing.how_it_works" /></a>
            <a href="#portals"><Text id="landing.portals" /></a>
            <ExploreLink className=""><Text id="common.patient_demo" /></ExploreLink>
          </nav>
        </div>
        <p><ShieldPlus aria-hidden="true" /><Text id="landing.smartcast_ai_is_a_monitoring_and_early_warning_research_prototype_it_does_not_provide_a_medical_" /></p>
      </div>
    </footer>
  </div>;
}
