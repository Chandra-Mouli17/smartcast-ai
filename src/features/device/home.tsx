"use client";

import { useCopy, Text } from "@/components/ui/language-provider";
import Link from "next/link";
import type { ReactNode } from "react";
import { Activity, ArrowRight, ChevronRight, Droplets, Hand, Thermometer } from "lucide-react";
import { BatteryIndicator, ConnectivityIndicator } from "@/components/dashboard/indicators";
import type { DeviceHistory } from "@/types/telemetry";
import { useDevice } from "./demo";
import { DeviceEvent, DeviceFallback, DeviceNotice, LastUpdate } from "./status";

export function HomeDevice({history,children}: {history: DeviceHistory; children: ReactNode}) {
  const copy = useCopy();
  const device = useDevice(history);
  if (!device.latest) return <><DeviceFallback status={device.status} />{children}</>;
  const {latest,status} = device;
  const previous = status !== "connected";
  const metrics = [
    {icon:Thermometer, label:"Temperature", value:latest.environment.temperatureCelsius === null ? "Unavailable" : latest.environment.temperatureCelsius + " °C"},
    {icon:Droplets, label:"Relative humidity", value:latest.environment.relativeHumidityPercent === null ? "Unavailable" : latest.environment.relativeHumidityPercent + "% RH"},
    {icon:Hand, label:"Contact force", value:latest.fsr[0]?.rawAdc == null ? "Unavailable" : "1 FSR sensor"},
    {icon:Activity, label:"Motion data", value:latest.motion.accelerationMetersPerSecondSquared ? "Available" : "Unavailable"},
  ];
  return <>
    <DeviceNotice status={status} />
    <section className="hero" aria-labelledby="device-title">
      <div className="hero-copy">
        <ConnectivityIndicator {...latest.connectivity} />
        <h2 id="device-title"><Text id="patient.my_smartcast" /></h2>
        <div className="hero-status">
          <BatteryIndicator {...latest.battery} />
          <span>{previous ? copy("Previous readings") : copy("Simulated data")}</span>
        </div>
        <LastUpdate at={latest.recordedAt} />
        <Link href="/patient/monitoring" prefetch={false} className="btn primary"><Text id="patient.view_monitoring" /> <ArrowRight aria-hidden="true" /></Link>
      </div>
      <div aria-hidden="true" className="cast-art"><span><Text id="recordsUI.concept_illustration" /></span></div>
    </section>
    <section aria-labelledby="sample-title">
      <h2 id="sample-title">{copy(previous ? "Previous simulated readings" : "Latest simulated readings")}</h2>
      <dl className="card sensor-strip">
        {metrics.map(({icon:Icon,label,value}) => <div key={label}>
          <dt><Icon aria-hidden="true" />{copy(label)}</dt>
          <dd>{copy(value)}</dd>
        </div>)}
      </dl>
    </section>
    {children}
    <Link href="/notifications" className="event-link">
      <span className="sr-only"><Text id="patient.recent_notification" /></span>
      <DeviceEvent device={device} /><ChevronRight aria-hidden="true" />
    </Link>
  </>;
}
