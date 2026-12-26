"use client";

import { useMemo, useState } from "react";
import { Activity, Droplets, Hand, Pause, Play, Thermometer } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";
import { BatteryIndicator, ConnectivityIndicator, SensorMetricCard } from "@/components/dashboard/indicators";
import { ChartContainer } from "@/components/charts/chart-container";
import { SensorChart } from "@/components/charts/sensor-chart";
import { prototype } from "@/data/mock/telemetry";
import { useDevice, useDeviceDemo, useLocalTime } from "@/features/device/demo";
import { DeviceFallback, DeviceNotice, LastUpdate, type WithData } from "@/features/device/status";
import { measurement, trend, type Metric } from "@/lib/trends";
import { localClock, sampleTime } from "@/services/device";
import { ranges, type Range } from "@/services/telemetry-stream";
import type { DeviceHistory, SensorReading, Vector3 } from "@/types/telemetry";
import "./monitoring.css";

const sensors = {
  temperature:{label:"Temperature",unit:"°C",icon:Thermometer,caption:"Environment"},
  humidity:{label:"Relative humidity",unit:"% RH",icon:Droplets,caption:"Environment"},
  force:{label:"Contact force",unit:"ADC counts",icon:Hand,caption:"1 FSR · Uncalibrated"},
  motion:{label:"Movement",unit:"m/s²",icon:Activity,caption:"Acceleration magnitude"},
};
type Sensor = keyof typeof sensors;
const choices = Object.keys(sensors) as Sensor[];
const periods = Object.keys(ranges) as Range[];

export function MonitoringView({readings}: {readings: DeviceHistory}) {
  const device = useDevice(readings);
  if (!device.latest) return <DeviceFallback status={device.status} />;
  return <MonitoringPanel device={device} />;
}

function MonitoringPanel({device}: {device:WithData}) {
  const {source,mode,select} = useDeviceDemo();
  const local = useLocalTime();
  const [sensor,setSensor] = useState<Sensor>("temperature");
  const [rotation,setRotation] = useState(false);
  const [range,setRange] = useState<Range>("1 hour");
  const {latest,status,history} = device;
  const metric:Metric = sensor === "motion" && rotation ? "rotation" : sensor;
  const unit = metric === "rotation" ? "rad/s" : sensors[sensor].unit;
  const name = metric === "rotation" ? "Angular speed" : sensor === "motion" ? "Acceleration" : sensors[sensor].label;
  const points = useMemo(()=>trend(history,metric,range),[history,metric,range]);
  const previous = status !== "connected";
  const paused = status === "paused";
  const live = local && !source.fixed && !previous;
  return <div className="stack monitoring">
    <div className="stream-bar">
      <div>
        <strong className={live ? "stream-live" : ""}>{live ? "Live simulation" :
          previous ? "Previous simulated readings" : "Simulated demonstration data"}</strong>
        <LastUpdate at={latest.recordedAt} />
      </div>
      <div className="stream-state">
        <ConnectivityIndicator {...latest.connectivity} />
        <BatteryIndicator {...latest.battery} />
      </div>
      {local && !source.fixed && (mode === "connected" || paused) &&
        <Button variant="outline" aria-label={paused ? "Resume simulation" : "Pause simulation"}
          onClick={()=>select(paused ? "connected" : "paused")}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          {paused ? "Resume" : "Pause"}
        </Button>}
    </div>
    <DeviceNotice status={status} />
    <div className="sensor-grid" role="group" aria-label="Select a sensor to view its history">
      {choices.map(key=>{
        const {icon,label,unit,caption} = sensors[key];
        const value = measurement(latest,key);
        const last = value === null ? history.findLast(row=>measurement(row,key) !== null) : latest;
        return <SensorMetricCard key={key} icon={icon} label={label} value={value} unit={unit}
          selected={sensor === key} choose={()=>setSensor(key)}>
          <span className="sensor-caption">{caption}</span>
          {value === null && <span className="sensor-caption">{last ?
            <>Last valid <time dateTime={last.recordedAt}>{sampleTime(last.recordedAt,local)}</time></> : "No valid reading"}</span>}
        </SensorMetricCard>;
      })}
    </div>
    <section className="trend" aria-label="Synthetic sensor history">
      <ChartContainer title={name+" history ("+unit+")"} empty={!points.some(point=>point.value !== null)}
        controls={<>
          <div className="periods" role="group" aria-label="History range">
            {periods.map(period=><button key={period} type="button" aria-pressed={period === range}
              onClick={()=>setRange(period)}>{period}</button>)}
          </div>
          <p className="muted">Synthetic history · {local ? "Local time" : "UTC"} · {range}</p>
          {sensor === "motion" && <div className="periods" role="group" aria-label="Motion measurement">
            <button type="button" aria-pressed={!rotation} onClick={()=>setRotation(false)}>Acceleration</button>
            <button type="button" aria-pressed={rotation} onClick={()=>setRotation(true)}>Angular speed</button>
          </div>}
        </>}
        table={()=><table>
          <caption>{name} · Synthetic history · {range}</caption>
          <thead><tr><th scope="col">{local ? "Local time" : "UTC"}</th><th scope="col">{name} ({unit})</th></tr></thead>
          <tbody>{points.map(point=>{
            const iso = new Date(point.time).toISOString();
            return <tr key={iso}><th scope="row"><time dateTime={iso}>{sampleTime(iso,local)}</time></th>
              <td>{point.value ?? "Unavailable"}</td></tr>;
          })}</tbody>
        </table>}>
        <SensorChart points={points} range={range} name={name} unit={unit} />
      </ChartContainer>
    </section>
    <SensorDetails latest={latest} local={local} />
  </div>;
}

function vector(value:Vector3 | null) {
  return value ? `X ${value.x} · Y ${value.y} · Z ${value.z}` : "Unavailable";
}

function SensorDetails({latest,local}:{latest:SensorReading;local:boolean}) {
  const {motion,environment,fsr,recordedAt} = latest;
  const pressure = environment.atmosphericPressureHpa;
  return <details className="card technical">
    <summary>Technical sensor details</summary>
    <div className="two-up">
      <Card>
        <h2>{prototype.environment} · Environment</h2>
        <p>Atmospheric pressure {pressure === null ? "unavailable" : pressure+" hPa"}</p>
        <p className="muted">Temperature and humidity describe the environment around the sensor.</p>
      </Card>
      <Card>
        <h2>FSR · Contact variation</h2>
        {fsr.map(s=><p key={s.sensorId}>{s.sensorId} · {s.rawAdc === null ? "Unavailable" : s.rawAdc+" ADC counts"}</p>)}
        <p className="muted">Raw ADC counts are uncalibrated. They cannot measure pressure inside the limb.</p>
      </Card>
      <Card>
        <h2>{prototype.motion} · Movement</h2>
        <dl>
          <dt>Acceleration (m/s²)</dt><dd>{vector(motion.accelerationMetersPerSecondSquared)}</dd>
          <dt>Angular velocity (rad/s)</dt><dd>{vector(motion.angularVelocityRadiansPerSecond)}</dd>
        </dl>
      </Card>
      <Card>
        <h2>{prototype.board} · Simulation</h2>
        <p>Device ID {latest.deviceId}</p>
        <p>Last seen <time dateTime={latest.connectivity.lastSeenAt}>{sampleTime(latest.connectivity.lastSeenAt,local)}</time></p>
        <p>Sample time <time dateTime={recordedAt}>{local ? localClock(recordedAt) : recordedAt.slice(11,19)+" UTC"}</time></p>
      </Card>
    </div>
  </details>;
}
