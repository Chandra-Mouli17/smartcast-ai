"use client";

import { Text, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Droplets, Hand, Pause, Play, RotateCw, Thermometer } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";
import { BatteryIndicator, ConnectivityIndicator, SensorMetricCard } from "@/components/dashboard/indicators";
import { ChartContainer } from "@/components/charts/chart-container";
import { symptomDiaryPath } from "@/constants/routes";
import { SensorChart } from "@/components/charts/sensor-chart";
import { prototype } from "@/data/mock/telemetry";
import { useDevice, useDeviceDemo, useLocalTime } from "@/features/device/demo";
import { DeviceFallback, DeviceNotice, LastUpdate, type WithData } from "@/features/device/status";
import { measurement, trend, type Metric } from "@/lib/trends";
import { freshnessLabels, localClock, sampleTime, telemetryFreshness, unavailableAssessments } from "@/services/device";
import { ranges, type Range } from "@/services/telemetry-stream";
import type { DeviceHistory, SensorReading, Vector3 } from "@/types/telemetry";
import "./monitoring.css";

const sensors = {
  temperature:{label:"Temperature",unit:"°C",icon:Thermometer,caption:"Cast environment"},
  humidity:{label:"Relative humidity",unit:"% RH",icon:Droplets,caption:"Environment"},
  force:{label:"Contact force",unit:"ADC counts",icon:Hand,caption:"1 FSR · Uncalibrated"},
  motion:{label:"Movement",unit:"m/s²",icon:Activity,caption:"Acceleration magnitude"},
};
type Sensor = keyof typeof sensors | "orientation";
const choices = Object.keys(sensors) as (keyof typeof sensors)[];
const periods = Object.keys(ranges) as Range[];

export function MonitoringView({readings}: {readings: DeviceHistory}) {
  const device = useDevice(readings);
  return <div className="stack monitoring">
    <div className="monitoring-symptoms">
      <div><h2><Text id="wallet.how_are_you_feeling" /></h2><p className="muted"><Text id="wallet.symptom_reports_stay_in_this_demo_session" /></p></div>
      <Link className="btn primary" href={symptomDiaryPath} prefetch={false}><Text id="wallet.report_symptoms" /></Link>
    </div>
    {device.latest ? <MonitoringPanel device={device} /> : <DeviceFallback status={device.status} />}
  </div>;
}

function MonitoringPanel({device}: {device:WithData}) {
  const locale = useDisplayLocale();
  const copy = useCopy();
  const {source,mode,select} = useDeviceDemo();
  const local = useLocalTime();
  const [sensor,setSensor] = useState<Sensor>("temperature");
  const [range,setRange] = useState<Range>("1 hour");
  const [now,setNow] = useState(0);
  const {latest,status,history} = device;
  const metric:Metric = sensor === "orientation" ? "rotation" : sensor;
  const unit = sensor === "orientation" ? "rad/s" : sensors[sensor].unit;
  const name = sensor === "orientation" ? "Angular speed" : sensor === "motion" ? "Acceleration" : sensors[sensor].label;
  const points = useMemo(()=>trend(history,metric,range),[history,metric,range]);
  useEffect(() => {
    if (source.fixed) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [source.fixed]);
  const recordedAt = Date.parse(latest.recordedAt);
  const freshness = telemetryFreshness(latest, source.fixed ? recordedAt : Math.max(now, recordedAt), status === "stale");
  const previous = status !== "connected" || freshness === "stale";
  const paused = status === "paused";
  const live = local && !source.fixed && !previous;
  const sensorsUnavailable = latest.connectivity.status === "connected" &&
    choices.every(key => measurement(latest, key) === null) && latest.motion.angularVelocityRadiansPerSecond === null;
  return <>
    <div className="stream-bar">
      <div>
        <strong className={live ? "stream-live" : ""}>{live ? copy("Live simulation") :
          previous ? copy("Previous simulated readings") : copy("Simulated device readings")}</strong>
        <LastUpdate at={latest.recordedAt} label={status === "disconnected" ? copy("Last received reading") : copy("Latest reading")} precision="minute" />
      </div>
      <div className="stream-state">
        <ConnectivityIndicator {...latest.connectivity} />
        <BatteryIndicator {...latest.battery} />
        <span className="muted">{status === "disconnected" && freshness === "current" ? copy("Recent reading") : copy(freshnessLabels[freshness])}</span>
      </div>
      {local && !source.fixed && (mode === "connected" || paused) &&
        <Button variant="outline" aria-label={paused ? copy("Resume simulation") : copy("Pause simulation")}
          onClick={()=>select(paused ? "connected" : "paused")}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          {paused ? copy("Resume") : copy("Pause")}
        </Button>}
    </div>
    <DeviceNotice status={status} />
    {sensorsUnavailable && <p className="muted"><Text id="monitoring.the_device_is_connected_sensor_readings_are_unavailable" /></p>}
    <div className="sensor-grid" role="group" aria-label={copy("Select a sensor to view its history")}>
      {choices.map(key=>{
        const {icon,label,unit,caption} = sensors[key];
        const value = measurement(latest,key);
        const last = value === null ? history.findLast(row=>measurement(row,key) !== null) : latest;
        return <SensorMetricCard key={key} icon={icon} label={label} value={value} unit={unit}
          selected={sensor === key} choose={()=>setSensor(key)}>
          <span className="sensor-caption">{copy(caption)}</span>
          {key === "force" && unavailableAssessments.pressure.status === "unavailable" &&
            <span className="sensor-caption"><Text id="monitoring.pressure_classification_unavailable" /></span>}
          {key === "motion" && <>
            <span className="sensor-caption">{copy(vector(latest.motion.accelerationMetersPerSecondSquared))}</span>
            {unavailableAssessments.movement.status === "unavailable" &&
              <span className="sensor-caption"><Text id="monitoring.movement_classification_unavailable" /></span>}
          </>}
          {value === null && <span className="sensor-caption">{last ?
            <><Text id="monitoring.last_valid" /> <time dateTime={last.recordedAt}>{sampleTime(last.recordedAt,local, undefined, locale)}</time></> : copy("No valid reading")}</span>}
        </SensorMetricCard>;
      })}
      <button type="button" className="card sensor-choice orientation-choice" aria-pressed={sensor === "orientation"}
        onClick={() => setSensor("orientation")}>
        <span><RotateCw size={18} aria-hidden="true" /><Text id="patient.orientation" /></span>
        {unavailableAssessments.orientation.status === "unavailable" && <span><Text id="monitoring.orientation_estimation_unavailable" /></span>}
        <span className="sensor-caption"><Text id="monitoring.angular_velocity_rad_s" /> · {copy(vector(latest.motion.angularVelocityRadiansPerSecond))}</span>
      </button>
    </div>
    <section className="trend" aria-label={copy("Sensor history")}>
      <ChartContainer title={copy("{sensor} history ({unit})", {sensor:copy(name),unit})} empty={!points.some(point=>point.value !== null)}
        controls={<>
          <div className="periods" role="group" aria-label={copy("History range")}>
            {periods.map(period=><button key={period} type="button" aria-pressed={period === range}
              onClick={()=>setRange(period)}>{copy(period)}</button>)}
          </div>
          <p className="muted"><Text id="monitoring.synthetic_history" /> · {local ? copy("Local time") : "UTC"} · {copy(range)}</p>
          {(sensor === "motion" || sensor === "orientation") && <div className="periods" role="group" aria-label={copy("Motion measurement")}>
            <button type="button" aria-pressed={sensor === "motion"} onClick={()=>setSensor("motion")}><Text id="patient.acceleration" /></button>
            <button type="button" aria-pressed={sensor === "orientation"} onClick={()=>setSensor("orientation")}><Text id="monitoring.angular_speed" /></button>
          </div>}
        </>}
        table={()=><table>
          <caption>{copy(name)} · {copy("Simulated history")} · {copy(range)}</caption>
          <thead><tr><th scope="col">{local ? copy("Local time") : "UTC"}</th><th scope="col">{copy(name)} ({unit})</th></tr></thead>
          <tbody>{points.map(point=>{
            const iso = new Date(point.time).toISOString();
            return <tr key={iso}><th scope="row"><time dateTime={iso}>{sampleTime(iso,local, undefined, locale)}</time></th>
              <td>{point.value ?? copy("Unavailable")}</td></tr>;
          })}</tbody>
        </table>}>
        <SensorChart points={points} range={range} name={copy(name)} unit={unit} />
      </ChartContainer>
    </section>
    <SensorDetails latest={latest} local={local} />
  </>;
}

function vector(value:Vector3 | null) {
  return value ? `X ${value.x} · Y ${value.y} · Z ${value.z}` : "Unavailable";
}

function SensorDetails({latest,local}:{latest:SensorReading;local:boolean}) {
  const locale = useDisplayLocale();
  const copy = useCopy();
  const {motion,environment,fsr,recordedAt} = latest;
  const pressure = environment.atmosphericPressureHpa;
  return <details className="card technical">
    <summary><Text id="monitoring.technical_sensor_details" /></summary>
    <div className="two-up">
      <Card>
        <h2>{prototype.environment} · <Text id="monitoring.environment" /></h2>
        <p><Text id="monitoring.atmospheric_pressure" /> {pressure === null ? copy("Unavailable") : pressure+" hPa"}</p>
        <p className="muted"><Text id="monitoring.temperature_and_humidity_describe_the_environment_around_the_sensor" /></p>
      </Card>
      <Card>
        <h2><Text id="analyticsUI.fsr_contact_variation" /></h2>
        {fsr.map(s=><p key={s.sensorId}>{s.sensorId} · {s.rawAdc === null ? copy("Unavailable") : s.rawAdc+" ADC counts"}</p>)}
        <p className="muted"><Text id="monitoring.raw_adc_counts_are_uncalibrated_they_cannot_measure_pressure_inside_the_limb" /></p>
      </Card>
      <Card>
        <h2>{prototype.motion} · <Text id="landing.movement" /></h2>
        <dl>
          <dt><Text id="monitoring.acceleration_m_s" /></dt><dd>{copy(vector(motion.accelerationMetersPerSecondSquared))}</dd>
          <dt><Text id="monitoring.angular_velocity_rad_s" /></dt><dd>{copy(vector(motion.angularVelocityRadiansPerSecond))}</dd>
        </dl>
      </Card>
      <Card>
        <h2>{prototype.board} · <Text id="monitoring.simulation" /></h2>
        <p><Text id="monitoring.device_id" /> {latest.deviceId}</p>
        <p><Text id="monitoring.last_received" /> <time dateTime={latest.connectivity.lastSeenAt}>{sampleTime(latest.connectivity.lastSeenAt,local, undefined, locale)}</time></p>
        <p><Text id="monitoring.sample_time" /> <time dateTime={recordedAt}>{local ? localClock(recordedAt, locale) : recordedAt.slice(11,19)+" UTC"}</time></p>
      </Card>
    </div>
  </details>;
}
