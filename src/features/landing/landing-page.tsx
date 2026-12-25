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
  return <div className="landing" id="home">
    <a href="#main-content" className="skip">Skip to main content</a>
    <PublicHeader />
    <main id="main-content" tabIndex={-1}>
      <section className="intro" aria-labelledby="intro-title">
        <div className="landing-width">
          <div className="intro-text">
            <span className="research-label"><FlaskConical aria-hidden="true" />Research prototype</span>
            <h1 id="intro-title">Smarter Cast <span>Monitoring.</span></h1>
            <p>SmartCast AI is designed to bring orthopaedic cast sensor readings, health records and communication with your doctor together in one place.</p>
            <div className="intro-actions">
              <a className="btn primary" href="#portals">Get Started <ArrowRight aria-hidden="true" /></a>
              <ExploreLink className="btn outline">
                <CirclePlay aria-hidden="true" />Explore Demo
              </ExploreLink>
            </div>
          </div>
          <figure className="concept">
            <Image src="/cast.svg" width={600} height={340} preload
              alt="Concept for a teal orthopaedic cast with an attached sensor module" />
            <span className="reading-label temperature"><Thermometer aria-hidden="true" />Temperature</span>
            <span className="reading-label motion"><Radio aria-hidden="true" />Movement</span>
            <figcaption>Device concept illustration</figcaption>
          </figure>
        </div>
      </section>
      <section className="landing-width public-section" id="features" aria-labelledby="features-heading" tabIndex={-1}>
        <h2 id="features-heading">Key features</h2>
        <ul className="feature-list">
          {features.map(({ icon: Icon, title, text }) => <li key={title}>
            <span className="tile"><Icon aria-hidden="true" /></span>
            <h3>{title}</h3><p>{text}</p>
          </li>)}
        </ul>
      </section>
      <section className="process public-section" id="how-it-works" aria-labelledby="process-heading" tabIndex={-1}>
        <div className="landing-width">
          <h2 id="process-heading">How it works</h2>
          <p className="section-note">The demo uses simulated readings. Here’s how the planned device would work.</p>
          <ol className="step-list">
            {steps.map(({ icon: Icon, title, text }, index) => <li key={title}>
              <div className="step-icon"><Icon aria-hidden="true" /></div>
              <h3>{index + 1}. {title}</h3><p>{text}</p>
            </li>)}
          </ol>
        </div>
      </section>
      <section className="landing-width public-section" id="portals" aria-labelledby="portals-heading" tabIndex={-1}>
        <h2 id="portals-heading">Choose your portal</h2>
        <p className="section-note">Preview the sign-in page for your role. Both demos are public and contain no personal health records.</p>
        <PortalLinks />
      </section>
    </main>
    <footer className="public-footer">
      <div className="landing-width">
        <div className="footer-row">
          <Brand />
          <nav aria-label="Footer">
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#portals">Portals</a>
            <ExploreLink className="">Patient demo</ExploreLink>
          </nav>
        </div>
        <p><ShieldPlus aria-hidden="true" />SmartCast AI is a monitoring and early-warning research prototype. It does not provide a medical diagnosis.</p>
      </div>
    </footer>
  </div>;
}
